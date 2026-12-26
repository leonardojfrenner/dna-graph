# DNA Graph como Extensão para VS Code

**ID da Iniciativa:** `IDEA-002`  
**Data:** 24 de Dezembro de 2026  
**Status:** Desmembrada em Backlog (`PLAN-002` → `PLAN-003` → `PLAN-004`)  
**Localização:** `plan/ideas/002-extensao-vscode-dna-graph.md`  
**Referências:**
- Arquitetura de Documentação: [`docs/architecture/documentation-architecture.md`](../../docs/architecture/documentation-architecture.md)
- Diretrizes do Agente: [`AGENTS.md`](../../AGENTS.md)
- **Planos Derivados no Backlog:**
  - Início: [`plan/backlog/002-vscode-extensao-fundacao-webview.md`](../backlog/002-vscode-extensao-fundacao-webview.md) (`PLAN-002`)
  - Meio: [`plan/backlog/003-vscode-integracao-bidirecional-elys.md`](../backlog/003-vscode-integracao-bidirecional-elys.md) (`PLAN-003`)
  - Fim: [`plan/backlog/004-vscode-empacotamento-distribuicao-vsix.md`](../backlog/004-vscode-empacotamento-distribuicao-vsix.md) (`PLAN-004`)

---

## 1. Visão Geral

Transformar o **DNA Graph** em uma **extensão distribuível para o Visual Studio Code** (via `.vsix` / VS Code Marketplace), permitindo que qualquer desenvolvedor instale a ferramenta e visualize, diretamente em uma aba interna do editor, a topologia espacial 3D ($\mathcal{T}(r, l, \tau) \mapsto (X, Y, Z)$), a evolução temporal do Git e o diálogo cognitivo com a **ELYS** sobre o projeto atualmente aberto no workspace.

---

## 2. Motivação e Ganho de Produto

Na arquitetura web atual, o usuário precisa subir o backend/frontend separadamente, apontar manualmente o caminho do repositório e alternar janelas entre o editor e o navegador.

Levar o DNA Graph para dentro do VS Code traz três ganhos estruturais:

1. **Zero atrito de contexto:** A extensão detecta automaticamente o workspace aberto (`vscode.workspace.workspaceFolders`) e inicia a análise sem configuração manual de caminhos.
2. **Sincronização bidirecional (impossível na web pura):**
   - **Grafo → Código (*Jump to Code*):** Clicar em um arquivo ou símbolo atômico no espaço 3D abre instantaneamente o arquivo real no editor na linha exata (`vscode.workspace.openTextDocument`).
   - **Código → Grafo:** O arquivo ativo no editor pode destacar e centralizar o nó correspondente no grafo 3D.
   - **ELYS integrada à IDE:** Possibilidade de consumir chaves armazenadas com segurança em `vscode.secrets` ou até aproveitar a **Language Model API nativa do VS Code (`vscode.lm`)**, reduzindo fricção de configuração de API keys.
3. **Distribuição universal:** Instalação em 1 clique por qualquer desenvolvedor.

---

## 3. Viabilidade Técnica e Arquitetura de Alto Nível

O VS Code roda sobre **Electron (Chromium)**, o que garante suporte nativo a **WebGL, Three.js e React** dentro da `Webview API`. O frontend atual (`Tensor3DCanvas.jsx`, `ElysFloatingCard.jsx`, etc.) é quase integralmente reaproveitável.

```text
┌────────────────────────────────────────────────────────────────┐
│                          VS Code                               │
│  ┌──────────────────────┐      ┌────────────────────────────┐  │
│  │  Editor de Código    │◄────►│  Extension Host (TS/Node)  │  │
│  │  (Workspace aberto)  │      │  • WebviewPanel            │  │
│  └──────────────────────┘      │  • Jump to Code / Sync     │  │
│                                │  • SecretStorage / storage │  │
│                                └─────────────┬──────────────┘  │
│                                              │ postMessage     │
│                                              ▼                 │
│                                ┌────────────────────────────┐  │
│                                │  Webview (React + 3D WebGL)│  │
│                                │  • Tensor3DCanvas + ELYS   │  │
│                                └─────────────┬──────────────┘  │
└──────────────────────────────────────────────┼─────────────────┘
                                               │ HTTP / RPC local
                                               ▼
                                 ┌────────────────────────────┐
                                 │  Motor de Análise DNA Graph│
                                 │  (AST + Git + SQLite + LLM)│
                                 └────────────────────────────┘
```

---

## 4. Opções Arquiteturais para o Motor de Análise (Backend)

O principal ponto de decisão para distribuição a terceiros é como empacotar o motor hoje escrito em Python/FastAPI (`api/`):

| Opção | Estratégia | Prós | Contras |
|---|---|---|---|
| **A. Ponte Local (MVP)** | Extensão inicia e gerencia o backend FastAPI atual em uma porta local dinâmica. | Reaproveita **100% do backend atual**; protótipo funcional em poucos dias. | Para terceiros, exige ambiente Python ou evolução posterior para binário. |
| **B. Sidecar Binário** | Empacotar o backend Python atual em executável autocontido (PyInstaller/Nuitka) por SO. | Sem reescrita dos serviços Python; usuário não precisa instalar Python. | Tamanho maior do pacote (~50–80 MB) e pipeline de build multi-SO (Windows/macOS/Linux). |
| **C. Motor Nativo em TypeScript** | Portar AST (`web-tree-sitter` WASM), Git (VS Code Git API / `simple-git`) e índice local para o Extension Host (Node.js). | Extensão leve (~5–15 MB), 100% autocontida, zero processo externo, ideal para Marketplace. | Esforço de portar os 5 serviços principais de Python para TypeScript. |

---

## 5. Estratégia Recomendada em 2 Tempos

1. **Tempo 1 — Validação Real no VS Code (Opção A):**
   - Criar pasta `vscode-extension/` no repositório com shell TypeScript mínimo.
   - Carregar o build do frontend Vite dentro de um `WebviewPanel` (`retainContextWhenHidden: true`).
   - Implementar a ponte `vscode.postMessage` para abrir arquivos na linha certa (*Jump to Code*) e detectar o workspace automaticamente.
   - Armazenar o índice SQLite em `context.storageUri` para não poluir o repositório do usuário.
2. **Tempo 2 — Empacotamento para Qualquer Usuário (Opção B ou C):**
   - Após validar a ergonomia e o fluxo de uso diário dentro do VS Code, decidir entre empacotar o backend Python como sidecar binário (mais rápido para publicar) ou migrar o motor para TypeScript nativo (mais leve e portável).

---

## 6. Cuidados Técnicos a Considerar no Planejamento Futuro

- **Ciclo de vida e GPU no Webview:** Usar `retainContextWhenHidden: true` para não reconstruir a cena 3D ao alternar abas, mas pausar o loop de renderização/animação enquanto `panel.visible === false` para economizar GPU/bateria.
- **Content Security Policy (CSP) e Assets:** Ajustar o build do Vite (`base: './'` ou URIs convertidas via `webview.asWebviewUri`) para carregar bundles e fontes dentro do sandbox do Webview.
- **Credenciais e Privacidade:** Guardar chaves de LLM exclusivamente em `context.secrets` (`vscode.SecretStorage`), nunca em arquivos `.txt` ou `.env` do workspace, e avaliar integração com `vscode.lm`.
- **Isolamento de Cache:** Persistir `index.db` no diretório de armazenamento da extensão (`context.storageUri`), evitando criar pastas `.cache/` ou `.dna-graph/` dentro dos projetos dos usuários sem consentimento.
- **Separação de Modo Web vs. Extensão:** Manter uma camada de adaptação fina em `frontend/src/services/` para que o mesmo frontend possa rodar tanto no navegador (desenvolvimento) quanto no Webview do VS Code.

---

## 7. Questões em Aberto (Antes de Promover para `plan/backlog/`)

- [ ] A primeira entrega da extensão será voltada para uso local/interno (Opção A) ou já mirando distribuição `.vsix` sem dependência de Python?
- [ ] A visualização principal abrirá como aba de editor (`WebviewPanel` em tela ampla) acompanhada de um ícone na *Activity Bar* para ações rápidas (ex.: listar Hotspots e abrir o grafo 3D)?
- [ ] Quais comandos iniciais da Command Palette farão parte do MVP (ex.: `DNA Graph: Abrir Explorador 3D`, `DNA Graph: Reindexar Workspace`, `DNA Graph: Perguntar à ELYS sobre o arquivo atual`)?
- [ ] A ELYS no VS Code usará OpenRouter via `SecretStorage`, `vscode.lm` (modelos já disponíveis no editor), ou ambos com seleção nas configurações?
