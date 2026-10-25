# 🌌 Topologia Espacial 3D, Tensores & Lentes de Observação (DNA Graph)

Este documento formaliza a arquitetura conceitual, modelagem matemática, rigor de engenharia de software e especificações visuais do DNA Graph: a unificação entre a **Topologia Real do Software no Espaço 3D**, o **Motor de Busca Tensorial como Query Engine**, a **Governança Epistêmica de Evidências** e as **Lentes de Observação Orientadas a Perguntas**.

---

## 🎯 1. Princípio Fundamental e Decisão Arquitetural Central

A grande armadilha das ferramentas tradicionais de visualização e grafos é criar mundos paralelos desconexos: uma tela para dependências, outra tela separada para commits, outra tela para classes e outra para fluxo de dados. Isso fragmenta o modelo mental do desenvolvedor e gera desorientação espacial (*spaghetti modes*).

### A Decisão Arquitetural Central
> **"O Grafo Principal representa a topologia física real do software (o palco permanente de identidade estável). Os subgrafos não são novos grafos soltos: são Lentes de Pergunta projetadas sobre esse mesmo palco através do fatiamento do Motor Tensorial."**

1. **O Tensor Não É um Grafo Concorrente**:
   - O Tensor de Software $\mathcal{T}[E_{origem}, D, A, P, C_{destino}, T_{tempo}]$ opera como **Motor de Análise e Fatiamento Esparso**.
   - Ele não dita uma geometria visual caótica ou concorrente: ele calcula quais nós e arestas devem ser **iluminados ou atenuados** no grafo principal para responder à dúvida pontual do engenheiro.
2. **Preservação da Memória Espacial (*Spatial Memory*)**:
   - As posições tridimensionais dos nós oferecem uma âncora cognitiva consistente para o desenvolvedor localizar rapidamente subsistemas e arquivos.
   - Ao ativar o histórico Git ou o fluxo de uma variável, o grafo **não é destruído nem re-embaralhado**: o sistema apenas aplica **iluminação seletiva (Modo Raio-X / Spotlight)** sobre a mesma topologia.

---

## 🏛️ 2. A Tríade da Informação: Identidade, Relações e Projeção Visual

A arquitetura desacopla a representação do software em três camadas ontológicas estritas:

```
┌─────────────────────────────────────────────────────────────────────────┐
│  1. IDENTIDADE ESTÁVEL (A Ontologia do Software)                        │
│     Entidades reais com identificador universal e imutável no código:   │
│     - comp:... (Diretórios e Componentes de Primeiro Nível)             │
│     - file:... (Arquivos Fonte)                                         │
│     - symbol:... (Classes, Funções, Tabelas, Métodos, Componentes UI)   │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  2. BASE DE DADOS MULTIDIMENSIONAL (Hiper-Grafo / Tensor no SQLite)     │
│     Tabelas relacionais com evidências extraídas do código:             │
│     - Dimensão Estrutural: imports, inherits, handles, renders          │
│     - Dimensão Temporal: commits, churn, co-commits                     │
│     - Dimensão de Dados: declare, instantiate, pass_arg, persist        │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  3. CAMADA DE PROJEÇÃO VISUAL & CACHE ESPACIAL                          │
│     Posições tridimensionais calculadas e cacheadas para estabilidade:  │
│     - Coordenadas (X, Y, Z) são projeções de layout, não propriedades   │
│       intrínsecas da entidade no código.                                │
│     - Lentes de Observação ativam shaders, opacidade e feixes luminosos │
│       sobre a projeção sem alterar a ontologia do software.             │
└─────────────────────────────────────────────────────────────────────────┘
```

### Desacoplamento entre Geometria 3D e Estrutura do Código
- **Posição 3D como Projeção em Cache**: As coordenadas $(X, Y, Z)$ pertencem exclusivamente à camada de layout visual (tabela de cache espacial no cliente/SQLite). Elas não são atributos intrínsecos de arquivos ou símbolos.
- **Estabilidade Perceptiva com Recálculo Local**:
  - As posições dos nós permanecem congeladas enquanto a topologia local não sofrer alterações significativas.
  - Quando arquivos forem adicionados, renomeados ou excluídos em uma pasta específica (ex: `app/Services/`), o motor de física executa o relaxamento de forças **exclusivamente dentro do prisma daquela região afetada**.
  - As outras regiões do projeto (`Frontend`, `Database`, `Infra`) permanecem perfeitamente fixas em seus centróides originais, impedindo que uma pequena refatoração local destrua o mapa mental de todo o sistema.

---

## 🔬 3. Governança Epistêmica: Fluxo Potencial vs Causalidade Comprovada

A análise estática de código-fonte mapeia caminhos sintáticos potenciais, mas **não executa o código em tempo de execução**. Em sistemas modernos com despacho dinâmico, polimorfismo de interfaces, passagem de parâmetros por referência, injeção de dependência via container, eventos assíncronos e reflexão, uma aresta sintática representa uma **trajetória potencial**, não uma garantia absoluta de execução contínua.

### O Quarteto de Metadados de Evidência
Para que a ferramenta nunca apresente uma inferência como certeza factual, **toda relação estrutural e todo registro do tensor de fluxo de dados carrega obrigatoriamente 4 atributos de rastreabilidade**:

```json
{
  "source_symbol": "DamageController::store",
  "target_symbol": "DamageService::calculateDepreciation",
  "relation_type": "call",
  "evidence": {
    "file": "app/Http/Controllers/DamageController.php",
    "line": 42,
    "code_snippet": "$this->damageService->calculateDepreciation($inspectionDTO);"
  },
  "resolution": "resolved",
  "confidence": "confirmed",
  "analysis_version": {
    "commit_hash": "9210747d",
    "parser_version": "v2.1.0"
  }
}
```

1. **Evidência (`evidence`)**:
   - O fato observável bruto: caminho do arquivo, número da linha e o trecho de código exato que originou a relação.
2. **Resolução (`resolution`)**:
   - `resolved`: Destino identificado univocamente no índice estático (classe/função concreta existente no projeto).
   - `probable`: Destino polimórfico ou interface com número finito de implementações candidatas identificadas.
   - `unresolved`: Símbolo dinâmico, dependência externa opaca (biblioteca de terceiro) ou chamada não localizada.
3. **Nível de Confiança (`confidence`)**:
   - `confirmed` ($1.0$): Chamada direta estática verificada sintaticamente na mesma base de código.
   - `high_probability` ($0.8$): Injeção de dependência com implementação unívoca identificada por convenção.
   - `inferred` ($0.5$): Associação heurística (ex: nome de rota inferindo controller por convenção REST).
   - `speculative` ($0.2$): Fluxo inferido por agente LLM ou despacho dinâmico sem amarração estática rígida.
4. **Versão de Análise (`analysis_version`)**:
   - Hash do commit Git e versão do motor de parser que computou a evidência. Permite invalidar e recalcular relações quando o arquivo for modificado.

### Linguagem Visual Proporcional à Incerteza (Canvas 2D / 3D)
O canvas comunica graficamente o grau de certeza sem iludir o desenvolvedor:
- **Fluxo Comprovado (`confirmed`)**: Feixe luminoso sólido e contínuo, com partículas de alta intensidade deslizando ordenadamente no sentido do dado.
- **Fluxo Provável (`probable` / `high_probability`)**: Feixe levemente translúcido com textura tracejada (*dashed tube*), indicando trajetória com bifurcações potenciais.
- **Fluxo Inferido / Especulativo (`inferred` / `speculative`)**: Pulso suave difuso sem partículas sólidas, acompanhado de tag visual de aviso no painel de evidências (*"Inferência heurística / Despacho dinâmico"*).

---

## 🧭 4. As 5 Lentes de Pergunta (Question-Driven Subgraphs)

Em vez de organizar a ferramenta por tecnologias ou arquivos soltos, os subgrafos são estruturados **pela pergunta exata que o engenheiro precisa responder**:

```
                       ┌───────────────────────────────────────────────┐
                       │          OMNIBOX / SELETOR DE LENTES          │
                       │ [ 🏢 Estrutura | 🌊 Fluxo | 🌿 Git | 💥 Risco | 🧠 Saber ] │
                       └───────────────────────┬───────────────────────┘
                                               │
       ┌───────────────────┬───────────────────┼───────────────────┬───────────────────┐
       ▼                   ▼                   ▼                   ▼                   ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  LENTE A:    │    │  LENTE B:    │    │  LENTE C:    │    │  LENTE D:    │    │  LENTE E:    │
│  ESTRUTURA   │    │  FLUXO DADOS │    │  EVOLUÇÃO GIT│    │  RISCO/IMPACT│    │ CONHECIMENTO │
│  "Quem chama │    │ "De onde veio│    │ "Quando mudou│    │"Se eu mexer, │    │ "Por que foi │
│  ou depende  │    │  este dado e │    │  e o que muda│    │ qual o risco │    │  feito desta │
│   de quem?"  │    │ para onde vai"│   │    junto?"   │    │  de quebra?" │    │   forma?"    │
└──────────────┘    └──────────────┘    └──────────────┘    └──────────────┘    └──────────────┘
```

### Tabela Comparativa das Lentes de Observação

| Lente de Pergunta | Pergunta Central do Desenvolvedor | O que o Tensor / Backend recupera | Projeção Visual no Canvas 3D |
| :--- | :--- | :--- | :--- |
| **🏢 Lente A: Estrutura** *(Default)* | *"Como o sistema está organizado e quem importa ou chama quem?"* | Relações sintáticas comprovadas (`import`, `inherits`, `handles`, `renders`, `relates_to`). | Topologia padrão completa: nós organizados em seus territórios com arestas estruturais e pontes inter-regiões visíveis. |
| **🌊 Lente B: Fluxo de Dados** *(Fase 4)* | *"De onde veio este objeto/variável e por quais funções ele potencialmente trafega?"* | Fatiamento da tabela `data_flow_tensor` para a entidade (`declare` $\to$ `instantiate` $\to$ `pass_arg` $\to$ `persist`), acompanhado de evidência e resolução. | **Modo Spotlight**: Nós não participantes recebem 15% de opacidade (*fantasma*). A cadeia de trânsito potencial acende em feixe néon ciano com intensidade proporcional à confiança. |
| **🌿 Lente C: Evolução Git** | *"Quando este arquivo mudou e quais outros costumam mudar juntos?"* | Histórico de commits, numstat (+/- linhas), temporal coupling da tabela `git_co_commits`. | Contornos térmicos incandescentes (Hotspots) e nós de commits na zona orbital conectando os arquivos via feixes roxos de churn. |
| **💥 Lente D: Risco & Impacto** | *"Se eu alterar esta classe/função, qual é o alcance potencial de estrago (Blast Radius)?"* | Algoritmo BFS direcionado (`upstream` e `downstream`) ponderado pelo churn e pela confiança das conexões. | Árvore de impacto iluminada em degradê de alerta (Vermelho $\to$ Laranja $\to$ Amarelo) indicando a distância do raio de dano. |
| **🧠 Lente E: Conhecimento** | *"Por que esta implementação existe e quais decisões arquiteturais devo respeitar?"* | Notas `.md` do diretório `.dna-graph/`, decisões com `[[wikilinks]]` e justificativas de agentes. | Nós conceituais orbitais conectados por arestas sutis aos arquivos reais, sem poluir a hierarquia executável de código. |

---

## 📦 5. O Modelo Visual da Topologia 3D: Territórios e Verticalidade Adaptável

A topologia do projeto no espaço tridimensional é estruturada a partir de **Volumes Territoriais Delimitados (Prismas / Bounding Boxes)**, onde cada região reflete um subsistema real descoberto deterministicamente:

```
                       ┌─────────────────────────────┐
                       │          BACKEND            │ ◄── [ Rótulo da Região no Topo ]
                       └──────────────┬──────────────┘
                                      │
                   ┌──────────────────▼──────────────────┐ ──┐
                  ╱                                     ╱│   │
                 ┌─────────────────────────────────────┐ │   │ ◄── Bounding Box 3D
                ╱  ○ ─── ○          ○                 ╱│ │   │     (Caixa Territorial)
               ┌ - - - - - - - - - - - - - - - - - - ┐ │ │   │
               │  Nível Superior (se detectado): UI  │ │ │   │
               ├ - - - - - - - - - - - - - - - - - - ┤ │ │   │
               │       ○ ─────── ○                   │ │ │   ├── Altura (Y): NÍVEIS ADAPTÁVEIS
               ├ - - - - - - - - - - - - - - - - - - ┤ │ │   │   (Sugestão Heurística)
               │  Nível Neutro (Padrão): Lógica      │ │ │   │
               ├ - - - - - - - - - - - - - - - - - - ┤ │ │   │
               │            ○ ──────── ○             │ │ │   │
               ├ - - - - - - - - - - - - - - - - - - ┤ │ │   │
               │  Nível Base (se detectado): Storage │ │╱    │
               └─────────────────────────────────────┘╱  ────┘
                 ▲                                   ▲
                 │             LARGURA (X)           │
                 └───────────────────────────────────┘
                           PROFUNDIDADE (Z)
```

### Regras Espaciais dos Prismas Territoriais:
1. **Descoberta Autônoma de Regiões (Zero Hardcoding)**:
   - Territórios não são impostos por categorias fixas; são particionados pelo classificador determinístico de diretórios (`frontend`, `backend`, `database`, `infra`, `qa`, etc.).
2. **Coordenadas $X, Z$ (Área de Repulsão Orgânica)**:
   - O plano horizontal abriga a distribuição orgânica dos nós (força de repulsão de Coulomb e atração de molas restrita ao volume da caixa).
3. **Eixo Vertical $Y$ (Verticalidade Adaptável e Não-Dogmática)**:
   - **Superação do MVC Fixo**: Não forçar artificialmente controllers no topo e models embaixo para todo tipo de repositório. Em bibliotecas matemáticas, lambdas serverless, microsserviços orientados a eventos ou monorepos React, essa divisão não reflete a realidade.
   - **Plano Neutro Padrão (`level = 0`)**: Por padrão, quando a arquitetura for desconhecida ou não apresentar hierarquia evidente, todos os nós repousam no plano horizontal neutro da sua região ($Y=0$).
   - **Sugestão Heurística Configurável**:
     - O classificador arquitetural analisa convenções detectáveis (ex: classes estendendo `Controller` ou decoradores `@Get/@Post` recebem sugestão $Y > 0$; migrações e entidades ORM recebem sugestão $Y < 0$).
     - O usuário ou o arquivo de configuração do projeto pode customizar regras de níveis (ex: Arquitetura Hexagonal: Núcleo no centro $Y=0$, Adaptadores em anéis concêntricos ou $Y > 0$).
   - **Tratamento de Estruturas Não Mapeadas**: Arquivos sem evidência categórica permanecem no plano neutro, evitando categorizações forçadas ou falsas suposições de design.

---

## 🔦 6. O Mecanismo Visual de Lentes: Efeito Spotlight (Ghosting)

O diferencial estético e cognitivo do DNA Graph é o **Efeito Spotlight**:

```
[ LENTE DE ESTRUTURA (Visão Panorâmica) ]             [ LENTE DE FLUXO DE DADOS (Spotlight Raio-X) ]

    ┌───────────────┐     ┌───────────────┐              ┌ - - - - - - - ┐     ┌───────────────┐
    │   FRONTEND    │     │    BACKEND    │              │ (85% atenuado)│     │    BACKEND    │
    │  ○───○───○    │====>│   ○───○───○   │              │   ◌   ◌   ◌   │     │   ◌   ○       │
    │  ○───○        │     │   ○───○───○   │              │   ◌   ◌       │     │       │ ($dto)│
    └───────┬───────┘     └───────┬───────┘              └ - - - - - - - ┘     └───────┼───────┘
            │                     │                                                    │ Feixe
            ▼                     ▼                                                    ▼ Neon
    ┌───────────────┐     ┌───────────────┐                                    ┌───────────────┐
    │   DATABASE    │     │     INFRA     │                                    │ 🗄️ inspections │
    │  ○───○        │     │   ○───○       │                                    └───────────────┘
    └───────────────┘     └───────────────┘                              (Apenas a rota do dado acende!)
```

### Como o Spotlight Funciona:
1. **Atenuação Suave (Ghost Mode)**:
   - Ao ativar uma Lente Específica (ex: `fluxo:InspectionDTO` ou `impacto:DamageController`), todos os nós que não participam da cadeia de resposta têm sua opacidade reduzida para **12% a 18%**.
   - O desenvolvedor continua enxergando a silhueta da arquitetura do projeto no fundo, mantendo seu referencial espacial intacto.
2. **Iluminação Focada**:
   - Os nós envolvidos na resposta da pergunta recebem **halos fluorescentes** e etiquetas de alta legibilidade.
3. **Túneis de Partículas Vivas**:
   - As arestas que conectam esses nós ganham cor néon vibrante e emitem partículas em trânsito no sentido do dado, moduladas pelo nível de confiança da evidência.

---

## 🪗 7. Dilatação e Contração Elástica dos Prismas ($S_{\text{region}}$)

Cada território possui um multiplicador de escala individual independente: $S_{\text{region}} \in [0.4\times, 3.5\times]$ (padrão: $1.0\times$).

```
    [ PRISMA COMPACTADO: 0.5x ]                  [ PRISMA EXPANDIDO: 2.5x ]
   ┌───────────────────────────┐         ┌───────────────────────────────────────────────┐
   │         FRONTEND          │         │                    BACKEND                    │
   └─────────────┬─────────────┘         └───────────────────────┬───────────────────────┘
          ┌──────▼──────┐                                        │
         ╱  ○   ○   ○  ╱│                 ┌──────────────────────▼──────────────────────┐
        ┌ - - - - - - ┐ │                ╱  ○        ○         ○        ○              ╱│
        │  Nível Sup  │ │               ┌ - - - - - - - - - - - - - - - - - - - - - - ┐ │
        ├ - - - - - - ┤ │               │  Nível Superior: Rotas & API Controllers    │ │
        │  Nível Med  │ │               ├ - - - - - - - - - - - - - - - - - - - - - - ┤ │
        └─────────────┘╱                │  Nível Médio: Services & Business Logic     │ │
        (Grafos juntinhos,              ├ - - - - - - - - - - - - - - - - - - - - - - ┤ │
        mini-bloco no canto)            │  Nível Base: Models & Repositories          │ │╱
                                        └─────────────────────────────────────────────┘╱
                                        (Grafos com amplo respiro, nós bem espaçados)
```

* **Esticar ($S > 1.0$)**: Afasta os nós e expande a caixa, facilitando a inspeção detalhada de arquivos densos.
* **Encolher ($S < 1.0$)**: Condensa a região no canto da tela, liberando o espaço de foco para outros territórios.
* **Interação Fluida**: Ajustável via mini-botões `[ - ]` `[ + ]` na barra territorial, atalho `Shift + Scroll` sobre o prisma ou alças de redimensionamento na quina da caixa.

---

## ⚡ 8. Pontes Arquiteturais, Violações e Regras Verificáveis

As conexões que atravessam o espaço vazio entre prismas territoriais são as **Pontes Arquiteturais**:

1. **Pontes Naturais (Esperadas)**:
   - Frontend $\xrightarrow{\text{handles}}$ Backend (Requisições HTTP / Chamadas de API).
   - Backend $\xrightarrow{\text{renders}}$ Frontend (Injeção de DTOs em Views).
   - Backend $\xrightarrow{\text{relates_to}}$ Database (Mapeamento ORM de entidades).

2. **Prevenção de Falsos Alarmes Arquiteturais**:
   - **A Geometria Não É Culpa**: Uma aresta direta entre um arquivo em `resources/views` e uma tabela de banco de dados **não constitui, por si só, uma violação arquitetural**. Pode haver apenas uma anotação de tipo ou uma leitura de propriedade de modelo previamente injetado pelo controller (`$inspection->id`).
   - **Regras Verificáveis com Severidade Configurável**:
     O alerta vermelho pulsante só deve disparar se houver **evidência sintática explícita** configurada em uma regra verificável:

| Regra Verificável | Padrão Sintático Detectado | Severidade Visual | Comportamento no Grafo |
| :--- | :--- | :--- | :--- |
| `DirectDBQueryInView` | Invocação de métodos de query (`DB::table`, `SELECT`, `find()`) dentro de arquivos em `views/` ou templates JSX. | 🛑 **Crítica (Vermelho)** | Aresta vermelha néon pulsante acompanhada de badge com snippet da linha no Details Panel. |
| `ModelReferenceInView` | Leitura de propriedades de entidade sem chamada de persistência ou escrita (`$item->name`). | ℹ️ **Informativa (Azul/Cinza)** | Ponte natural com renderização padrão, sem gerar alarme falso de infração. |
| `BypassBusinessLogic` | Controller acessando queries cruas em vez de delegar para classes em `Services/` ou `Repositories/`. | ⚠️ **Aviso (Amarelo)** | Aresta âmbar com indicação de oportunidade de refatoração para desacoplamento. |

---

## 🔍 9. A Omnibox Inteligente: Ativador Universal de Lentes

A barra de busca no topo do DNA Graph funciona como a **interface de comando orientada a perguntas**:

| Comando digitado na Omnibox | Ação no Motor Tensorial | Lente Ativada | Resultado Visual |
| :--- | :--- | :--- | :--- |
| `InspectionService` | Busca textual/símbolo no SQLite. | **Estrutura** | Câmera viaja até o nó e o destaca dentro do prisma Backend. |
| `fluxo:InspectionDTO` | Executa `get_tensor_flow(entity='InspectionDTO')`. | **Fluxo de Dados** | Acende em modo Spotlight a rota potencial percorrida pelo DTO. |
| `origem:processReport` | Executa `get_tensor_provenance(target='processReport')`. | **Fluxo de Dados** | Rastreio reverso: ilumina quem instanciou os dados que chegaram no método. |
| `impacto:store` | Executa cálculo BFS de Blast Radius. | **Risco & Impacto** | Ilumina em degradê térmico todas as funções e telas afetadas. |
| `commit:9210747d` | Executa `get_commits_for_files` e diff. | **Evolução Git** | Foca o nó do commit e seus feixes roxos sobre os arquivos modificados. |

---

## ⏱️ 10. Requisitos de Desempenho e Metas de Benchmark Mensuráveis

Para assegurar fluidez sem travamentos de tela ou atrasos perceptíveis, o DNA Graph define metas quantitativas mensuráveis por classe de repositório e hardware:

### Classes de Projeto Definidas
1. **Pequeno**: até 200 arquivos, 1.000 símbolos, 2.000 relações.
2. **Médio (Referência InspecFlow AI)**: 600 a 1.200 arquivos, 5.000 símbolos, 10.000 relações.
3. **Grande**: até 3.000 arquivos, 20.000 símbolos, 50.000 relações.

### Metas de Latência no Backend (FastAPI + SQLite WAL)
*Hardware de Referência: CPU Quad-Core x86_64 / ARM64, SSD NVMe.*

| Operação de Backend | Projeto Pequeno (p95) | Projeto Médio (p95) | Projeto Grande (p95) |
| :--- | :--- | :--- | :--- |
| Consulta Topológica Macro (`/topology/macro`) | $\le 15\text{ ms}$ | $\le 40\text{ ms}$ | $\le 90\text{ ms}$ |
| Fatiamento de Fluxo do Tensor (`/tensor/flow`) | $\le 10\text{ ms}$ | $\le 25\text{ ms}$ | $\le 60\text{ ms}$ |
| Rastreio Reverso de Proveniência (`/tensor/provenance`) | $\le 12\text{ ms}$ | $\le 30\text{ ms}$ | $\le 75\text{ ms}$ |
| Cálculo de Blast Radius (BFS $\le 4$ passos) | $\le 15\text{ ms}$ | $\le 35\text{ ms}$ | $\le 80\text{ ms}$ |
| Recuperação de Diff Unificado Git (`/git/commit-diff`) | $\le 20\text{ ms}$ | $\le 50\text{ ms}$ | $\le 120\text{ ms}$ |

### Metas de Renderização no Frontend (WebGL Three.js / Cytoscape)
*Hardware de Referência: GPU Integrada Moderna (Intel Iris Xe / AMD Radeon 680M ou superior) e Tela 1080p a 60 Hz.*

| Métrica de Renderização | Meta Nominal | Limite Crítico Aceitável |
| :--- | :--- | :--- |
| Taxa de Quadros (Navegação 3D com até 1.000 nós visíveis) | **60 FPS** | $\ge 50\text{ FPS}$ |
| Taxa de Quadros (Navegação 3D com 1.000 a 2.500 nós visíveis) | $\ge 45\text{ FPS}$ | $\ge 30\text{ FPS}$ |
| Tempo de Transição do Modo Spotlight (Fade In / Out) | $\le 250\text{ ms}$ | $\le 400\text{ ms}$ |
| Tempo de Resposta a Duplo-Clique / Drill-Down | $\le 100\text{ ms}$ | $\le 200\text{ ms}$ |
| Consumo Adicional de Memória de Heap no Browser | $\le 150\text{ MB}$ | $\le 250\text{ MB}$ |

### Estratégia de Degradação Graciosa
- **Acima de 1.500 nós renderizados simultaneamente**:
  1. O motor WebGL desativa partículas dinâmicas em trânsito contínuo, preservando as pontes em feixes estáticos.
  2. Elementos com distância superior a 800 unidades de profundidade recebem simplificação de geometria (*Level of Detail - LOD*).
  3. O motor de física de repulsão é colocado em repouso (*freeze/cooldown*) imediatamente após a convergência dos centróides territoriais.

---

## 🛠️ 11. Arquitetura de Implementação Técnica

```
┌────────────────────────────────────────────────────────────────────────┐
│               1. SQLITE INDEX SERVICE (.cache/index.db)                │
│   Single Source of Truth: files, symbols, data_entities, tensor, git   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      2. MOTOR TENSORIAL (FastAPI)                      │
│   Endpoints: /topology/macro, /tensor/flow, /tensor/provenance, /slice │
│   Governança de Evidências: evidence, resolution, confidence, version  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   3. LENS CONTROLLER (Frontend React)                  │
│   Gerencia a Lente Ativa: 'structure' | 'data_flow' | 'git' | 'risk'   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│               4. CANVAS 3D (Three.js WebGL) / 2D (Cytoscape)           │
│   Aplica o Efeito Spotlight: atrofia 85% do grafo em modo fantasma,    │
│   acende feixes néon e partículas moduladas por certeza de evidência!  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🗺️ 12. Roadmap de Evolução e Próximos Passos

- [x] **Fase 2.1 - 2.6: Topologia Base, Territórios e WebGL 3D**:
  - Particionamento em regiões, centróides gravitacionais, Canvas 3D a 60 FPS, subgrafos de commits e drill-down por duplo-clique.
- [x] **Fase 4.1: Modelagem e Persistência SQLite Tensorial**:
  - Criadas tabelas `data_entities` e `data_flow_tensor` com índices para buscas e fatiamento ultrarrápido.
  - Implementada vinculação determinística de chamadas em `resolve_and_link_tensor_flows`.
- [x] **Fase 4.2: Extração Sintática AST Multi-Linguagem**:
  - Extração de parâmetros, instanciações `new`, chamadas com argumentos e persistência em Python, PHP e JS/TS.
- [x] **Fase 4.3: Endpoints REST & Serviços de API**:
  - Endpoints `/databases/tensor/entities`, `/flow`, `/provenance` e `/slice` disponíveis com suporte a evidências.
- [ ] **Fase 4.4: Seletor de Lentes de Pergunta no Header (UI)**:
  - Adicionar a barra de lentes unificada: `[ 🏢 Estrutura | 🌊 Fluxo | 🌿 Git | 💥 Impacto ]`.
- [ ] **Fase 4.5: Shader / Efeito Spotlight no Canvas 3D & 2D**:
  - Implementar atenuação de opacidade dos nós não ativos (15%) e iluminação neon dos caminhos da consulta ativa.
  - Animação de feixes e partículas com textura contínua (comprovada) ou tracejada (provável/inferida).
- [ ] **Fase 4.6: Painel Lateral Adaptativo à Lente**:
  - Timeline de ciclo de vida com evidências de código na lente de Fluxo; Diff na lente Git; Blast Radius na lente de Impacto.
