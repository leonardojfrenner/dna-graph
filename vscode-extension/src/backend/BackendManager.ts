import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as http from 'node:http';
import { ChildProcess, spawn, execFile } from 'node:child_process';

export interface BackendStatus {
  running: boolean;
  port: number | null;
  apiBaseUrl: string | null;
  workspacePath: string | null;
}

export interface BackendStartOptions {
  apiKey?: string;
  llmModel?: string;
}

export interface HotspotItem {
  file_path: string;
  commit_count: number;
  churn_lines?: number;
  total_churn?: number;
  risk_score?: number;
}

export class BackendManager {
  private process: ChildProcess | null = null;
  private port: number | null = null;
  private activeWorkspacePath: string | null = null;
  private activeStorageDir: string | null = null;
  private startingPromise: Promise<string> | null = null;

  constructor(
    private readonly extensionPath: string,
    private readonly output: vscode.OutputChannel
  ) {}

  public getStatus(): BackendStatus {
    return {
      running: Boolean(this.process && !this.process.killed && this.port),
      port: this.port,
      apiBaseUrl: this.port ? `http://127.0.0.1:${this.port}` : null,
      workspacePath: this.activeWorkspacePath,
    };
  }

  public async ensureStarted(
    workspacePath: string,
    storageDir: string,
    options: BackendStartOptions = {}
  ): Promise<string> {
    if (
      this.process &&
      !this.process.killed &&
      this.port &&
      this.activeWorkspacePath === workspacePath
    ) {
      const alive = await this.checkHealth(this.port);
      if (alive) {
        return `http://127.0.0.1:${this.port}`;
      }
    }

    if (this.startingPromise) {
      return this.startingPromise;
    }

    this.startingPromise = this.startInternal(workspacePath, storageDir, options).finally(() => {
      this.startingPromise = null;
    });

    return this.startingPromise;
  }

  public async restartIfRunning(options: BackendStartOptions = {}): Promise<string | null> {
    if (!this.activeWorkspacePath || !this.activeStorageDir) {
      return null;
    }
    const ws = this.activeWorkspacePath;
    const storage = this.activeStorageDir;
    await this.stop();
    return this.ensureStarted(ws, storage, options);
  }

  private async startInternal(
    workspacePath: string,
    storageDir: string,
    options: BackendStartOptions
  ): Promise<string> {
    await this.stop();

    const apiDir = this.resolveEngineDir(workspacePath);
    if (!apiDir) {
      throw new Error(
        'Diretório do motor backend (api/) não encontrado. Configure "dnaGraph.enginePath" nas configurações do VS Code.'
      );
    }

    const pythonExec = this.resolvePythonExecutable(apiDir);
    const port = await this.findFreePort();

    fs.mkdirSync(storageDir, { recursive: true });

    this.output.appendLine(`[DNA Graph] Iniciando motor local...`);
    this.output.appendLine(`[DNA Graph] Python: ${pythonExec}`);
    this.output.appendLine(`[DNA Graph] Engine dir: ${apiDir}`);
    this.output.appendLine(`[DNA Graph] Workspace alvo: ${workspacePath}`);
    this.output.appendLine(`[DNA Graph] Storage isolado: ${storageDir}`);
    this.output.appendLine(`[DNA Graph] Porta local: ${port}`);

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      TARGET_PROJECT_PATH: workspacePath,
      PROJECT_PATH: workspacePath,
      DNA_GRAPH_FORCE_WORKSPACE: '1',
      DNA_GRAPH_STORAGE_DIR: storageDir,
      PYTHONUNBUFFERED: '1',
    };

    if (options.apiKey && options.apiKey.trim()) {
      env.OPENROUTER_API_KEY = options.apiKey.trim();
      this.output.appendLine(`[DNA Graph] Chave API da ELYS injetada via SecretStorage.`);
    }

    if (options.llmModel && options.llmModel.trim()) {
      env.DNA_GRAPH_MODEL = options.llmModel.trim();
    }

    const child = spawn(
      pythonExec,
      ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(port)],
      {
        cwd: apiDir,
        env,
        windowsHide: true,
      }
    );

    this.process = child;
    this.port = port;
    this.activeWorkspacePath = workspacePath;
    this.activeStorageDir = storageDir;

    let exitedEarly = false;
    let exitInfo = '';

    child.stdout?.on('data', (chunk: Buffer) => {
      this.output.append(chunk.toString('utf8'));
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      this.output.append(chunk.toString('utf8'));
    });

    child.on('error', (err) => {
      exitedEarly = true;
      exitInfo = err.message;
      this.output.appendLine(`[DNA Graph] Erro ao iniciar processo do motor: ${err.message}`);
    });

    child.on('exit', (code, signal) => {
      exitedEarly = true;
      exitInfo = `code=${code ?? 'null'} signal=${signal ?? 'null'}`;
      this.output.appendLine(`[DNA Graph] Motor encerrado (${exitInfo}).`);
      if (this.process === child) {
        this.process = null;
        this.port = null;
      }
    });

    const ready = await this.waitForHealth(port, 25000, () => exitedEarly);
    if (!ready) {
      await this.stop();
      throw new Error(
        exitedEarly
          ? `O motor local do DNA Graph encerrou inesperadamente (${exitInfo}). Verifique os logs em "DNA Graph".`
          : `Timeout aguardando o motor local responder em http://127.0.0.1:${port}/health. Verifique os logs em "DNA Graph".`
      );
    }

    this.output.appendLine(`[DNA Graph] Motor pronto em http://127.0.0.1:${port}`);
    return `http://127.0.0.1:${port}`;
  }

  public async triggerReindex(): Promise<void> {
    if (!this.port) {
      throw new Error('O motor local do DNA Graph ainda não está em execução.');
    }

    await new Promise<void>((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: this.port!,
          path: '/databases/scan-index',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          timeout: 180000,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              resolve();
            } else {
              const body = Buffer.concat(chunks).toString('utf8');
              reject(new Error(`Falha ao reindexar (HTTP ${res.statusCode}): ${body}`));
            }
          });
        }
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy(new Error('Timeout ao reindexar workspace.'));
      });
      req.end();
    });
  }

  public async fetchHotspots(limit = 15): Promise<HotspotItem[]> {
    if (!this.port) {
      return [];
    }

    return new Promise<HotspotItem[]>((resolve) => {
      const req = http.get(
        {
          hostname: '127.0.0.1',
          port: this.port!,
          path: `/databases/hotspots?limit=${limit}`,
          timeout: 8000,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
              resolve([]);
              return;
            }
            try {
              const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              const list = Array.isArray(parsed)
                ? parsed
                : Array.isArray(parsed?.hotspots)
                  ? parsed.hotspots
                  : [];
              resolve(list as HotspotItem[]);
            } catch {
              resolve([]);
            }
          });
        }
      );
      req.on('error', () => resolve([]));
      req.on('timeout', () => {
        req.destroy();
        resolve([]);
      });
    });
  }

  public async stop(): Promise<void> {
    const child = this.process;
    this.process = null;
    this.port = null;
    this.activeWorkspacePath = null;
    this.activeStorageDir = null;

    if (!child || child.killed || !child.pid) {
      return;
    }

    const pid = child.pid;
    this.output.appendLine(`[DNA Graph] Encerrando motor local (PID ${pid})...`);

    if (process.platform === 'win32') {
      await new Promise<void>((resolve) => {
        execFile('taskkill', ['/pid', String(pid), '/t', '/f'], () => resolve());
      });
    } else {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
    }
  }

  private resolveEngineDir(workspacePath: string): string | null {
    const config = vscode.workspace.getConfiguration('dnaGraph');
    const configured = (config.get<string>('enginePath') || '').trim();
    const candidates = [
      configured,
      path.resolve(this.extensionPath, '..', 'api'),
      path.join(workspacePath, 'api'),
    ].filter(Boolean);

    for (const candidate of candidates) {
      const mainPy = path.join(candidate, 'app', 'main.py');
      if (fs.existsSync(mainPy)) {
        return candidate;
      }
    }
    return null;
  }

  private resolvePythonExecutable(apiDir: string): string {
    const config = vscode.workspace.getConfiguration('dnaGraph');
    const configured = (config.get<string>('pythonPath') || '').trim();
    if (configured && fs.existsSync(configured)) {
      return configured;
    }

    const repoRoot = path.resolve(apiDir, '..');
    const isWin = process.platform === 'win32';
    const relBin = isWin ? path.join('Scripts', 'python.exe') : path.join('bin', 'python');

    const venvCandidates = [
      path.join(apiDir, '.venv', relBin),
      path.join(apiDir, 'venv', relBin),
      path.join(repoRoot, '.venv', relBin),
      path.join(repoRoot, 'venv', relBin),
    ];

    for (const candidate of venvCandidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }

    return isWin ? 'python' : 'python3';
  }

  private findFreePort(): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = net.createServer();
      server.unref();
      server.on('error', reject);
      server.listen(0, '127.0.0.1', () => {
        const address = server.address();
        if (address && typeof address === 'object') {
          const freePort = address.port;
          server.close(() => resolve(freePort));
        } else {
          server.close(() => reject(new Error('Não foi possível obter uma porta livre local.')));
        }
      });
    });
  }

  private checkHealth(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const req = http.get(
        {
          hostname: '127.0.0.1',
          port,
          path: '/health',
          timeout: 1500,
        },
        (res) => {
          res.resume();
          resolve(res.statusCode === 200);
        }
      );
      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
    });
  }

  private async waitForHealth(
    port: number,
    timeoutMs: number,
    isAborted: () => boolean
  ): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (isAborted()) {
        return false;
      }
      if (await this.checkHealth(port)) {
        return true;
      }
      await new Promise((r) => setTimeout(r, 350));
    }
    return false;
  }
}
