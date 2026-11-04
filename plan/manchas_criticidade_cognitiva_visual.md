# Manchas Visuais de Criticidade Cognitiva (Cognitive Risk Heat Field)
> **Especificação Arquitetural & Design Visual: Da Mente Declarativa (.dna-graph/regions/) à Topologia Espacial 2D/3D**  
> *Data: 28 de Outubro de 2026*  
> *Status: Especificação Técnica Aprovada*  
> *Branches Relacionadas: `fase04-motor-tensorial` & `fase05-mente-universal`*

---

## 1. Visão Geral & O Problema dos Heatmaps Tradicionais

As ferramentas tradicionais de análise de código tentam evidenciar risco através de **métricas unidimensionais e estáticas**:
- **Heatmaps de Git Churn**: pintam de vermelho os arquivos muito editados, ignorando se as alterações foram simples refatorações estéticas ou alterações de regras centrais.
- **Complexidade Ciclomática (Linter)**: conta `if/else`, mas não sabe se aquele código está isolado ou se opera sem transação atômica chamando uma API externa de IA.
- **Grafos de Dependência Brutos**: exibem um "emaranhado de fios" sem hierarquia de gravidade semântica.

### A Tese do DNA Graph: Gravidade Cognitiva Integrada
A **Mancha Visual de Criticidade Cognitiva** não é um atributo binário de um nó isolado. Trata-se de um **campo de influência radiativo (Heat Field)** projetado sobre o grafo relacional. 

A mancha nasce da convergência de 3 dimensões fundamentais do software:
1. **Estrutura Gramatical (AST)**: Conexões, centralidade e dependências diretas.
2. **Histórico Vivo (Git)**: Churn, co-commits, pressão de manutenção e recência.
3. **Mente Declarativa (`.dna-graph/regions/*.md`)**: O que a IA comprovou inspecionando o código fonte real (ausência de transações atômicas `DB::transaction`, serviços externos síncronos sem fallback, fragilidades no isolamento multi-tenant e número de lacunas `[Desconhecido]` abertas).

```
   ┌────────────────────────────────────────────────────────┐
   │                  Mente Cognitiva                       │
   │      (.dna-graph/regions/: Fatos, Falhas e Lacunas)    │
   └──────────────────────────┬─────────────────────────────┘
                              │
                              ▼
┌──────────────────┐    ┌───────────┐    ┌──────────────────┐
│   Topologia AST  │ ──>│  Índice   │<── │   Evolução Git   │
│ (Grafo SQLite)   │    │ Composto  │    │ (Churn e Risco)  │
└──────────────────┘    └─────┬─────┘    └──────────────────┘
                              │
                              ▼
   ┌────────────────────────────────────────────────────────┐
   │             Campo Radiativo de Criticidade             │
   │  - Manchas Volumétricas 3D (Three.js Shaders)          │
   │  - Fusão Convexa de Calor 2D (Gaussian Splatting)      │
   │  - Feixes de Sobrecarga Elétrica entre Nós Conectados  │
   └────────────────────────────────────────────────────────┘
```

---

## 2. O Papel Central da Mente Cognitiva do DNA Graph: Como Ela Alimenta e Modula a Mancha

A Mente Cognitiva do DNA Graph não é um leitor estático de arquivos; ela funciona como o **Termostato Epistemológico Ativo** do software. Enquanto AST e Git medem o esqueleto e a frequência de toque, a Mente Cognitiva inspeciona a **mecânica íntima de execução**.

```mermaid
flowchart LR
    A[Surgical Code Sampling<br/>Trechos de 40 Linhas] --> B[Ciclo Cognitivo Iterativo<br/>Perguntas & Evidências]
    B --> C[Segregação Epistemológica<br/>Fatos vs Inferências vs Lacunas]
    C --> D[Consolidação MOC<br/>.dna-graph/regions/*.md]
    D --> E[Motor de Extração Semântica<br/>risk_engine_service.py]
    E --> F[Parâmetros de Shaders 3D/2D<br/>Cor, Raio, Pulso e Feixes]
    F -->|Visualização na UI| G[Desenvolvedor / IA Identificam Mancha]
    G -->|Disparo de Novo Ciclo Focado| B
```

### 2.1. O que a Mente Cognitiva Extrai que Alimenta o Calor Visual?

A Mente Cognitiva analisa cirurgicamente blocos de código (`gather_region_evidences`) e extrai **4 variáveis dinâmicas** que modulam os shaders e gradientes:

| Variável Cognitiva | De onde a Mente Cognitiva extrai? | O que altera na Mancha Visual? |
| :--- | :--- | :--- |
| **Entropia de Lacunas (`gap_entropy`)** | Seção `## ❓ Desconhecido & Lacunas` no markdown da região. | **Raio e Dispersão da Mancha ($R_{blur}$)**: quanto mais dúvidas abertas, mais a mancha se expande e perde nitidez, simulando "neblina de incerteza". |
| **Severidade de Anti-Patterns (`anti_pattern_score`)** | Seção `## 💡 Regras Deduzidas` e `## 📌 Fatos` (ex: escrita sem `DB::beginTransaction`, chamadas síncronas a LLMs sem fila). | **Temperatura do Núcleo ($Core_{temp}$)**: eleva a cor do amarelo sutil para laranja incandescente e vermelho-fogo. |
| **Tensão de Arestas Externas (`external_stress`)** | Detecção de serviços que chamam bibliotecas externas não gerenciadas (ex: servidores Python remotos, APIs de áudio/LLM). | **Velocidade dos Fótons e Espessura da Aresta**: acelera a pulsação luminosa das arestas que conectam os nós daquela região. |
| **Maturidade Cognitiva (`maturity_state`)** | Campo `status` no frontmatter da nota (`virgin`, `investigating`, `budget_exhausted`, `evergreen`). | **Opacidade e Estabilidade**: regiões `evergreen` emitem luz límpida e estável (fria); regiões com orçamento estourado e dúvidas emitem pulsação irregular. |

---

## 3. O Índice Composto de Gravidade ($G_{node}$) e Difusão de Calor

Para cada nó $i$ da topologia (seja arquivo individual ou componente de diretório), calcula-se uma pontuação de gravidade normalizada no intervalo $[0, 100]$:

$$G_i = w_{ast} \cdot C_{ast}(i) + w_{git} \cdot H_{git}(i) + w_{cog} \cdot R_{cog}(i) + w_{gap} \cdot U_{cog}(i)$$

### 3.1. Vetores de Composição

1. **Centralidade AST ($C_{ast}$)**:
   - Grau de entrada (*fan-in*): quantos outros componentes dependem deste nó.
   - Pontes inter-territoriais (*cross-region*): nós que conectam Frontend a Backend ou Backend a Banco de Dados têm peso duplicado.

2. **Pressão Git ($H_{git}$)**:
   - Volume de linhas adicionadas/removidas nos últimos 90 dias ponderado pela recência decrescente exponencial.
   - Co-commits críticos: arquivos que costumam quebrar juntos em commits atômicos.

3. **Fragilidades Cognitivas Comprovadas ($R_{cog}$)**:
   - Extraído diretamente dos `[Fato observável]` e `[Inferência IA]` consolidados nas regiões:
     - **Ausência de Transações Atômicas**: classes de escrita em banco sem `DB::beginTransaction` (ex: `CompanySetupService`).
     - **Acoplamento Síncrono Externo**: chamadas para LLMs ou visão computacional sem filas (*queues*) ou *circuit breakers* (ex: `DamageDetectionService` chamando servidores Python).
     - **Risco de Vazamento de Tenant**: models ou rotas de escrita que não incorporam traits de escopo (ex: ausência de `BelongsToCompany`).

4. **Densidade de Lacunas e Zonas Cegas ($U_{cog}$)**:
   - Número de itens `[Desconhecido]` e perguntas de investigação pendentes mapeadas em `.dna-graph/regions/{slug}.md`. Código opaco ou não mapeado emite radiação de alerta.

### 3.2. Difusão e Percolação de Calor no Grafo (Heat Conduction)
O risco não fica confinado a um único arquivo. Uma falha crítica em um Service contamina os Controllers que o invocam e os Models que ele persiste:

$$T_{final}(i) = G_i + \alpha \sum_{j \in Vizinhos(i)} \frac{T_{final}(j)}{Grau(j)}$$

Onde $\alpha \in [0.2, 0.4]$ representa o coeficiente de condutividade térmica da dependência de software. Se um Service de IA superaquece, o Controller que o consome entra imediatamente na zona de penumbra da mancha.

---

## 4. Mapeamento Direto: Da Sintaxe Cognitiva aos Parâmetros de Shaders 3D e Canvas 2D

A tabela abaixo define como cada insight gravado na memória declarativa `.dna-graph/regions/` se traduz matematicamente para as propriedades gráficas de renderização:

| Evidência Extraída em `.dna-graph/regions/` | Propriedade no Shader 3D (Three.js WebGL) | Propriedade no Canvas 2D (Cytoscape) |
| :--- | :--- | :--- |
| `[Desconhecido]`: Lacunas abertas de regras de negócio | `uDispersionRadius` expande; fragment shader aplica ruído simplex (*Perlin noise*) simulando névoa | Círculo de gradiente com raio ampliado e alfa difuso (0.25) |
| Falta de `DB::beginTransaction` em métodos de escrita | `uEmissiveColor = vec3(1.0, 0.2, 0.1)` (vermelho térmico); núcleo com brilho concentrado | Borda pulsante com contorno incandescente `#f43f5e` |
| Chamada síncrona a LLMs / APIs Python remotas | Aresta `link.particleSpeed = 0.08` (3x mais rápido); cor âmbar `#f59e0b` | Aresta tracejada grossa com animação de fluxo contínuo |
| Ausência de trait `BelongsToCompany` em Model | `uAuraRing = 1.0` (anel de advertência ciano/violeta ao redor da base do nó) | Sombra projetada ciano-escura `#06b6d4` |
| Região com status `completed` (100% resolvida) | `uTemperature = 0.1` (luz azulada fria e límpida, sem neblina residual) | Fundo limpo, nó com contorno estático verde-esmeralda `#10b981` |

---

## 5. Renderização Visual: A Mancha no Espaço 2D e 3D

### 5.1. No Espaço 3D (`Tensor3DCanvas` - Three.js WebGL)

A mancha no espaço tridimensional é renderizada como um **Campo de Densidade Termorradiativa** (como uma nebulosa interestelar de risco):

1. **Nuvens Volumétricas Aditivas (Volumetric Glow / Gaussian Sinks)**:
   - Em torno dos nós com alta pontuação térmica, uma malha esférica translúcida (*Custom Shader Material*) com blend aditivo (`THREE.AdditiveBlending`) gera um gradiente suave do centro incandescente até as bordas invisíveis.
   - **Fusão Orgânica**: Quando dois nós críticos estão próximos (ex: `InspectionAIController` e `DamageDetectionService`), suas auras de calor se somam no fragment shader, criando uma **única grande mancha incandescente** que abraça ambos os nós.

2. **Feixes de Sobrecarga (Superheated Edges)**:
   - As arestas que transmitem fluxo entre componentes críticos deixam de ser linhas cinzas estáticas.
   - Elas adquirem espessura dinâmica, cor âmbar/magenta incandescente e partículas de luz aceleradas que pulsam em ciclos contínuos, comunicando visualmente a sobrecarga estrutural.

3. **Pisos e Paredes de Prismas Incandescentes**:
   - Os prismas arquiteturais (Backend, Frontend, etc.) recebem iluminação em sua base proporcional ao calor médio de seus nós internos, permitindo identificar à distância qual camada do software concentra a maior instabilidade.

### 5.2. No Canvas 2D (`GraphCanvas` - Cytoscape)

1. **Camada de Fundo Voronoi / Gaussian Splatting**:
   - Renderiza-se uma camada HTML5 Canvas imediatamente abaixo da camada de nós do Cytoscape.
   - Cada nó de risco atua como uma fonte de calor gaussiana:
     - $G_i < 30$: Transparente (frio).
     - $30 \le G_i < 60$: Halo sutil azul/âmbar.
     - $60 \le G_i < 85$: Mancha laranja viva com contorno difuso.
     - $G_i \ge 85$: Epicentro vermelho incandescente com pulso suave.

---

## 6. Lentes Interativas & Filtros de Tensão

Na barra flutuante de camadas do DNA Graph, adiciona-se o seletor **`[ 🧠 Manchas de Criticidade ]`** com 4 filtros temáticos:

```
[ 🛡️ Governança & Multi-Tenant ]  [ ⚡ Resiliência & IA ]  [ ❓ Zonas Cegas ]  [ 🔥 Tensão Holística ]
```

### 1. 🛡️ Lente de Governança & Multi-Tenant (Azul Elétrico / Ciano)
- **Foco**: Isolamento de dados, segurança e autorização.
- **O que acende**: Models que tocam tabelas com `company_id` mas não herdam `BelongsToCompany`, ou Controllers que executam ações de escrita contornando `ApiController::checkPermissionFor`.
- **Estética**: Campo ciano-azulado pulsante.

### 2. ⚡ Lente de Resiliência & IA (Âmbar / Fogo)
- **Foco**: Dependências de rede, serviços externos e consumo síncrono.
- **O que acende**: `AiCostCalculator`, `OpenAIService`, `FruitDetectionService`, chamadas Python, rotas Webhooks sem fila e processos que podem travar a thread HTTP.
- **Estética**: Mancha incandescente laranja-fogo com feixes rápidos.

### 3. ❓ Lente de Zonas Cegas & Opacidade (Roxo / Violeta)
- **Foco**: Débito técnico cognitivo e falta de documentação.
- **O que acende**: Componentes com alta concentração de itens `[Desconhecido]` no `.dna-graph/regions/` ou arquivos com alto churn e zero cobertura sintática/testes.
- **Estética**: Neblina violeta profunda com nós emitindo faíscas de dúvida.

### 4. 🔥 Lente de Tensão Holística (Magenta / Infravermelho)
- **Foco**: A visão global combinada de todos os vetores.
- **O que acende**: Os epicentros do software onde múltiplos fatores de risco coincidem no mesmo nó (ex: um arquivo central, muito editado no Git, que orquestra chamadas de IA sem transação atômica).

---

## 7. O Ciclo Virtuoso Termodinâmico: O Grafo que Esfria enquanto a IA Aprende

A relação entre a Mente Cognitiva e a Mancha Visual não é passiva. Trata-se de um **ciclo termodinâmico bidirecional**:

```
 ┌──────────────────────────────────────────────────────────────┐
 │                   1. Detecção Inicial                        │
 │    O Grafo nasce com manchas vermelhas e névoas roxas em     │
 │    áreas com alto churn e código opaco.                      │
 └──────────────────────────────┬───────────────────────────────┘
                                │
                                ▼
 ┌──────────────────────────────────────────────────────────────┐
 │              2. Foco Direcionado de Atenção                  │
 │    O desenvolvedor ou o Agente Autônomo clica no epicentro   │
 │    da mancha para disparar um Ciclo Cognitivo Cirúrgico.     │
 └──────────────────────────────┬───────────────────────────────┘
                                │
                                ▼
 ┌──────────────────────────────────────────────────────────────┐
 │            3. Investigação & Resolução Epistêmica            │
 │    A Mente Cognitiva lê trechos de 40 linhas, audita         │
 │    transações, prova fatos e remove itens de [Desconhecido]. │
 └──────────────────────────────┬───────────────────────────────┘
                                │
                                ▼
 ┌──────────────────────────────────────────────────────────────┐
 │              4. Dissipação Térmica em Tempo Real             │
 │    Ao consolidar o conhecimento em .dna-graph/regions/,      │
 │    o índice de risco cai: a mancha encolhe, a névoa se       │
 │    dissipa e a região atinge luz azul límpida (Evergreen).   │
 └──────────────────────────────────────────────────────────────┘
```

> **Metáfora Central**: O software opera como um organismo termodinâmico. Uma base de código desconhecida e caótica está em alta entropia térmica (repleta de manchas incandescentes). À medida que a mente cognitiva do DNA Graph investiga cada região e o time refatora os gargalos documentados nas notas, o sistema transiciona para um estado cristalino de baixa entropia.

---

## 8. A Conexão com o Segundo Cérebro (HUD & Raio-X Cognitivo)

Ao passar o mouse ou clicar em uma mancha, abre-se um **HUD (Heads-Up Display) de Raio-X Cognitivo**:

```
┌─────────────────────────────────────────────────────────────────┐
│ 🔥 EPICENTRO DE RISCO: app/Services/DamageDetectionService.php  │
│ Gravidade Composta: 86/100 [CRÍTICA]                            │
├─────────────────────────────────────────────────────────────────┤
│ 📌 Fatos Comprovados pelo Código (Mente Cognitiva):              │
│ • Injeta 'FruitDetectionService' via construtor (alto acopl.)   │
│ • Realiza checagem de saúde síncrona em servidor Python remoto  │
│ • Sem evidência de encapsulamento em 'DB::transaction'          │
│                                                                 │
│ 🌿 Histórico Git:                                               │
│ • 14 commits recentes | 438 linhas de churn | Risco ALTO        │
│ • Co-comitado frequentemente com: ServiceInspectionController   │
│                                                                 │
│ ❓ Lacunas Abertas:                                             │
│ • Tratamento de timeout não documentado em falha de rede        │
├─────────────────────────────────────────────────────────────────┤
│ 🔗 Ações Rápidas:                                               │
│ [ 📖 Abrir Nota Obsidian: appservices.md ]                      │
│ [ 🎯 Simular Raio de Impacto (Blast Radius) ]                   │
│ [ ⚡ Disparar Ciclo Cognitivo Focado neste Ponto ]              │
└─────────────────────────────────────────────────────────────────┘
```

---

## 9. Plano de Execução em Sprints

```mermaid
graph TD
    A[Sprint 1: Motor Backend de Risco] --> B[Endpoint GET /cognitive/risk-field]
    B --> C[Sprint 2: Algoritmo de Difusão Térmica]
    C --> D[Sprint 3: Renderização Shaders 3D WebGL]
    C --> E[Sprint 4: Renderização Canvas 2D Voronoi]
    D --> F[Sprint 5: HUD de Raio-X & Lentes Temáticas]
    E --> F
```

### Sprint 1: Motor de Pontuação de Risco no Backend (`risk_engine_service.py`)
- Parseador dos markdowns em `.dna-graph/regions/*.md` e tabela SQLite para extrair:
  - Contagem de fatos de risco (`DB::transaction`, APIs externas, multi-tenant).
  - Número de lacunas abertas `[Desconhecido]`.
  - Status de maturidade da região (`virgin`, `investigating`, `evergreen`).
- Cruzamento atômico no SQLite com as métricas de churn de `git_file_churn` e grau de dependência em `relations`.
- Retorno de matriz de calor por nó via `GET /databases/{id}/cognitive/risk-field`.

### Sprint 2: Algoritmo de Difusão Térmica
- Propagação de calor pelas arestas direcionadas da topologia (edges lifting e pontes orbitais).

### Sprint 3: Visualização no Canvas 3D (`Tensor3DCanvas.jsx`)
- Criação do shader customizado Three.js (`RiskGlowShaderMaterial`) com blend aditivo.
- Injeção das nuvens termorradiativas nos centróides das regiões críticas.
- Arestas de alta tensão com partículas luminosas aceleradas.

### Sprint 4: Visualização no Canvas 2D (`GraphCanvas.jsx`)
- Underlay em Canvas com círculos de gradiente radial somados por pixel (Gaussian Splat).

### Sprint 5: HUD de Raio-X e Controles de Interface
- Seletor de Lentes de Tensão na barra flutuante.
- Card flutuante interativo conectado diretamente às notas `.dna-graph/regions/` e ao modal de inspeção.
