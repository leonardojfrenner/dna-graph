# Resultado Esperado do DNA Graph na Fase 02
## Topologia Navegável do Software (Baseada no InspecFlow AI Real)

> **Projeto Real de Referência:** `InspecFlow AI` (`C:\Users\leona\ws-tria\inspectflow\inspecflow_ai`)  
> **Inventário Real no SQLite:** 609 arquivos, 348 classes, 1.455 funções, 241 rotas, 86 tabelas de banco, 86 commits analisados.  
> **Premissa Inegociável:** O DNA Graph **não é um mapa de domínios conceituais de negócio** e **não possui caixas artificiais**. Ele representa a **topologia de software real** do repositório, com navegação contínua no mesmo canvas, do nível macro aos detalhes internos, preservando estritamente os relacionamentos e a rastreabilidade das evidências.

---

## 🧭 1. Princípios de Topologia e Honestidade Técnica

1. **Topologia Real, Não Domínios Forçados:**
   Não impomos domínios arbitrários ("Autenticação", "Inspeções", "IA"). A organização macro é derivada de **componentes estruturais reais do repositório** (diretórios, namespaces e camadas comprovadas) e das relações sintáticas entre eles.
2. **Navegação Contínua no Mesmo Canvas:**
   Expandir um nó não limpa a tela e não troca de contexto. O nó se expande localmente, revelando seus elementos internos e **preservando as arestas com os demais nós que permanecem visíveis**.
3. **Resolução Rastreável de Relações:**
   Toda relação possui tipo, origem e estado de resolução (`syntax_extracted`, `resolved`, `git_observed`, `unresolved`, `is_external`). Nenhuma relação fictícia é inventada para preencher o canvas.
4. **Projeções Sobre a Mesma Base:**
   Arquitetura, Impacto, Fluxo Funcional, Heatmap Git e Acoplamento Temporal são **lentes investigativas** sobre o mesmo grafo unificado no SQLite (`.cache/index.db`).

---

## 🖥️ 2. Tela Inicial: Visão Macro dos Componentes Estruturais Reais

Ao abrir o InspecFlow AI, o canvas renderiza os **8 Componentes Estruturais Reais do Repositório**, posicionados de forma clara e interconectados pelas arestas agregadas comprovadas no código:

```text
               ┌───────────────────────────────┐
               │         comp:routes           │
               │   (4 arquivos | 241 rotas)    │
               └───────────────┬───────────────┘
                               │
                               │ (handles: 237 rotas vinculadas)
                               ▼
               ┌───────────────────────────────┐
               │   comp:app/Http/Controllers   │
               │   (94 arquivos | 188 classes) │
               └───────┬───────────────┬───────┘
                       │               │
        (calls: 58)    │               │ (calls diretos: 184)
                       ▼               │
┌──────────────────────────────┐       │       ┌───────────────────────────────┐
│       comp:app/Services      │       │       │      comp:resources/views     │
│   (17 arquivos | 85 funções) │       │       │   (168 templates blade/live)  │
└──────────────┬───────────────┘       │       └───────────────▲───────────────┘
               │                       │                       │
               │ (calls: 42)           │                       │ (renders: 449)
               ▼                       ▼                       │
┌──────────────────────────────────────────────┐               │
│               comp:app/Models                │───────────────┘
│          (56 arquivos | 56 models)           │
└──────────────────────┬───────────────────────┘
                       │
                       │ (references: 86 tabelas mapeadas)
                       ▼
┌──────────────────────────────────────────────┐
│           comp:database/migrations          │
│         (116 arquivos | 86 tabelas)          │
└──────────────────────────────────────────────┘
```

### O que torna essa visão macro irrepreensível:
1. **Zero Domínios Inventados:** Os nós são pastas e namespaces reais do InspecFlow AI (`app/Http/Controllers`, `app/Services`, `app/Models`, etc.).
2. **Honestidade Arquitetural Observável:** A aresta `Controllers → Models` com peso 184 demonstra um fato real do código: no InspecFlow AI, controllers frequentemente acessam models diretamente, sem passar por services. O DNA Graph reflete a realidade do código, não uma arquitetura idealizada.
3. **Métricas Agregadas Reais:** Cada aresta macro é calculada pela soma das referências entre os arquivos contidos em cada componente.

---

## 🔍 3. Expansão Topológica Contínua com Preservação de Relações (Edge Lifting)

O usuário clica no botão **Expandir** no nó `comp:app/Services`.

### 3.1. O que acontece na tela:
1. O canvas **não é limpo** e nenhum outro nó desaparece.
2. O nó `comp:app/Services` expande-se em um contêiner suave.
3. Seus 17 arquivos reais são renderizados dentro dele:
   - `file:app/Services/Inspection/InspectionService.php`
   - `file:app/Services/FruitDetectionService.php`
   - `file:app/Services/DamageDetectionService.php`
   - `file:app/Services/ExecutionValueService.php`
   - `file:app/Services/LlmService.php`
   - etc.
4. **Preservação Contínua das Relações Externas (Edge Lifting):**
   - A aresta macro anterior `Controllers → Services` é substituída por **arestas pontes direcionadas** ligando `comp:app/Http/Controllers` (que continua recolhido) aos serviços específicos chamados:
     - `comp:app/Http/Controllers` $\longrightarrow$ `file:app/Services/Inspection/InspectionService.php`
     - `comp:app/Http/Controllers` $\longrightarrow$ `file:app/Services/FruitDetectionService.php`
   - Da mesma forma, os serviços que utilizam models conectam-se ao nó recolhido `comp:app/Models`:
     - `file:app/Services/Inspection/InspectionService.php` $\longrightarrow$ `comp:app/Models`

```text
[CANVAS: comp:app/Services EXPANDIDO; Controllers e Models RECOLHIDOS]

  ┌───────────────────────────┐
  │ comp:app/Http/Controllers │ (Recolhido)
  └─────────────┬─────────────┘
                │
                │ (aresta ponte: controllers chamam este service específico)
                ▼
  ┌── comp:app/Services (Expandido) ──────────────────────────────────┐
  │                                                                   │
  │   [ file:app/Services/Inspection/InspectionService.php ]          │
  │                     │                                             │
  │                     │ (aresta ponte: service usa models)          │
  │                     ▼                                             │
  └─────────────────────┼─────────────────────────────────────────────┘
                        │
                        ▼
          ┌───────────────────────────┐
          │     comp:app/Models       │ (Recolhido)
          └───────────────────────────┘
```

### 3.2. Expansão Concomitante:
Se o usuário em seguida expandir também `comp:app/Models`, a aresta ponte `InspectionService.php → comp:app/Models` se desdobra diretamente na conexão de arquivo para arquivo:
$$\text{InspectionService.php} \longrightarrow \text{file:app/Models/Inspection.php}$$

### 3.3. Ação de Recolher (Collapse):
Ao clicar em **Recolher** no contêiner `app/Services`, os 17 arquivos internos são removidos via `cy.remove()`, e as arestas agregadas macro originais voltam à tela perfeitamente, sem perda de contexto ou nós órfãos.

---

## 🔬 4. Granularidade Profunda: De Arquivos a Classes e Funções

A topologia permite continuar aprofundando nos nós internos:

```text
Nível 0: comp:app/Services (Componente)
   │
   ▼ (expandir)
Nível 1: file:app/Services/Inspection/InspectionService.php (Arquivo)
   │
   ▼ (expandir)
Nível 2: class:InspectionService (Classe)
   │
   ▼ (expandir)
Nível 3: func:executeInspection(int $serviceId) (Função/Método)
   │
   ▼ (arestas internas de símbolos)
  calls -> ExecutionValueService::calculate()
  persists -> Inspection::save()
```

Cada nível possui identificadores imutáveis e padronizados:
* `comp:<caminho_diretório>`
* `file:<relative_path>`
* `class:<relative_path>:<class_name>`
* `func:<relative_path>:<function_name>`

---

## ⚡ 5. Projeções Especializadas sobre a Mesma Topologia

As visões investigativas **não geram grafos paralelos**. Elas filtram, destacam e enriquecem os mesmos nós e arestas:

### 5.1. Projeção de Dependências & Análise de Impacto (Blast Radius)
* **Ação:** O usuário clica em `InspectionService.php` e aciona **Investigar Impacto**.
* **Comportamento:** O canvas isola a vizinhança direta baseada nas relações do SQLite:
  - **Upstream (Quem depende dele):** `ServiceInspectionController.php`, `Api/InspectionController.php`.
  - **Downstream (O que ele consome):** `ExecutionValueService.php`, `Inspection.php`, `ExecutionDamageValue.php`.
  - **Filtro Estrito de Ruído:** Dependências de terceiros (`Illuminate\Support\Facades\Log`, `DB`, `Carbon\Carbon`) possuem `is_external = 1` e são omitidas para manter o foco no código proprietário.

### 5.2. Projeção de Fluxo Funcional (Com Evidências e Lacunas)
* **Ação:** O usuário seleciona a rota `POST /detect`.
* **Comportamento:** Traçado sequencial rastreado no AST:
  $$\text{route:POST:/detect} \xrightarrow{\text{handles}} \text{FruitDetectionController} \xrightarrow{\text{calls}} \text{FruitDetectionService} \xrightarrow{\text{calls}} \text{GeminiProvider} \xrightarrow{\text{persists}} \text{AiUsageLog}$$
* **Honestidade de Lacunas:** Se uma chamada interna for dinâmica ou não puder ser resolvida estaticamente, ela é desenhada com linha tracejada e rótulo `[Chamada não resolvida estaticamente]`, sem inventar classes fictícias.

### 5.3. Projeção Git (Temperatura e Acoplamento Temporal)
* **Mapa de Calor (Heatmap):** Não cria nós soltos. Aplica estilos térmicos nos próprios arquivos do canvas:
  - 🔴 **Crítico:** `routes/api.php` (32 commits, churn 0.60) e `routes/web.php` (31 commits, churn 0.58).
  - 🟠 **Alto:** `ServiceInspectionController.php` (18 commits, +2.342 linhas) e `sidebar.blade.php` (19 commits).
  - 🟡 **Médio:** `InspectionService.php` (12 commits, +1.529 linhas).
* **Acoplamento Temporal:** Projeta arestas tracejadas roxas neon (`#c084fc`) apenas entre arquivos visíveis com $\ge 3$ co-commits históricos comprovados:
  - `resources/views/layouts/sidebar.blade.php` $\dashrightarrow$ `routes/web.php` (13 co-commits)
  - `ServiceInspectionController.php` $\dashrightarrow$ `resources/views/dashboard.blade.php` (6 co-commits)
* **Timeline Git:** Exibida no painel lateral ([`DetailsPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx)) ao selecionar qualquer nó, com mensagens, autores e hashes reais.

---

## 🧪 6. Invariantes de Teste e Garantia de Qualidade

Para comprovar que a implementação é matematicamente consistente e livre de nós inventados, os testes automatizados em `api/tests/test_topology_engine.py` validarão:

1. **Invariante de Agregação:**
   $$\sum_{C \in \text{Componentes}} \text{Arquivos}(C) = 609 \text{ (Total de arquivos do projeto)}$$
   Nenhum arquivo fica de fora e nenhum arquivo é duplicado.
2. **Invariante de Preservação de Arestas (Edge Lifting):**
   O peso da aresta macro entre dois componentes é rigorosamente igual à soma de todas as relações individuais resolvidas entre seus arquivos internos.
3. **Invariante de Reversibilidade do Recolhimento:**
   $$G_{\text{inicial}} \equiv \text{collapse}(\text{expand}(G_{\text{inicial}}, C), C)$$
   Expandir e recolher um nó deve devolver a topologia exatamente ao estado anterior, com os mesmos nós e arestas.
4. **Invariante de Resolução Rastreável:**
   Toda relação retornada pela API possui `confidence` e `resolution_status`. Nenhuma relação com `target_file_id = NULL` pode ser apresentada como `resolved`.
