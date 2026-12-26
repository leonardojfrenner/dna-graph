# Plano de Execução: Extensão VS Code — Integração Bidirecional, Activity Bar e ELYS Nativa (Meio)

**ID do Plano:** `PLAN-003`  
**Status:** Concluído  
**Criado em:** 24 de Dezembro de 2026  
**Concluído em:** 26 de Dezembro de 2026  
**Localização:** `plan/completed/003-vscode-integracao-bidirecional-elys.md`  
**Dependência:** [`plan/completed/002-vscode-extensao-fundacao-webview.md`](../completed/002-vscode-extensao-fundacao-webview.md) *(Concluída)*  
**Referências:**
- Ideia de Origem: [`plan/ideas/002-extensao-vscode-dna-graph.md`](../ideas/002-extensao-vscode-dna-graph.md)
- Próxima Etapa (Fim): [`plan/backlog/004-vscode-empacotamento-distribuicao-vsix.md`](004-vscode-empacotamento-distribuicao-vsix.md)
- Diretrizes do Agente: [`AGENTS.md`](../../AGENTS.md)

---

## 1. Contexto

Com a fundação concluída (`PLAN-002`), o DNA Graph já abre dentro de uma aba do VS Code. Porém, para que a experiência seja genuinamente superior à versão web, o grafo precisa **conversar com o editor em tempo real** (abrir código na linha exata, acompanhar o arquivo ativo, oferecer atalhos na barra lateral) e gerenciar as credenciais da **ELYS** de forma nativa e segura dentro do VS Code.

---

## 2. Objetivo

Implementar a ponte bidirecional entre o **Webview 3D** e o **Editor do VS Code**, adicionar uma visão lateral enxuta na *Activity Bar* (acesso rápido + Top Hotspots) e integrar a **ELYS** com armazenamento seguro de credenciais (`SecretStorage`) e configurações nativas do VS Code.

---

## 3. Escopo

### Dentro do Escopo (Meio — Fase 2 da Extensão)
- [ ] **Protocolo Tipado de Mensageria (`Webview ↔ Extension Host`):**
  - Contrato compartilhado para comandos:
    - Webview → Extension: `openFileAtLine`, `requestFollowModeToggle`, `reindexRequested`, `webviewReady`.
    - Extension → Webview: `teleportToFile` (`relativePath`, `mode: 'focus' | 'micro'`), `askElysAboutFile`, `followModeChanged`, `visibilityChanged`.
- [ ] **Código → Grafo (Teletransporte Automático / *Follow Mode*):**
  - Pensado para uso em **Split View** (código em uma coluna, DNA Graph 3D na outra): ao clicar ou abrir qualquer arquivo no VS Code (ex.: um Controller, Service ou página web), o grafo 3D **teletransporta a câmera automaticamente** para o nó correspondente sem o usuário precisar procurar o caminho.
  - **Debounce curto (~250 ms)** no listener `vscode.window.onDidChangeActiveTextEditor` para evitar saltos de câmera durante trocas rápidas de aba (`Ctrl+Tab`).
  - **Toggle *"Seguir Editor"* (*Follow Mode* ON/OFF)** no topo da interface 3D (sincronizado com a configuração `dnaGraph.syncActiveEditor`) para congelar a câmera quando o usuário quiser inspecionar outra região livremente.
  - **2 Modos de Teletransporte** (configurável via `dnaGraph.followBehavior` ou alternável na UI):
    1. **Focar no Território (padrão):** Voa a câmera 3D até o arquivo no prisma territorial, seleciona o nó, acende conexões upstream/downstream e atualiza contexto/ELYS.
    2. **Entrar no Código (Micro):** Além de localizar o arquivo, já mergulha automaticamente no escopo **Micro** exibindo classes, métodos, funções e rotas internas daquele arquivo.
  - **Resiliência:** Se o arquivo ativo no editor estiver fora do workspace ou ignorado pelo índice (ex.: `.env`, `node_modules`, arquivo temporário), o grafo mantém a câmera atual sem erro.
  - **Menu de contexto do editor e Explorer (botão direito):**
    - `DNA Graph: Mostrar este arquivo no 3D` (teletransporte sob demanda mesmo com *Follow Mode* desligado)
    - `DNA Graph: Mergulhar neste arquivo (Micro 3D)`
    - `DNA Graph: Perguntar à ELYS sobre este arquivo`
- [ ] **Grafo → Código (*Jump to Code*):**
  - Ação no nó/símbolo atômico (duplo clique ou botão "Abrir no Editor" no card de detalhes) abre o arquivo real do workspace com `vscode.workspace.openTextDocument` + `vscode.window.showTextDocument`, posicionando o cursor e destacando o intervalo `line_start..line_end` em `ViewColumn.Beside` (ou coluna de código já aberta) sem fechar o grafo 3D.
- [ ] **Sidebar na Activity Bar (`TreeDataProvider`):**
  - Visão compacta no painel esquerdo do VS Code com:
    - Ações rápidas: *Abrir Explorador 3D*, *Reindexar Workspace*, *Configurar Chave da ELYS*.
    - Lista de **Top Hotspots de Manutenção** (consumindo o índice Git do projeto): clicar em um hotspot abre o arquivo ou teletransporta o 3D até ele.
- [ ] **ELYS Nativa, Segura e Configurável:**
  - Comando `DNA Graph: Configurar Chave API (ELYS)` salvando a chave exclusivamente em `context.secrets` (`vscode.SecretStorage`) — zero arquivo `.txt` solto.
  - Configurações em `contributes.configuration` (`dnaGraph.llmProvider`, `dnaGraph.llmModel`, `dnaGraph.syncActiveEditor`, `dnaGraph.followBehavior`).
  - Investigação e suporte opcional ao provedor nativo **`vscode.lm`** (Language Model API do VS Code) quando disponível no editor do usuário.
- [ ] **Atualização Incremental ao Salvar Arquivos:**
  - Watcher leve (`onDidSaveTextDocument`) notificando o backend para reindexar apenas o arquivo alterado (aproveitando o fluxo incremental existente), mantendo o grafo sincronizado com o código em edição.

### Fora do Escopo
- Empacotamento autocontido (binário sidecar / `.vsix` distribuível sem Python) (`PLAN-004`).
- CodeLens ou decorações inline complexas dentro de cada linha de código (pode vir como melhoria futura pós-v1).

---

## 4. Abordagem Técnica

1. **Ponte Limpa no Frontend (`frontend/src/services/vscodeBridge.js`):**
   - Encapsular `acquireVsCodeApi()` em um módulo seguro que se comporta como *no-op* quando rodando fora do VS Code (modo web preservado).
2. **Normalização de Caminhos para Teletransporte (Windows/POSIX):**
   - No Extension Host, calcular `vscode.workspace.asRelativePath(editor.document.uri, false)` e normalizar separadores (`\` → `/`) para casar determinísticamente com os IDs `file:<relative_path>` ou atributo `file_path` dos nós no grafo 3D.
   - Caso o grafo esteja em escopo Macro (agrupado por pastas/componentes) e o usuário abra um arquivo específico, localizar automaticamente o componente pai ou fazer drill-down suave até o nó do arquivo (e opcionalmente Micro se `followBehavior === 'micro'`).
3. **Abertura Inteligente de Colunas (*Jump to Code*):**
   - Ao executar *Jump to Code* a partir do Webview 3D, abrir o código em `vscode.ViewColumn.Beside` (ou na coluna do editor já aberta) para que o desenvolvedor veja o grafo e o código lado a lado sem perder a cena 3D.
4. **Injeção Segura da API Key:**
   - O Extension Host lê a chave do `SecretStorage` e a envia ao backend local apenas em memória (via variável de ambiente do processo filho ou header autenticado por token de sessão efêmero gerado pela extensão).

---

## 5. Etapas de Implementação

1. **Etapa 1: Protocolo `vscodeBridge`, *Follow Mode* (Teletransporte Editor → 3D) e *Jump to Code***
   - Criar `vscodeBridge.js` no frontend e handlers bidirecionais no `DnaGraphPanel.ts`.
   - Implementar listener `onDidChangeActiveTextEditor` com debounce (250 ms), normalização de caminhos, toggle *"Seguir Editor"* e os dois modos de teletransporte (*Focar no Território* e *Entrar no Código / Micro*).
   - Conectar duplo clique / botão de inspeção de nó e símbolo atômico à abertura na linha exata do editor (`ViewColumn.Beside`).
2. **Etapa 2: Menus de Contexto no Editor e Explorer**
   - Registrar itens no menu de contexto (*Mostrar este arquivo no 3D*, *Mergulhar neste arquivo (Micro 3D)* e *Perguntar à ELYS sobre este arquivo*).
3. **Etapa 3: TreeView na Activity Bar (Ações + Hotspots)**
   - Implementar `DnaGraphSidebarProvider` listando ações rápidas e Top Hotspots clicáveis.
4. **Etapa 4: `SecretStorage`, Settings e Watcher Incremental**
   - Implementar configuração segura da chave da ELYS, settings da extensão e reindexação incremental ao salvar arquivos.

---

## 6. Critérios de Conclusão ("Quando Está Correto")

- [ ] **Teletransporte Editor → 3D:** Com o código e o DNA Graph abertos lado a lado e *Follow Mode* ativo, clicar em um Controller, Service ou página web no VS Code voa a câmera 3D automaticamente até o nó correspondente (ou mergulha no Micro quando selecionado), sem precisar digitar nada na busca.
- [ ] **Debounce & Controle:** Alternar rapidamente entre abas não trava nem gera saltos bruscos de câmera; desligar o toggle *"Seguir Editor"* congela o teletransporte automático imediatamente.
- [ ] **Jump to Code (3D → Editor):** Clicar em um nó de arquivo ou função/classe no 3D abre o arquivo correto no VS Code exatamente na linha do símbolo, sem fechar a aba do grafo 3D.
- [ ] **Menu de Contexto:** Clicar com botão direito em um arquivo no editor e escolher *"Mostrar este arquivo no 3D"* teletransporta até o nó mesmo com *Follow Mode* desligado.
- [ ] **Activity Bar:** A barra lateral do DNA Graph exibe os Top Hotspots do repositório aberto e permite navegar até eles em 1 clique.
- [ ] **ELYS Segura & Watcher:** A ELYS funciona usando credencial salva no `SecretStorage` do VS Code (sem depender de `api-key.txt`), e salvar um arquivo atualiza o índice incrementalmente sem travar o editor.
- [ ] **Compatibilidade Web:** O modo web (`npm run dev`) continua funcionando normalmente sem erros quando `acquireVsCodeApi` não existe.

---

## 7. Progresso e Descobertas

- **24/12/2026:** Plano criado no backlog a partir de `IDEA-002` como marco de **Meio** da extensão VS Code.
- **26/12/2026:**
  - Plano refinado com a especificação completa de **Teletransporte Automático (*Follow Mode* Editor → 3D)** em Split View, debounce de 250 ms, toggle ON/OFF e os dois modos de chegada (*Focar no Território* e *Entrar no Código / Micro*).
  - Implementação completa das Etapas 1 a 4 concluída:
    - `frontend/src/services/vscodeBridge.js`: ponte segura (no-op na web) para `openFileAtLine`, `webviewReady`, `followModePreferenceChanged` e extração de caminho/linha de nós.
    - `frontend/src/components/Header.jsx`: toggle discreto **Seguir** + seletor **Foco / Micro** visíveis exclusivamente dentro do VS Code Webview.
    - `frontend/src/components/Tensor3DCanvas.jsx` e `frontend/src/App.jsx`: voo suave da câmera (`teleportRequest`), drill-down automático para componente pai ou Micro ao receber `teleportToFile`, *Jump to Code* ao inspecionar código, e abertura da ELYS via `askElysAboutFile`.
    - `vscode-extension/src/views/DnaGraphSidebarProvider.ts`: TreeView na Activity Bar com Ações Rápidas e **Top Hotspots Git** clicáveis.
    - `vscode-extension/src/extension.ts`, `DnaGraphPanel.ts`, `BackendManager.ts` e `package.json`: *Follow Mode* com debounce de 250 ms, menus de contexto no editor/Explorer, `SecretStorage` (`dnaGraph.configureApiKey` / `clearApiKey`) e watcher incremental ao salvar (`onDidSaveTextDocument`).
- **26/12/2026 (Concluído):**
  - Substituída a TreeView lateral de hotspots (que gerava clique extra e duplicava a aba Git) por **launcher 1-clique na Activity Bar** (abre direto o 3D e devolve a lateral ao Explorer de arquivos) + **botão discreto na Status Bar** + **engrenagem `⚙️` minimalista** no topo direito do DNA Graph com Chave API (`SecretStorage`), Reindexar, Logs e Preferências do VS Code.
  - Corrigido `ignoreFocusOut: false` no `showInputBox` da Chave API para fechar ao clicar fora ou pressionar `Esc`.
  - Plano validado e movido para `plan/completed/`.
