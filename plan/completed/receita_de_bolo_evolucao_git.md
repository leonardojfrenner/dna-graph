# A Receita de Bolo: Grafo de Evolução Temporal, Git & Mapa de Calor

Este documento define a **"Receita de Bolo"** definitiva do **DNA Graph**: a fusão da **Topologia de Código (AST)**, **Histórico de Evolução (Git Commits)**, **Análise de Impacto/Dependências** e **Síntese Cognitiva (LLM)** em um Grafo de Calor Dinâmico.

---

## 🎯 O Problema da Documentação Estática vs. A Realidade do Código

Grafos tradicionais e documentações falham porque mostram apenas uma "foto parada" do momento atual.
A **realidade do desenvolvimento** acontece no **tempo**:
* Certos módulos recebem 80% da manutenção e dos bugfixes (Hotspots / Zonas de Risco).
* Arquivos que parecem desligados frequentemente **são comitados juntos** (Acoplamento Temporal).
* Desenvolvedores precisam saber: *"Se eu mexer aqui, o que pode quebrar e qual o histórico de mudanças deste nó?"*

---

## 🏛️ Os 4 Pilares da "Receita de Bolo"

```text
 ┌────────────────────────────────────────────────────────────────────────┐
 │ 1. GIT EVOLUTION ENGINE (Histórico de Commits, Autores & Frequência)   │
 └───────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
 ┌────────────────────────────────────────────────────────────────────────┐
 │ 2. DEPENDÊNCIAS TOPOLÓGICAS (AST: Imports, Chamadas & Herança)        │
 └───────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
 ┌────────────────────────────────────────────────────────────────────────┐
 │ 3. MAPA DE CALOR VISUAL (Cytoscape: Hotspots de Manutenção & Churn)   │
 └───────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
 ┌────────────────────────────────────────────────────────────────────────┐
 │ 4. SÍNTESE COGNITIVA (.dna-graph/ Markdown com Contexto do PORQUÊ)     │
 └────────────────────────────────────────────────────────────────────────┘
```

---

## 📊 Como Funciona na Prática (Experiência Visual e Analítica)

### 1. Mapa de Calor (Heatmap de Manutenção)
* **Nós Vermelhos / Pulsantes (Hotspots)**: Módulos com alta frequência de commits e muitas alterações recentes. Indicam áreas de alta manutenção, débito técnico ou regras de negócio em transformação.
* **Nós Verdes / Estáveis**: Módulos maduros, pouco alterados e com baixo risco de regressão.

### 2. Linha do Tempo e Histórico por Nó
* Ao clicar em qualquer nó no grafo (ex: `payment_gateway.py` ou `CheckoutModule`):
  - O painel exibe a **Lista dos Últimos Commits** que alteraram aquele elemento (`hash`, `autor`, `mensagem`, `data`).
  - Exibe a **Frequência de Mudança (Churn Rate)** e o **Nível de Complexidade**.

### 3. Matriz de Dependências e Análise de Impacto (Efeito Dominó)
* O grafo desenha arestas direcionadas claras:
  - **`depende_de`**: Conexões de código estático (imports e chamadas).
  - **`comitado_junto`**: Acoplamento temporal (arquivos que costumam ser alterados no mesmo commit).
* **Simulação de Impacto**: Selecionar um nó destaca em luz neon todos os nós que dependem dele e teriam que ser testados caso ele mude.

---

## 🗺️ Integração no Roadmap do Projeto

1. **Leitor de Git (`git_analyzer_service.py`)**:
   - Extrai histórico de commits, frequência de alteração por arquivo e acoplamento temporal via PyDriller / GitPython.
2. **Mesclagem AST + Git**:
   - Associa cada símbolo do AST aos commits históricos correspondentes.
3. **Métricas de Heatmap no Grafo**:
   - Adiciona propriedades ao `Node`: `churn_count`, `last_commit_date`, `risk_level` (`high`, `medium`, `low`).
4. **Visualização no Frontend**:
   - Nós com gradiente de cor por calor de manutenção + filtro temporal por período de commits.
