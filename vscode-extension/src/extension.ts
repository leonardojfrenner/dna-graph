import * as vscode from 'vscode';
import * as path from 'node:path';
import { BackendManager } from './backend/BackendManager';
import { DnaGraphPanel } from './webview/DnaGraphPanel';

let backendManager: BackendManager | undefined;

class EmptyExplorerTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }
  getChildren(): vscode.TreeItem[] {
    return [];
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel('DNA Graph');
  backendManager = new BackendManager(context.extensionPath, output);

  const treeProvider = new EmptyExplorerTreeProvider();
  context.subscriptions.push(
    output,
    vscode.window.registerTreeDataProvider('dnaGraph.explorerView', treeProvider)
  );

  const openExplorerCmd = vscode.commands.registerCommand('dnaGraph.openExplorer', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      vscode.window.showWarningMessage(
        'DNA Graph: Abra uma pasta ou workspace no VS Code antes de abrir o Explorador 3D.'
      );
      return;
    }

    const storageDir = context.storageUri?.fsPath
      ? path.join(context.storageUri.fsPath, 'cache')
      : path.join(context.globalStorageUri.fsPath, 'cache', folder.name);

    try {
      const apiBaseUrl = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: `DNA Graph: Inicializando motor 3D para "${folder.name}"...`,
          cancellable: false,
        },
        async () => {
          return backendManager!.ensureStarted(folder.uri.fsPath, storageDir);
        }
      );

      DnaGraphPanel.createOrShow(context.extensionUri, {
        apiBaseUrl,
        workspaceName: folder.name,
        workspacePath: folder.uri.fsPath,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      output.show(true);
      vscode.window.showErrorMessage(`DNA Graph: ${message}`);
    }
  });

  const reindexCmd = vscode.commands.registerCommand('dnaGraph.reindexWorkspace', async () => {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      vscode.window.showWarningMessage(
        'DNA Graph: Abra uma pasta ou workspace antes de reindexar.'
      );
      return;
    }

    const storageDir = context.storageUri?.fsPath
      ? path.join(context.storageUri.fsPath, 'cache')
      : path.join(context.globalStorageUri.fsPath, 'cache', folder.name);

    try {
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: `DNA Graph: Reindexando "${folder.name}"...`,
          cancellable: false,
        },
        async () => {
          await backendManager!.ensureStarted(folder.uri.fsPath, storageDir);
          await backendManager!.triggerReindex();
        }
      );

      vscode.window.showInformationMessage(
        `DNA Graph: Workspace "${folder.name}" reindexado com sucesso.`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      output.show(true);
      vscode.window.showErrorMessage(`DNA Graph: ${message}`);
    }
  });

  const showLogsCmd = vscode.commands.registerCommand('dnaGraph.showLogs', () => {
    output.show(true);
  });

  context.subscriptions.push(openExplorerCmd, reindexCmd, showLogsCmd);
}

export async function deactivate(): Promise<void> {
  if (DnaGraphPanel.currentPanel) {
    DnaGraphPanel.currentPanel.dispose();
  }
  if (backendManager) {
    await backendManager.stop();
  }
}
