# Como o Agente Enxerga o Grafo Renderizado na Interface

Este documento explica em detalhes **como a IA consegue saber com precisão cirúrgica o que está desenhado na tela do usuário**, como os dados brutos de código e Git se transformam em nós e arestas visuais, e como essa observabilidade em tempo real guia as decisões de arquitetura e pair programming no **DNA Graph**.

---

## 🎯 1. Visão Geral: Não é Adivinhação, é Rastreabilidade Determinística

Quando um desenvolvedor pergunta:
> *"Você consegue saber o que foi renderizado como grafo na interface?"*

A resposta é **sim, em múltiplos níveis de observabilidade**. A IA não "adivinha" nem depende de lembranças genéricas: ela tem acesso à **cadeia completa da verdade**, desde a extração estática do código no disco até os nós renderizados no DOM pelo Cytoscape.js.

Essa observabilidade opera em 3 camadas:
1. **Camada de Dados & Persistência**: Acesso direto ao SQLite ([`sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py)) e aos caches JSON gerados ([`inspecflow_ai_graph.json`](file:///c:/Users/leona/ws-antigravity/dna-graph/.cache/inspecflow_ai_graph.json)).
2. **Camada de Contrato & API**: Conhecimento exato dos contratos REST retornados pelo backend FastAPI ([`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py) e [`rag_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/rag_service.py)).
3. **Camada de Física Visual do Frontend**: Domínio pleno do código do componente de renderização ([`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx)), incluindo mapeamento de cores HSL, regras de contorno térmico, layout de forças e dimming interativo.
4. **Camada de Inspeção Viva (Browser Subagent)**: A IA possui ferramentas integradas para abrir um navegador headless, navegar até `http://localhost:5173`, capturar o DOM e tirar screenshots reais da interface a qualquer momento.

---

## 🔄 2. A Cadeia da Verdade (Do Código ao Pixel)

```mermaid
flowchart TD
    subgraph S1["1. Código & Repositório Real"]
        AST["Parser AST Determinístico<br/>(PHP, Py, JS/TS, SQL)"]
        GIT["Git Evolution Engine<br/>(Commits, Churn, Co-commits)"]
    end

    subgraph S2["2. Persistência & SQLite"]
        DB["SQLite (.cache/index.db)<br/>Tabelas: files, symbols, relations,<br/>git_commits, git_file_churn, git_co_commits"]
        CACHE["Cache JSON (.cache/{id}_graph.json)<br/>Contrato GraphResponse Pydantic"]
    end

    subgraph S3["3. Backend API (FastAPI :8000)"]
        ENDPOINT["GET /databases/{id}/graph<br/>RAGService.build_minimum_pilot_graph"]
    end

    subgraph S4["4. Frontend React & Cytoscape (:5173)"]
        APP["App.jsx (Single Source of Truth)<br/>selectedNodeId, graphData"]
        CY["GraphCanvas.jsx (Cytoscape.js)<br/>Layout COSE + Regras CSS + Dimming"]
        PANEL["DetailsPanel.jsx<br/>Métricas térmicas, autores e commits"]
    end

    AST --> DB
    GIT --> DB
    DB --> CACHE
    CACHE --> ENDPOINT
    ENDPOINT --> APP
    APP --> CY
    APP --> PANEL
```

---

## 🔬 3. Radiografia Exata do Grafo Ativo em Tela (`inspecflow_ai`)

Consultando os dados reais servidos neste instante pela API e carregados no frontend para o projeto vinculado (`inspecflow_ai`), sabemos que o grafo possui **40 nós** e **46 relacionamentos**, divididos nas seguintes estruturas exatas:

### Tabela 1: Estrutura Macro do Grafo Ativo

| Nível | Tipo | Identificador (`id`) | Nome Renderizado no Nó | Status Visual | Dimensões & Estilo |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **0** | `Project` | `inspecflow_ai` | Projeto inspecflow_ai | `completed` | Diâmetro: 92px, Verde Sólido (`#059669`) |
| **1** | `Module` | `inspecflow_ai_overview` | Visão Geral (.dna-graph/overview.md) | `completed` | Diâmetro: 78px, Verde |
| **1** | `Module` | `inspecflow_ai_code_ast` | Código & AST (573 arquivos) | `completed` | Diâmetro: 78px, 2.297 símbolos |
| **1** | `Module` | `inspecflow_ai_docs` | Documentação (9 arquivos) | `completed` | Diâmetro: 78px, Verde |
| **1** | `Module` | `inspecflow_ai_configs` | Configurações (9 arquivos) | `completed` | Diâmetro: 78px, Verde |
| **1** | `Module` | `inspecflow_ai_git_evolution` | Evolução Git (86 commits, 2 autores) | `completed` | Diâmetro: 78px, Metadados Git |

---

### Tabela 2: Top Hotspots Térmicos de Risco Renderizados

Conectados diretamente ao módulo `Evolução Git`, estão os nós que sofreram maior atrito e churn no histórico Git do repositório:

| Nó Renderizado | Arquivo Alvo no Repositório | Commits | Churn (+ / -) | Risco Calculado | Cor no Canvas |
| :--- | :--- | :---: | :---: | :---: | :--- |
| 🔥 **`api.php`** | `routes/api.php` | 32 | +887 / -251 | **60% (CRITICAL)** | Vermelho Neon (`#dc2626`), Glow forte |
| 🔥 **`web.php`** | `routes/web.php` | 31 | +663 / -268 | **58% (CRITICAL)** | Vermelho Neon (`#dc2626`), Glow forte |
| 🔥 **`ServiceInspectionController.php`** | `app/Http/Controllers/...` | 18 | +2.342 / -752 | **42.5% (HIGH)** | Borda Laranja Incandescente (`#fb923c`) |
| 🔥 **`sidebar.blade.php`** | `resources/views/layouts/...` | 19 | +474 / -47 | **38.3% (HIGH)** | Borda Laranja Incandescente |
| 🔥 **`dashboard.blade.php`** | `resources/views/dashboard.blade.php` | 13 | +1.869 / -469 | **33.0% (HIGH)** | Borda Laranja Incandescente |
| 🔥 **`composer.lock`** | `composer.lock` | 7 | +10.739 / -555 | **38.4% (MEDIUM)** | Borda Âmbar / Amarela |
| 🔥 **`InspectionService.php`** | `app/Services/Inspection/...` | 12 | +1.529 / -232 | **25.1% (MEDIUM)** | Borda Âmbar / Amarela |
| 🔥 **`create.blade.php`** | `resources/views/inspections/...` | 11 | +3.820 / -1.916 | **32.4% (MEDIUM)** | Borda Âmbar / Amarela |
| 🔥 **`inspection-form.blade.php`** | `resources/views/livewire/...` | 10 | +3.087 / -322 | **25.7% (MEDIUM)** | Borda Âmbar / Amarela |
| 🔥 **`InspectionController.php`** | `app/Http/Controllers/Api/...` | 11 | +966 / -133 | **22.1% (MEDIUM)** | Borda Âmbar / Amarela |

---

### Tabela 3: Relações e Arestas Renderizadas

O Cytoscape.js estiliza as 46 arestas de acordo com sua semântica matemática:

| Tipo da Aresta | Cor no Canvas | Estilo de Linha | Significado Arquitetural |
| :--- | :--- | :--- | :--- |
| `possui` | Azul Claro (`#38bdf8`) | Sólida com flecha triangular | Hierarquia estrutural (Projeto possui Módulo). |
| `depende_de` | Laranja Dourado (`#f59e0b`) | Sólida com flecha triangular | Dependência funcional direta entre componentes. |
| `comitado_junto` | **Roxo Neon (`#c084fc`)** | **Tracejada `[6, 4]` sem flecha** | **Acoplamento Temporal Git**: arquivos que frequentemente são comitados juntos no mesmo commit (ex: rotas alteradas em conjunto com seus controllers). |

---

## 🎨 5. A Física Visual do Cytoscape (Como os Dados Viram Formas)

Em [`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx), o grafo é renderizado sob regras estritas que o agente conhece perfeitamente:

1. **Algoritmo de Força (Layout `cose`)**:
   * Os nós se repelem como partículas carregadas eletricamente (`gravity: 80`, `idealEdgeLength: 110`).
   * As arestas funcionam como molas elásticas (`edgeElasticity: 100`).
   * O posicionamento é **estático após o cálculo inicial** (`randomize: false, animate: false`), garantindo que os nós não fiquem pulando na tela durante a navegação.
2. **Cálculo de Diâmetro Hierárquico**:
   * Nível 0 (Projeto): **92px**
   * Nível 1 (Módulos): **78px**
   * Nível 2 (Features / Hotspots): **66px**
   * Nível 3 (Passos / Tarefas): **54px**
3. **Efeito Dimming por Isolamento**:
   * Quando o usuário clica em um nó qualquer (ex: `🔥 ServiceInspectionController.php`):
     * O nó clicado ganha borda branca de **5px** e brilho branco expandido (`shadow-blur: 30`).
     * As arestas conectadas a ele ficam em **branco sólido 100% visível** (`#ffffff`).
     * **Todos os demais nós e arestas do sistema sofrem dimming para 25% de opacidade** (`opacity: 0.25`), permitindo focar instantaneamente no subgrafo daquele componente sem ruído visual.
4. **Sincronia com o Painel Lateral ([`DetailsPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx))**:
   * A ID imutável do nó é enviada para o painel, que renderiza os dados de commits (`commit_count`), linhas adicionadas/deletadas, último autor (`Leonardo Renner`), e a lista de dependências imediatas.

---

## 👁️ 6. A Inspeção Visual Direta (Browser Subagent)

Além de conhecer a estrutura de dados, o código e as regras de renderização CSS/Cytoscape, a IA tem à disposição a ferramenta **`browser_subagent`**.

Quando acionado, esse agente do navegador:
1. Abre uma sessão Chromium controlada em `http://localhost:5173`.
2. Lê a árvore DOM real gerada pelo React e pelo Cytoscape.
3. Captura **screenshots em alta resolução** e **gravações WebP** da tela do usuário.
4. Consegue verificar se algum nó está sobreposto, se o texto foi truncado ou se o contraste das cores está legível.

---

## 💡 Conclusão

Essa transparência é o que permite ao agente de IA:
* Propor mudanças que respeitam a escala da tela.
* Entender imediatamente quando um subgrafo está poluído ou ilegível (*efeito "teia de aranha"*).
* Sugerir agrupamentos que fazem sentido para a mente do desenvolvedor, em vez de inventar caixas abstratas.
* Validar a integridade técnica do sistema após cada alteração, garantindo que nada quebre na interface.
