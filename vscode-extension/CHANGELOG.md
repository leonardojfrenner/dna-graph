# Changelog

## 0.3.4 — 2026-12-27
- Corrigida duplicação de label 3D ao selecionar nós com label permanente (ex.: `Ponto Quente` + `file`).
- Corrigido zoom automático do teletransporte (*Follow Mode*): `zoomToFit` confortável no modo `Micro` e câmera preservando ângulo (`distance = 260`) no modo `Foco`, sem cair em pontos cegos.
- Eliminada marcação fantasma de seleção no vazio ao adentrar camadas (*drill-down* em pastas e arquivos).

## 0.3.3 — 2026-12-27
- Corrigido erro `AttributeError` (`sqlite3.Row`) ao entrar no escopo Micro de arquivos sem símbolos AST internos (`.blade.php`, `.json`, `.css`, `.md`, etc.).
- Adicionado handler global de exceções com headers CORS no backend para nunca mascarar erros reais como `Network Error` no Webview.

## 0.3.0 — 2026-12-26
- Empacotamento autocontido com motor Sidecar Windows (`win32-x64`) — zero dependência de Python para o usuário final.
- Proteção da API local com token efêmero de sessão (`X-DNA-Graph-Token`).
- Refinamentos epistêmicos e de telemetria Git real na ELYS + renderização limpa de Markdown.
- Distribuição pronta em `.vsix` com ícone, README e script unificado de build.

## 0.2.0 — 2026-12-26
- Teletransporte automático Editor → 3D (*Follow Mode* com debounce e modos `Foco` / `Micro`).
- *Jump to Code* 3D → Editor na linha exata em Split View.
- Launcher 1-clique na Activity Bar, atalho na Status Bar e engrenagem `⚙️` de configurações (`SecretStorage` + logs + reindexação).
- Menus de contexto no editor/Explorer e watcher incremental ao salvar arquivos.

## 0.1.0 — 2026-12-26
- Fundação da extensão VS Code com Webview 3D (`retainContextWhenHidden`), `BackendManager` local e armazenamento isolado em `context.storageUri`.
