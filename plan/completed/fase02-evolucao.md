# Redefinição da Visualização e Navegação Topológica do DNA Graph (Fase 02)

Este documento estabelece o plano técnico de engenharia para a **Fase 02**, alinhado com a premissa fundamental:
> **O DNA Graph é um explorador de Topologia de Software Real, não um mapa de domínios conceituais predefinidos.**

---

## 🎯 1. Objetivo da Mudança de Paradigma

O software é representado como um **mapa topológico vivo e contínuo**, derivado exclusivamente das evidências reais indexadas no projeto (AST, convenções de framework, diretórios, namespaces, histórico Git e migrações de banco de dados).

1. **Topologia Real vs Domínios Forçados:**
   Não impomos listas conceituais de domínios (como "Autenticação", "Inspeções", "IA"). A visualização macro é construída a partir de **componentes estruturais reais identificados no repositório** e das relações comprovadas entre eles.
2. **Navegação Contínua no Mesmo Canvas:**
   O desenvolvedor começa compreendendo a organização do código em alto nível e aprofunda progressivamente sua investigação através de **expansões sob demanda no mesmo canvas**, descendo de componentes para arquivos, classes, funções e chamadas específicas.
3. **Preservação Inquebrável de Relacionamentos (Edge Lifting):**
   Expandir um componente não limpa o canvas nem quebra as conexões com os demais nós que permanecem visíveis.
4. **Honestidade de Evidências:**
   Toda relação possui tipo, origem e estado de resolução (`syntax_extracted`, `resolved`, `git_observed`, `unresolved`, `is_external`). Lacunas são identificadas explicitamente em vez de inventar elos fictícios.
5. **Histórico Git Integrado:**
   O Git é uma dimensão temporal de temperatura (churn/risco) e acoplamento (co-commits) sobre os próprios nós reais de código, nunca um nó artificial desconectado.

---

## 🔍 2. Diagnóstico Técnico do Ponto de Partida (`b0b3760`)

Após inspeção minuciosa do repositório no projeto real `InspecFlow AI` (`C:\Users\leona\ws-tria\inspectflow\inspecflow_ai`):

| Componente | Estado Atual | Diagnóstico e Ação Necessária |
| :--- | :--- | :--- |
| **Indexação AST & Símbolos** | ✅ **609 arquivos, 2.297 símbolos** no SQLite. | Classes, funções, rotas, tabelas e templates já estão extraídos com hashes e posições no arquivo. |
| **Resolução de Relações (`relations`)** | ⚠️ **2.696 relações indexadas, mas `target_file_id` está NULL**. | O parser capturou `target_name` (ex.: `App\Models\User`), mas ainda não executou a resolução (linkagem) com o `file_id` de destino e marcação de `is_external = 1` para bibliotecas de terceiros (`Illuminate\...`). **Ação Prioritária.** |
| **Histórico Git & Churn** | ✅ **86 commits, churn e co-commits calculados**. | As métricas de calor e co-commits existem no SQLite, mas estavam sendo expostas em uma caixa artificial `Evolução Git`. |
| **Grafo Inicial (`RAGService`)** | ❌ **Artificial e Poluído**. | Gera caixas artificiais (`Código & AST`, `Evolução Git`, `Documentação`). **Eliminar imediatamente.** |
| **Canvas no Cytoscape.js** | ⚠️ **Plano e sem Expansão**. | Atualmente usa layout `cose` global fixo. Precisa suportar `cy.add()` e `cy.remove()` dinâmicos sem reembaralhar os nós já posicionados. |

---

## 📐 3. Os Níveis de Granularidade Topológica

A navegação ocorre sob demanda no mesmo canvas, através de 4 níveis de resolução:

$$\text{Nível 0: Componente Estrutural} \longrightarrow \text{Nível 1: Arquivo} \longrightarrow \text{Nível 2: Classe/Tabela} \longrightarrow \text{Nível 3: Método/Função}$$

### 3.1. Nível 0: Componentes Estruturais Reais (Visão Macro Inicial)
Regra determinística de agregação: arquivos são agrupados pelo seu prefixo de caminho estrutural de nível 2 (camadas e subsistemas reais do projeto).
No `InspecFlow AI`, isso produz 8 componentes macro autênticos:
1. `comp:routes` (4 arquivos, 241 rotas)
2. `comp:app/Http/Controllers` (94 arquivos, 188 classes)
3. `comp:app/Services` (17 arquivos, 85 funções)
4. `comp:app/Models` (56 arquivos, 56 models)
5. `comp:database/migrations` (116 arquivos, 86 tabelas físicas)
6. `comp:resources/views` (168 templates blade/livewire)
7. `comp:app/Contracts` (3 interfaces base)
8. `comp:app/Jobs` (processamento em fila)

As arestas macro representam a soma ponderada de conexões reais comprovadas entre arquivos desses diretórios (ex.: `routes → controllers` com peso 237, `controllers → models` com peso 184, `services → models` com peso 42).

---

### 3.2. Nível 1: Arquivos e a Mecânica de Expansão (Edge Lifting)
Ao clicar em **Expandir** em `comp:app/Services`:
1. O nó `comp:app/Services` expande-se em um contêiner no canvas.
2. Revelam-se seus 17 arquivos reais (`InspectionService.php`, `FruitDetectionService.php`, etc.).
3. **Preservação de Relacionamentos (Edge Lifting):**
   - A aresta macro `Controllers → Services` é substituída por arestas pontes conectando o nó recolhido `comp:app/Http/Controllers` diretamente a cada arquivo de serviço chamado.
   - Os serviços que utilizam models conectam-se ao nó recolhido `comp:app/Models` via arestas pontes.
   - Nenhuma aresta com nós externos é perdida.
4. **Recolhimento (Collapse):**
   - Remove os 17 arquivos e suas arestas pontes via `cy.remove()`.
   - Restaura a aresta macro original agregada.

---

### 3.3. Níveis 2 e 3: Classes e Métodos/Funções
- Ao expandir um arquivo (ex.: `InspectionService.php`), revelam-se suas classes internas.
- Ao expandir uma classe, revelam-se seus métodos (`executeInspection`, `calculateInspectionValue`).
- As conexões sintáticas de herança (`inherits`) e chamada (`calls`) são desenhadas nos nós específicos.

---

## ⚡ 4. Projeções Especializadas sobre a Mesma Base Topológica

Todas as lentes investigativas consultam a mesma base no SQLite:

1. **Lente de Arquitetura & Estrutura (Padrão):**
   Navegação topológica contínua (macro $\to$ micro).
2. **Lente de Dependências & Análise de Impacto (Blast Radius):**
   BFS direcionado a partir do nó selecionado (`upstream` = quem depende dele; `downstream` = o que ele usa), com profundidade controlada e filtro rígido de bibliotecas de terceiros (`is_external = 1`).
3. **Lente de Fluxo Funcional:**
   Rastreamento da esteira rota $\to$ controller $\to$ service $\to$ model $\to$ tabela. Chamadas dinâmicas não resolvidas são marcadas como `[unresolved]` com linha tracejada e badge de atenção, sem inventar elos fictícios.
4. **Lente de Manutenção & Heatmap Git:**
   Aplica contornos térmicos nos nós existentes com base no `risk_score` e `commit_count`.
5. **Lente de Acoplamento Temporal:**
   Exibe arestas tracejadas roxas neon (`#c084fc`) apenas entre arquivos visíveis com $\ge 3$ co-commits históricos.

---

## 🛠️ 5. Contratos e Endpoints da API Backend

Novos endpoints granulares em [`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py):

* **`GET /databases/{id}/topology/macro`**:
  Retorna os componentes estruturais reais e as arestas agregadas comprovadas.
* **`POST /databases/{id}/topology/expand`**:
  Recebe `{ node_id, visible_node_ids }`.  
  Retorna novos nós filhos, arestas internas e **arestas pontes ligando os filhos aos nós externos que já estão visíveis no canvas**, além da lista de arestas macro a remover temporariamente.
* **`POST /databases/{id}/topology/collapse`**:
  Recebe `{ node_id, visible_node_ids }`.  
  Retorna os IDs de nós e arestas a remover e a lista de arestas agregadas a restaurar.
* **`GET /databases/{id}/topology/impact`**:
  Busca BFS direcionada (`upstream`, `downstream`, `both`, `depth`, `exclude_external`).
* **`GET /databases/{id}/topology/functional-flow`**:
  Cadeia de execução para a rota informada, identificando elos comprovados e lacunas não resolvidas.

---

## 🧪 6. Invariantes de Teste e Garantia de Qualidade

A suíte em `api/tests/test_topology_engine.py` validará os seguintes invariantes matemáticos:

1. **Invariante de Agregação:**
   $$\sum_{C \in \text{Componentes}} \text{files}(C) = \text{Total de Arquivos do Projeto}$$
   Nenhum arquivo fica órfão e nenhum arquivo é duplicado.
2. **Invariante do Edge Lifting:**
   O peso de uma aresta macro entre $C_A$ e $C_B$ é estritamente igual à soma das relações individuais resolvidas entre seus arquivos.
3. **Invariante de Reversibilidade do Recolhimento:**
   $$G_0 \equiv \text{collapse}(\text{expand}(G_0, C), C)$$
   Expandir um nó e recolhê-lo restaura o estado inicial com absoluta precisão.
4. **Invariante de Resolução Rastreável:**
   Toda relação emitida possui `confidence` e `resolution_status`. Relações com `target_file_id = NULL` nunca são categorizadas como `resolved`.

---

## 📅 7. Roteiro de Execução em 6 Etapas

```text
Etapa 1: Resolução de Relações e Motor Topológico no Backend
  ├── 1.1. Em SQLiteIndexService, implementar link_extracted_relations(): resolver target_name
  │        para target_file_id/target_symbol_id e marcar is_external=1 para vendors.
  ├── 1.2. Criar TopologyEngineService com as regras de agregação por diretórios estruturais
  │        e cálculo de arestas macro e pontes (Edge Lifting).
  └── 1.3. Escrever suíte de testes test_topology_engine.py validando os 4 invariantes.

Etapa 2: Endpoints REST de Topologia Contínua
  ├── 2.1. Implementar GET /databases/{id}/topology/macro.
  ├── 2.2. Implementar POST /databases/{id}/topology/expand e POST /databases/{id}/topology/collapse.
  └── 2.3. Validar endpoints via FastAPI TestClient com o projeto InspecFlow AI.

Etapa 3: Suporte a Expansão e Recolhimento no Cytoscape (Frontend)
  ├── 3.1. Ajustar GraphCanvas.jsx para suportar cy.add() e cy.remove() sem resetar posições.
  ├── 3.2. Implementar desenho de arestas pontes (is_bridge: true) com estilo diferenciado.
  └── 3.3. Adicionar botões de ação 'Expandir' e 'Recolher' no DetailsPanel.jsx e no hover dos nós.

Etapa 4: Projeção de Dependências & Análise de Impacto (Blast Radius)
  ├── 4.1. Implementar GET /databases/{id}/topology/impact com BFS direcionado e filtro is_external.
  └── 4.2. Adicionar botão 'Investigar Impacto' no DetailsPanel isolando a vizinhança no canvas.

Etapa 5: Projeção de Fluxo Funcional & Dimensão Histórica do Git
  ├── 5.1. Implementar GET /databases/{id}/topology/functional-flow com sinalização honesta de lacunas.
  ├── 5.2. Injetar Heatmap térmico diretamente nos nós de arquivos visíveis no canvas.
  └── 5.3. Exibir arestas tracejadas roxas de co-commit (>= 3) sob demanda.

Etapa 6: Validação de Ponta a Ponta no InspecFlow AI
  ├── 6.1. Validar a navegação macro -> arquivo -> classe -> método no InspecFlow AI real.
  ├── 6.2. Garantir 100% de sucesso em todos os testes unitários.
  └── 6.3. Atualizar AGENTS.md com a entrega consolidada da Fase 02.
```
