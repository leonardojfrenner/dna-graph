# Estratégia Mestra de Execução: DNA Graph - Segundo Cérebro Técnico

> **Documento Guia de Arquitetura e Roteiro de Implementação**
> **Branch**: `fase003-nova-arquitetura`
> **Última Atualização**: 09/10/2026 (Refinado com 5 Ajustes Arquiteturais)

---

## 🎯 1. Visão Geral do Sistema

O **DNA Graph** não é apenas um visualizador de código com GraphRAG. Trata-se de um **Segundo Cérebro Técnico Persistente** que aprende sobre repositórios de código reais vinculados dinamicamente via interface frontend, mantém o conhecimento atualizado de forma incremental e permite investigar o software em múltiplos níveis de profundidade:

$$\text{Visão do Produto} \longrightarrow \text{Domínios} \longrightarrow \text{Arquitetura} \longrightarrow \text{Componentes} \longrightarrow \text{Código (AST)} \longrightarrow \text{Histórico Git (Heatmap)}$$

---

## 📐 2. Princípios Arquiteturais Fundamentais

1. **Separação Rígida de Responsabilidades**:
   - **Indexador (AST & Git Analyzer)**: 100% determinístico. Extrai fatos verificáveis (classes, funções, imports, hashes, commits) com **zero gasto de tokens LLM**.
   - **Agentes Cognitivos (LLM)**: Consomem os fatos determinísticos para interpretar o significado, sintetizar a visão de produto e manter as notas `.md`.
2. **Fonte Única da Verdade para Fatos Estruturais (SQLite)**:
   - Toda a Memória 1 (hashes de arquivos, AST, dependências e métricas Git) reside exclusivamente no banco **SQLite (`.cache/index.db`)**. Evita-se duplicar dados em arquivos JSON legados.
3. **Rastreabilidade de Evidências nas Notas Cognitivas**:
   - Cada afirmação importante gerada pelos agentes na Memória 2 deve conter tags explícitas de origem:
     - `[Fato observável]`: Extraído diretamente da AST, filesystem ou histórico Git.
     - `[Documentado]`: Lido de arquivos de documentação (`README.md`, docstrings, configs).
     - `[Inferência IA]`: Conclusão ou interpretação sintetizada pelo LLM.
4. **Atualização Incremental Orientada a Impacto**:
   - Uma alteração de código reindexa os hashes no SQLite, consulta a rede de dependências e aciona **apenas os agentes e documentos cognitivos diretamente afetados**, preservando o conhecimento válido anterior.
5. **Grafo Mínimo no Piloto (Fase 1)**:
   - A Fase 1 não aguarda a construção do GraphRAG completo; ela entrega um **Grafo Mínimo** (nós de produto, módulos principais e evidências vinculadas) para validar o ciclo completo desde a primeira camada.

---

## 🏛️ 3. Arquitetura de Memória em 3 Camadas

```mermaid
flowchart TD
    subgraph S1[1. Repositório Real Vinculado Dinamicamente]
        A[Código-Fonte .py, .js, .ts] --- B[Git & Commits]
        B --- C[Documentação & Configs]
    end

    subgraph M1[Memória 1: Evidências Técnicas]
        D[Indexador Determinístico: AST / Hashes / Git]
        E[(SQLite: .cache/index.db)]
    end

    subgraph M2[Memória 2: Conhecimento Cognitivo]
        F[Agentes LLM por Camada]
        G[".dna-graph/ (Arquivos .md com Frontmatter, Wikilinks e Rastreabilidade)"]
    end

    subgraph M3[Memória 3: Grafo Consolidado]
        H[GraphRAG Engine / Subgrafo Mínimo]
        I[Grafo de Relações & Recuperação de Vizinhanças]
    end

    subgraph UI[Interface de Investigação]
        J[Frontend React + Cytoscape.js + Inspeção por Profundidade]
    end

    S1 --> D --> E
    E --> F --> G
    G --> H --> I
    I --> J
```

### Detalhamento das Camadas de Memória:

| Camada | Tipo | Formato / Armazenamento | Conteúdo & Responsabilidade |
| :--- | :--- | :--- | :--- |
| **Memória 1** | **Evidências Técnicas** | **SQLite (`.cache/index.db`)** | Fatos determinísticos e rastreáveis: Hashes por arquivo/símbolo, árvore AST, chamadas, dependências, rotas, churn Git, autores. |
| **Memória 2** | **Conhecimento Cognitivo** | **`.dna-graph/*.md`** no projeto | Notas Markdown legíveis por humanos e Obsidian com `frontmatter` YAML, `[[wikilinks]]` e tags de rastreabilidade (`[Fato]`, `[Documentado]`, `[Inferência]`). |
| **Memória 3** | **Grafo Consolidado** | Modelo **`GraphResponse` / GraphRAG** | Grafo unificado de entidades reais (módulos, serviços, domínios, rotas) e suas relações estruturais e temporais com subgrafos recuperáveis. |

---

## 🤖 4. Agentes Cognitivos por Camada e Contratos

| Agente | Arquivo de Memória | Contrato & Responsabilidade |
| :--- | :--- | :--- |
| **Visão do Produto** | `.dna-graph/overview.md` | Sintetizar o propósito do produto, funcionalidades principais, perfis de usuário e integrações externas com base nas evidências. |
| **Domínios de Negócio** | `.dna-graph/domains.md` | Mapear áreas de negócio (ex: Catálogo, Checkout, Auth) e suas interações conceituais. |
| **Arquitetura** | `.dna-graph/architecture.md` | Identificar padrões arquiteturais, fronteiras entre módulos, fluxos de dados e riscos estruturais. |
| **Componentes** | `.dna-graph/components.md` | Explicar o papel de cada serviço/módulo, responsabilidade técnica, dependências e criticidade. |
| **Código & AST** | Indexador Estático (com LLM sob demanda) | Extrair estruturas de código, assinaturas de funções, rotas de API e acoplamento de símbolos. |

---

## 🔄 5. Fluxo de Atualização Incremental (Delta por Impacto)

```mermaid
flowchart TD
    A[Repositório Vinculado] --> B[Indexador recalcula hashes em .cache/index.db]
    B --> C{Detectou alterações?}
    
    C -- Sim --> D[Reindexar apenas AST e Git dos arquivos modificados]
    C -- Não --> E[Manter memória e grafo intactos]

    D --> F[Propagação de Impacto: Consultar grafo para identificar nós/camadas afetadas]
    F --> G[Agentes acionados APENAS para as camadas afetadas]
    G --> H[Atualizar notas em .dna-graph/ mantendo trechos válidos anteriores]
    H --> I[Recalibrar Grafo Consolidado no Backend]
    I --> J[Atualizar Interface da UI]
```

---

## 🚦 6. Roteiro de Implementação & Critérios de Aceitação

### 📍 Fase 1: Ciclo Piloto Completo (Mapeador AST + Hashes SQLite + Grafo Mínimo + Overview Agent)

**Objetivo**: Provar end-to-end que o DNA Graph aprende sobre um repositório real vinculado dinamicamente, registra o conhecimento rastreável e se atualiza incrementalmente por impacto.

#### 📋 Critérios de Conclusão da Fase 1 (0 de 8 validados):
- [ ] **1. Vincular Repositório Real**: Vincular dinamicamente qualquer repositório real pela interface (`POST /databases/link`).
- [ ] **2. Detecção de Mudanças por Hashes**: Descobrir arquivos e persistir hashes no SQLite (`.cache/index.db`) para detecção de deltas.
- [ ] **3. Extração AST Determinística**: Parser estático (`code_parser_service.py`) para extrair símbolos, chamadas, rotas e imports sem gastar tokens LLM.
- [ ] **4. Contexto sem Poluição**: Ler documentação (`README.md`, configs) como contexto de entrada dos agentes, sem criar nós de documentos ruidosos no grafo.
- [ ] **5. Visão Geral Rastreável (`overview_agent.py`)**: Gerar `.dna-graph/overview.md` com evidências classificadas (`[Fato]`, `[Documentado]`, `[Inferência]`).
- [ ] **6. Visualização do Grafo Mínimo na UI**: Exibir a visão geral e o subgrafo inicial de produto/módulos na interface React Cytoscape.
- [ ] **7. Reaprendizado Incremental Por Impacto**: Alterar um arquivo no projeto e comprovar que o sistema reindexa apenas a AST afetada e aciona apenas os nós/documentos impactados.
- [ ] **8. Preservação de Conhecimento Válido**: Garantir que informações não afetadas permanecem intactas no `.dna-graph/overview.md`.

---

### 📍 Fases Subsequentes (Expansão do Sistema)

* **Fase 2: Motor de Evolução Git & Heatmap de Manutenção** (`git_analyzer_service.py`, churn, recência, acoplamento temporal no SQLite e gradientes na UI).
* **Fase 3: Agentes Cognitivos & Memória Declarativa Obsidian** (Agentes de Domínios, Arquitetura e Componentes gerando notas interligadas).
* **Fase 4: Leitor de Grafo Cognitivo & GraphRAG Engine** (Fusão incremental completa de evidências + busca semântica + subgrafos por vizinhança).
* **Fase 5: Interface Interativa Multi-Profundidade** (Navegação dinâmica por profundidade de investigação no Frontend Cytoscape.js).

---

> **Princípio de Ouro**: A Memória 1 (SQLite) traz os fatos determinísticos; a Memória 2 (`.dna-graph/`) traz a explicação dos agentes com rastreabilidade; a Memória 3 (GraphRAG) entrega a navegação e a recuperação de contexto.
