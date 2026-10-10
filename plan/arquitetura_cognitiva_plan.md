# Plano de Implementação: Arquitetura Cognitiva + Evolução Git + Heatmap

Este plano detalha o desenvolvimento do novo motor do **DNA Graph**, que analisa repositórios de código real utilizando **Tree-sitter/AST**, **Histórico de Commits e Evolução Temporal do Git**, **Arquitetura de Memória Incremental por Deltas**, **Agentes de Extração LLM** e **Arquitetura de Segundo Cérebro (Obsidian Markdown)**.

---

## 🎯 Objetivo Geral

Transformar o DNA Graph em uma plataforma capaz de ler qualquer projeto de código fonte real (`.py`, `.js`, `.ts`, etc.), mapear seu **histórico de evolução e mapa de calor de manutenção via Git**, extrair sua estrutura estática via AST, gerenciar uma **memória persistente por deltas**, acionar agentes de IA para sintetizar camadas cognitivas em formato Markdown (`.md` com `[[wikilinks]]`), e renderizar o grafo de conhecimento interativo GraphRAG com indicadores visuais de risco e complexidade.

---

## 🧠 Arquitetura de Memória & Evolução (3 Camadas)

1. **Memória Sintática & Histórico Git (`.cache/manifest.json` & PyDriller/Git)**:
   - Extrai histórico de commits, contagem de alterações (*churn*), autores e datas por módulo/arquivo.
   - Guarda hashes (MD5/SHA256) dos arquivos para detecção de **Deltas de Código**.
2. **Memória Declarativa de Longo Prazo (`.dna-graph/` no Projeto)**:
   - Guardada na pasta `.dna-graph/` no próprio projeto (compatível com Obsidian).
   - Armazena notas fragmentadas por módulo, decisão (ADR), histórico de incidentes e regras de negócio ligadas por `[[wikilinks]]`.
3. **Memória Episódica & Fusão de Grafos (`GraphResponse`)**:
   - Mescla incrementalmente os nós e arestas com indicadores de calor de manutenção (*Heatmap Nodes*).

---

## 🗺️ Roadmap de Implementação por Fases

### 📍 Fase 1: Mapeador Sintático de Código Fonte (AST Engine) + Hashing
* **Meta**: Fazer a varredura física do repositório real, calcular hashes de arquivos e extrair o inventário de código estático.
* **Componentes**:
  - `code_parser_service.py` no backend.
  - Suporte a parsers sintáticos (Tree-sitter / AST de Python e JavaScript).
* **Entregáveis**:
  - Leitura de arquivos `.py` e `.js` dentro de `TARGET_PROJECT_PATH`.
  - Cálculo e persistência de hashes em `.cache/manifest.json`.
  - Extração de símbolos: Classes, Funções, Decoradores, Rotas de API e Imports.

---

### 📍 Fase 2: Motor de Evolução Git, Índice & Heatmap de Manutenção
* **Meta**: Analisar o histórico de commits do repositório Git para mapear frequência de mudanças, zonas de alto risco (Hotspots) e acoplamento temporal.
* **Componentes**:
  - `git_analyzer_service.py` e `code_indexer_service.py`.
* **Entregáveis**:
  - Extração de métricas Git: número de commits por arquivo, autores, última alteração e acoplamento temporal.
  - Mapeamento de relações de dependência sintática + dependência temporal (arquivos que costumam mudar juntos).
  - Classificação de risco/calor: `High Maintenance (Hotspot)`, `Medium`, `Stable`.

---

### 📍 Fase 3: Agentes Cognitivos & Memória Declarativa em Markdown (.dna-graph/ Obsidian)
* **Meta**: Agentes LLM que consomem os deltas de código e o histórico Git para construir a memória declarativa persistente.
* **Componentes**:
  - `cognitive_agent_service.py`.
  - Estrutura de saída no diretório `.dna-graph/` dentro do projeto real.
* **Entregáveis**:
  - **Agente 1 (Visão Geral & Arquitetura)**: Gera `overview.md` e `architecture.md`.
  - **Agente 2 (Módulos & Hotspots)**: Gera notas de módulos detalhando funções, responsáveis recentes e nível de manutenção.
  - **Agente 3 (Regras de Negócio & ADRs)**: Identifica decisões de arquitetura e gera notas ADR (`ADR-001.md`, `ADR-002.md`).
  - Todas as notas conterão **YAML Frontmatter** e **`[[wikilinks]]`**.

---

### 📍 Fase 4: Leitor de Grafo Cognitivo no Backend (GraphRAG Incremental)
* **Meta**: Ler a estrutura da memória `.dna-graph/` e o histórico Git para realizar o *merge* no Grafo JSON para a API.
* **Componentes**:
  - `cognitive_graph_builder.py`.
* **Entregáveis**:
  - Construção do modelo Pydantic `GraphResponse` (Nodes & Edges) com metadados de calor (`churn_rate`, `last_commit_date`, `commits_count`).
  - Subgrafo de dependências técnicas e impacto.

---

### 📍 Fase 5: Interface Interativa & Mapa de Calor (Frontend React + Cytoscape)
* **Meta**: Renderização visual do Grafo com destaque de calor (Hotspots), inspeção de commits e análise de impacto.
* **Componentes**:
  - `GraphCanvas.jsx` (Cytoscape.js com gradiente visual por nível de manutenção/churn).
  - `DetailsPanel.jsx` (Inspeção de nó, visualização de commits recentes do Git e notas Markdown).
* **Entregáveis**:
  - Gradiente de cores para Hotspots (vermelho = alta manutenção, verde = estável).
  - Painel de histórico de commits por nó selecionado.
  - Simulação de impacto ("Efeito Dominó" de alterações).

---

## 🔄 Fluxo de Dados End-to-End

```text
[ Código Fonte Real + Repositório Git ]
              │
              ▼ (Fase 1 & 2: AST + Git Churn Analyzer)
[ Inventário AST + Mapeamento de Commits & Calor ]
              │
              ▼ (Fase 3: Agentes LLM Cognitivos)
[ Memória Declarativa em .dna-graph/ (Obsidian Vault) ]
  ├── overview.md
  ├── modules/
  └── adrs/
              │
              ▼ (Fase 4 & 5: Renderização do Grafo de Calor)
[ GraphRAG API + Cytoscape Heatmap Visualizer ]
```
