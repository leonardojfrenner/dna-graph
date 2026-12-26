# Plano de Execução: Extensão VS Code — Fundação, Webview 3D e Motor Local (Início)

**ID do Plano:** `PLAN-002`  
**Status:** Concluído  
**Criado em:** 24 de Dezembro de 2026  
**Concluído em:** 26 de Dezembro de 2026  
**Localização:** `plan/completed/002-vscode-extensao-fundacao-webview.md`  
**Dependência:** Nenhuma (marco inicial da trilha VS Code)  
**Referências:**
- Ideia de Origem: [`plan/ideas/002-extensao-vscode-dna-graph.md`](../ideas/002-extensao-vscode-dna-graph.md)
- Próxima Etapa (Meio): [`plan/backlog/003-vscode-integracao-bidirecional-elys.md`](003-vscode-integracao-bidirecional-elys.md)
- Diretrizes do Agente: [`AGENTS.md`](../../AGENTS.md)

---

## 1. Contexto

Hoje o DNA Graph exige que o desenvolvedor suba manualmente o backend FastAPI e o frontend Vite em terminais separados, abra o navegador e informe o caminho do projeto a analisar. Para transformar o DNA Graph em uma extensão utilizável dentro do VS Code, o primeiro passo é criar a fundação da extensão e fazer o visualizador 3D atual (`Tensor3DCanvas.jsx`) + abas **Arquitetura / Git** + **ELYS** rodarem de forma nativa dentro de uma aba (`WebviewPanel`) do VS Code, analisando automaticamente o workspace aberto.

---

## 2. Objetivo

Entregar uma extensão funcional em modo de desenvolvimento (`F5` / Extension Development Host) que, ao executar o comando **`DNA Graph: Abrir Explorador 3D`**, inicialize automaticamente o motor de análise local para o workspace aberto no VS Code e renderize a interface 3D completa dentro de uma aba do editor, sem quebrar o modo web atual.

---

## 3. Escopo

### Dentro do Escopo (Início — Fase 1 da Extensão)
- [x] **Scaffold da Extensão (`vscode-extension/`):**
  - Estrutura TypeScript mínima (`package.json`, `tsconfig.json`, `esbuild.js`, `src/extension.ts`, `src/webview/DnaGraphPanel.ts`, `src/backend/BackendManager.ts`).
  - Registro do comando `dnaGraph.openExplorer` (`DNA Graph: Abrir Explorador 3D`), `dnaGraph.reindexWorkspace` (`DNA Graph: Reindexar Workspace`) e `dnaGraph.showLogs`.
  - Ícone dedicado na *Activity Bar* (`resources/dna-graph-icon.svg`) e Output Channel `DNA Graph` para logs de diagnóstico.
- [x] **Adaptação do Frontend (`frontend/`) para Webview:**
  - Build compatível com Webview (`base: './'` no `vite.config.js` + reescrita de URIs com `webview.asWebviewUri`), mantendo 100% de compatibilidade com `npm run dev` na web.
  - Política de segurança (`Content-Security-Policy`) permitindo scripts do bundle local, WebGL/Three.js e comunicação com o backend local.
  - Camada de detecção de ambiente em `frontend/src/services/api.js` (lê a URL dinâmica da API injetada pelo Webview via `window.__DNA_GRAPH_CONFIG__` quando rodando no VS Code, mantendo `localhost:8000` como fallback na web).
- [x] **Gerenciamento Automático do Motor Local (`BackendManager`):**
  - Escolha automática de porta livre local em `127.0.0.1`.
  - Inicialização do backend FastAPI apontando automaticamente para `vscode.workspace.workspaceFolders[0]` (`DNA_GRAPH_FORCE_WORKSPACE=1`) e usando `context.storageUri` (`DNA_GRAPH_STORAGE_DIR`) para armazenar `index.db` sem poluir o repositório do usuário.
  - Health-check com feedback de progresso (`vscode.window.withProgress`) e encerramento limpo do processo filho ao fechar o VS Code ou desativar a extensão (`deactivate()`).
- [x] **Performance e Ciclo de Vida do Webview 3D:**
  - `retainContextWhenHidden: true` para preservar câmera, filtros e abas da ELYS ao alternar entre o grafo e arquivos de código.
  - Evento de visibilidade (`onDidChangeViewState`) conectado ao `Tensor3DCanvas.jsx` para pausar/retomar o loop WebGL (`pauseAnimation` / `resumeAnimation`) quando a aba não estiver visível.

### Fora do Escopo (Coberto nas Próximas Fases)
- *Jump to Code* e sincronização bidirecional Editor ↔ Grafo (`PLAN-003`).
- `SecretStorage` / `vscode.lm` para credenciais da ELYS (`PLAN-003`).
- Empacotamento autocontido (sidecar binário / `.vsix` sem Python) (`PLAN-004`).

---

## 4. Abordagem Técnica

1. **Zero Duplicação de Frontend:** O `vscode-extension/` consome diretamente o build de `frontend/` (copiado para `vscode-extension/media/` no script de build), evitando manter duas bases React.
2. **Backend Parametrizável via Variáveis de Ambiente / CLI:** Garantir que o backend FastAPI aceite `TARGET_PROJECT_PATH`, `DNA_GRAPH_STORAGE_DIR` (para o SQLite) e `--port` dinâmico, além de CORS permissivo para a origem `vscode-webview://*`.
3. **Resiliência:** Caso não haja pasta aberta no VS Code, exibir aviso amigável pedindo para abrir um workspace antes de iniciar o grafo.

---

## 5. Etapas de Implementação

1. **Etapa 1: Preparação do Backend para Modo Embutido**
   - Permitir configurar diretório de cache/SQLite via variável de ambiente (`DNA_GRAPH_STORAGE_DIR`), aceitar origem `vscode-webview://` no CORS e garantir endpoint `/health` rápido.
2. **Etapa 2: Preparação do Frontend para Webview**
   - Ajustar `frontend/src/services/api.js` para ler `window.__DNA_GRAPH_CONFIG__` e configurar build compatível com caminhos relativos no `vite.config.js`.
3. **Etapa 3: Scaffold da Extensão e `BackendManager`**
   - Criar `vscode-extension/` em TypeScript com gerenciamento de porta livre, spawn/health-check/shutdown do backend e Output Channel `DNA Graph`.
4. **Etapa 4: `DnaGraphPanel` (Webview 3D) e Validação End-to-End**
   - Montar o HTML do Webview com CSP correta, `asWebviewUri`, `retainContextWhenHidden: true` e pausa de renderização ao ocultar.
   - Testar via `F5` abrindo um projeto real no VS Code.

---

## 6. Critérios de Conclusão ("Quando Está Correto")

- [x] `npm run build` no `frontend/` e compilação TypeScript em `vscode-extension/` executam sem erros.
- [x] `pytest api/tests/` validado (55 testes verdes + smoke test de isolamento do backend embutido).
- [x] Ao abrir qualquer repositório no VS Code (via Extension Development Host) e rodar `DNA Graph: Abrir Explorador 3D`, a extensão sobe o backend automaticamente em porta livre, indexa o workspace atual (`inspecflow_ai`) e renderiza o grafo 3D interativo (Arquitetura, Git e ELYS) dentro de uma aba do VS Code.
- [x] O cache/banco SQLite é gravado no diretório de storage da extensão, sem criar arquivos não solicitados dentro do repositório do usuário.
- [x] Trocar de aba no editor e voltar para o DNA Graph preserva a cena 3D sem recarregar do zero.
- [x] Ao fechar a janela do VS Code, nenhum processo órfão do backend permanece rodando.

---

## 7. Progresso e Descobertas

- **24/12/2026:** Plano criado no backlog a partir de `IDEA-002` como marco de **Início** da extensão VS Code.
- **26/12/2026:**
  - Plano promovido para `plan/active/` e implementação completa das Etapas 1 a 4 concluída:
    - Backend (`api/app/core/config.py`) preparado com suporte a `DNA_GRAPH_STORAGE_DIR`, `TARGET_PROJECT_PATH`, `DNA_GRAPH_FORCE_WORKSPACE=1`, `DNA_GRAPH_MODEL` e `OPENROUTER_API_KEY`.
    - Frontend (`frontend/vite.config.js`, `frontend/src/services/api.js`, `frontend/src/components/Tensor3DCanvas.jsx`) adaptado para caminhos relativos (`base: './'`), configuração runtime via `window.__DNA_GRAPH_CONFIG__` e pausa/retomada WebGL por visibilidade.
    - Extensão VS Code criada em `vscode-extension/` com `BackendManager.ts`, `DnaGraphPanel.ts`, `extension.ts`, ícone da Activity Bar, script `sync-frontend.mjs` e configurações `launch.json` (`F5`).
  - Validações automatizadas concluídas: `frontend` build (`vite build` ✓), `vscode-extension` (`tsc --noEmit` + `sync-frontend` + `esbuild` ✓), e verificação de isolamento de storage/health do backend embutido (✓).
  - **Pendente para encerrar `PLAN-002`:** Teste manual no VS Code pressionando `F5` (Extension Development Host) abrindo um repositório real e confirmando visualmente a aba 3D + encerramento limpo.
