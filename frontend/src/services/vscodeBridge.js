/**
 * Safe bridge between the DNA Graph React Webview and the VS Code Extension Host.
 * Behaves as a clean no-op when running in standard web browser mode.
 */

let cachedVsCodeApi = null;

export function isVsCodeWebview() {
  return Boolean(
    typeof window !== 'undefined' && window.__DNA_GRAPH_CONFIG__?.isVsCodeWebview
  );
}

export function getRuntimeConfig() {
  if (typeof window === 'undefined') return {};
  return window.__DNA_GRAPH_CONFIG__ || {};
}

export function getVsCodeApi() {
  if (cachedVsCodeApi) return cachedVsCodeApi;
  if (typeof window !== 'undefined' && typeof window.acquireVsCodeApi === 'function') {
    try {
      cachedVsCodeApi = window.acquireVsCodeApi();
      return cachedVsCodeApi;
    } catch {
      return null;
    }
  }
  return null;
}

export function postToVsCode(message) {
  const api = getVsCodeApi();
  if (!api) return false;
  try {
    api.postMessage(message);
    return true;
  } catch {
    return false;
  }
}

export function notifyWebviewReady() {
  return postToVsCode({ type: 'webviewReady' });
}

export function openFileInVsCode(filePath, lineStart = null, lineEnd = null) {
  if (!filePath) return false;
  return postToVsCode({
    type: 'openFileAtLine',
    filePath: String(filePath).replace(/\\/g, '/'),
    lineStart: typeof lineStart === 'number' ? lineStart : null,
    lineEnd: typeof lineEnd === 'number' ? lineEnd : null,
  });
}

export function updateFollowPreferenceInVsCode(enabled, behavior) {
  return postToVsCode({
    type: 'followModePreferenceChanged',
    enabled: Boolean(enabled),
    behavior: behavior === 'micro' ? 'micro' : 'focus',
  });
}

export function requestConfigureApiKey() {
  return postToVsCode({ type: 'configureApiKey' });
}

export function requestClearApiKey() {
  return postToVsCode({ type: 'clearApiKey' });
}

export function requestOpenVsCodeSettings() {
  return postToVsCode({ type: 'openVsCodeSettings' });
}

export function requestShowMotorLogs() {
  return postToVsCode({ type: 'showLogs' });
}

export function requestReindexFromVsCode() {
  return postToVsCode({ type: 'reindexWorkspace' });
}

/**
 * Extracts a normalized workspace-relative file path and optional line range from any DNA Graph node.
 */
export function extractNodeFileLocation(node) {
  if (!node) return null;

  if (typeof node === 'string') {
    const cleaned = node
      .replace(/^file:/, '')
      .replace(/^symbol:/, '')
      .split('#')[0]
      .replace(/\\/g, '/');
    return cleaned ? { filePath: cleaned, lineStart: null, lineEnd: null } : null;
  }

  let filePath =
    node.file_path ||
    node.metadata?.file_path ||
    node.metadata?.relative_path ||
    null;

  if (!filePath && typeof node.id === 'string') {
    if (node.id.startsWith('file:')) {
      filePath = node.id.slice('file:'.length);
    } else if (node.id.startsWith('symbol:')) {
      filePath = node.id.slice('symbol:'.length).split('#')[0];
    }
  }

  if (!filePath) return null;

  const lineStart =
    typeof node.line_start === 'number'
      ? node.line_start
      : typeof node.metadata?.line_start === 'number'
        ? node.metadata.line_start
        : null;

  const lineEnd =
    typeof node.line_end === 'number'
      ? node.line_end
      : typeof node.metadata?.line_end === 'number'
        ? node.metadata.line_end
        : lineStart;

  return {
    filePath: String(filePath).replace(/\\/g, '/'),
    lineStart,
    lineEnd,
  };
}
