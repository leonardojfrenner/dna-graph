import * as vscode from 'vscode';
import * as path from 'node:path';
import * as fs from 'node:fs';
import { BackendManager } from './backend/BackendManager';
import { DnaGraphPanel } from './webview/DnaGraphPanel';

const SECRET_API_KEY = 'dnaGraph.openrouterApiKey';

let backendManager: BackendManager | undefined;
let followDebounceTimer: NodeJS.Timeout | undefined;
let saveReindexTimer: NodeJS.Timeout | undefined;

class LauncherTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }
  getChildren(): vscode.TreeItem[] {
    return [];
  }
}

function getActiveWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  return vscode.workspace.workspaceFolders?.[0];
}

function getStorageDir(context: vscode.ExtensionContext, folder: vscode.WorkspaceFolder): string {
  return context.storageUri?.fsPath
    ? path.join(context.storageUri.fsPath, 'cache')
    : path.join(context.globalStorageUri.fsPath, 'cache', folder.name);
}

function normalizeRelativeWorkspacePath(uri: vscode.Uri): string | null {
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  if (!folder) return null;
  const rel = path.relative(folder.uri.fsPath, uri.fsPath);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    return null;
  }
  return rel.replace(/\\/g, '/');
}

function shouldIgnoreFileForSync(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  return (
    lower.startsWith('.git/') ||
    lower.startsWith('node_modules/') ||
    lower.startsWith('vendor/') ||
    lower.startsWith('.cache/') ||
    lower.startsWith('dist/') ||
    lower.startsWith('build/') ||
    lower.endsWith('.log')
  );
}

async function openWorkspaceFileAtLine(
  filePath: string,
  lineStart?: number | null,
  lineEnd?: number | null
): Promise<void> {
  const folder = getActiveWorkspaceFolder();
  if (!folder) return;

  const cleanRel = filePath.replace(/^file:/, '').replace(/\\/g, '/');
  const candidate = path.isAbsolute(cleanRel)
    ? cleanRel
    : path.join(folder.uri.fsPath, cleanRel);

  if (!fs.existsSync(candidate)) {
    vscode.window.showWarningMessage(`DNA Graph: Arquivo não encontrado no workspace: ${cleanRel}`);
    return;
  }

  const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(candidate));
  const panelCol = DnaGraphPanel.currentPanel?.getViewColumn();
  const targetColumn =
    panelCol === vscode.ViewColumn.One ? vscode.ViewColumn.Two : vscode.ViewColumn.One;

  const editor = await vscode.window.showTextDocument(doc, {
    viewColumn: targetColumn,
    preserveFocus: false,
  });

  if (typeof lineStart === 'number' && lineStart > 0) {
    const startIdx = Math.max(0, Math.min(lineStart - 1, doc.lineCount - 1));
    const endIdx =
      typeof lineEnd === 'number' && lineEnd >= lineStart
        ? Math.max(startIdx, Math.min(lineEnd - 1, doc.lineCount - 1))
        : startIdx;

    const range = new vscode.Range(
      startIdx,
      0,
      endIdx,
      doc.lineAt(endIdx).text.length
    );
    editor.selection = new vscode.Selection(range.start, range.end);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel('DNA Graph');
  backendManager = new BackendManager(context.extensionPath, output);

  // Discreet Status Bar launcher at the bottom of VS Code
  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.text = '$(globe) DNA Graph 3D';
  statusBarItem.tooltip = 'Abrir ou focar o Explorador 3D do DNA Graph';
  statusBarItem.command = 'dnaGraph.openExplorer';
  statusBarItem.show();

  // Activity Bar 1-click auto-launcher: clicking the icon opens the 3D panel directly
  // and returns the sidebar to the user's File Explorer (ready for Follow Mode)
  const launcherView = vscode.window.createTreeView('dnaGraph.explorerView', {
    treeDataProvider: new LauncherTreeProvider(),
  });

  let autoLaunching = false;
  const triggerAutoOpenFromActivityBar = async () => {
    if (autoLaunching) return;
    autoLaunching = true;
    try {
      await vscode.commands.executeCommand('dnaGraph.openExplorer');
      await vscode.commands.executeCommand('workbench.view.explorer');
    } finally {
      setTimeout(() => {
        autoLaunching = false;
      }, 400);
    }
  };

  launcherView.onDidChangeVisibility((e) => {
    if (e.visible) {
      void triggerAutoOpenFromActivityBar();
    }
  });

  // If the extension was activated specifically because the user clicked the Activity Bar icon
  if (launcherView.visible) {
    void triggerAutoOpenFromActivityBar();
  }

  context.subscriptions.push(output, statusBarItem, launcherView);

  const getBackendOptions = async () => {
    const cfg = vscode.workspace.getConfiguration('dnaGraph');
    const apiKey = await context.secrets.get(SECRET_API_KEY);
    const llmModel = (cfg.get<string>('llmModel') || '').trim();
    return {
      apiKey: apiKey || undefined,
      llmModel: llmModel || undefined,
    };
  };

  const configureApiKeyFlow = async () => {
    const input = await vscode.window.showInputBox({
      title: 'DNA Graph — Chave API OpenRouter (ELYS)',
      prompt: 'Cole sua chave API (salva no SecretStorage) ou clique fora / Esc para cancelar',
      password: true,
      ignoreFocusOut: false,
      placeHolder: 'sk-or-v1-...',
    });

    if (input === undefined) return;
    const trimmed = input.trim();
    if (!trimmed) {
      vscode.window.showWarningMessage('DNA Graph: Nenhuma chave informada.');
      return;
    }

    await context.secrets.store(SECRET_API_KEY, trimmed);
    DnaGraphPanel.currentPanel?.notifyApiKeyStatusChanged(true);

    if (backendManager?.getStatus().running) {
      const opts = await getBackendOptions();
      const restarted = await backendManager.restartIfRunning(opts);
      if (restarted) {
        DnaGraphPanel.currentPanel?.notifyBackendConfigChanged(
          restarted.apiBaseUrl,
          restarted.sessionToken
        );
      }
      vscode.window.showInformationMessage(
        'DNA Graph: Chave da ELYS salva no SecretStorage e motor reconectado.'
      );
    } else {
      vscode.window.showInformationMessage(
        'DNA Graph: Chave da ELYS salva com segurança no SecretStorage do VS Code.'
      );
    }
  };

  const clearApiKeyFlow = async () => {
    await context.secrets.delete(SECRET_API_KEY);
    DnaGraphPanel.currentPanel?.notifyApiKeyStatusChanged(false);
    if (backendManager?.getStatus().running) {
      const opts = await getBackendOptions();
      const restarted = await backendManager.restartIfRunning(opts);
      if (restarted) {
        DnaGraphPanel.currentPanel?.notifyBackendConfigChanged(
          restarted.apiBaseUrl,
          restarted.sessionToken
        );
      }
    }
    vscode.window.showInformationMessage('DNA Graph: Chave API da ELYS removida do SecretStorage.');
  };

  const reindexFlow = async () => {
    const folder = getActiveWorkspaceFolder();
    if (!folder) {
      vscode.window.showWarningMessage('DNA Graph: Abra uma pasta ou workspace antes de reindexar.');
      return;
    }

    const storageDir = getStorageDir(context, folder);
    try {
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: `DNA Graph: Reindexando "${folder.name}"...`,
          cancellable: false,
        },
        async () => {
          const opts = await getBackendOptions();
          await backendManager!.ensureStarted(folder.uri.fsPath, storageDir, opts);
          await backendManager!.triggerReindex();
        }
      );

      DnaGraphPanel.currentPanel?.notifyWorkspaceUpdated();
      vscode.window.showInformationMessage(
        `DNA Graph: Workspace "${folder.name}" reindexado com sucesso.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      output.show(true);
      vscode.window.showErrorMessage(`DNA Graph: ${message}`);
    }
  };

  const ensurePanelOpen = async (): Promise<DnaGraphPanel | undefined> => {
    const folder = getActiveWorkspaceFolder();
    if (!folder) {
      vscode.window.showWarningMessage(
        'DNA Graph: Abra uma pasta ou workspace no VS Code antes de abrir o Explorador 3D.'
      );
      return undefined;
    }

    const storageDir = getStorageDir(context, folder);
    const cfg = vscode.workspace.getConfiguration('dnaGraph');
    const syncActiveEditor = cfg.get<boolean>('syncActiveEditor', true);
    const followBehavior = cfg.get<'focus' | 'micro'>('followBehavior', 'focus');
    const savedKey = await context.secrets.get(SECRET_API_KEY);
    const hasApiKey = Boolean(savedKey && savedKey.trim().length > 5);

    const { apiBaseUrl, sessionToken } = await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `DNA Graph: Inicializando motor 3D para "${folder.name}"...`,
        cancellable: false,
      },
      async () => {
        const opts = await getBackendOptions();
        return backendManager!.ensureStarted(folder.uri.fsPath, storageDir, opts);
      }
    );

    return DnaGraphPanel.createOrShow(
      context.extensionUri,
      {
        apiBaseUrl,
        sessionToken,
        workspaceName: folder.name,
        workspacePath: folder.uri.fsPath,
        syncActiveEditor,
        followBehavior,
        hasApiKey,
      },
      {
        onOpenFileAtLine: openWorkspaceFileAtLine,
        onFollowPreferenceChanged: async (enabled, behavior) => {
          const config = vscode.workspace.getConfiguration('dnaGraph');
          await config.update('syncActiveEditor', enabled, vscode.ConfigurationTarget.Global);
          await config.update('followBehavior', behavior, vscode.ConfigurationTarget.Global);
        },
        onConfigureApiKey: configureApiKeyFlow,
        onClearApiKey: clearApiKeyFlow,
        onOpenVsCodeSettings: async () => {
          await vscode.commands.executeCommand(
            'workbench.action.openSettings',
            '@ext:dna-graph.dna-graph'
          );
        },
        onShowLogs: () => output.show(true),
        onReindexWorkspace: reindexFlow,
      }
    );
  };

  const resolveUriFromCommandArg = (arg?: vscode.Uri): vscode.Uri | undefined => {
    if (arg instanceof vscode.Uri) return arg;
    return vscode.window.activeTextEditor?.document.uri;
  };

  const openExplorerCmd = vscode.commands.registerCommand('dnaGraph.openExplorer', async () => {
    try {
      await ensurePanelOpen();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      output.show(true);
      vscode.window.showErrorMessage(`DNA Graph: ${message}`);
    }
  });

  const reindexCmd = vscode.commands.registerCommand('dnaGraph.reindexWorkspace', reindexFlow);
  const showLogsCmd = vscode.commands.registerCommand('dnaGraph.showLogs', () => output.show(true));
  const configureApiKeyCmd = vscode.commands.registerCommand('dnaGraph.configureApiKey', configureApiKeyFlow);
  const clearApiKeyCmd = vscode.commands.registerCommand('dnaGraph.clearApiKey', clearApiKeyFlow);

  const showFileIn3DCmd = vscode.commands.registerCommand(
    'dnaGraph.showFileIn3D',
    async (uriArg?: vscode.Uri) => {
      const uri = resolveUriFromCommandArg(uriArg);
      if (!uri) return;
      const rel = normalizeRelativeWorkspacePath(uri);
      if (!rel) return;

      try {
        const panel = await ensurePanelOpen();
        panel?.teleportToFile(rel, 'focus');
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        vscode.window.showErrorMessage(`DNA Graph: ${message}`);
      }
    }
  );

  const diveIntoFileMicroCmd = vscode.commands.registerCommand(
    'dnaGraph.diveIntoFileMicro',
    async (uriArg?: vscode.Uri) => {
      const uri = resolveUriFromCommandArg(uriArg);
      if (!uri) return;
      const rel = normalizeRelativeWorkspacePath(uri);
      if (!rel) return;

      try {
        const panel = await ensurePanelOpen();
        panel?.teleportToFile(rel, 'micro');
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        vscode.window.showErrorMessage(`DNA Graph: ${message}`);
      }
    }
  );

  const askElysAboutFileCmd = vscode.commands.registerCommand(
    'dnaGraph.askElysAboutFile',
    async (uriArg?: vscode.Uri) => {
      const uri = resolveUriFromCommandArg(uriArg);
      if (!uri) return;
      const rel = normalizeRelativeWorkspacePath(uri);
      if (!rel) return;

      try {
        const panel = await ensurePanelOpen();
        panel?.askElysAboutFile(rel);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        vscode.window.showErrorMessage(`DNA Graph: ${message}`);
      }
    }
  );

  // Follow Mode Listener (Editor -> 3D Teleport with 250ms debounce)
  const activeEditorListener = vscode.window.onDidChangeActiveTextEditor((editor) => {
    if (!editor || !DnaGraphPanel.currentPanel) return;

    const cfg = vscode.workspace.getConfiguration('dnaGraph');
    const syncEnabled = cfg.get<boolean>('syncActiveEditor', true);
    if (!syncEnabled) return;

    const rel = normalizeRelativeWorkspacePath(editor.document.uri);
    if (!rel || shouldIgnoreFileForSync(rel)) return;

    const behavior = cfg.get<'focus' | 'micro'>('followBehavior', 'focus');

    if (followDebounceTimer) {
      clearTimeout(followDebounceTimer);
    }
    followDebounceTimer = setTimeout(() => {
      DnaGraphPanel.currentPanel?.teleportToFile(rel, behavior);
    }, 250);
  });

  // Sync configuration changes back to the Webview toggle
  const configListener = vscode.workspace.onDidChangeConfiguration((e) => {
    if (
      e.affectsConfiguration('dnaGraph.syncActiveEditor') ||
      e.affectsConfiguration('dnaGraph.followBehavior')
    ) {
      const cfg = vscode.workspace.getConfiguration('dnaGraph');
      DnaGraphPanel.currentPanel?.notifyFollowModeChanged(
        cfg.get<boolean>('syncActiveEditor', true),
        cfg.get<'focus' | 'micro'>('followBehavior', 'focus')
      );
    }
  });

  // Incremental reindex watcher on file save (1500ms debounce)
  const saveWatcher = vscode.workspace.onDidSaveTextDocument((doc) => {
    if (!backendManager?.getStatus().running) return;
    const cfg = vscode.workspace.getConfiguration('dnaGraph');
    if (!cfg.get<boolean>('autoReindexOnSave', true)) return;

    const rel = normalizeRelativeWorkspacePath(doc.uri);
    if (!rel || shouldIgnoreFileForSync(rel)) return;

    if (saveReindexTimer) {
      clearTimeout(saveReindexTimer);
    }
    saveReindexTimer = setTimeout(async () => {
      try {
        output.appendLine(`[DNA Graph] Arquivo salvo (${rel}) — atualizando índice incremental...`);
        await backendManager?.triggerReindex();
        DnaGraphPanel.currentPanel?.notifyWorkspaceUpdated();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        output.appendLine(`[DNA Graph] Aviso ao reindexar após salvar: ${msg}`);
      }
    }, 1500);
  });

  context.subscriptions.push(
    openExplorerCmd,
    reindexCmd,
    showLogsCmd,
    showFileIn3DCmd,
    diveIntoFileMicroCmd,
    askElysAboutFileCmd,
    configureApiKeyCmd,
    clearApiKeyCmd,
    activeEditorListener,
    configListener,
    saveWatcher
  );
}

export async function deactivate(): Promise<void> {
  if (followDebounceTimer) {
    clearTimeout(followDebounceTimer);
  }
  if (saveReindexTimer) {
    clearTimeout(saveReindexTimer);
  }
  if (DnaGraphPanel.currentPanel) {
    DnaGraphPanel.currentPanel.dispose();
  }
  if (backendManager) {
    await backendManager.stop();
  }
}
