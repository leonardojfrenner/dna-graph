import * as vscode from 'vscode';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface DnaGraphPanelConfig {
  apiBaseUrl: string;
  workspaceName: string;
  workspacePath: string;
}

export class DnaGraphPanel {
  public static currentPanel: DnaGraphPanel | undefined;
  private static readonly viewType = 'dnaGraph.explorer3D';

  private readonly panel: vscode.WebviewPanel;
  private readonly disposables: vscode.Disposable[] = [];

  public static createOrShow(
    extensionUri: vscode.Uri,
    config: DnaGraphPanelConfig
  ): DnaGraphPanel {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : vscode.ViewColumn.One;

    if (DnaGraphPanel.currentPanel) {
      DnaGraphPanel.currentPanel.panel.reveal(column);
      DnaGraphPanel.currentPanel.panel.title = `DNA Graph 3D — ${config.workspaceName}`;
      return DnaGraphPanel.currentPanel;
    }

    const mediaUri = vscode.Uri.joinPath(extensionUri, 'media');
    const panel = vscode.window.createWebviewPanel(
      DnaGraphPanel.viewType,
      `DNA Graph 3D — ${config.workspaceName}`,
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [mediaUri],
      }
    );

    DnaGraphPanel.currentPanel = new DnaGraphPanel(panel, extensionUri, config);
    return DnaGraphPanel.currentPanel;
  }

  private constructor(
    panel: vscode.WebviewPanel,
    private readonly extensionUri: vscode.Uri,
    config: DnaGraphPanelConfig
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
  }

  public postMessage(message: unknown): void {
    this.panel.webview.postMessage(message);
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

    // Rewrite relative asset paths (./assets/... or /assets/...) to webview URIs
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
      workspaceName: config.workspaceName,
      workspacePath: config.workspacePath,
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
