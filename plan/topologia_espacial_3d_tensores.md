# Topologia Espacial 3D & Tensores de Código (DNA Graph)

Este documento formaliza a arquitetura, conceitos matemáticos e plano de implementação para a evolução da visualização do DNA Graph: do grafo 2D plano para um **Espaço Topológico Multidimensional (Tensor de Software)** particionado em **Territórios/Regiões Espaciais Independentes** interconectados por **Pontes Orbitais**.

---

## 🌌 1. Visão Geral e Princípio Fundamental

A grande limitação das ferramentas tradicionais de visualização de código é tratar o software como uma teia 2D plana homogênea ("cabelo de anjo" / *spaghetti graph*). Quando tudo é solto no mesmo plano, o desenvolvedor perde o senso de orientação espacial.

### O Princípio Fundamental
> **"A hierarquia e o domínio definem a posição espacial; as dependências definem as conexões entre e dentro dos territórios."**

1. **A Posição Espacial Não É Aleatória**:
   - É determinada pelo território arquitetural (Frontend, Backend, Persistência, Infra) e pelo nível hierárquico (Módulo $\to$ Diretório $\to$ Arquivo $\to$ Símbolo).
   - O cérebro humano memoriza onde as coisas moram (*spatial memory*). Você sabe intuitivamente que a "esquerda" é a interface, a "direita" são as regras de negócio e o "fundo" é a persistência.
2. **As Conexões Revelam a Dinâmica**:
   - O código não é estático: ele se relaciona internamente dentro da região e atravessa o espaço entre regiões para executar regras de negócio.

---

## 🧮 2. O Conceito de Tensores no DNA Graph

Na computação e na física, um **Tensor** é uma matriz multidimensional de dados. No DNA Graph, um repositório de software é modelado como um tensor de **4 Dimensões**:

```
                       DIMENSÃO 3: PROFUNDIDADE (Nível Hierárquico Z)
                                      ▲
                                      │   [Nível 3: Símbolos / Funções]
                                      │   [Nível 2: Arquivos Fonte]
                                      │   [Nível 1: Diretórios / Módulos]
                                      │   [Nível 0: Territórios / Regiões]
                                      │
 DIMENSÃO 1: TERRITÓRIOS (X, Y) ──────┼──────────────────► DIMENSÃO 4: TEMPO / EVOLUÇÃO (T)
 (Frontend, Backend, Database)        │                   (Commits, Churn, Histórico Git)
                                      ▼
                         DIMENSÃO 2: RELAÇÕES (Arestas)
                         (import, handles, renders, modifica)
```

| Dimensão do Tensor | O que representa na base de código | Implementação no DNA Graph |
| :--- | :--- | :--- |
| **Dimensão 1: Território (X, Y)** | Clusters de subsistemas com gravidade própria (Frontend, Backend, Database). | Particionamento determinístico por raiz (`resources/`, `app/`, `database/`). |
| **Dimensão 2: Profundidade (Z)** | Escala de abstração: Nível 0 (Macro) $\to$ Nível 1 (Arquivos) $\to$ Nível 2 (Classes) $\to$ Nível 3 (Funções). | Campo `level` estruturado no SQLite e `parent_scope`. |
| **Dimensão 3: Relações / Fluxo** | Relações sintáticas e semânticas comprovadas (`import`, `handles`, `renders`, `relates_to`). | Tabela `relations` com distinção entre internas e pontes (`is_bridge`). |
| **Dimensão 4: Tempo / Evolução (T)** | Fatias temporais de alterações ao longo da história do repositório. | Tabelas `git_commits`, `git_commit_files`, `git_file_churn`. |

---

## 🪐 3. Arquitetura de Regiões Espaciais (Territórios / Galáxias)

Em vez de uma única pilha centralizada de camadas, o espaço 3D é composto por **Territórios Espaciais Independentes**, cada qual com seu volume, limites e gravidade local:

```
    ┌───────────────────────────────────┐             ┌───────────────────────────────────┐
    │       TERRITÓRIO: FRONTEND        │             │        TERRITÓRIO: BACKEND        │
    │     (Coordenadas: X < 0, Y > 0)   │             │    (Coordenadas: X > 0, Y > 0)    │
    │                                   │             │                                   │
    │  📁 resources/views               │             │  📁 app/Http/Controllers          │
    │   └─ 📄 index.blade.php           │             │   └─ 📄 DamageController.php      │
    │  📁 routes                        │             │  📁 app/Services                  │
    │   └─ 📄 web.php                   │             │   └─ 📄 DamageService.php         │
    │  📁 components                    │             │  📁 app/Models                    │
    │   └─ 📄 Navbar.tsx                │             │   └─ 📄 Inspection.php            │
    └───────────────────────────────────┘             └───────────────────────────────────┘
                      ║                                                 ║
                      ║               PONTES ORBITAIS                   ║
                      ║           (Arestas Inter-Regiões)               ║
                      ╚═════════════════════════════════════════════════╝
                                                ║
                                                ▼
                              ┌───────────────────────────────────┐
                              │      TERRITÓRIO: PERSISTÊNCIA     │
                              │         (Coordenadas: Y < 0)      │
                              │                                   │
                              │  📁 database/migrations           │
                              │   └─ 📄 create_inspections.php    │
                              │  🗄️ Tabelas SQL / Schemas          │
                              │   └─ 📊 damage_records            │
                              └───────────────────────────────────┘
```

### Regras de Cada Território
1. **Gravidade e Layout Autônomo**:
   - Cada região roda seu algoritmo de layout restrito à sua própria caixa delimitadora (*Bounding Box*).
   - O aprofundamento (drill-down por duplo-clique) em um componente do Frontend reorganiza apenas o volume do Frontend, mantendo o Backend intocado à distância.
2. **Navegação Não-Destrutiva**:
   - O usuário pode orbitar uma região específica com a câmera em primeiro plano, mantendo a outra região visível no fundo como contexto de referência.

---

## 📦 3.1. O Modelo Visual da Caixa Territorial & Andares (O Sketch Arquitetural)

Com base no projeto de arquitetura aprovado, cada território (Frontend, Backend, Database, Infra) é modelado no espaço 3D como um **Volume/Prisma Territorial Delimitado** (*Bounding Box*):

```
                       ┌─────────────────────────────┐
                       │          FRONTEND           │ ◄── [ Rótulo da Região no Topo ]
                       └──────────────┬──────────────┘
                                      │
                   ┌──────────────────▼──────────────────┐ ──┐
                  ╱                                     ╱│   │
                 ┌─────────────────────────────────────┐ │   │ ◄── Bounding Box 3D
                ╱  ○ ─── ○          ○                 ╱│ │   │     (Caixa Territorial)
               ┌ - - - - - - - - - - - - - - - - - - ┐ │ │   │
               │  Nível 0: Rotas & Views Principais  │ │ │   │
               ├ - - - - - - - - - - - - - - - - - - ┤ │ │   │
               │       ○ ─────── ○                   │ │ │   ├── Altura (Y): NÍVEIS
               ├ - - - - - - - - - - - - - - - - - - ┤ │ │   │   (Andares Arquiteturais)
               │  Nível 1: Componentes & Templates   │ │ │   │
               ├ - - - - - - - - - - - - - - - - - - ┤ │ │   │
               │            ○ ──────── ○             │ │ │   │
               ├ - - - - - - - - - - - - - - - - - - ┤ │ │   │
               │  Nível 2: Hooks & Scripts Locais    │ │╱    │
               └─────────────────────────────────────┘╱  ────┘
                 ▲                                   ▲
                 │             LARGURA (X)           │
                 └───────────────────────────────────┘
                           PROFUNDIDADE (Z)
```

### Anatomia da Caixa Territorial:
1. **Rótulo Superior (Header Billboard)**:
   - Uma etiqueta estilizada fixa no topo do prisma (`frontend`, `backend`, `database`), flutuando como uma bandeira do território.
2. **Plano Horizontal: Largura ($X$) e Profundidade ($Z$)**:
   - Define a área da base onde os nós se repelem e se distribuem organicamente (comportamento de grafo 2D de Cytoscape preservado em $X, Z$).
   - Limites elásticos (*bounding constraints*) impedem que os nós escapem da caixa de sua região.
3. **Eixo Vertical: Níveis ($Y$) / Andares Arquiteturais**:
   - Planos horizontais sutis demarcam os andares de abstração:
     - **Andar Superior (Nível 0)**: Entradas, Rotas, Telas/Views.
     - **Andar Intermediário (Nível 1)**: Controllers, Services, Componentes reutilizáveis.
     - **Andar Base (Nível 2)**: Models, Schemas, Migrações, Tabelas SQL, Repositórios.
4. **Comportamento Gráfico e Pontes**:
   - Arestas internas ligam nós no mesmo andar ou entre andares da mesma caixa.
   - Arestas inter-regiões (*Pontes*) saem das paredes de uma caixa e viajam pelo espaço aberto até penetrar na caixa de destino.

---

## 🪗 3.2. Dilatação e Contração Elástica dos Prismas (Escala Individual por Território)

Um recurso central para usabilidade multirregião é o **Efeito de Esticar/Encolher (Elastic Bounding Box Scaling)**:

```
    [ PRISMA COMPACTADO: 0.6x ]                  [ PRISMA EXPANDIDO: 2.5x ]
   ┌───────────────────────────┐         ┌───────────────────────────────────────────────┐
   │         FRONTEND          │         │                    BACKEND                    │
   └─────────────┬─────────────┘         └───────────────────────┬───────────────────────┘
          ┌──────▼──────┐                                        │
         ╱  ○   ○   ○  ╱│                 ┌──────────────────────▼──────────────────────┐
        ┌ - - - - - - ┐ │                ╱  ○        ○         ○        ○              ╱│
        │  Nível 0    │ │               ┌ - - - - - - - - - - - - - - - - - - - - - - ┐ │
        ├ - - - - - - ┤ │               │  Nível 0: Rotas & API Controllers           │ │
        │  Nível 1    │ │               ├ - - - - - - - - - - - - - - - - - - - - - - ┤ │
        ├ - - - - - - ┤ │               │       ○               ○               ○     │ │
        │  Nível 2    │ │╱              │  Nível 1: Services & Business Logic         │ │
        └─────────────┘╱                ├ - - - - - - - - - - - - - - - - - - - - - - ┤ │
        (Grafos juntinhos,              │            ○                  ○             │ │
        bloco compacto no canto)        │  Nível 2: Models & Repositories             │ │╱
                                        └─────────────────────────────────────────────┘╱
                                        (Grafos com amplo respiro, nós bem espaçados)
```

### Dinâmica e Física Proporcional ($S_{\text{region}}$):
* Cada território possui um fator multiplicador independente: $S_{\text{region}} \in [0.4\times, 3.5\times]$ (padrão: $1.0\times$).
* **Ao Esticar ($S > 1.0$)**:
  - A caixa cresce nas três dimensões: $\text{Largura } X$, $\text{Profundidade } Z$ e $\text{Altura } Y$.
  - A força de repulsão entre nós e a distância alvo das arestas internas aumentam proporcionalmente ($\text{linkDistance} \propto S$).
  - Os nós se afastam suavemente, desobstruindo aglomerações e facilitando a leitura de textos, nomes de métodos e arquivos.
* **Ao Encolher ($S < 1.0$)**:
  - A caixa encolhe e os nós se agrupam de forma compacta e densa.
  - O território atua como um "mini-bloco" referencial no canto do cenário, liberando espaço visual para outras regiões.

### Casos de Uso na Prática:
1. **Foco no Backend**: O desenvolvedor encolhe o `Frontend` para $0.5\times$ e estica o `Backend` para $2.2\times$. O Backend vira um centro de comando espaçoso, enquanto o Frontend continua visível como um bloco compacto à esquerda.
2. **Auditoria de Banco**: Encolhe o `Frontend` e `Backend` para $0.6\times$ e estica `Database` para $3.0\times$, permitindo ver todas as tabelas e relações sem sobreposição.
3. **Visão Geral Panorâmica**: Botão para "Resetar Escalas", trazendo todos os territórios para $1.0\times$.

### Mecanismos de Interação na Interface:
1. **Mini-Controles na Barra de Territórios (Rodapé)**:
   - Ao lado de cada botão de território (ex: `Frontend (12)`), botões sutis `[ - ]` e `[ + ]` ou mini-slider de escala de 40% a 300%.
2. **Atalho Dinâmico com o Mouse (Wheel Gestures)**:
   - Passar o mouse sobre o prisma e usar `Shift + Scroll` para esticar ou contrair a caixa daquela região em tempo real.
3. **Alça Interativa de Canto (3D Resize Handle)**:
   - Um vértice ou alça destacada na quina superior da caixa que pode ser clicada e arrastada para redimensionar o prisma no espaço tridimensional.

---

## ⚡ 4. Pontes Inter-Regiões (Cross-Region Bridges)

As conexões que atravessam o espaço vazio entre os territórios são as **Pontes Arquiteturais**. Elas tornam a saúde do software observável a olho nu:

### Tipos de Pontes Naturais (Esperadas)
* **Contrato de Rota / API**: Frontend (`routes/web.php` ou `api.ts`) $\xrightarrow{\text{handles}}$ Backend (`DamageController.php`).
* **Renderização de View**: Backend (`DamageController.php`) $\xrightarrow{\text{renders}}$ Frontend (`index.blade.php`).
* **Mapeamento Objeto-Relacional (ORM)**: Backend (`InspectionModel.php`) $\xrightarrow{\text{relates_to}}$ Database (`damage_records`).

### Alarmes Visuais (Violações Arquiteturais)
* Se uma View do Frontend criar uma aresta direta para o banco de dados (`index.blade.php` $\rightarrow$ `damage_records`), essa aresta cortará o espaço 3D de maneira anômala e diagonal, alertando imediatamente:
  > **Violação de Arquitetura**: A camada de apresentação está ignorando os controllers e acessando a persistência diretamente.

---

## ⏳ 5. Subgrafos de Commits no Espaço Topológico 3D (Fatias Espaço-Temporais)

Neste modelo de tensores, um commit não é uma lista fria de texto nem um nó flutuante desconexo: é uma **Fatia Espaço-Temporal (Tensor Slice)** que conecta as caixas territoriais através do tempo e do impacto real de linhas modificadas.

---

### 5.1. Camada de Commits na Topologia Macro (Nós Orbitais e Feixes Inter-Prismas)

Quando a camada `[ 🌿 Commits ]` é ativada no visualizador 3D:
1. **Posicionamento Gravitacional Neutro**:
   - Se o commit tocou apenas arquivos de um território (ex: só `backend`), o nó do commit orbita adjacente à face daquela caixa específica.
   - Se o commit foi full-stack (tocou múltiplos territórios, como `frontend` e `backend`), ele se posiciona no **espaço aberto central (zona neutra inter-territorial)** equidistante às caixas afetadas.
2. **Feixes Luminosos Penetrando os Prismas**:
   - Arestas do tipo `modifica` (em roxo néon `#a855f7` com partículas luminosas em trânsito) saem do nó de commit e **penetram através das paredes translúcidas dos prismas territoriais**, ancorando-se exatamente nos nós de arquivos nos seus respectivos andares/níveis $Y$.
   - Cada feixe transporta os dados de churn real em etiquetas 3D flutuantes ($+X / -Y$).

```
           ┌─────────────────────────────┐                 ┌─────────────────────────────┐
           │      PRISMA: FRONTEND       │                 │       PRISMA: BACKEND       │
           │  ┌ - - - - - - - - - - - ┐  │                 │  ┌ - - - - - - - - - - - ┐  │
           │  │ 📄 web.php (+7/-0)    │  │                 │  │ 📄 Controller (+97/0) │  │
           │  └ - - - - - - - - - - - ┘  │                 │  └ - - - - - - - - - - - ┘  │
           │  ┌ - - - - - - - - - - - ┐  │                 │  ┌ - - - - - - - - - - - ┐  │
           │  │ 📄 index.blade (+459) │  │                 │  │ 📄 Service (+136/0)   │  │
           │  └ - - - - - - - - - - - ┘  │                 │  └ - - - - - - - - - - - ┘  │
           └──────────────▲──────────────┘                 └──────────────▲──────────────┘
                          │                                               │
                          │              ┌─────────────────┐              │
                          └──────────────┤ 🌿 Commit 92107 ├──────────────┘
                             Feixe       │  "AI Damage..." │      Feixe
                           Luminoso      └─────────────────┘    Luminoso
                         (Churn +459)       (Zona Neutra)     (Churn +136)
```

---

### 5.2. Drill-Down em Subgrafo Exclusivo do Commit (Isolamento por Duplo-Clique)

Ao dar **duplo-clique no nó de commit** (ou clicar em *"Focar Subgrafo do Commit"* no painel de detalhes), o sistema executa um mergulho imersivo focado unicamente na alteração daquele commit:

1. **Isolamento de Territórios Relevantes**:
   - Os territórios não afetados pelo commit desaparecem ou ficam em modo fantasma translúcido.
   - Apenas os prismas que tiveram arquivos alterados permanecem ativos na cena 3D (ex: se o commit tocou `Frontend` e `Backend`, apenas esses dois prismas são gerados; a caixa de `Database` fica oculta).
2. **Prismas Ajustados ao Escopo Modificado**:
   - Cada caixa territorial ativa é dimensionada exclusivamente para acomodar os arquivos tocados por aquele commit.
   - Dentro de cada caixa, os arquivos modificados ocupam seus andares/níveis verticais correspondentes ($Y$).
3. **Preservação de Relações de Código AST**:
   - Além das arestas de modificação (`commit -> file`), o motor topológico resolve e renderiza as **conexões de código internas entre os arquivos alterados** (ex: `web.php` $\xrightarrow{\text{handles}}$ `DamageDetectionController.php`).
   - Isso permite visualizar a cadeia causal exata da mudança: o que foi adicionado no frontend conectando no que foi adicionado no backend!
4. **Navegação e Breadcrumbs Polimórficos**:
   - A barra superior exibe: `🏠 Macro > 📁 resources > 📁 views > 🌿 Commit 9210747d`.
   - O botão `[ ← Voltar ]` e cliques em níveis anteriores restauram a cena macro instantaneamente.

---

### 5.3. Interação: Esticar/Encolher no Subgrafo do Commit

Mesmo durante o mergulho em um subgrafo isolado de commit:
* O usuário pode usar o **Efeito de Esticar/Encolher ($S_{\text{region}}$)**:
  - Esticar o prisma do `Backend` com `Shift + Scroll` ou `[ + ]` para afastar os controllers e services modificados caso queira ler detalhes ou inspecionar seus métodos.
  - Encolher a caixa do `Frontend` para $0.5\times$ caso o foco seja apenas debugar o impacto da lógica de negócio.
* O clique em qualquer arquivo ou commit abre o modal com o **Patch Diff Unificado** colorido (linhas verdes $+$ e vermelhas $-$).

---

## 🛠️ 6. Arquitetura de Implementação Técnica

### 6.1. Decisão Arquitetural: Indexação no Banco (SQLite) vs Catalogação em Memória

> **Decisão Aprovada: Indexação e Catalogação Persistida no SQLite (Single Source of Truth).**

```
┌──────────────────────────────────────┐
│  1. Code Parser & Auto-Discovery     │ -> Classifica tipo sintático, extensão e escopo
└──────────────────┬───────────────────┘
                   │
                   ▼
┌──────────────────────────────────────┐
│  2. SQLite (tabela `files`)          │ -> PERSISTE: `region` e `level` com índice rápido
│     INDEX idx_files_project_region   │ -> O Motor de busca & GraphRAG consultam nativamente!
└──────────────────┬───────────────────┘
                   │
                   ▼
┌──────────────────────────────────────┐
│  3. Topology Engine                  │ -> Calcula Bounding Boxes 3D (Largura X, Altura Y, Profundidade Z)
│     (Caixas Territoriais)            │ -> Constrói geometria com planos de níveis e pontes inter-caixas
└──────────────────┬───────────────────┘
                   │
                   ▼
┌──────────────────────────────────────┐
│  4. Canvas 3D (Three.js WebGL)       │ -> Renderiza Prismas aramados, rótulo no topo,
│     (Visual do Sketch Arquitetural)  │    planos horizontais tracejados e feixes entre caixas!
└──────────────────────────────────────┘
```

#### Vantagens da Indexação Persistida:
1. **Performance e Busca Instantânea**: Consultas por região (`WHERE project_id = ? AND region = 'frontend'`) rodam em microssegundos no banco, sem recalcular heurísticas para centenas de arquivos a cada request.
2. **Consciência de Domínio para Agentes e GraphRAG**: O motor de busca da IA pode consultar especificamente arquivos ou símbolos de um território específico.
3. **Detecção Nativa em SQL de Pontes**:
   ```sql
   SELECT r.* FROM relations r
   JOIN files fs ON r.source_file_id = fs.id
   JOIN files ft ON r.target_file_id = ft.id
   WHERE fs.project_id = ? AND fs.region != ft.region;
   ```
4. **Desacoplamento Limpo**: O Indexador define a verdade sobre a taxonomia do código; o Topology Engine define apenas o layout matemático e espacial.

---

## 🗺️ 7. Roadmap de Entrega

- [x] **Fase 2.1 - 2.3 (Base Topológica & Subgrafos Git Concluídos)**:
  - SQLite atômico, Edge Lifting, Drill-down recursivo por duplo-clique, subgrafos de commits integrados.
- [x] **Fase 2.4: Classificador Semântico de Regiões no Backend**:
  - Implementado `classify_region` determinístico particionando em `frontend`, `backend`, `database`, `infra`, `qa`.
  - Nós de `/topology/macro`, `/topology/scope` e `/git/subgraph` enriquecidos com `region`, `region_label`, `region_color` e `region_centroid`.
  - Arestas inter-regiões detectadas automaticamente como `is_cross_region: true` com lista de regiões conectadas (`cross_regions`).
- [x] **Fase 2.5: Clusterização Espacial por Territórios**:
  - Centróides espaciais com gravidade para cada território (`Frontend` à esquerda, `Backend` à direita, `Database` ao fundo).
  - Legenda e filtro interativo de territórios no rodapé adaptativo via `availableRegions.map(...)`.
- [x] **Fase 2.6: Modo de Visualização 3D WebGL (Three.js + ForceGraph3D)**:
  - Implementado [Tensor3DCanvas.jsx](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx) com aceleração gráfica WebGL a 60 FPS.
  - Alternador de perspectiva no Header: `[ 🗺️ 2D ]` vs `[ 🌐 3D Tensor ]`.
  - Esferas 3D com halos fluorescentes para nós estruturais e commits.
  - Pontes inter-regiões renderizadas como feixes luminosos curvos com partículas animadas em trânsito.
  - Navegação hierárquica por duplo-clique preservada no espaço 3D (drill-down de pastas e commits).
  - Controles de câmera com órbita cósmica automática (`autoRotate`) e centralização suave.
- [ ] **Fase 2.7: Schema SQLite (`files.region`, `files.level`) & Indexador Determinístico**:
  - Adicionar colunas `region TEXT` e `level INTEGER DEFAULT 0` na tabela `files` do SQLite com índice `idx_files_project_region`.
  - Atualizar o `CodeParserService` / `SQLiteIndexService` para persistir deterministicamente a região e o nível na indexação.
- [ ] **Fase 2.8: Motor Topológico com Volumes Territoriais 3D (Bounding Boxes & Escala)**:
  - Calcular limites das caixas $(X_{min}, X_{max}, Y_{base}, Y_{top}, Z_{min}, Z_{max})$ por território.
  - Mapear nós para as alturas $Y$ exatas de seus níveis arquiteturais (Nível 0, Nível 1, Nível 2).
  - Suporte a fatores de dilatação de escala territorial $S_{\text{region}} \in [0.4\times, 3.5\times]$.
- [ ] **Fase 2.9: Renderização dos Prismas no Canvas 3D (Wireframe, Níveis Tracejados, Confinamento e Controles de Escala)**:
  - Renderizar no Three.js as caixas aramadas translúcidas com os nomes de topo (`frontend`, `backend`, etc.).
  - Desenhar as grades horizontais tracejadas de cada nível.
  - Confinar as forças de física $(X, Z)$ dentro de cada caixa para manter o grafo 2D operando estavelmente dentro de seu volume.
  - Implementar controles de esticar/encolher: botões `[ - ]` `[ + ]` na barra inferior, atalho `Shift + Scroll` sobre a caixa e alças de redimensionamento 3D.

