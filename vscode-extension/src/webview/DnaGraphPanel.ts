import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface DnaGraphPanelConfig {
  apiBaseUrl: string;
  sessionToken: string;
  workspaceName: string;
  workspacePath: string;
  syncActiveEditor: boolean;
  followBehavior: 'focus' | 'micro';
  hasApiKey: boolean;
}

export interface DnaGraphPanelCallbacks {
  onOpenFileAtLine: (filePath: string, lineStart?: number | null, lineEnd?: number | null) => Promise<void>;
  onFollowPreferenceChanged: (enabled: boolean, behavior: 'focus' | 'micro') => Promise<void>;
  onConfigureApiKey: () => Promise<void>;
  onClearApiKey: () => Promise<void>;
  onOpenVsCodeSettings: () => Promise<void>;
  onShowLogs: () => void;
  onReindexWorkspace: () => Promise<void>;
}

export class DnaGraphPanel {
  public static currentPanel: DnaGraphPanel | undefined;
  private static readonly viewType = 'dnaGraph.explorer3D';

  private readonly panel: vscode.WebviewPanel;
  private readonly disposables: vscode.Disposable[] = [];
  private isWebviewReady = false;
  private pendingMessages: unknown[] = [];

  public static createOrShow(
    extensionUri: vscode.Uri,
    config: DnaGraphPanelConfig,
    callbacks: DnaGraphPanelCallbacks
  ): DnaGraphPanel {
    const column = vscode.window.activeTextEditor
      ? vscode.ViewColumn.Beside
      : vscode.ViewColumn.One;

    if (DnaGraphPanel.currentPanel) {
      DnaGraphPanel.currentPanel.panel.reveal(DnaGraphPanel.currentPanel.panel.viewColumn || column, true);
      DnaGraphPanel.currentPanel.panel.title = `DNA Graph 3D — ${config.workspaceName}`;
      return DnaGraphPanel.currentPanel;
    }

    const mediaUri = vscode.Uri.joinPath(extensionUri, 'media');
    const panel = vscode.window.createWebviewPanel(
      DnaGraphPanel.viewType,
      `DNA Graph 3D — ${config.workspaceName}`,
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [mediaUri],
      }
    );

    DnaGraphPanel.currentPanel = new DnaGraphPanel(panel, extensionUri, config, callbacks);
    return DnaGraphPanel.currentPanel;
  }

  private constructor(
    panel: vscode.WebviewPanel,
    private readonly extensionUri: vscode.Uri,
    config: DnaGraphPanelConfig,
    private readonly callbacks: DnaGraphPanelCallbacks
  ) {
    this.panel = panel;
    this.panel.webview.html = this.buildWebviewHtml(config);

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    this.panel.onDidChangeViewState(
      (e) => {
        this.panel.webview.postMessage({
          type: 'visibilityChanged',
          visible: e.webviewPanel.visible,
        });
      },
      null,
      this.disposables
    );

    this.panel.webview.onDidReceiveMessage(
      async (msg) => {
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'webviewReady') {
          this.isWebviewReady = true;
          while (this.pendingMessages.length > 0) {
            const queued = this.pendingMessages.shift();
            if (queued) {
              this.panel.webview.postMessage(queued);
            }
          }
          return;
        }

        if (msg.type === 'openFileAtLine' && typeof msg.filePath === 'string') {
          await this.callbacks.onOpenFileAtLine(msg.filePath, msg.lineStart, msg.lineEnd);
          return;
        }

        if (msg.type === 'followModePreferenceChanged') {
          await this.callbacks.onFollowPreferenceChanged(
            Boolean(msg.enabled),
            msg.behavior === 'micro' ? 'micro' : 'focus'
          );
          return;
        }

        if (msg.type === 'configureApiKey') {
          await this.callbacks.onConfigureApiKey();
          return;
        }

        if (msg.type === 'clearApiKey') {
          await this.callbacks.onClearApiKey();
          return;
        }

        if (msg.type === 'openVsCodeSettings') {
          await this.callbacks.onOpenVsCodeSettings();
          return;
        }

        if (msg.type === 'showLogs') {
          this.callbacks.onShowLogs();
          return;
        }

        if (msg.type === 'reindexWorkspace') {
          await this.callbacks.onReindexWorkspace();
        }
      },
      null,
      this.disposables
    );
  }

  public getViewColumn(): vscode.ViewColumn | undefined {
    return this.panel.viewColumn;
  }

  public postMessage(message: unknown): void {
    if (!this.isWebviewReady) {
      this.pendingMessages.push(message);
      return;
    }
    this.panel.webview.postMessage(message);
  }

  public teleportToFile(relativePath: string, mode: 'focus' | 'micro' = 'focus'): void {
    this.postMessage({
      type: 'teleportToFile',
      relativePath,
      mode,
    });
  }

  public askElysAboutFile(relativePath: string): void {
    this.postMessage({
      type: 'askElysAboutFile',
      relativePath,
    });
  }

  public notifyFollowModeChanged(enabled: boolean, behavior: 'focus' | 'micro'): void {
    this.postMessage({
      type: 'followModeChanged',
      enabled,
      behavior,
    });
  }

  public notifyApiKeyStatusChanged(hasApiKey: boolean): void {
    this.postMessage({
      type: 'apiKeyStatusChanged',
      hasApiKey,
    });
  }

  public notifyBackendConfigChanged(apiBaseUrl: string, sessionToken: string): void {
    this.postMessage({
      type: 'backendConfigChanged',
      apiBaseUrl,
      sessionToken,
    });
  }

  public notifyWorkspaceUpdated(): void {
    this.postMessage({ type: 'workspaceUpdated' });
  }

  private buildWebviewHtml(config: DnaGraphPanelConfig): string {
    const mediaPath = path.join(this.extensionUri.fsPath, 'media');
    const indexPath = path.join(mediaPath, 'index.html');

    if (!fs.existsSync(indexPath)) {
      return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8" /><title>DNA Graph 3D</title></head>
<body style="background:#030712;color:#f8fafc;font-family:sans-serif;padding:32px;">
  <h2>Frontend não compilado</h2>
  <p>O bundle do frontend não foi encontrado em <code>vscode-extension/media/index.html</code>.</p>
  <p>Execute <code>npm run build</code> em <code>frontend/</code> e depois <code>npm run build</code> em <code>vscode-extension/</code>.</p>
</body>
</html>`;
    }

    let html = fs.readFileSync(indexPath, 'utf8');
    const webview = this.panel.webview;
    const mediaUri = vscode.Uri.joinPath(this.extensionUri, 'media');

    html = html.replace(
      /(src|href)=["'](?:\.\/|\/)([^"']+)["']/g,
      (_match, attr: string, relPath: string) => {
        const assetUri = webview.asWebviewUri(vscode.Uri.joinPath(mediaUri, relPath));
        return `${attr}="${assetUri.toString()}"`;
      }
    );

    const apiOrigin = config.apiBaseUrl;
    const csp = [
      `default-src 'none'`,
      `img-src ${webview.cspSource} https: data: blob:`,
      `font-src ${webview.cspSource} https: data:`,
      `style-src ${webview.cspSource} 'unsafe-inline' https:`,
      `script-src ${webview.cspSource} 'unsafe-inline' 'unsafe-eval' blob:`,
      `worker-src ${webview.cspSource} blob:`,
      `connect-src ${webview.cspSource} ${apiOrigin} http://127.0.0.1:* http://localhost:* ws: wss:`,
    ].join('; ');

    const runtimeConfigJson = JSON.stringify({
      apiBaseUrl: config.apiBaseUrl,
      sessionToken: config.sessionToken,
      workspaceName: config.workspaceName,
      workspacePath: config.workspacePath,
      syncActiveEditor: config.syncActiveEditor,
      followBehavior: config.followBehavior,
      hasApiKey: config.hasApiKey,
      isVsCodeWebview: true,
    });

    const headInjection = `
    <meta http-equiv="Content-Security-Policy" content="${csp}" />
    <script>
      window.__DNA_GRAPH_CONFIG__ = ${runtimeConfigJson};
    </script>
`;

    if (html.includes('<head>')) {
      html = html.replace('<head>', `<head>${headInjection}`);
    } else {
      html = headInjection + html;
    }

    return html;
  }

  public dispose(): void {
    DnaGraphPanel.currentPanel = undefined;
    this.panel.dispose();
    while (this.disposables.length) {
      const d = this.disposables.pop();
      d?.dispose();
    }
  }
}
