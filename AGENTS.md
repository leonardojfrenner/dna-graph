# AGENTS.md - Diretrizes e Registro de Evolução do Projeto

Este arquivo serve como guia de contexto, regras de desenvolvimento e registro contínuo de progresso para a IA e desenvolvedores no projeto **dna-graph**.

---

## 🎯 Contexto da Branch Atual: `fase04-motor-tensorial`

* **Objetivo**: Projetar e implementar o **Motor de Busca Tensorial & Fluxo Profundo de Dados** do DNA Graph (camada quântica: variáveis, parâmetros, instâncias e DTOs fluindo através de classes e funções).
* **Ponto de Partida**: Branch `fase003-nova-arquitetura` (Commit `f43192d`).
* **Especificação Arquitetural**: [`plan/motor_tensorial_dados_busca.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/motor_tensorial_dados_busca.md).
* **Data de Início**: 22/10/2026.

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
  - **Topologia Espacial 3D & Tensores de Código (Territórios + Pontes Orbitais)**: [`plan/topologia_espacial_3d_tensores.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/topologia_espacial_3d_tensores.md).
  - **Navegação Topológica Multi-Escala 3D & Exploração Espacial Contínua**: [`plan/navegacao_topologica_multiescala_3d.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/navegacao_topologica_multiescala_3d.md).
  - **O Tensor como Engenheiro da Visualização 3D Real (Estratos, Tubos e Planos de Fatiamento)**: [`plan/tensorial_para_visualizacao_3d.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/tensorial_para_visualizacao_3d.md).
  - **Estratos Semânticos Adaptativos por Nível de Escopo (Hierarquia Fractal 3D)**: [`plan/estratos_adaptativos_multiescala_3d.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/estratos_adaptativos_multiescala_3d.md).
  - **Mente Cognitiva Universal & Memória Declarativa .dna-graph/ (Fase 5 - Alinhada com ideia.md)**: [`plan/plano_fase05_mente_cognitiva_universal.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/plano_fase05_mente_cognitiva_universal.md).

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
  - **Suite de Testes Automatizados Expandida**: **26 testes passando com 100% de sucesso** em `test_topology_engine.py` (incluindo teste específico de regiões semânticas e drill-down de commit), `test_git_analyzer_service.py` e `test_sqlite_index_service.py`.
- [x] **Fase 2.4 - 2.6: Topologia Espacial 3D & Tensores de Código (Territórios + Pontes Orbitais)**:
  - Documentação da arquitetura e tensores em [`plan/topologia_espacial_3d_tensores.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/topologia_espacial_3d_tensores.md).
  - **Classificador Semântico de Regiões ([`topology_engine_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/topology_engine_service.py))**:
    - Particionamento semântico adaptativo em `frontend`, `backend`, `database`, `infra`, `qa` e módulos dinâmicos.
    - Enriquecimento de nós com `region`, `region_label`, `region_color` e `region_centroid`.
    - Detecção automática de **Pontes Inter-Regiões** (`is_cross_region: true`, `cross_regions: [...]`).
    - Retorno estruturado de `regions_list` e dicionário de contagens em `stats` para todos os escopos (macro, componente e commit).
  - **Componente 3D WebGL 100% Genérico ([`Tensor3DCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx))**:
    - Motor Three.js + `3d-force-graph` a 60 FPS acelerado por GPU.
    - **Zero Hardcoding**: Eliminados dicionários estáticos (`REGION_COLORS`) e botões JSX fixos. Cores determinísticas via `stringToColor` / `resolveColor` e rótulos orientados a dados (`node.type_label`, `node.region_label`).
    - **Legenda e Filtros Dinâmicos**: Barra territorial no canto inferior gerada via `availableRegions.map(...)`, adaptando-se instantaneamente a qualquer tecnologia, escopo ou conjunto de territórios do projeto.
    - Atração gravitacional para centróides de territórios calculados pelo motor de topologia.
    - Pontes inter-regiões renderizadas como feixes luminosos curvos com partículas animadas em trânsito.
    - Esferas 3D com halos fluorescentes para nós estruturais, commits e hotspots.
    - Suporte nativo a duplo-clique para drill-down no espaço 3D mantendo breadcrumbs e painel de detalhes.
    - Alternador de perspectiva no topo: `[ 🗺️ 2D ]` vs `[ 🌐 3D Tensor ]`.
  - **Suite de Testes & Validação**: **26 testes passando com 100% de sucesso** no pytest e build do Vite aprovado (2.240 módulos).
- [x] **Fase 2.7: Schema SQLite (`files.region`, `files.level`) & Indexador Determinístico**:
  - Adicionadas colunas `region TEXT DEFAULT 'backend'` e `level INTEGER DEFAULT 0` na tabela `files` do SQLite com índices compostos `idx_files_project_region` e `idx_files_project_level`.
  - Migração atômica não-destrutiva e backfill automático via `backfill_regions_and_levels` em [`sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py).
  - Persistência determinística de região e nível arquitetural durante a varredura (`scan-index`) no [`code_parser_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/code_parser_service.py).
  - Teste unitário aprovado em [`test_sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_sqlite_index_service.py) (`test_12_sqlite_files_region_level_persistence`).
- [x] **Fase 2.8: Motor Topológico com Volumes Territoriais 3D (Bounding Boxes & Níveis Verticais)**:
  - Implementado `classify_level(rel_path, region, file_type)` particionando em Nível 0 (Entrada/Rotas/Views), Nível 1 (Controllers/Services/Regras) e Nível 2 (Models/Tabelas/Dados).
  - Implementado `compute_territorial_bounding_boxes(nodes)` em [`topology_engine_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/topology_engine_service.py) calculando centróides 3D, dimensões $(W, H, D)$ e planos de andares.
  - Integração de `bounding_boxes`, `node.level` e `node.box_id` nos endpoints de macro, escopo de componente e escopo de commit.
  - **27 testes passando com 100% de sucesso** em `test_topology_engine.py`, `test_git_analyzer_service.py` e `test_sqlite_index_service.py`.
- [x] **Fase 2.9: Renderização dos Prismas & Subgrafos de Commits no Canvas 3D (WebGL + Three.js)**:
  - Implementado [Tensor3DCanvas.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx):
    - **Prismas Territoriais Aramados**: Caixas 3D com rótulos billboard flutuantes no topo (`frontend`, `backend`, `database`), cantos futuristas e planos de andares horizontais tracejados.
    - **Efeito Sanfona / Dilatação Elástica ($S_{\text{region}} \in [0.4\times, 3.5\times]$)**:
      - Botões interativos `[ - ]` e `[ + ]` com badges de escala (`1.0x`, `1.5x`) e botão `↺ Resetar Escalas` na legenda.
      - Atalho dinâmico `Shift + Scroll` no mouse para esticar/contrair a região sob o cursor.
      - Física proporcional sem recriação do canvas nem perda de ângulo de câmera: ajusta repulsão de carga e distância de arestas d3-force dinamicamente com re-aquecimento térmico suave.
    - **Subgrafos de Commits no Espaço 3D**:
      - Barra flutuante de camadas: `[ 🏢 Topologia ]`, `[ 🔥 Calor Churn ]`, `[ 🌿 Commits ]`, `[ ⚡ Co-commits ]`, `[ ✨ Feixes ]`, `[ 🌐 Órbita ]`.
      - Injeção de nós orbitais de commits na zona neutra inter-territorial com feixes luminosos violeta (`#a855f7`) e fótons viajando através das paredes dos prismas até os arquivos alterados.
      - **Drill-down em Subgrafo Exclusivo de Commit**: Duplo-clique no nó de commit isola os territórios modificados, ajustando prismas sob medida e exibindo relações internas AST de código entre as alterações.
    - **Correção da Serialização Pydantic & Cache JSON**: Adicionados campos de região (`region`, `region_label`, `region_color`, `region_centroid`, `box_id`), pontes (`is_cross_region`, `cross_regions`) e caixas (`bounding_boxes`) aos schemas Pydantic `Node`, `Edge`, `GraphStats` e `GraphResponse` em [`schemas/graph.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/schemas/graph.py), garantindo que os dados territoriais persistam no cache e cheguem ao frontend intactos.
    - **Backfill Forçado & Bumping Parser**: `PARSER_VERSION = "v2.2.0"` e backfill determinístico no SQLite, garantindo que projetos previamente indexados recebam a classificação completa de seus territórios.
    - **Alinhamento & Confinamento Rígido nos Prismas**:
      - Removida a força global de centro `d3Force('center', null)` que puxava todos os nós para `(0,0,0)` fora de suas caixas.
      - Criada a força customizada `box_confinement`: atração gravitacional para o centróide do prisma, alinhamento vertical aos andares $Y$ (Nível 0, 1, 2) e travamento rígido de borda (os nós são impossibilitados de escapar da caixa).
    - **Arraste Não-Elástico & Fixação Estável de Nós**:
      - Ao arrastar um nó no espaço 3D, ele fixa suas coordenadas (`fx, fy, fz`) e permanece exatamente onde foi solto, eliminando qualquer efeito elástico de chicote/mola.
      - Reduzida a elasticidade do d3 link force para `0.025` interno e `0.005` entre pontes, impedindo que arrastar um nó puxe os outros vizinhos.
      - Adicionado botão "Soltar Fixações" no topo para restaurar posições automáticas quando desejado.
    - **Quadros nos Cantos Interativos (3D Resize Handles)**:
      - Os 8 cubos de canto dos prismas agora são alças ativas de redimensionamento via Three.js Raycaster.
      - Arrastar o canto para fora estica a caixa territorial e afasta os nós internamente; arrastar para dentro encolhe a caixa.
      - Clicar no canto incrementa a escala em `+0.25x` (ou `-0.25x` com Shift). Indicador luminoso incandescente dourado e cursor dinâmico ao passar o mouse.
- [x] **Fase 2.10: Dilatação Suave & Natural sem Reloads (60 FPS) e Arraste de Nós com Zero Elasticidade**:
  - **Eliminação Completa de Recarregamentos do Grafo**:
    - Removido `renderBoundingBoxesInScene` e `regionScales` do array de dependências do `useEffect` principal do `ForceGraph3D`.
    - O canvas WebGL e a instância do grafo agora são criados exatamente 1 vez por escopo, sem nunca destruir o container (`innerHTML = ''`), resetar a câmera ou recriar nós do zero durante toques, puxadas ou redimensionamentos.
    - Atualização direta in-place das malhas Three.js (`boxesGroupRef.current`) a 60 FPS com descarte adequado de geometrias anteriores.
  - **Arraste e Dilatação Contínua e Suave**:
    - **Projeção de Puxada Vetorial**: O cálculo de arraste nos cantos agora projeta o centróide 3D e o canto na tela 2D (`Vector3.project(camera)`), garantindo que puxar o mouse para longe do centro sempre estique o prisma e empurrar em direção ao centro sempre o encolha suavemente, independente da rotação da câmera.
    - **Scrubber / Slider Contínuo na Legenda**: Substituídos os botões de clique rígido `[-] [+]` por um slider analógico contínuo (`range` 0.4x a 3.0x com passo de 0.02) e badge clicável para resetar para 1.00x, além do suporte suave ao `Shift + Scroll`.
    - **Física de Expansão Fluida**: Durante o ajuste de escala, a simulação recebe apenas um impulso suave (`d3AlphaTarget(0.04)`), fazendo os nós se espalharem ou comprimirem de maneira orgânica como partículas em um reservatório, sem oscilações violentas.
  - **Arraste de Nós 100% Independente (Fim do Efeito Elástico)**:
    - Ao arrastar um nó individual em 3D, uma flag de estado (`isDraggingNodeRef.current`) zera temporariamente a força de repulsão (`charge`) e a elasticidade das arestas (`link.strength = 0`).
    - Todos os nós vizinhos permanecem **completamente congelados** em suas posições, sem nenhum efeito chicote, borracha ou mola.
    - Ao soltar o nó, suas coordenadas `fx, fy, fz` são travadas definitivamente onde o usuário o deixou, mantendo a simulação fria (`alphaTarget(0)`) e sem repique.
  - **Validação**: 27/27 testes aprovados no pytest e build do Vite concluído com sucesso (`✓ 2240 modules transformed`).
- [x] **Fase 2.11: Subgrafos de Commits no Ápice Superior (Mothership) & Prismas Focados 3D**:
  - **Prismas Dinâmicos Focados**: Ao abrir o subgrafo de um commit (`get_commit_scope`), apenas os prismas das regiões que o commit realmente modificou são gerados (ex: apenas Backend e Frontend), enquadrando os arquivos alterados com seus andares verticais (Nível 0, 1, 2) e alças suaves de redimensionamento.
  - **Nó de Commit no Ápice Superior (Mothership)**:
    - O centróide do nó de commit é calculado dinamicamente no backend acima do teto médio dos prismas afetados (`y = max_y + 160`, centralizado em `x, z`).
    - No frontend, o nó de commit recebe status de nave-mãe: raio ampliado (13px), núcleo violeta elétrico emissivo (`#a855f7`), anéis giroscópicos orbitais duplos (`#c084fc` e `#e9d5ff`), halo esférico e billboard com autor, data, mensagem e churn total.
  - **Feixes de Modificação & Fótons de Churn**:
    - Arestas `modifica` estilizadas com largura 3.2, curvatura descendente do ápice aos arquivos e cor violeta fluorescente com partículas luminosas em trânsito.
    - Tooltips dinâmicos em 3D ao passar o mouse nas arestas exibindo `🌿 Modificação Git: +X / -Y`.
    - Isenção do nó de commit no filtro por regiões, mantendo a nave-mãe sempre visível mesmo ao isolar uma região específica.
  - **Validação**: 27/27 testes aprovados no pytest e build do Vite concluído com sucesso (`✓ 2240 modules transformed`).
- [x] **Fase 2.12: Revisão Arquitetural Mestra (Consenso Cognitivo v2.0)**:
  - Documentação detalhada em [`plan/navegacao_topologica_multiescala_3d.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/navegacao_topologica_multiescala_3d.md).
  - **A Tríade Fundamental de Desacoplamento**:
    1. **Hierarquia**: Estrutura de contenção de arquivos (`Projeto -> Região -> Diretório -> Arquivo -> Função`).
    2. **Topologia**: Grafo de relações reais de software (`import`, `chamada`, `herança`, `rota`, `banco`).
    3. **Espacialização**: Projeção tridimensional (`X, Y, Z`, prismas, distâncias, câmera, LOD). A metáfora da cidade 3D serve ao grafo relacional, nunca forçando o modelo de dados.
  - **Semântica dos Prismas**: Prismas 3D representam **exclusivamente regiões arquiteturais de alto nível** (`frontend`, `backend`, `database`, `infra`, `qa`), com diretórios e arquivos revelados progressivamente dentro deles para evitar o anti-padrão de caixas infinitas aninhadas na visão Macro.
  - **Layout Determinístico em Duas Etapas**:
    1. *Posição-Base Determinística*: coordenadas iniciais reproduzíveis baseadas em região, nível arquitetural vertical $Y$ e ordenação canônica lexicográfica.
    2. *Organização por Restrições*: relaxamento com forças repulsivas anti-colisão, atração elástica por acoplamento semântico e confinamento rígido (*clamping*) dentro dos limites do prisma regional. Caching de posições no SQLite para estabilidade temporal e memória muscular.
  - **Investigação de Impacto Evidencial (4 Níveis de Confiança)**:
    - Nível 1: *Confirmada* (resolução direta por AST).
    - Nível 2: *Inferida* (convenções de framework/rotas/views).
    - Nível 3: *Potencial* (acoplamento temporal Git, injeção de dependência, pub/sub).
    - Nível 4: *Zona de Incerteza* (código dinâmico, reflexão, eval, bibliotecas sem tipagem).
  - **Ortogonalidade de Lentes Espectrais**: As 4 lentes (`Estrutural`, `Risco/Churn`, `Temporal/Git`, `Impacto/Blast Radius`) são perspectivas aplicáveis sobre o escopo ativo (`Macro`, `Meso` ou `Micro`), e não níveis de profundidade adicionais.
  - **Orçamento de Performance Realista**: LOD por escopo, culling seletivo de rótulos por distância e frustum, e lazy loading de subgrafos.
  - **Nova Sequência de Execução**:
    1. *Semântica e Identidade dos Nós* (IDs estáveis, schemas unificados).
    2. *Navegação entre Escopos* (contrato de estado, navegação fluida e histórico persistente).
    3. *Layout Determinístico em Duas Etapas* (posições-base + relaxamento restrito + caching).
    4. *Contexto Fantasma* (*Holographic Ghosting* atenuado com preservação de pontes cardeais).
    5. *Investigação de Impacto com Níveis de Confiança*.
    6. *Lentes Espectrais sobre o Escopo Ativo*.
    7. *Refinamento Visual, LOD & Orçamento de Performance*.
- [x] **Fase 2.13: Implementação da Navegação Topológica Multi-Escala 3D, Código Atômico Micro & Lentes Espectrais**:
  - **Tríade de Desacoplamento no Backend & Schemas**:
    - Atributos universais em `Node`: `scope_level` (`macro` | `meso` | `micro`), `parent_id`, `file_path`, `signature`, `symbol_type`, `line_start`, `line_end`, `is_atomic`, `is_ghost`, `x`, `y`, `z`, `fx`, `fy`, `fz`.
    - Atributos universais em `Edge`: `confidence_level` (1..4), `confidence_label` (`Confirmada`, `Inferida`, `Potencial`, `Zona de Incerteza`), `evidence_text`, `is_bridge`.
    - Respostas `TopologyMacroResponse`, `TopologyImpactResponse` e `TopologyScopeResponse` enriquecidas com `bounding_boxes` e `breadcrumbs`.
  - **Persistência de Memória Espacial no SQLite**:
    - Criada a tabela `spatial_positions` com chave composta `PRIMARY KEY(project_id, scope_id, node_id)`.
    - Métodos atômicos `save_spatial_positions` e `get_spatial_positions` preservando posições calculadas entre renders e sessões.
  - **Layout Determinístico em Duas Etapas**:
    - Posição-base calculada via espiral áurea canônica por nível vertical $Y$ e região.
    - Relaxamento determinístico de forças com 25 passos (anti-colisão, atração elástica por dependências semânticas e confinamento estrito no prisma regional).
    - Caching automático no SQLite eliminando qualquer reorganização ou salto aleatório de nós.
  - **Escopo Micro de Código Atômico ([`get_file_scope`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/topology_engine_service.py))**:
    - Extração e plotagem de funções, métodos, classes, rotas e tabelas a partir de `symbols` do SQLite ao selecionar ou dar duplo-clique em nós de arquivo.
    - Conexões internas `declares` e `handles` entre símbolos do arquivo.
    - Conexões pontes com arquivos upstream e downstream representados como nós satélites contextuais.
  - **Contexto Fantasma (*Holographic Ghosting*)**:
    - Bounding boxes e nós de regiões vizinhas inativas renderizados como wireframes translúcidos com opacidade 0.05 e rótulo HUD `Contexto Fantasma • Orientação Cardeal`.
    - Alças de cantos desativadas nas caixas fantasma para focar edição exclusivamente na região ativa.
  - **Investigação de Impacto Evidencial nos 4 Níveis de Confiança**:
    - Nível 1: *Confirmada (AST)* - arestas ciano luminescentes sólidas com alta emissividade.
    - Nível 2: *Inferida (Framework)* - traço índigo/azul denso com pulsação suave.
    - Nível 3: *Potencial (Git Churn / Co-commits)* - arestas âmbar com partículas amarelas em trânsito.
    - Nível 4: *Zona de Incerteza* - traço alaranjado/coral com alertas no painel.
    - Tooltip HUD 3D ao passar o mouse nas arestas exibindo badge de nível, tipo da relação e evidência técnica observável.
  - **Interface & Navegação Frontend (React + Three.js + Cytoscape)**:
    - [Tensor3DCanvas.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx): Coordenadas determinísticas sem `Math.random()`, duplo-clique em nós de arquivos acionando drill-down Micro, anéis orbitais para bridges, esferas atômicas coloridas por tipo de símbolo e **Títulos Tipográficos Suaves na Superfície dos Prismas** (renderização de texto puro 100% transparente, sem caixas/cards, descansando rente à face superior do prisma e com escala dinâmica sutil ajustada ao zoom da câmera).
    - [DetailsPanel.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx): Card exclusivo de Símbolo Atômico (assinatura de código, linhas, tipo, arquivo), botão "Mergulhar no Código Atômico (Micro)" para arquivos e badges de confiança `[N1]..[N4]` nas dependências.
    - [NodeInspectionModal.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/NodeInspectionModal.jsx): Abertura direta do código-fonte e histórico ao inspecionar nós atômicos.
  - **Suite de Testes & Validação**:
    - **30 testes unitários passando com 100% de sucesso** no pytest (`test_git_analyzer_service.py`, `test_sqlite_index_service.py`, `test_topology_engine.py`).
    - Build de produção do Vite 100% concluído com sucesso (`2.240 módulos transformados`).
- [x] **Hotfix de Robustez (Inspeção Atômica, Chaves Únicas & Fallback de Arquivos)**:
  - Deduplicação de dependências e targets em `GET /{database_id}/nodes/{node_id:path}` no backend [`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py).
  - Unificação de chaves compostas (`key={`${dep.id || 'dep'}_${idx}`}`) em [DetailsPanel.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx), eliminando avisos de duplicidade de chaves do React.
  - Normalização segura de arquivos em [NodeInspectionModal.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/NodeInspectionModal.jsx): suporte transparente para arquivos passados como strings (`node.file_path`) ou objetos, guardas de `endsWith` e blindagem contra requisições 404 em `fetchFileContent(undefined)`.
- [x] **Fase 2.14: Segregação por Prismas 2D (Cytoscape Compound Nodes) & Guia Universal de Cores e Níveis**:
  - **Prismas Territoriais em 2D ([`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx))**:
    - Agrupamento determinístico em nós compostos pais (`isRegionGroup: 1`), criando caixas territoriais visuais com borda tracejada, fundo translúcido e cabeçalho do prisma (`📦 PRISMA • BACKEND`, `FRONTEND`, etc.).
    - Botão interativo `[ 📦 Prismas 2D ]` na barra de camadas permitindo alternar instantaneamente entre a visualização agrupada em prismas e a visão plana.
    - Suporte a cores de símbolos atômicos no 2D (rotas: violeta, métodos: azul, classes: verde, tabelas: âmbar, views: rosa).
    - Ajuste fino do layout `cose` com `nestingFactor: 1.5` e espaçamento entre componentes preservando limites dos prismas.
  - **Guia Contextual de Cores & Níveis Arquiteturais ([`TopologyLegend.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/TopologyLegend.jsx))**:
    - Painel glassmorphic colapsável/expansível posicionado no canto da tela tanto em 2D quanto em 3D.
    - Seção de Símbolos Atômicos no Prisma (rotas, métodos, classes, models/tabelas, componentes).
    - Seção de Andares Verticais do Prisma (Nível 0 Topo: Rotas/Views; Nível 1 Meio: Services/Regras; Nível 2 Base: Models/Tabelas).
    - Seção de Manutenção & Evolução (Hotspots críticos, churn elevado, nós de commits e pontes).
    - Destaque contextual inteligente de seção ativa (Micro, Commit ou Macro).
- [x] **Fase 2.15: Otimização de Densidade dos Prismas 2D & Dilatação Elástica Contínua (Esticar e Diminuir Prismas)**:
  - **Eliminação do Espaçamento Excessivo no Grafo 2D ([`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx))**:
    - Reestruturação dos parâmetros do layout Cytoscape COSE:
      - `nestingFactor: 0.6` (reduzido de 1.5, eliminando a dispersão que afastava os nós nos compound nodes).
      - `componentSpacing: 45` (reduzido de 120, aproximando subcomponentes e nós sem arestas diretas).
      - `nodeRepulsion: (node) => (node.isParent() || node.data('isRegionGroup') === 1 ? 4000 : 500)` (substituído o padrão excessivo de 2048+ por repulsão suave de 500 para nós normais).
      - `idealEdgeLength: (edge) => (edge.data('isBridge') === 1 ? 140 : 45)` (arestas internas atraem nós para 45px, enquanto pontes separam a 140px).
      - `edgeElasticity: (edge) => (edge.data('isBridge') === 1 ? 32 : 140)` (alta atração elástica interna).
      - `gravityCompound: 2.0` e `gravityRangeCompound: 2.5` (gravidade centrípeta mantendo nós coesos dentro do prisma).
      - `padding: '22px'` no estilo do compound node (reduzido de 42px), conferindo bordas enxutas e elegantes.
  - **Efeito Sanfona / Dilatação Contínua no 2D (Esticar e Diminuir o Prisma)**:
    - **Barra Territorial Dinâmica no Canto Inferior Esquerdo**:
      - Botão `🌐 Todos` e badges territoriais com indicador de cor e contagem de nós.
      - **Slider Contínuo Analógico (`range` de 0.3x a 2.5x com passo de 0.02)** para cada prisma regional em tempo real.
      - **Badge Numérica Clicável `{scale.toFixed(2)}x`**: destaque âmbar quando alterada, clique reseta a região individual para 1.00x.
      - **Botão `↺ Resetar Escalas`**: restauração instantânea de todos os territórios para escala normal.
    - **Mecanismo de Escalonamento 60 FPS com Cytoscape `batch`**:
      - Cálculo e retenção dos centróides 2D de cada região (`regionCentroidsRef`) e posições base de cada nó (`baseX, baseY`).
      - Deslizar o slider expande ou contrai os nós radialmente a partir do centróide do prisma:
        $x' = C_x + (baseX - C_x) \times S$, $y' = C_y + (baseY - C_y) \times S$.
      - O Cytoscape recalcula o bounding box do compound node (o prisma 2D) instantaneamente na tela sem disparar re-layouts.
      - Listener `dragfree` para preservar posições relativas caso o usuário arraste um nó manualmente com o mouse.
    - **Filtro Territorial Integrado**:
      - Clicar no botão da região aplica `.dimmed` em todos os outros territórios, destacando o prisma selecionado.
      - Integração com a tecla `ESC` para restaurar visualização e filtros globais.
    - **Alças de Canto dos Prismas 2D (Suavizadas, Minimalistas & Orgânicas)**:
      - Substituído qualquer bloco pesado por **micro-pastilhas discretas e suaves de 6px** (`w-1.5 h-1.5 rounded-full`) com opacidade de repouso ultra-sutil (`opacity-20`), eliminando poluição visual no grafo.
      - **Recuo Orgânico de 8px (`pad = 8`)**: Alças assentadas perfeitamente na curvatura arredondada de 20px dos prismas (`round-rectangle`), sem flutuar no vazio fora da borda.
      - **Destaque Fluido com Transição de 200ms**: Acendimento suave (`opacity-100 scale-125` com glow neon colorido) ao passar o mouse perto do prisma (`mouseover`/`mouseout` no compound node) ou sobre o canto.
      - **Hit-target invisível amplo de 24px (`w-6 h-6`)** com cursores diagonais (`nwse-resize` e `nesw-resize`), garantindo arraste ergonômico e preciso sem falhas de clique.
      - **Clique e Arraste Contínuo**: Puxar a alça de canto para longe do centro estica o prisma e afasta os nós proporcionalmente; empurrar em direção ao centro encolhe o prisma.
      - **Feedback HUD em Tempo Real**: Uma tag flutuante neon ao lado do cursor acompanha o movimento exibindo o nome do prisma e a escala (`📦 BACKEND • 1.45x`).
      - **Atalho de Duplo-Clique**: Dar duplo-clique em qualquer alça de canto reseta imediatamente aquele prisma para `1.00x`.
    - **Hotfix de Transição 3D ⇄ 2D & Navegação Hierárquica**:
      - Corrigido `ReferenceError: regionId is not defined` no mapeamento dos cantos dos prismas.
      - Blindagem de ciclo de vida contra `TypeError: Cannot read properties of null (reading 'isHeadless')`:
        - Adicionadas guardas de `cy.destroyed()`, `pNode.removed()`, `!pNode.inside()` e blocos de contenção `try/catch` no cálculo de `pNode.renderedBoundingBox()`.
        - Remoção de chamada síncrona prematura de `updatePrismCorners` antes da conclusão do primeiro frame de renderização do Cytoscape.
        - Limpeza atômica do estado `cornerBoxes` e cancelamento de `requestAnimationFrame` pendentes na transição entre escopos e níveis hierárquicos.
- [x] **Fase 2.16: Minimização de Menus & Modo Foco Total no Grafo (Focus Mode)**:
  - **Recolhimento do Painel Lateral de Detalhes (`DetailsPanel`)**:
    - Adicionado botão de minimização (`PanelRightClose`) no topo do painel lateral em todos os modos: Visão Geral do Projeto, Inspeção de Nós e Subgrafos de Commits.
    - Adicionado botão de controle no Header (`PanelRight`) para alternar a exibição do painel a qualquer momento.
    - Ao recolher o painel, o container do grafo expande automaticamente para **100% da largura da tela (`w-full`)**.
    - **Pílula Flutuante de Reabertura Rápida**: Renderizada no canto superior direito (`top-4 right-4`) com badge contextual (`[ 📖 VISÃO GERAL ]` ou `[ 🔍 DETALHES ]`) para reabrir o painel com 1 clique.
    - **Auto-Abertura ao Selecionar Nó**: Clicar em qualquer nó do grafo com o painel fechado reabre automaticamente o painel de inspeção daquele nó.
  - **Minimização da Barra Inferior de Territórios & Prismas (2D & 3D)**:
    - Adicionado botão de recolhimento (`ChevronDown`) na barra territorial inferior tanto no [GraphCanvas.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx) quanto no [Tensor3DCanvas.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx).
    - Quando minimizada, condensa-se em uma elegante pílula compacta glassmorphic no canto inferior esquerdo (`[ 🌐 Territórios & Prismas (N) ⌃ ]`) com ponto indicador de escalas ativas, liberando completamente o rodapé para o grafo.
  - **Redimensionamento Automático Contínuo (`ResizeObserver`)**:
    - Integrado `ResizeObserver` nativo tanto no Cytoscape quanto no Three.js WebGL: ao recolher ou expandir os painéis, o canvas recalcula imediatamente suas dimensões e enquadramento sem cortes ou distorções.
  - **Validação**: Build de produção do Vite aprovado com 100% de sucesso (`✓ built in 20.57s`, 2.241 módulos transformados).
- [x] **Fase 4.1: Modelagem e Persistência SQLite Tensorial**:
  - Especificação arquitetural documentada em [`plan/motor_tensorial_dados_busca.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/motor_tensorial_dados_busca.md).
  - Criadas tabelas `data_entities` e `data_flow_tensor` no [sqlite_index_service.py](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py) com índices compostos de fatiamento.
  - Implementada atualização atômica de fluxo em `replace_file_analysis` e vinculação determinística entre arquivos via `resolve_and_link_tensor_flows`.
  - Implementados métodos de consulta: `get_tensor_entities`, `get_tensor_flow`, `get_tensor_provenance` (rastreio reverso de origem) e `slice_tensor`.
- [x] **Fase 4.2: Expansão do Parser Sintático AST Multi-Linguagem**:
  - Implementada extração sintática quântica de parâmetros, instanciações (`new Class`), passagem de variáveis como argumentos em chamadas, persistência ORM (`Model::create`) e retornos de função em [code_parser_service.py](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/code_parser_service.py) para Python, PHP e JavaScript/TypeScript.
  - Integração no ciclo de escaneamento `scan_and_index_project` com resolução determinística de chamadas.
- [x] **Fase 4.3: Endpoints REST & Serviços de API**:
  - Criados endpoints em [databases.py](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py):
    - `GET /databases/tensor/entities` (catálogo e contagens de eventos)
    - `GET /databases/tensor/flow` (timeline e trajetória completa de uma variável)
    - `GET /databases/tensor/provenance` (rastreio reverso de origem dos dados que chegam em um método)
    - `GET /databases/tensor/slice` (fatiamento multidimensional por ação, profundidade ou entidade)
  - Criados métodos de consumo no frontend em [api.js](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/services/api.js): `fetchTensorEntities`, `fetchTensorFlow`, `fetchTensorProvenance`, `fetchTensorSlice`.
- [x] **Fase 4.3b: Refinamento Arquitetural & 5 Correções Críticas de Engenharia ([`plan/topologia_espacial_3d_tensores.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/topologia_espacial_3d_tensores.md))**:
  - **1. Separação entre Fluxo Potencial e Causalidade Comprovada**:
    - Reconhecimento formal de que análise estática extrai trajetórias sintáticas potenciais, não execução garantida de runtime.
    - Quarteto de rastreabilidade em cada relação: `evidence` (linha e snippet), `resolution` (`resolved`, `probable`, `unresolved`), `confidence` (`confirmed`, `high_probability`, `inferred`, `speculative`) e `analysis_version` (commit e parser).
    - Projeção visual proporcional: feixes contínuos para evidência comprovada e linhas tracejadas/pulsos translúcidos para fluxos inferidos.
  - **2. Desacoplamento da Posição 3D da Ontologia do Código**:
    - Coordenadas $(X, Y, Z)$ tratadas exclusivamente como projeção de layout e cache espacial (`spatial_positions`), não propriedades intrínsecas dos arquivos.
    - Política de estabilidade perceptiva com invalidação e repouso de forças restritos à região afetada por alterações.
  - **3. Verticalidade Adaptável e Não-Dogmática**:
    - Superação do MVC fixo. Plano neutro ($Y=0$) para código não categorizado.
    - Classificador arquitetural heurístico e configurável sugerindo andares por padrões observáveis sem imposição arbitrária.
  - **4. Prevenção de Falsos Alarmes Arquiteturais**:
    - Remoção da suposição de que aresta view $\to$ model é violação por geometria.
    - Motor de regras verificáveis com severidades distintas (informativa para leitura, crítica em vermelho para mutações e queries SQL diretas em templates).
  - **5. SLA de Desempenho e Metas de Benchmark Mensuráveis**:
    - Matriz formal com classes de projetos (Pequeno, Médio, Grande), metas p95 de latência de backend ($\le 25$ms a $\le 60$ms no SQLite) e requisitos de renderização WebGL ($\ge 50$ FPS com até 1.000 nós visíveis, degradação graciosa com clusterização e LOD acima de 1.500 nós).
- [x] **Validação & Testes Automatizados**:
  - Suite de testes expandida para 32 testes aprovados com 100% de sucesso (`test_14_data_flow_tensor_persistence_and_queries` e `test_15_code_parser_tensor_extraction`).
  - Build de produção do Vite validado (`✓ 2241 modules transformed`).
- [x] **Fase 4.4 - 4.6: Seletor Unificado de Lentes, Modo Spotlight no Canvas 3D/2D & Painel de Ciclo de Vida do Dado**:
  - **Indexação Tensorial Real no InspecFlow AI**:
    - Parser sintático AST elevado para `v2.3.0`, disparando varredura quântica com extração atômica de **1.541 entidades de dados** (DTOs, parâmetros, variáveis, retornos e persistência ORM/DB).
  - **Seletor de Lentes de Pergunta no Header ([`Header.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Header.jsx))**:
    - Barra unificada de 4 Lentes: `[ 🏢 Estrutura | 🌊 Fluxo Dados | 🌿 Evolução Git | 💥 Risco & Blast ]`.
    - Omnibox inteligente com autocompletion de variáveis/DTOs e suporte a comandos sintáticos (`fluxo:Entidade`, `impacto:Símbolo`, `commit:Hash`).
    - Chip flutuante com status da entidade ativa e botão de desativação do Spotlight.
  - **Modo Spotlight (Ghosting & Acendimento Néon) no Canvas 3D ([`Tensor3DCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx))**:
    - Nós não-participantes recebem **Modo Fantasma (Ghosting)** com opacidade atenuada para 12%, preservando a memória espacial e a orientação cardeal.
    - Nós participantes acendem em néon ciano (`#22d3ee`) com halos fluorescentes de alta emissividade e anéis orbitais giratórios.
    - Arestas do fluxo de dados emitem **5 partículas luminosas velozes em trânsito contínuo** (`speed: 0.012`, largura 3.6), ilustrando graficamente o sentido de propagação do dado.
    - HUD Banner flutuante no topo comunicando o estado ativo do Spotlight e contagem de nós participantes.
  - **Modo Spotlight no Canvas 2D ([`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx))**:
    - Classes dinâmicas Cytoscape `.tensor-spotlight-node` (borda ciano espessa e sombra neon de 28px) e `.tensor-spotlight-edge` (aresta néon 4px) com `.tensor-dimmed` para nós de fundo.
  - **Painel de Ciclo de Vida do Dado & Catálogo Tensorial ([`TensorFlowPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/TensorFlowPanel.jsx) & [`DetailsPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx))**:
    - Catálogo pesquisável com filtros por tipo (`dto`, `parameter`, `model`, `variable`).
    - Linha do tempo vertical numerada para a entidade selecionada (Passo 1 $\to$ Passo 2 $\to$ Passo N) com badges de ação (`declare`, `instantiate`, `pass_arg`, `persist`, `return`), snippets de evidência de código, arquivos e botão "Localizar no Grafo".
- [x] **Fase 4.7: Visualização Espacial 3D Real Governada pelo Tensor ([`plan/tensorial_para_visualizacao_3d.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/tensorial_para_visualizacao_3d.md))**:
  - **Pisos de Vidro Holográfico com Linhas de Grid Blueprint ([`Tensor3DCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx))**:
    - Cada região territorial 3D renderiza andares horizontais como planos de vidro translúcido (`THREE.PlaneGeometry`) com rotação $X = -\pi/2$ e material glassmorphic (`opacity: 0.045`).
    - Malhas de grid blueprint (`THREE.GridHelper`) translúcidas projetadas sobre a superfície de cada andar, eliminando a sensação de "vazio escuro" e fornecendo referência espacial imediata aos nós.
    - Contorno de bordas perimetrais nítidas e rótulos de andares flutuantes (`Andar 1: Rotas & Telas`, `Andar 2: Services & Regras`, `Andar 3: Dados & Persistência`).
  - **Física Confinada e Rigidez Vertical aos Estratos ($Y$)**:
    - A força d3 `box_confinement` foi aprimorada com atração vertical reforçada para $0.45 \cdot \alpha$, puxando firmemente os nós para repousarem na horizontal exata do seu piso de vidro correspondente ($Y = +110, 0, -110$).
    - A repulsão atua no plano horizontal $(X, Z)$, organizando os elementos como num mapa técnico ou andar de edifício, sem nós flutuando caoticamente fora de seus andares.
  - **Túneis Volumétricos de Dados 3D (`TubeGeometry`)**:
    - Quando a lente `data_flow` está ativa e uma entidade tensorial é inspecionada, as arestas simples de 1px são acompanhadas por **dutos cilíndricos tridimensionais** gerados dinamicamente via `THREE.TubeGeometry` e `THREE.QuadraticBezierCurve3` com elevação arqueada.
    - Material néon ciano fluorescente (`MeshStandardMaterial` com emissividade 0.95 e aura externa em wireframe) unindo os nós na ordem sequencial da timeline, conferindo corporeidade física à passagem do dado entre os andares.
  - **Fatiamento de Andares 3D (Floor Slicing)**:
    - Adicionada barra de controle de estratos no topo direito: `[ 🏢 Todos | ⬆️ Andar 1 (Rotas/UI) | ⚙️ Andar 2 (Regras/Services) | ⬇️ Andar 3 (Dados/Tabelas) ]`.
    - Ao selecionar um andar específico:
      - O piso de vidro daquele estrato ganha brilho radiante (`opacity: 0.16` e grid com `opacity: 0.28`).
      - A câmera 3D voa suavemente com foco angular naquele plano ($Y = targetY + 65, Z = 380$).
      - Nós pertencentes a outros andares recebem modo fantasma sutil (`opacity: 0.08`), permitindo isolar a fatia do software sem perder os condutos de dados que atravessam andares.
- [x] **Fase 4.8: Refatoração de Escala Compacta & Delicada dos Nós (2D & 3D)**:
  - **Redução de Nós 3D ([`Tensor3DCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx))**:
    - Raio das esferas 3D reduzido em ~65%: de 5.5–13 para **2.0–4.5** (atômicos: 2.0, arquivos: 2.4, módulos: 3.6, commits: 3.2 a 4.5).
    - Anéis orbitais, giroscópios e auras de glow redimensionados proporcionalmente (`radius + 0.5` a `+ 1.6`).
    - Dutos volumétricos de fluxo tensorial (`TubeGeometry`) afinados de 2.4 para **1.0**, conferindo aspecto de fibra óptica luminosa.
    - Sprites de texto reposicionados para `-radius - 3.5` e escalonados para `(22, 5.5, 1)`.
    - Largura das arestas 3D suavizada para `0.9` (com partículas de `1.8`), deixando o espaço 3D limpo e desobstruído.
  - **Redução de Nós 2D ([`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx))**:
    - Diâmetro dos nós reduzido em mais de 60%: de 46–92px para **16–36px** (atômicos: 16px, arquivos: 22px, módulos: 28px, projeto: 36px, commits: 24px).
    - Rótulos dos nós reposicionados abaixo da bolinha (`text-valign: 'bottom'`, `text-margin-y: '4px'`, `font-size: 8.5–10px`), transformando os nós em pérolas neon precisas com legendas externas legíveis.
    - Arestas 2D afinadas de 2.5px para **1.6px** com `arrow-scale: 0.85` e `shadow-blur` atenuado para 10px.
  - **Validação & Testes Automatizados**:
    - 32/32 testes unitários backend passando com 100% de sucesso no pytest.
    - Build de produção do Vite 100% aprovado (`✓ built in 32.55s`, 2.242 módulos transformados).
- [x] **Fase 4.9: Estratos Semânticos Adaptativos por Nível de Escopo (Hierarquia Fractal 3D)**:
  - **Especificação Arquitetural**: [`plan/estratos_adaptativos_multiescala_3d.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/estratos_adaptativos_multiescala_3d.md).
  - **Superação da Taxonomia Estática (LOD Fractal)**:
    - O software opera como estrutura fractal tridimensional: a verticalidade ($Y$) sempre representa abstração, mas o significado semântico dos andares transmuta-se dinamicamente com o escopo de navegação:
      1. **Macro (Sistema Global)**: $Y=+110$ (Rotas/UI), $Y=0$ (Regras/Services), $Y=-110$ (Dados/Tabelas).
      2. **Componente (Diretório/Pacote)**: $Y=+110$ (Submódulos/Pacotes), $Y=0$ (Serviços Centrais), $Y=-110$ (Contratos/Helpers/DTOs).
      3. **Micro (Arquivo/Classe)**: $Y=+110$ (Classe/Contratos/Herança), $Y=0$ (Métodos/Ações/Handlers), $Y=-110$ (Variáveis/DTOs/Parâmetros/Estado).
      4. **Histórico (Commit)**: $Y=+110$ (Commit Nave-Mãe), $Y=0$ (Arquivos Impactados), $Y=-110$ (Micro-Alterações/Símbolos).
  - **Motor de Topologia Backend ([`topology_engine_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/topology_engine_service.py))**:
    - Implementados `get_scope_level_definitions(scope_type)`, `classify_component_file_level(rel_path)` e `classify_symbol_level(symbol_type)`.
    - `compute_territorial_bounding_boxes` agora constrói os andares verticais a partir de `scope_levels` dinâmicos.
    - Retorno estruturado de `levels` e classificação precisa de `node.level` em `get_macro_topology`, `get_component_scope`, `get_file_scope`, `get_commit_scope` e `get_neighborhood_impact`.
  - **Schemas Pydantic ([`schemas/graph.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/schemas/graph.py)) & Cache ([`graph_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/graph_service.py))**:
    - Adicionado schema `LevelDefinition` e campo `levels` em `GraphResponse`, `TopologyMacroResponse`, `TopologyScopeResponse` e `TopologyImpactResponse`.
    - Persistência e restauração atômica do array `levels` no cache JSON e endpoints REST em [`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py).
  - **Frontend WebGL + Three.js ([`Tensor3DCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx))**:
    - **Barra de Fatiamento Dinâmica**: Substituídos botões fixos por `activeLevels.map((lvl) => ...)`. Na visão macro exibe `[ 🏢 Todos | ⬆️ Rotas/UI | ⚙️ Regras/Services | ⬇️ Dados/Tabelas ]`; ao dar duplo-clique num arquivo transmuta para `[ 🏢 Todos | ⬆️ Classe/Contratos | ⚙️ Métodos/Ações | ⬇️ Variáveis/DTOs ]`.
    - **Pisos de Vidro e Etiquetas 3D Adaptativas**: Cada piso de vidro holográfico, malha blueprint e sprite de andar renderiza o rótulo do estrato ativo do escopo.
    - **Reset Inteligente de Fatia**: Ao navegar entre escopos (drill-down ou voltar via breadcrumbs), o filtro de andar reseta automaticamente para `'all'`, exibindo os 3 andares do novo escopo sem atrito.
    - **Visualização 3D como Padrão do Sistema**: O estado inicial do `viewMode` foi definido para `'3d'`, tornando a experiência espacial WebGL com estratos adaptativos o modo nativo de abertura da aplicação, com o alternador tático `[ 🗺️ 2D ]` sempre disponível.
  - **Suite de Testes & Validação**:
    - Suite de testes backend expandida para **33 testes com 100% de aprovação** (`test_10_adaptive_strata_multi_scale` em [`test_topology_engine.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_topology_engine.py)).
    - Build de produção do Vite concluído com sucesso (`dist/assets/index-*.js`, 2.242 módulos transformados).

- [ ] **Fase 5: Mente Cognitiva Universal, Memória Declarativa .dna-graph/ & GraphRAG Híbrido**:
  - **Especificação Arquitetural**: [`plan/plano_fase05_mente_cognitiva_universal.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/plano_fase05_mente_cognitiva_universal.md) (Derivada de [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md)).
  - **Princípio Central**: Sistema 100% agnóstico e genérico para qualquer tecnologia (Go, Rust, Python, PHP, Java, C#, TypeScript), operando sobre o metamodelo universal (entidades, relações, tensores de dados e manifestos de projeto).
  - [x] **Sprint 5.1 — Suíte de Agentes Cognitivos Universais**:
    - Criada a classe base [`BaseCognitiveAgent`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/base_cognitive_agent.py) com injeção agnóstica de evidências do SQLite, parser de markdown, gestão de links bidirecionais (`[[wiki-links]]`) e rastreabilidade estrita (`[Fato observável]`, `[Documentado]`, `[Inferência IA]`).
    - [`DomainsAgent`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/domains_agent.py): sintetiza Bounded Contexts, regras de negócio e persistência em `.dna-graph/domains.md`.
    - [`ArchitectureAgent`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/architecture_agent.py): documenta estilos arquiteturais, territórios e fronteiras de camadas em `.dna-graph/architecture.md`.
    - [`ComponentsAgent`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/components_agent.py): cataloga módulos, acoplamento temporal (co-commits) e hotspots térmicos em `.dna-graph/components.md`.
    - Refatorado [`OverviewAgent`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/overview_agent.py) conectando visão de produto aos demais documentos cognitivos.
    - [`CognitiveOrchestratorService`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/cognitive_orchestrator_service.py): orquestra síntese unificada e seletiva via `POST /databases/{id}/cognitive/synthesize`.
  - [x] **Sprint 5.2 — Memória Declarativa .dna-graph/ (Obsidian-Ready) & Navegação de Conhecimento**:
    - Formato Markdown enriquecido com frontmatter YAML, tags de procedência e `[[wiki-links]]` navegáveis.
    - Endpoints REST em [`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py): `GET /databases/{id}/cognitive/memory` e `GET /databases/{id}/cognitive/memory/{layer}`.
    - Frontend: Criado componente [`CognitiveMemoryPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/CognitiveMemoryPanel.jsx) integrado ao [`DetailsPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx) com seletor de abas (`Topologia & Git` vs `Mente .dna-graph`), síntese sob demanda e navegação interativa por wiki-links diretamente conectada ao Canvas 3D.
    - Testes unitários com 100% de aprovação (34/34 testes passando no pytest em [`test_cognitive_agents.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/tests/test_cognitive_agents.py)).
    - Build de produção do Vite validado com 0 erros (`✓ built in 24.25s`).
  - [ ] **Sprint 5.3 — Motor de Invalidação Incremental e Diff Cognitivo**:
    - `CognitiveChangePropagationService`: mapeamento de hashes modificados para camadas afetadas via Blast Radius (evita reconstrução global desnecessária).
    - Prompting de Patch Cirúrgico: preserva 90%+ do conhecimento anterior consolidado e atualiza apenas as seções invalidadas.
    - Conexão do `POST /databases/scan-index` com gatilho seletivo de re-análise.
  - [ ] **Sprint 5.4 — GraphRAG Híbrido & Investigação Inteligente no Canvas 3D**:
    - Mecanismo de recuperação híbrida (BM25/texto em `.dna-graph/*.md` + subgrafos estruturais e tensores no SQLite).
    - Endpoint `POST /databases/{id}/query`: perguntas em linguagem natural respondidas com fundamentação técnica e retorno de subgrafo ativo.
    - Frontend: Omnibox do `Header.jsx` integrada ao GraphRAG, ativando automaticamente o Modo Spotlight 3D com voo de câmera e feixes de dados nos nós recuperados.

- [x] **Sprint UI & Design Overhaul: Hierarquia Visual, Minimalismo Sci-Fi & Centralidade do Grafo 3D**:
  - **Problemas Resolvidos**:
    1. *Hierarquia Visual e Sobreposição*: Eliminadas faixas de controle empilhadas e duplicadas. A `TopologyLegend` foi movida para `bottom-right` acima da doca da câmera, eliminando a colisão ("Le..." cortado por trás do título "VISÃO GERAL DO PROJETO").
    2. *Centralidade do Grafo*: Grafo 3D ocupa 100% do canvas com auto-fit refinado (`zoomToFit(800, 35)` preenchendo 75-80% do viewport) e ângulo isométrico limpo (`{ x: 340, y: 220, z: 360 }`).
    3. *Sistema Estrito de Cores*: Fundo preto cósmico (`#030712`), acento ciano único (`#38bdf8`) para UI, cores desaturadas com emissão suave apenas dentro do grafo 3D, e vermelho reservado exclusivamente para risco (`#ef4444`).
    4. *Eliminação de Emojis Coloridos*: Removidos todos os emojis dos controles (`🏢`, `🌊`, `🌿`, `💥`, `🗺️`, `🌐`, `⬆️`, `⚙️`, `⬇️`). Substituídos por ícones de linha monocromáticos do Lucide (`Layers`, `Activity`, `GitCommit`, `ShieldAlert`, `Flame`, `Zap`).
    5. *Prismas 3D Mais Elegantes*: Removidos os 40 cubos maciços de canto (`BoxGeometry` 16-26). Adicionado volume translúcido de vidro com renderização interna (`THREE.BackSide`, opacidade `0.025`), bordas finas com luminescência suave (`LineSegments`, opacidade `0.22`) e névoa atmosférica de profundidade (`THREE.FogExp2('#030712', 0.00065)`).
    6. *Tipografia Legível no 3D*: Restritos os sprites de texto persistentes em 3D apenas para entidades estruturais/focais (módulos, commits de foco, hotspots e nós selecionados). Todos os nós atômicos possuem tooltip escuro de alta definição sob demanda via `.nodeLabel(...)`.
    7. *Consolidação de Controles*:
       - Header superior: Lentes de perguntas unificadas em segmented control e seletor `2D | 3D Tensor`.
       - Top-center: Pílula flutuante de fatiamento de andares (`Todos`, `Rotas`, `Services`, `Dados`), sem quebras de linha (`whitespace-nowrap`).
       - Top-right: Camadas limpas (`Calor Churn`, `Commits`, `Co-commits`) sem botões duplicados de 2D/Topologia.
       - Bottom-left: Barra de territórios minimalista sem sliders de alcance poluindo a interface inline.
       - Bottom-right: Doca unificada com recentralização, rotação lenta por padrão (`Orbitando`, 0.35 rad/s) e feixes luminosos.
  - **Validação Automatizada & Visual**:
    - Build de produção do Vite 100% verde (`✓ 2243 modules transformed`, 24.94s).
    - 34/34 testes unitários do backend passando com 100% de sucesso.
    - Inspeção visual no navegador (Chromium subagent) com captura de screenshot confirmando zero sobreposições e estética de alto nível (Linear/Vercel/Obsidian).







