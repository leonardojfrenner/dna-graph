# Como o Grafo é Construído no DNA Graph: Da Descoberta de Código ao Mapa de Calor Cognitivo

Este documento detalha a arquitetura completa de construção do grafo no **DNA Graph**. Ele descreve:
1. O que o **Motor de Busca e Indexação Sintática (AST Engine)** encontra no código real.
2. Como o **Motor de Evolução Git (Fase 2)** introduz a dimensão temporal e as métricas térmicas.
3. Como o **GraphRAG** transforma esses dados brutos em uma topologia navegável de nós e arestas.
4. Como essa lógica se manifesta visual e interativamente na **Interface do Usuário (Frontend React + Cytoscape)**.

---

## 🏛️ 1. Visão Geral da Pipeline Ponta a Ponta

O DNA Graph rejeita a ideia de documentação estática como um texto plano desacoplado. O grafo é o produto da fusão de **três dimensões do software**:
- **Topologia Sintática (O Quê)**: Classes, rotas, tabelas, funções e dependências estáticas extraídas deterministamente via AST.
- **Histórico Temporal Git (O Esforço e Risco)**: Frequência de commits, churn de linhas (+/-), recência de alteração e acoplamento temporal.
- **Síntese Cognitiva (O Porquê)**: Memória declarativa gerada por agentes LLM e registrada em Markdown estruturado (`.dna-graph/`).

```mermaid
flowchart TD
    subgraph Repositorio ["Repositório Real de Código"]
        A[Arquivos Fonte: PHP, TS/JS, Python, SQL, MD]
        B[Histórico Git: Commits, Numstat, Autores]
    end

    subgraph Extracao ["1. Motor de Busca & Descoberta"]
        C[git ls-files / Auto-Discovery] --> D[Parser AST Determinístico]
        D -->|Símbolos & Relações| E[(SQLite: index.db)]
        B -->|Git Log & Numstat| F[Git Analyzer Service]
        F -->|Commits, Churn, Co-commits| E
    end

    subgraph GraphRAG ["2. Síntese GraphRAG & Projeção"]
        E --> G[Overview Agent]
        G -->|.dna-graph/overview.md| E
        E --> H[RAGService: build_minimum_pilot_graph]
        H -->|Nós Nível 0, 1, 2 + Arestas + Heatmaps| I[GraphResponse JSON]
    end

    subgraph Frontend ["3. Interface do Usuário (React + Cytoscape)"]
        I --> J[GraphCanvas: Canvas Cytoscape com Gradiente Térmico]
        I --> K[DetailsPanel: Painel Lateral com Métricas & Hotspots]
        I --> L[NodeInspectionModal: Visualizador de Arquivos & Timeline Git]
    end
```

---

## 🔎 2. Camada 1: O Que o Motor de Busca Encontra

A indexação sintática é executada pelo [`CodeParserService`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/code_parser_service.py) e persistida no [`SQLiteIndexService`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py). Ela opera **sem custos de LLM**, em milissegundos e de forma 100% determinística.

### 2.1 Descoberta Universal de Arquivos (Auto-Discovery)
- **Descoberta via `git ls-files`**: Em repositórios Git, o indexador utiliza o inventário nativo do Git, herdando automaticamente regras de `.gitignore` sem varreduras lentas de diretórios.
- **Fallback Recursivo Seguro**: Em pastas sem Git, realiza varredura com blacklist automática para diretórios de ruído (`node_modules`, `vendor`, `.git`, `dist`, `build`, caches) e ignora arquivos binários/minificados.
- **Categorização Automática**:
  - `code`: Arquivos de linguagens analisadas (`.py`, `.php`, `.js`, `.ts`, `.jsx`, `.tsx`, `.sql`, `.blade.php`, etc.).
  - `doc`: Documentações textuais (`.md`, `.txt`, `.rst`, `.adoc`).
  - `config`: Arquivos estruturais e de ambiente (`composer.json`, `package.json`, `Dockerfile`, `.env.example`, etc.).

### 2.2 Ontologia Universal de Símbolos
O parser analisa o código-fonte e extrai entidades para a tabela `symbols`:

| Tipo de Símbolo (`symbol_type`) | O que representa | Fontes Detectadas | Exemplo Extraído |
| :--- | :--- | :--- | :--- |
| **`class`** | Entidades, controllers, services, models e repositórios | Python, PHP, JS, TS | `class InspectionController` |
| **`function` / `method`** | Ações de negócio, endpoints de função, utilitários | Python `def`, PHP `function`, JS arrow/function | `public function approveReport()` |
| **`route`** | Endpoints de API limpos e normalizados | Laravel `Route::get/post`, Express, FastAPI `@app.get` | `POST /api/v1/inspections/{id}/sync` |
| **`table`** | Esquemas de banco de dados e persistência | Migrações Laravel, SQLAlchemy, DDL SQL | `Table: inspections_records` |
| **`component`** | Elementos visuais e telas | Componentes React/Vue, Templates Blade/Jinja | `<InspectionHeader />` ou `dashboard.blade.php` |

> **Filtro de Qualidade de Rotas**: O motor possui regras estritas para eliminar interpolações dinâmicas mal formatadas (ex.: variáveis JavaScript brutas ou strings de templates quebradas), indexando apenas rotas canônicas utilizáveis.

### 2.3 Relações Semânticas Extraídas
O motor não apenas identifica símbolos isolados, mas constrói a malha de dependências na tabela `relations`:
- **`import`**: Módulos e bibliotecas importadas por um arquivo.
- **`inherits`**: Relações de herança orientada a objetos (`extends`, `implements`, `use Trait`).
- **`handles`**: Vincula diretamente uma rota HTTP ao seu respectivo Controller e método executor.
- **`relates_to`**: Relações de entidades ORM (ex.: `belongsTo`, `hasMany`).
- **`renders`**: Vincula Controllers aos componentes de interface ou views que eles disparam.
- **`references`**: Conexões de chaves estrangeiras entre tabelas de banco de dados.

---

## 🔥 3. Camada 2: A Dimensão Temporal (Fase 2 - Motor de Evolução Git)

Um dos maiores problemas de diagramas de arquitetura tradicionais é que todos os módulos parecem iguais: uma classe legada de 5 anos atrás parece tão relevante quanto o módulo de pagamentos alterado ontem.

A **Fase 2** resolve isso com o [`GitAnalyzerService`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/git_analyzer_service.py), trazendo o **tempo** para dentro do grafo.

```text
 ┌────────────────────────┐      ┌─────────────────────────┐
 │ Histórico Git          │ ---> │ Frequência (Commits)    │
 │ (git log --numstat)    │      │ Churn (Linhas +/-)      │
 └────────────────────────┘      │ Recência (Data Última)  │
                                 └────────────┬────────────┘
                                              ▼
                                 ┌─────────────────────────┐
                                 │ Risk Score (0.0 a 1.0)  │
                                 │ Classificação Térmica   │
                                 │ (Critical, High, Med)   │
                                 └────────────┬────────────┘
                                              ▼
                                 ┌─────────────────────────┐
                                 │ Acoplamento Temporal    │
                                 │ (Co-commits entre nós)  │
                                 └─────────────────────────┘
```

### 3.1 Extração Bruta e Tratamento de Renames
O motor executa `git log` estruturado com delimitadores controlados (`COMMIT|hash|author|email|date|msg`) e `--numstat`.
- **Tratamento de Renomeações**: Normaliza notações de renome do Git (ex.: `{old => new}/path.py` ou `old.py => new.py`), mantendo a rastreabilidade contínua do arquivo.
- **Suporte a Monorepos e Subpastas**: Com `get_git_repo_info`, detecta automaticamente se o projeto é a raiz do repositório ou uma subpasta, filtrando apenas as alterações relevantes.

### 3.2 Cálculo de Churn, Recência e Score de Risco (Hotspots)
Para cada arquivo, o motor calcula:
1. **Frequência de Alteração**: Total de commits nos quais o arquivo foi modificado.
2. **Volume de Churn**: Linhas adicionadas (`+`) e removidas (`-`).
3. **Peso de Recência**:
   - Alterado há ≤ 7 dias: Peso `1.0`
   - Alterado há ≤ 30 dias: Peso `0.8`
   - Alterado há ≤ 90 dias: Peso `0.5`
   - Alterado há ≤ 180 dias: Peso `0.3`
   - Mais antigo: Peso `0.1`

A fórmula de **Risk Score** equilibra frequência, volume e recência:
$$\text{Risk Score} = 0.50 \times \text{FreqScore} + 0.25 \times \text{ChurnScore} + 0.25 \times \text{RecencyWeight}$$

Arquivos com pontuação elevada são classificados como:
- **`critical`**: Áreas de instabilidade severa, retrabalho contínuo ou regras críticas de negócio em transição.
- **`high`**: Zonas de manutenção frequente.
- **`medium`**: Módulos ativos moderados.
- **`low`**: Código maduro e estável.

### 3.3 Acoplamento Temporal (`calculate_temporal_coupling`)
Dois arquivos podem não importar um ao outro diretamente, mas se o desenvolvedor quase sempre altera ambos no mesmo commit (ex.: `InspectionController.php` e `inspection_validator.js`), existe uma **dependência implícita de negócio**. O motor identifica esses pares e registra a contagem de co-commits.

### 3.4 Histórico Granular por Símbolo (`get_symbol_commits`)
Usando o Git pickaxe (`git log -S <symbol_name>`), o sistema é capaz de descobrir quais commits históricos mexeram em uma função ou classe específica, permitindo inspecionar o histórico no nível de símbolo.

---

## 🧠 4. Camada 3: Como o GraphRAG Transforma Tudo em Grafos

A transformação dos dados indexados em um grafo estruturado ocorre em [`RAGService.build_minimum_pilot_graph`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/rag_service.py). O GraphRAG sintetiza o conhecimento em uma hierarquia estrita de 3 níveis:

### 4.1 Hierarquia de Níveis dos Nós

```text
NÍVEL 0: [Projeto Raiz]
   │
   ├── NÍVEL 1: [Visão Geral (.dna-graph/overview.md)]
   ├── NÍVEL 1: [Código & AST (x arquivos, y símbolos)]
   │      │
   │      ├── NÍVEL 2: [Rotas de API extraídas]
   │      ├── NÍVEL 2: [Classes e Entidades principais]
   │      └── NÍVEL 2: [Tabelas de Banco de Dados]
   │
   ├── NÍVEL 1: [Evolução Git (Commits & Autores)]
   │      │
   │      └── NÍVEL 2: [🔥 Hotspots de Manutenção Críticos]
   │
   ├── NÍVEL 1: [Documentação do Projeto]
   └── NÍVEL 1: [Configurações e Build]
```

- **Nível 0 (`Project`)**: Nó mestre que encapsula o repositório como um todo.
- **Nível 1 (`Module`)**: Grandes módulos conceituais:
  - `Visão Geral`: Aponta para a síntese cognitiva produzida pelo [`OverviewAgent`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/overview_agent.py).
  - `Código & AST`: O repositório dos símbolos estruturais.
  - `Evolução Git`: O resumo temporal da atividade dos desenvolvedores.
  - `Documentação` e `Configurações`: Metadados e contexto.
- **Nível 2 (`Feature` / `Entity`)**: Elementos concretos de código e risco:
  - Nós de Rotas (`POST /api/v1/...`).
  - Nós de Classes e Tabelas.
  - Nós de **Hotspots (`🔥 nome_do_arquivo`)**, enriquecidos com seu nível de risco e métricas de churn.

### 4.2 Tipos e Semântica de Arestas (`Edges`)

| Tipo de Aresta | Significado Semântico | Origem dos Dados |
| :--- | :--- | :--- |
| **`possui`** | Relação de pertencimento e decomposição modular | Hierarquia do projeto e módulos |
| **`depende_de`** | Precedência lógica ou dependência arquitetural | Síntese de documentação e chamadas |
| **`bloqueia`** | Indica que um nó bloqueia a conclusão de outro | Análise de impacto e status |
| **`comitado_junto`** | **Acoplamento temporal**: arquivos frequentemente alterados juntos | `git_co_commits` (Fase 2) |

---

## 🖥️ 5. Lógica Visual e Interativa na Interface do Usuário

A experiência no frontend React reflete essa união entre código sintático e atividade Git em três componentes fundamentais:

### 5.1 O Canvas Interativo ([`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx))
Construído com **Cytoscape.js** e o layout hierárquico **Dagre**:
1. **Dimensionamento por Nível**: Nós do Nível 0 possuem diâmetro de `92px`, Nível 1 `78px` e Nível 2 `66px`.
2. **Destaque Incandescente Térmico (Heatmap)**:
   - Nós comuns exibem a cor do status de desenvolvimento (Verde = Concluído, Âmbar = Em andamento, Azul = Pendente).
   - Nós de **Hotspot Crítico (`critical`)** e arquivos com alta taxa de risco são envelopados por um contorno vermelho incandescente (`#dc2626` / `#fda4af`) com sombra difusa pulsante (`rgba(239, 68, 68, 0.9)`).
   - Hotspots de risco alto recebem contorno laranja incandescente (`#fb923c`).
3. **Arestas de Acoplamento Temporal**:
   - Arestas de hierarquia e dependência são sólidas (azuis ou âmbar).
   - Arestas do tipo **`comitado_junto`** são desenhadas em **linha tracejada roxa neon (`#c084fc`)**, permitindo que o desenvolvedor identifique visualmente o acoplamento temporal que não aparece nos imports de código.

### 5.2 O Painel Lateral de Controle ([`DetailsPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx))
O painel atua como um inspetor reativo de dois estados:
- **Estado 1: Visão Geral do Projeto (Nenhum nó selecionado)**:
  - Barra de progresso de completude do projeto.
  - Grid com contadores de nós e relacionamentos.
  - **Card de Evolução Git & Hotspots**: Mostra total de commits, contagem de autores únicos, último commit realizado (autor, data e mensagem) e uma lista dos **Top Hotspots** com badges de risco (`CRITICAL`, `HIGH`, `MEDIUM`). Clicar em um hotspot abre imediatamente a inspeção de seus arquivos.
- **Estado 2: Inspeção do Nó Selecionado**:
  - Seletor de status funcional (`Pendente`, `Em andamento`, `Concluído`, `Bloqueado`).
  - **Card de Calor de Manutenção (Git Churn)**: Exibe a frequência de commits que atingiram aquele elemento, o churn de linhas adicionadas/removidas e o último autor a comitar nele.
  - Navegador de Dependências: Listas clicáveis de *"Depende de"* e *"Bloqueia"* com navegação instantânea pelo grafo.

### 5.3 O Modal de Inspeção e Evidências ([`NodeInspectionModal.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/NodeInspectionModal.jsx))
Permite investigar a prova concreta por trás de qualquer nó do grafo:
- **Coluna Esquerda**: Lista os arquivos mapeados para aquele nó, exibindo tamanho, quantidade de símbolos AST e badge de calor (`🔥 critical`).
- **Coluna Direita (Visualizador com 3 Abas)**:
  - **Aba Código**: Exibe o código-fonte real com realce de sintaxe e barra horizontal de símbolos AST extraídos.
  - **Aba Visualização**: Renderiza documentação Markdown formatada.
  - **Aba Histórico Git**: Exibe o banner térmico do arquivo, lista de **arquivos frequentemente comitados juntos** (com contador de co-commits) e a **linha do tempo cronológica** dos commits que alteraram o arquivo (hash, autor, data e mensagem).

---

## ⚡ 6. Resumo do Ciclo de Vida: Por Que Essa Arquitetura é Superior

1. **Determinismo em Milissegundos**: A AST e o Git rodam localmente sem gastar tokens de IA, garantindo que 100% dos arquivos reais do repositório existam no banco com dados confiáveis.
2. **Contexto Temporal Real**: A IA e o desenvolvedor sabem onde o código está mudando com frequência e onde estão as zonas de risco, evitando alterações cegas em arquivos altamente instáveis.
3. **Rastreabilidade Bidirecional**: Todo nó no Cytoscape pode ser rastreado até sua linha de código exata, suas funções AST e os commits reais do repositório Git.
4. **Base para a Fase 3**: As notas conceituais em `.dna-graph/` (formato Obsidian) utilizarão esses dados consolidados de AST e Git para criar uma síntese técnica perene e de altíssima fidelidade.
