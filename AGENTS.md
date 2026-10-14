# AGENTS.md - Diretrizes e Registro de Evolução do Projeto

Este arquivo serve como guia de contexto, regras de desenvolvimento e registro contínuo de progresso para a IA e desenvolvedores no projeto **dna-graph**.

---

## 🎯 Contexto da Branch Atual: `fase003-nova-arquitetura`

* **Objetivo**: Explorar, projetar e implementar uma nova arquitetura para o GraphRAG Project Planner a partir da versão base (v1).
* **Ponto de Partida**: Commit `fea05ad` (*"iniciando projeto"*).
* **Data de Início**: 03/10/2026.

---

## 🛠️ Arquitetura de Referência (v1 Baseline)

### Backend (`/api`)
* **Tecnologias**: Python 3.10+, FastAPI, Pydantic, Uvicorn.
* **LLM Engine**: OpenRouter API (`google/gemini-3.1-flash-lite`).
* **Cache**: Arquivos JSON salvos no diretório `.cache/`.
* **Endpoints Chave**:
  * `GET /health`: Status da API e configuração do LLM.
  * `GET /databases`: Lista bases `.md` registradas.
  * `POST /databases/{id}/process`: Processa o escopo via LLM GraphRAG e gera o grafo JSON.
  * `GET /databases/{id}/graph`: Retorna o grafo estruturado.
  * `PUT /databases/{id}/nodes/{node_id}/status`: Atualiza status do nó (`pending`, `in_progress`, `completed`, `blocked`).

### Frontend (`/frontend`)
* **Tecnologias**: React 18, Vite, Cytoscape.js, Axios, Tailwind CSS.
* **Componentes Principais**:
  * `Sidebar.jsx`: Seleção de projetos/bases `.md`.
  * `Header.jsx`: Métricas de progresso (%) e contadores de status.
  * `GraphCanvas.jsx`: Visualizador interativo do grafo via Cytoscape.
  * `DetailsPanel.jsx`: Inspeção de nós, requisitos e alteração de status.

---

## 📋 Regras de Trabalho e Pair Programming

1. **Incrementalismo**: Todas as alterações arquiteturais devem ser feitas por partes, validadas passo a passo.
2. **Compatibilidade**: Garantir que alterações no backend reflitam com precisão nos schemas Pydantic e nos serviços frontend.
3. **Validação**: Executar testes / chamadas de verificação após cada módulo modificado.
4. **Documentação**: Manter este arquivo `AGENTS.md` atualizado com as decisões tomadas e os próximos passos alinhados.

---

## 📌 Log de Progresso e Roadmap

### Status Atual
- [x] **Restauração da v1**: Branch `fase003-nova-arquitetura` criada a partir de `fea05ad`.
- [x] **Auditoria e Verificação**: Backend FastAPI (`:8000`) e Frontend (`:5173`) validados e em execução.
- [x] **Criação do AGENTS.md**: Registro de controle inicial estabelecido.
- [x] **Vínculo Dinâmico com Projeto Real**: Removido o uso de diretórios estáticos ou exemplos legados. O sistema vincula dinamicamente qualquer repositório real de código via `TARGET_PROJECT_PATH` pela interface (`Sidebar.jsx`).
- [x] **Interface de Gerenciamento de Projetos (Frontend)**:
  - Adicionado formulário/campo no [Sidebar.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Sidebar.jsx) para informar e alterar o caminho do projeto real dinamicamente via `POST /databases/link`.
  - Adicionado botão de ação "Excluir do DNA Graph" (`Trash2`) para apagar o cache e remover a base do DNA Graph via `DELETE /databases/{id}`.

- [x] **Plano de Arquitetura Cognitiva & Estratégia Mestra**:
  - Plano de 3 Camadas de Memória em [`plan/arquitetura_cognitiva_plan.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/arquitetura_cognitiva_plan.md).
  - Análise Estratégica Cruzada em [`plan/analise_cruzada_estrategia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/analise_cruzada_estrategia.md).
  - Histórico de Commits & Git Heatmap em [`plan/receita_de_bolo_evolucao_git.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/receita_de_bolo_evolucao_git.md).
  - **Estratégia Mestra Definitiva (Alinhada com `ideia.md`)**: [`plan/estrategia_mestra_dna_graph.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/estrategia_mestra_dna_graph.md).
  - **Documentação de Construção do Grafo (AST + Git + GraphRAG + UI)**: [`plan/como_o_grafo_e_construido.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/como_o_grafo_e_construido.md).
  - **Observabilidade do Grafo na UI (Como a IA enxerga a renderização)**: [`plan/como_o_agente_enxerga_o_grafo.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/como_o_agente_enxerga_o_grafo.md).

- [x] **Fase 1: Mapeador Sintático (AST Engine) + Hashes SQLite + Grafo Mínimo + Overview Agent (Piloto)**
  - Implementado indexador estático determinístico ([`code_parser_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/code_parser_service.py)) e persistência em SQLite ([`sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py) -> `.cache/index.db`).
  - **Refatoração Universal & Auto-Discovery**: Substituída a whitelist hardcoded por descoberta dinâmica de arquivos via `git ls-files` (respeitando `.gitignore` nativamente em ms) com fallback recursivo e blacklist de binários/ruído.
  - **Suporte Multi-Linguagem Determinístico**: Adicionado analisador sintático completo para PHP (classes, interfaces, traits, métodos, rotas Laravel `Route::`), JavaScript/TypeScript (classes, arrow functions, rotas express) e fallback universal regex.
  - **Resultados Validados no InspecFlow AI**: Indexação saltou de 28 para **609 arquivos**, **348 classes**, **1.708 funções/métodos** e **243 rotas**, com **1.762 relações** registradas no SQLite.
  - Implementado agente piloto de Visão Geral ([`overview_agent.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/overview_agent.py)) gerando `.dna-graph/overview.md` com marcadores de rastreabilidade (`[Fato observável]`, `[Documentado]`, `[Inferência IA]`) e ingestão de `README.md`, `composer.json`, `routes_list.txt`.
  - Implementado o Grafo Mínimo no `RAGService.build_minimum_pilot_graph` e endpoints `POST /databases/scan-index`, `GET /databases/overview` e `GET /databases/node-evidence/{node_id}` com foco direto em símbolos e arquivos fonte.
  - **Isolamento Multi-Projeto & Consistência Atômica SQLite**:
    - Introduzido `project_id` estável e restrição composta `UNIQUE(project_id, relative_path)` em `files` e `UNIQUE(project_id, layer)` em `cognitive_memory`.
    - Atualização incremental atômica em `replace_file_analysis` (evita duplicação e garante integridade transacional de símbolos/relações).
    - Exclusão segura em `delete_removed_files(project_id, paths)` com guarda contra inventário vazio por falha de discovery.
    - Versionamento de extração (`parser_version = "v2.0.0"`) e estados de análise (`parsed`, `partial`, `unsupported`, `error`).
    - **Motor Semântico Universal & Resolução de Lacunas (v2.1.0)**:
      - Ontologia semântica universal: `class`, `function`, `route` (com filtro de qualidade), `table` (migrações/models) e `component` (UI/templates).
      - Relações semânticas universais: `import`, `inherits`, `handles` (rota -> controller), `relates_to` (ORM), `renders` (templates/JSX), `references` (chaves estrangeiras).
      - Suporte determinístico agnóstico a Python (FastAPI/Django/SQLAlchemy), PHP (Laravel/Symfony), JavaScript/TypeScript (React/Express), SQL e Templates (Blade/Jinja/HTML).
      - Resultados reais validados no `InspecFlow AI`: **609 arquivos**, **348 classes**, **1.455 funções**, **86 tabelas de banco**, **167 componentes de UI**, **241 rotas limpas** e **2.696 relações** registradas no SQLite.
      - Suite de testes automatizados expandida para 11 testes (100% aprovados) em [`api/tests/test_sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_sqlite_index_service.py).
- [x] **Fase 2: Motor de Evolução Git, Índice & Heatmap de Manutenção**
  - Implementado analisador de Git determinístico ([`git_analyzer_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/git_analyzer_service.py)):
    - Suporte nativo a repositórios raiz e monorepos/subpastas (`get_git_repo_info`).
    - Extração de histórico com delimitadores e `--numstat` (`extract_raw_git_log`), tratando renames (`old => new`).
    - Cálculo de métricas de calor: frequência, churn de linhas (+/-), peso de recência e classificação de risco (`critical`, `high`, `medium`, `low`).
    - Detecção de acoplamento temporal (`calculate_temporal_coupling`): pares de arquivos frequentemente comitados juntos.
    - Histórico granular por arquivo (`get_file_commits`) e por símbolo via pickaxe (`get_symbol_commits`).
  - Persistência e isolamento atômico no SQLite ([`sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py)):
    - Tabelas `git_commits`, `git_file_churn` e `git_co_commits` com restrições e índices por `project_id`.
    - Consultas otimizadas: `get_git_summary`, `get_all_hotspots`, `get_file_churn`, `get_temporal_coupling`, `get_project_commits`.
  - Integração Completa no Backend:
    - `POST /databases/scan-index` agora executa indexação AST e análise de evolução Git atomicamente.
    - Endpoints REST dedicados em [`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py): `GET /databases/git-summary`, `GET /databases/hotspots`, `GET /databases/temporal-coupling` e `GET /databases/commits`.
    - Grafo Mínimo ([`rag_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/rag_service.py)) enriquecido: módulo de Evolução Git, nós de Top Hotspots, arestas de acoplamento temporal (`comitado_junto`) e injeção de churn nos símbolos AST.
    - Injeção de evidências temporais e commits em `GET /databases/node-evidence/{node_id}`.
  - Visualização no Frontend (React + Cytoscape):
    - [DetailsPanel.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx): Card de Evolução Git & Top Hotspots na visão geral e Card de Calor de Manutenção no nó selecionado.
    - [GraphCanvas.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx): Nós de risco com contornos térmicos incandescentes e arestas de acoplamento temporal tracejadas roxas (`#c084fc`).
    - [NodeInspectionModal.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/NodeInspectionModal.jsx): Aba interativa de Histórico Git & Churn exibindo timeline de commits reais e arquivos acoplados.
  - Suite de Testes Automatizados:
    - 17 testes passando com 100% de sucesso em [`api/tests/test_git_analyzer_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_git_analyzer_service.py) e [`api/tests/test_sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_sqlite_index_service.py).
- [x] **Fase 2.1: Navegação Topológica Contínua & Eliminação de Caixas Artificiais**:
  - Especificação técnica em [`plan/fase02-evolucao.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/fase02-evolucao.md) e resultado alvo validado em [`fase02-resultado.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/fase02-resultado.md).
  - **Premissa Central Concluída:** Topologia de software real derivada deterministicamente do repositório, sem caixas conceituais artificiais ("Código & AST", "Evolução Git") ou taxonomias DDD impostas.
  - **Resolução de Relações no SQLite**:
    - Implementado `resolve_and_link_relations(project_id)` em [`sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py).
    - No InspecFlow AI real: **1.076 relações internas resolvidas** (`target_file_id`), **994 bibliotecas externas detectadas** (`is_external = 1`) e 626 não resolvidas identificadas.
  - **Motor Topológico Determinístico ([`topology_engine_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/topology_engine_service.py))**:
    - Agrupamento estrutural por diretórios/camadas reais (`comp:app/Http/Controllers`, `comp:app/Services`, `comp:app/Models`, etc.).
    - Algoritmo de **Edge Lifting** preservando 100% das relações externas como arestas pontes (`is_bridge: true`) e removendo arestas macro obsoletas.
    - Algoritmo de **Recolhimento Topológico** reversível e sem criação de nós órfãos.
    - Algoritmo de **Blast Radius (BFS Direcionado)**: cálculo de impacto com profundidade configurável (`upstream`, `downstream`, `both`) tanto para arquivos individuais quanto para componentes inteiros.
  - **Endpoints REST Dedicados em [`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py)**:
    - `GET /databases/{id}/topology/macro`
    - `POST /databases/{id}/topology/expand`
    - `POST /databases/{id}/topology/collapse`
    - `GET /databases/{id}/topology/impact`
    - Refatoração de `RAGService.process_database` e `build_minimum_pilot_graph` para alimentar o fluxo de topologia real.
  - **Interface Interativa Cytoscape + React**:
    - [GraphCanvas.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx): Nós estruturais reais, duplo-clique para expandir/recolher nós, arestas pontes estilizadas e controle de layout sem travamento de tela.
    - [DetailsPanel.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx): Ações de expansão progressiva, recolhimento, investigação de impacto (Blast Radius) e restauração da topologia macro.
    - [App.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/App.jsx) e [api.js](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/services/api.js): Conexão fluida de todos os eventos topológicos no mesmo canvas.
  - **Resolução de Roteamento Dinâmico & 404s (Fix Crítico)**:
    - Adicionado suporte a caminhos com barras nos endpoints do FastAPI via `{node_id:path}` em [`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py).
    - Implementada resolução dinâmica sob demanda de nós e dependências de arquivos expandidos (`file:...`) e componentes (`comp:...`) diretamente do SQLite.
    - Persistência e restauração automática do projeto vinculado em `.cache/target_project.txt` em [`config.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/core/config.py), evitando perda de contexto em hot-reloads do Uvicorn.
    - Fallback resiliente no endpoint de evidências (`/node-evidence`) e leitura de arquivos/commits (`/file-content`, `/commits`).
  - **Navegação com Foco de Escopo & Duplo-Clique Fluido (Drill-Down)**:
    - **Navegação Direta por Duplo-Clique**: Eliminado botão intermediário no painel lateral. O usuário clica para selecionar e dá duplo-clique no próprio nó do canvas para avançar na topologia (comportamento nativo Cytoscape + timer de 500ms).
    - **Nós Circulares ("Grafo Mesmo", Sem Retângulos)**: Todos os diretórios e subdiretórios renderizam como nós circulares elípticos (`shape: 'ellipse'`) com contorno brilhante ciano (`#38bdf8`), mantendo a estética uniforme de grafo sem caixas retangulares.
    - **Avanço Topológico Recursivo**: Duplo-clique em um nó de diretório (ex: `views` ou `varieties`) desce um nível na topologia, ocultando os grafos externos e exibindo exclusivamente os nós daquele escopo.
    - **Avanço por Impacto em Arquivos**: Duplo-clique em um nó de arquivo avança projetando seu raio de impacto (Blast Radius).
    - **Barra de Níveis (Breadcrumbs)**: Mantido o menu persistente no topo (`🏠 Topologia Macro > 📁 resources > 📁 views > 📁 varieties`) com botão `[ ← Voltar ]` e navegação rápida entre níveis.
  - **Suite de Testes Automatizados**:
    - **22 testes passando com 100% de sucesso** em [`test_topology_engine.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_topology_engine.py), [`test_git_analyzer_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_git_analyzer_service.py) e [`test_sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_sqlite_index_service.py).
- [x] **Fase 2.2: Subgrafos Históricos do Git Conectados à Topologia**:
  - Especificação detalhada em [`fase02-sugestao.txt`](file:///c:/Users/leona/ws-antigravity/dna-graph/fase02-sugestao.txt) e Plano Executivo em [`plan/plano_execucao_fase02_git_topologia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/plano_execucao_fase02_git_topologia.md).
  - **Tabela Relacional Atômica no SQLite**: Criada `git_commit_files` em [`sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py) com restrição `UNIQUE(project_id, commit_hash, relative_path)` e índices de busca instantânea. No `InspecFlow AI`: **1.365 vínculos de commit-arquivo indexados**.
  - **Consultas Otimizadas e Deduplicação de Nós**:
    - `get_commits_for_files(project_id, file_paths)`: commits que tocam múltiplos arquivos visíveis (ex: `9210747d` que alterou Controller, Service e Views) geram exatamente **1 nó de commit deduplicado** conectado por arestas `modifica` com labels de churn `+X / -Y`.
    - `get_commit_diff(project_path, commit_hash, relative_path)`: extração determinística de patches unificados via Git.
  - **Endpoints REST no Backend FastAPI ([`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py))**:
    - `POST /databases/{id}/git/subgraph`: retorno ágil de commits e arestas de co-commits.
    - `GET /databases/{id}/git/commit-diff`: patch unificado com metadados do autor e data.
    - Suporte a `node-evidence/commit:...` e `nodes/commit:...` evitando erros 404 ao inspecionar nós de commit.
  - **Frontend React + Cytoscape ([`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx))**:
    - **Barra Flutuante de Camadas**: `[ 🏢 Topologia ]`, `[ 🔥 Calor Churn ]`, `[ 🌿 Commits ]`, `[ ⚡ Co-commits ]`.
    - **Injeção Não-Destrutiva**: Nós de commit orbitais (`shape: 'ellipse'`, tamanho 44, fundo violeta `#2e1065`, contorno `#a855f7`) posicionados em torno dos arquivos modificados sem disparar re-layout global ou mover os arquivos de lugar.
    - **Recolhimento Atômico**: Desligar a camada de commits ou co-commits remove os nós históricos preservando a topologia e posições intactas.
  - **Painel de Detalhes & Modal de Diff ([`DetailsPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx) e [`NodeInspectionModal.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/NodeInspectionModal.jsx))**:
    - Card de Commit com autor, data, mensagem, arquivos tocados e botão "Visualizar Diff".
    - Visualizador de Diff com realce de sintaxe colorido (verde `+`, vermelho `-`, ciano `@@`, roxo cabeçalho git).
  - **Suite de Testes Automatizados**: **24 testes passando com 100% de sucesso** em `test_git_analyzer_service.py`, `test_sqlite_index_service.py` e `test_topology_engine.py`.
- [x] **Fase 2.3: Navegação por Duplo-Clique em Subgrafos de Commits (Drill-Down Completo)**:
  - **Comportamento Idêntico aos Grafos de Diretórios**: O usuário clica para selecionar o commit (abre detalhes) e dá duplo-clique diretamente no nó de commit (ou clica no botão "Focar Subgrafo do Commit" no painel) para entrar no subgrafo isolado daquele commit.
  - **Subgrafo Exclusivo do Commit**:
    - Centraliza o nó de commit (`type: "commit"`, `isCommit: 1`, fundo `#2e1065`, contorno `#a855f7`, 100% circular `shape: 'ellipse'`).
    - Exibe todos os arquivos modificados por aquele commit como nós circulares com métricas de churn.
    - Conecta o nó de commit aos arquivos via arestas `modifica` com labels do churn real (`+X / -Y`).
    - Resolve e exibe as relações internas de código AST existentes entre os arquivos modificados (ex: rotas -> controllers -> services).
  - **Barra de Níveis (Breadcrumbs) Polimórfica**:
    - Preserva o histórico de navegação anterior (ex: `🏠 Topologia Macro > 📁 resources > 📁 views > 🌿 Commit 9210747d`).
    - Botão `[ ← Voltar ]` e cliques em níveis anteriores retornam perfeitamente para o escopo precedente.
  - **Suite de Testes Automatizados Expandida**: **25 testes passando com 100% de sucesso** em `test_topology_engine.py` (incluindo teste específico de drill-down de commit), `test_git_analyzer_service.py` e `test_sqlite_index_service.py`.
- [ ] **Fase 3: Agentes Cognitivos & Memória Declarativa (.dna-graph/ Obsidian)**
  - Implementar agentes LLM incrementais para sintetizar notas `.md` fragmentadas com `frontmatter`, `[[wikilinks]]` e contexto de alteração/risco na pasta `.dna-graph/` do projeto.
- [ ] **Fase 4: Leitor de Grafo Cognitivo no Backend (Fusão & Métricas de Calor)**
  - Fazer o merge incremental dos deltas salvos em `.dna-graph/` e das métricas Git para o modelo `GraphResponse` (Nodes, Edges e Heatmaps).
- [ ] **Fase 5: Interface Interativa, Mapa de Calor & Inspeção de Commits (Frontend React + Cytoscape)**
  - Ajustar Cytoscape.js para visualização por gradiente de calor (Hotspots), inspeção de commits do Git por nó e simulação de impacto.
