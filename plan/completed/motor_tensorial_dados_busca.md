# 🧬 Motor Tensorial de Busca & Fluxo Profundo de Dados (DNA Graph - Fase 4)

Este documento formaliza a concepção, modelagem matemática, arquitetura de dados e plano de implementação para o **Motor de Busca Tensorial** do DNA Graph, introduzindo a **Camada de Profundidade Quântica de Código** (Variáveis, Parâmetros, Instâncias e Estruturas de Dados viajando pelo sistema).

---

## 🎯 1. Visão Geral e Motivação

### A Limitação das Abordagens Tradicionais
As ferramentas atuais de análise e busca de código sofrem de duas grandes limitações:

1. **Busca Textual / Vetorial 1D (Grep, BM25, RAG de Chunks)**:
   - Acha onde uma palavra (`userPayload`) aparece, mas não entende o contexto sintático nem para onde o dado vai. Retorna dezenas de falsos positivos sem nenhuma noção de encadeamento.
2. **Grafos Estruturais 2D ($A \to B$)**:
   - Mapeiam dependências de alto nível (*"Controller X importa Service Y"* ou *"Função A chama Função B"*).
   - **O Ponto Cego**: Ignoram **o que** está sendo transportado nessa chamada. Em software real, funções são apenas canais; o que realmente governa as regras de negócio, os contratos e os bugs são as **estruturas de dados que fluem através delas**.

### A Visão: O Código como um Tensor de Dados
Uma variável ou estrutura de dados (um DTO, uma entidade de domínio, um schema JSON ou um payload de requisição):
* **Nasce** em um escopo específico (ex: uma classe de modelo ou um form request).
* **É instanciada** em um Controller ou Factory.
* **Viaja como parâmetro** para funções em diferentes classes e módulos.
* **Tem propriedades transformadas** ao longo do caminho.
* **É persistida** no banco de dados ou renderizada em uma resposta.

> **Princípio Central da Fase 4**:  
> Em vez de apenas nós estáticos de classes e arquivos, modelamos o **Ciclo de Vida e o Vetor de Propagação dos Dados** como um **Tensor Multidimensional**. O motor de busca passa a responder não apenas *"onde está a função"*, mas *"qual é a trajetória completa dessa variável do início ao fim do sistema"*.

---

## 🧮 2. Modelagem Matemática: O Hiper-Tensor de Código

Em álgebra tensorial, um tensor de ordem $N$ é um arranjo multidimensional de elementos. No DNA Graph, o repositório é indexado como um **Tensor Esparso de 6 Dimensões**:

$$\mathcal{T}[E_{origem}, \;\; D, \;\; A, \;\; P, \;\; C_{destino}, \;\; T_{tempo}]$$

```
                            [ DIMENSÃO 4: PROFUNDIDADE SINTÁTICA (P) ]
                                          ▲
                                          │  [Nível 5: Variáveis / Parâmetros] (Quântico)
                                          │  [Nível 4: Funções / Métodos]
                                          │  [Nível 3: Classes / Interfaces]
                                          │  [Nível 2: Arquivos Fonte]
                                          │  [Nível 1: Territórios / Módulos]
                                          │
 [ DIMENSÃO 1: ESCOPO ORIGEM (E) ] ───────┼────────► [ DIMENSÃO 2: ENTIDADE DE DADO (D) ]
 (Arquivo -> Classe -> Função)            │          (Variável, DTO, Model, Schema)
                                          │
                                          ▼
                         [ DIMENSÃO 3: CICLO DE VIDA (A) ]
                         (declare, instantiate, pass_arg, mutate, persist, return)
                                          │
                                          ▼
                      [ DIMENSÃO 5: CONSUMIDOR / DESTINO (C) ]
                      (Função receptora, tabela SQL, view)
```

### Definição das Dimensões

| Dimensão | Símbolo | O que representa | Exemplos no Código |
| :--- | :---: | :--- | :--- |
| **1. Escopo de Origem** | $E_{origem}$ | Onde a operação com o dado ocorre (Arquivo $\to$ Classe $\to$ Função). | `DamageController.php` $\to$ `store()` |
| **2. Entidade de Dado** | $D$ | A variável, DTO, payload, model ou struct rastreada. | `$damagePayload`, `InspectionDTO`, `user_id` |
| **3. Ação no Ciclo de Vida** | $A$ | O operador semântico aplicado sobre o dado. | `DECLARE`, `INSTANTIATE`, `PASS_ARG`, `RECEIVE_PARAM`, `MUTATE`, `PERSIST`, `RETURN` |
| **4. Camada de Profundidade** | $P$ | Nível hierárquico na árvore sintática do software. | $P_1$ (Território) $\to$ $P_2$ (Arquivo) $\to$ $P_3$ (Classe) $\to$ $P_4$ (Função) $\to$ $P_5$ (Variável) |
| **5. Destino / Consumidor** | $C_{destino}$ | Onde o dado foi parar e quem o consumiu. | `DamageService.php` $\to$ `calculateSeverity($dto)` |
| **6. Dimensão Temporal** | $T_{tempo}$ | Versão do commit ou autor da última mutação do fluxo. | Commit `9210747d`, Autor `Leonardo` |

---

## 🔬 3. O Ciclo de Vida do Dado em Código Real (Exemplo Passo a Passo)

Para entender a camada de profundidade, observe este fluxo comum em um sistema corporativo:

```
[ Camada 1: DTO / Schema ]
📄 app/DTO/DamageReportDTO.php
   └─ class DamageReportDTO { public string $severity; public array $photos; }  <-- DECLARE

[ Camada 2: Controller ]
📄 app/Http/Controllers/DamageController.php
   └─ public function store(Request $request) {
         $dto = new DamageReportDTO($request->all());                          <-- INSTANTIATE ($dto)
         $this->damageService->processReport($dto);                            <-- PASS_ARG ($dto -> DamageService)
      }

[ Camada 3: Service ]
📄 app/Services/DamageService.php
   └─ public function processReport(DamageReportDTO $report) {                 <-- RECEIVE_PARAM ($report)
         $report->severity = $this->calculate($report->photos);                <-- MUTATE ($report->severity)
         Inspection::create(['data' => $report->toArray()]);                   <-- PERSIST (DB: inspections)
         return $report;                                                       <-- RETURN
      }
```

### O que o Grafo Comum 2D enxerga:
* `DamageController` $\to$ `DamageService` *(relação opaca de chamada)*.

### O que o Tensor de Dados $\mathcal{T}$ armazena:
1. $\mathcal{T}[\text{DamageReportDTO}, \;\text{DamageReportDTO}, \;\text{DECLARE}, \;P_3, \;\emptyset]$
2. $\mathcal{T}[\text{DamageController@store}, \;\text{\$dto}, \;\text{INSTANTIATE}, \;P_4, \;\text{DamageReportDTO}]$
3. $\mathcal{T}[\text{DamageController@store}, \;\text{\$dto}, \;\text{PASS_ARG}, \;P_5, \;\text{DamageService@processReport}]$
4. $\mathcal{T}[\text{DamageService@processReport}, \;\text{\$report}, \;\text{RECEIVE_PARAM}, \;P_5, \;\text{DamageReportDTO}]$
5. $\mathcal{T}[\text{DamageService@processReport}, \;\text{\$report->severity}, \;\text{MUTATE}, \;P_5, \;\emptyset]$
6. $\mathcal{T}[\text{DamageService@processReport}, \;\text{\$report}, \;\text{PERSIST}, \;P_4, \;\text{Table:inspections}]$

**Resultado**: O sistema sabe exatamente a história de vida completa da informação.

---

## 🚀 4. Como o Motor de Busca Opera: Fatiamento Tensorial (*Tensor Slicing*)

Com essa estrutura, consultas complexas viram operações matemáticas de **fatiamento de tensor**:

### 1. Rastreamento Ponta a Ponta (*Data Provenance & Lineage*)
* **Pergunta do Dev**: *"De onde veio esse `$report` que chegou na função `processReport`?"*
* **Fatiamento**: Fixa-se o consumidor $C_{destino} = \text{'DamageService@processReport'}$ e a ação $A = \text{'PASS_ARG'}$.
* **Resultado**: O motor volta no tempo sintático e aponta diretamente para o Controller onde o dado foi instanciado a partir do HTTP Request.

### 2. Análise de Efeito Colateral e Taint (*Data Blast Radius*)
* **Pergunta do Dev**: *"Se eu alterar a estrutura do DTO `DamageReportDTO`, o que pode quebrar?"*
* **Fatiamento**: Fixa-se a entidade $D = \text{'DamageReportDTO'}$.
* **Resultado**: O motor projeta todos os arquivos, funções e variáveis que recebem essa estrutura como argumento em toda a base de código.

### 3. Busca por Canal de Comunicação de Dados
* **Pergunta do Dev**: *"Quais funções do sistema enviam dados diretamente para a tabela `inspections`?"*
* **Fatiamento**: $\mathcal{T}[:, \;, \text{PERSIST}, \;, \text{'Table:inspections'}]$
* **Resultado**: Uma lista exata de pontos de persistência sem falsos positivos de strings soltas.

---

## 🏗️ 5. Arquitetura de Implementação (Fase 4)

A implementação do Motor Tensorial de Dados se apoia em 4 pilares:

```
┌────────────────────────────────────────────────────────────────────────┐
│                   1. PARSER SINTÁTICO EXPANDIDO (AST)                  │
│       Extrai Parâmetros, Chamadas com Argumentos e Instanciações       │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   2. SCHEMA TENSORIAL ATÔMICO (SQLite)                 │
│         Tabelas: data_entities, data_flow_tensor com Hiper-Índices     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                3. MOTOR DE BUSCA & FATIAMENTO (API FastAPI)            │
│       Endpoints: /tensor/flow, /tensor/provenance, /tensor/slice       │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│             4. VISUALIZAÇÃO QUÂNTICA 3D (Tensor3DCanvas)               │
│   Partículas fluindo pelas arestas representando o trânsito do dado    │
└────────────────────────────────────────────────────────────────────────┘
```

### 5.1. Schema SQLite das Tabelas Tensoriais (`.cache/index.db`)

Para armazenar o tensor de forma eficiente e esparsa sem comprometer o tempo de resposta:

```sql
-- Catálogo de Entidades de Dados (Variáveis, DTOs, Schemas, Structs)
CREATE TABLE IF NOT EXISTS data_entities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,                  -- ex: '$damagePayload', 'DamageDTO', 'InspectionRecord'
    entity_kind TEXT NOT NULL,           -- 'variable', 'dto', 'model', 'parameter', 'struct'
    data_type TEXT,                      -- 'DamageReportDTO', 'array', 'string', 'User'
    origin_file_id INTEGER,              -- FK para files.id
    origin_symbol_id INTEGER,            -- FK para symbols.id (onde nasceu)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(project_id, name, origin_symbol_id)
);

-- Tabela Esparsa do Tensor de Fluxo de Dados
CREATE TABLE IF NOT EXISTS data_flow_tensor (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL,
    entity_id INTEGER NOT NULL,          -- FK para data_entities.id
    action TEXT NOT NULL,                -- 'declare', 'instantiate', 'pass_arg', 'receive_param', 'mutate', 'persist', 'return'
    depth_level INTEGER DEFAULT 5,       -- 1=Território, 2=Arquivo, 3=Classe, 4=Função, 5=Variável
    
    -- Coordenadas do Escopo Origem
    source_file_id INTEGER,              -- FK para files.id
    source_symbol_id INTEGER,            -- FK para symbols.id (Função ou Classe de origem)
    source_line INTEGER,
    
    -- Coordenadas do Consumidor / Destino
    target_file_id INTEGER,              -- FK para files.id
    target_symbol_id INTEGER,            -- FK para symbols.id (Função, Classe ou Tabela destino)
    target_param_index INTEGER,          -- Posição do argumento (ex: 0 = 1º argumento)
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(entity_id) REFERENCES data_entities(id) ON DELETE CASCADE
);

-- Hiper-Índices para Fatiamento em Milissegundos
CREATE INDEX IF NOT EXISTS idx_tensor_project_entity ON data_flow_tensor(project_id, entity_id);
CREATE INDEX IF NOT EXISTS idx_tensor_source ON data_flow_tensor(project_id, source_symbol_id, action);
CREATE INDEX IF NOT EXISTS idx_tensor_target ON data_flow_tensor(project_id, target_symbol_id, action);
CREATE INDEX IF NOT EXISTS idx_tensor_action ON data_flow_tensor(project_id, action);
```

### 5.2. Extração Sintática AST Multi-Linguagem (`code_parser_service.py`)

O parser sintático deve ser enriquecido para registrar:
1. **Assinaturas de Métodos com Parâmetros**:
   - Python: `def func(self, user_id: int, payload: dict)`
   - PHP: `public function process(InspectionDTO $dto, array $options)`
   - TypeScript: `function handle(record: InspectionRecord): Promise<void>`
2. **Invocação de Funções com Argumentos Passados**:
   - Registrar quais variáveis locais ou literais estão sendo enviados como `args` em chamadas `obj.method(arg1, arg2)`.
3. **Instanciações de Objetos**:
   - Identificar `new Class(...)`, chamadas de construtor e atribuição a variáveis locais.

---

## 🌐 6. Visualização Quântica 3D no `Tensor3DCanvas`

A visualização espacial 3D existente é estendida com um **Modo Quântico de Navegação**:

1. **Escala Macro (Nível 0 e 1)**:
   - Galáxias e Territórios arquiteturais (Frontend, Backend, Database).
2. **Escala Média (Nível 2 e 3)**:
   - Arquivos e Classes como esferas conectadas por dependências estáticas.
3. **Escala Micro (Nível 4)**:
   - Funções e Métodos visíveis dentro do volume da classe.
4. **Escala Quântica / Fluxo de Dados (Nível 5 - FASE 4)**:
   - Ao selecionar uma variável ou ativar o modo **"Tráfego de Dados"**:
   - As arestas entre classes deixam de ser simples linhas estáticas.
   - **Túneis de Partículas Iluminadas**: Pequenas esferas de fótons deslizam ao longo das arestas conectando a função emissora à função receptora, indicando o volume e a direção do dado em trânsito.
   - **Visão em Raio-X**: Ao clicar em uma variável no painel, todos os nós que não participam do ciclo de vida dessa variável entram em transparência atenuada (80%), destacando o tubo isolado de fluxo no espaço 3D.

---

## 🗺️ 7. Roadmap de Execução da Branch `fase04-motor-tensorial`

### Etapa 4.1: Modelagem e Persistência SQLite
- [ ] Criar tabelas `data_entities` e `data_flow_tensor` em `sqlite_index_service.py`.
- [ ] Implementar índices e consultas atômicas de inserção e busca de fatias tensoriais.
- [ ] Testes unitários de persistência e fatiamento no SQLite.

### Etapa 4.2: Expansão do Parser Sintático AST
- [ ] Atualizar parser Python (`ast.parse`): extrair parâmetros de funções, variáveis atribuídas e argumentos em chamadas `ast.Call`.
- [ ] Atualizar parser PHP: regex/parser de argumentos em `$this->service->func(...)` e instanciações `new ...`.
- [ ] Atualizar parser JavaScript/TypeScript: parâmetros de funções, arrow functions e desestruturação de payloads.

### Etapa 4.3: Resolvedor de Vínculos de Fluxo (*Data Flow Linker*)
- [ ] Algoritmo que conecta a variável passada como argumento no Arquivo A ao parâmetro recebido no Arquivo B.
- [ ] Resolução de tipos inferidos e instanciações.

### Etapa 4.4: Endpoints da API REST de Busca Tensorial
- [ ] `GET /databases/{id}/tensor/entities`: Lista variáveis e estruturas rastreáveis.
- [ ] `GET /databases/{id}/tensor/flow/{entity_id}`: Retorna a árvore completa de propagação da variável.
- [ ] `GET /databases/{id}/tensor/provenance`: Rastreia de onde veio um dado a partir de uma função receptora.
- [ ] `POST /databases/{id}/tensor/search`: Busca combinada por fluxo de dados.

### Etapa 4.5: Visualização no Frontend (React + Three.js)
- [ ] Adicionar alternador de camadas: `[ 🌊 Fluxo de Dados ]` na barra de ferramentas.
- [ ] Renderizar partículas de trânsito em `Tensor3DCanvas.jsx` representando dados viajando entre funções.
- [ ] Aba "Ciclo de Vida do Dado" no modal de inspeção e no `DetailsPanel.jsx`.

---

## 📌 Conclusão

Com o **Motor Tensorial de Dados**, o DNA Graph atinge um patamar pioneiro: ele deixa de ser apenas uma foto estática do código-fonte para se tornar um **simulador vivo de circulação da informação**, permitindo que engenheiros e IAs compreendam instantaneamente a causalidade, a procedência e o impacto de qualquer dado no software.
