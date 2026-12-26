# Plano de Execução: Extensão VS Code — Integração Bidirecional, Activity Bar e ELYS Nativa (Meio)

**ID do Plano:** `PLAN-003`  
**Status:** Backlog  
**Criado em:** 24 de Dezembro de 2026  
**Localização:** `plan/backlog/003-vscode-integracao-bidirecional-elys.md`  
**Dependência:** [`plan/backlog/002-vscode-extensao-fundacao-webview.md`](002-vscode-extensao-fundacao-webview.md)  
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
  - Contrato compartilhado para comandos: `openFileAtLine`, `focusNodeInGraph`, `askElysAboutFile`, `reindexRequested`, `visibilityChanged`.
- [ ] **Grafo → Código (*Jump to Code*):**
  - Ação no nó/símbolo atômico (duplo clique ou botão "Abrir no Editor" no card de detalhes) abre o arquivo real do workspace com `vscode.workspace.openTextDocument` + `vscode.window.showTextDocument`, posicionando o cursor e destacando o intervalo `line_start..line_end`.
- [ ] **Código → Grafo (Sincronização de Foco):**
  - Listener opcional (`dnaGraph.syncActiveEditor`, configurável) em `vscode.window.onDidChangeActiveTextEditor` que destaca/centraliza o nó correspondente no 3D quando o desenvolvedor muda de arquivo.
  - Menu de contexto do editor (botão direito no código ou no Explorer):
    - `DNA Graph: Mostrar este arquivo no 3D`
    - `DNA Graph: Perguntar à ELYS sobre este arquivo`
- [ ] **Sidebar na Activity Bar (`TreeDataProvider`):**
  - Visão compacta no painel esquerdo do VS Code com:
    - Ações rápidas: *Abrir Explorador 3D*, *Reindexar Workspace*, *Configurar Chave da ELYS*.
    - Lista de **Top Hotspots de Manutenção** (consumindo o índice Git do projeto): clicar em um hotspot abre o arquivo ou foca o nó no 3D.
- [ ] **ELYS Nativa, Segura e Configurável:**
  - Comando `DNA Graph: Configurar Chave API (ELYS)` salvando a chave exclusivamente em `context.secrets` (`vscode.SecretStorage`) — zero arquivo `.txt` solto.
  - Configurações em `contributes.configuration` (`dnaGraph.llmProvider`, `dnaGraph.llmModel`, `dnaGraph.syncActiveEditor`).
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
2. **Abertura Inteligente de Colunas:**
   - Ao executar *Jump to Code* a partir do Webview 3D, abrir o código em `vscode.ViewColumn.Beside` (ou na coluna do editor já aberta) para que o desenvolvedor veja o grafo e o código lado a lado sem perder a cena 3D.
3. **Injeção Segura da API Key:**
   - O Extension Host lê a chave do `SecretStorage` e a envia ao backend local apenas em memória (via variável de ambiente do processo filho ou header autenticado por token de sessão efêmero gerado pela extensão).

---

## 5. Etapas de Implementação

1. **Etapa 1: Protocolo `vscodeBridge` e *Jump to Code***
   - Criar `vscodeBridge.js` no frontend e handlers no `DnaGraphPanel.ts`.
   - Conectar duplo clique / botão de inspeção de nó e símbolo atômico à abertura na linha exata do editor.
2. **Etapa 2: Sincronização Editor → Grafo e Menus de Contexto**
   - Registrar itens no menu de contexto do editor/Explorer e listener opcional de arquivo ativo.
3. **Etapa 3: TreeView na Activity Bar (Ações + Hotspots)**
   - Implementar `DnaGraphSidebarProvider` listando ações rápidas e Top Hotspots clicáveis.
4. **Etapa 4: `SecretStorage`, Settings e Watcher Incremental**
   - Implementar configuração segura da chave da ELYS, settings da extensão e reindexação incremental ao salvar arquivos.

---

## 6. Critérios de Conclusão ("Quando Está Correto")

- [ ] Clicar em um nó de arquivo ou função/classe no 3D abre o arquivo correto no VS Code exatamente na linha do símbolo, sem fechar a aba do grafo 3D.
- [ ] Clicar com botão direito em um arquivo no editor e escolher *"Mostrar este arquivo no 3D"* foca o nó correspondente no grafo.
- [ ] A barra lateral do DNA Graph na *Activity Bar* exibe os Top Hotspots do repositório aberto e permite navegar até eles em 1 clique.
- [ ] A ELYS funciona usando credencial salva no `SecretStorage` do VS Code (sem depender de `api-key.txt` no disco).
- [ ] Salvar uma edição em um arquivo do workspace atualiza o índice incrementalmente sem travar o editor.
- [ ] O modo web (`npm run dev`) continua funcionando normalmente sem erros quando `acquireVsCodeApi` não existe.

---

## 7. Progresso e Descobertas

- **24/12/2026:** Plano criado no backlog a partir de `IDEA-002` como marco de **Meio** da extensão VS Code.
