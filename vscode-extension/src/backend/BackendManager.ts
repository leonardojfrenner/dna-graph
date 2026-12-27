import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as http from 'node:http';
import * as crypto from 'node:crypto';
import { ChildProcess, spawn, execFile } from 'node:child_process';

export interface BackendStatus {
  running: boolean;
  port: number | null;
  apiBaseUrl: string | null;
  sessionToken: string | null;
  workspacePath: string | null;
  mode: 'sidecar' | 'python' | null;
}

export interface BackendStartOptions {
  apiKey?: string;
  llmModel?: string;
}

export interface BackendStartResult {
  apiBaseUrl: string;
  sessionToken: string;
}

export class BackendManager {
  private process: ChildProcess | null = null;
  private port: number | null = null;
  private sessionToken: string | null = null;
  private activeWorkspacePath: string | null = null;
  private activeStorageDir: string | null = null;
  private activeMode: 'sidecar' | 'python' | null = null;
  private startingPromise: Promise<BackendStartResult> | null = null;

  constructor(
    private readonly extensionPath: string,
    private readonly output: vscode.OutputChannel
  ) {}

  public getStatus(): BackendStatus {
    return {
      running: Boolean(this.process && !this.process.killed && this.port),
      port: this.port,
      apiBaseUrl: this.port ? `http://127.0.0.1:${this.port}` : null,
      sessionToken: this.sessionToken,
      workspacePath: this.activeWorkspacePath,
      mode: this.activeMode,
    };
  }

  public async ensureStarted(
    workspacePath: string,
    storageDir: string,
    options: BackendStartOptions = {}
  ): Promise<BackendStartResult> {
    if (
      this.process &&
      !this.process.killed &&
      this.port &&
      this.sessionToken &&
      this.activeWorkspacePath === workspacePath
    ) {
      const alive = await this.checkHealth(this.port);
      if (alive) {
        return {
          apiBaseUrl: `http://127.0.0.1:${this.port}`,
          sessionToken: this.sessionToken,
        };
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

  public async restartIfRunning(
    options: BackendStartOptions = {}
  ): Promise<BackendStartResult | null> {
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
  ): Promise<BackendStartResult> {
    await this.stop();

    const sidecarPath = this.resolveSidecarBinary();
    const apiDir = sidecarPath ? null : this.resolveEngineDir(workspacePath);

    if (!sidecarPath && !apiDir) {
      throw new Error(
        'Motor do DNA Graph não encontrado (nem binário sidecar embutido nem diretório api/). Configure "dnaGraph.enginePath" nas configurações do VS Code.'
      );
    }

    const port = await this.findFreePort();
    const sessionToken = crypto.randomBytes(24).toString('hex');

    fs.mkdirSync(storageDir, { recursive: true });

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      TARGET_PROJECT_PATH: workspacePath,
      PROJECT_PATH: workspacePath,
      DNA_GRAPH_FORCE_WORKSPACE: '1',
      DNA_GRAPH_STORAGE_DIR: storageDir,
      DNA_GRAPH_SESSION_TOKEN: sessionToken,
      PYTHONUNBUFFERED: '1',
    };

    if (options.apiKey && options.apiKey.trim()) {
      env.OPENROUTER_API_KEY = options.apiKey.trim();
      this.output.appendLine(`[DNA Graph] Chave API da ELYS injetada via SecretStorage.`);
    }

    if (options.llmModel && options.llmModel.trim()) {
      env.DNA_GRAPH_MODEL = options.llmModel.trim();
    }

    let child: ChildProcess;
    if (sidecarPath) {
      this.activeMode = 'sidecar';
      this.output.appendLine(`[DNA Graph] Iniciando motor autocontido (Sidecar)...`);
      this.output.appendLine(`[DNA Graph] Binário: ${sidecarPath}`);
      this.output.appendLine(`[DNA Graph] Workspace alvo: ${workspacePath}`);
      this.output.appendLine(`[DNA Graph] Storage isolado: ${storageDir}`);
      this.output.appendLine(`[DNA Graph] Porta local: ${port}`);

      child = spawn(sidecarPath, ['--host', '127.0.0.1', '--port', String(port)], {
        cwd: path.dirname(sidecarPath),
        env,
        windowsHide: true,
      });
    } else {
      this.activeMode = 'python';
      const pythonExec = this.resolvePythonExecutable(apiDir!);
      this.output.appendLine(`[DNA Graph] Iniciando motor local (Python dev)...`);
      this.output.appendLine(`[DNA Graph] Python: ${pythonExec}`);
      this.output.appendLine(`[DNA Graph] Engine dir: ${apiDir}`);
      this.output.appendLine(`[DNA Graph] Workspace alvo: ${workspacePath}`);
      this.output.appendLine(`[DNA Graph] Storage isolado: ${storageDir}`);
      this.output.appendLine(`[DNA Graph] Porta local: ${port}`);

      child = spawn(
        pythonExec,
        ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(port)],
        {
          cwd: apiDir!,
          env,
          windowsHide: true,
        }
      );
    }

    this.process = child;
    this.port = port;
    this.sessionToken = sessionToken;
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
        this.sessionToken = null;
        this.activeMode = null;
      }
    });

    const ready = await this.waitForHealth(port, 30000, () => exitedEarly);
    if (!ready) {
      await this.stop();
      throw new Error(
        exitedEarly
          ? `O motor local do DNA Graph encerrou inesperadamente (${exitInfo}). Verifique os logs em "DNA Graph".`
          : `Timeout aguardando o motor local responder em http://127.0.0.1:${port}/health. Verifique os logs em "DNA Graph".`
      );
    }

    this.output.appendLine(
      `[DNA Graph] Motor pronto (${this.activeMode}) em http://127.0.0.1:${port}`
    );
    return {
      apiBaseUrl: `http://127.0.0.1:${port}`,
      sessionToken,
    };
  }

  public async triggerReindex(): Promise<void> {
    if (!this.port) {
      throw new Error('O motor local do DNA Graph ainda não está em execução.');
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.sessionToken) {
      headers['X-DNA-Graph-Token'] = this.sessionToken;
    }

    await new Promise<void>((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: this.port!,
          path: '/databases/scan-index',
          method: 'POST',
          headers,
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

  public async stop(): Promise<void> {
    const child = this.process;
    this.process = null;
    this.port = null;
    this.sessionToken = null;
    this.activeWorkspacePath = null;
    this.activeStorageDir = null;
    this.activeMode = null;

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

  private resolveSidecarBinary(): string | null {
    const platformTag = `${process.platform}-${process.arch}`;
    const exeName = process.platform === 'win32' ? 'dna-graph-engine.exe' : 'dna-graph-engine';

    const candidates = [
      path.join(this.extensionPath, 'bin', platformTag, 'dna-graph-engine', exeName),
      path.join(this.extensionPath, 'bin', platformTag, exeName),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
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
