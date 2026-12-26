# Navegação Topológica Multi-Escala 3D & Exploração Cognitiva de Software
> **Documento de Arquitetura, Modelo de Dados & UX Mestra — DNA Graph**  
> *Versão: 2.0 (Revisão Arquitetural Fundamentada) | Data: Outubro de 2026*  
> *Projeto: DNA Graph (GraphRAG Cognitive Software Planner)*

---

## 🧭 1. Manifesto & Filosofia Arquitetural

A maioria das ferramentas de análise e visualização de código falha em um dos dois extremos:
1. **O Grafo Espaguete (*Spaghetti Graph*)**: Ao tentar plotar todas as dependências simultaneamente no mesmo plano, a cena se converte em uma nuvem caótica de nós e arestas onde o desenvolvedor perde qualquer discernimento arquitetural.
2. **A Árvore de Arquivos Disfarçada (*Tree View*)**: Ao focar puramente em pastas físicas com recarregamentos de tela, perde-se a topologia real — o desenvolvedor visualiza onde o arquivo está guardado no disco, mas perde de vista como ele se comunica com o restante do ecossistema.

O **DNA Graph** rompe com essas duas limitações ao tratar o software como um **Espaço Topológico Multi-Escala Navegável**. 

### O Princípio Fundamental da Separação
> **A metáfora visual 3D deve servir ao grafo relacional, e nunca conduzir ou distorcer o modelo de dados.**

O espaço físico do repositório (diretórios e arquivos) não pode ser confundido com a topologia lógica (relações de software). Por isso, o DNA Graph desacopla rigorosamente a arquitetura em **três conceitos ortogonais**:

```
┌────────────────────────────────────────────────────────────────────────┐
│  1. HIERARQUIA (Estrutura de Contenção)                                │
│  • Onde o código reside: Projeto ➔ Região ➔ Diretório ➔ Arquivo ➔ Símbolo│
└────────────────────────────────────┬───────────────────────────────────┘
                                     │  Mapeado em
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│  2. TOPOLOGIA (Grafo de Relações Reais)                                │
│  • Como o código interage: Imports, Chamadas, Herança, Rotas, DB Keys  │
│  • Independente de onde os arquivos residem no disco.                  │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │  Projetado em
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│  3. ESPACIALIZAÇÃO (Visualização & Renderização 3D)                    │
│  • Coordenadas (X, Y, Z), Prismas Regionais, Distâncias, Câmera e LOD. │
│  • O layout pode mudar sem alterar o significado semântico do grafo.   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🏙️ 2. Os Três Níveis de Profundidade Cognitiva (Escopos)

A navegação cognitiva do software estrutura-se em **três escalas de observação**, com densidade de informação, geometria e semântica estritamente adequadas a cada nível:

```
┌────────────────────────────────────────────────────────────────────────┐
│  NÍVEL 1: MACRO — O ECOSSISTEMA                                        │
│  • Unidades Visuais: Prismas Territoriais e Pontes Orbitais.          │
│  • Escopo: Regiões Arquiteturais (Frontend, Backend, Database, Infra). │
│  • Propósito: Entender o território global e os feixes entre regiões.  │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │  [Duplo-clique: Mergulho Espacial]
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│  NÍVEL 2: MESO — O TERRITÓRIO                                          │
│  • Unidades Visuais: Diretórios, Arquivos e Contratos Locais.          │
│  • Escopo: Subpastas e componentes dentro da região ativa.             │
│  • Contexto Fantasma: Regiões vizinhas viram hologramas atenuados (8%). │
│  • Propósito: Compreender organização e dependências do subsistema.    │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │  [Foco em Arquivo / Classe]
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│  NÍVEL 3: MICRO — O CÓDIGO ATÔMICO                                     │
│  • Unidades Visuais: Funções, Métodos, Rotas, Tabelas e Commits.       │
│  • Escopo: Assinaturas de código e Call Graph interno do arquivo.      │
│  • Propósito: Avaliar chamadas atômicas e histórico de modificação.    │
└────────────────────────────────────────────────────────────────────────┘
```

### Semântica dos Prismas Territoriais
* **Regra de Ouro**: Os prismas tridimensionais representam **exclusivamente regiões arquiteturais de alto nível** (`frontend`, `backend`, `database`, `infra`, `qa`, etc.).
* **Prevenção de Caixas Infinitas**: Diretórios e arquivos **não** geram prismas aninhados ("caixas dentro de caixas"). Em vez disso, são revelados progressivamente como nós geométricos circulares/elípticos posicionados deterministicamente dentro do prisma da sua região pertencente. Isso preserva a legibilidade da visão Macro e dá sentido tangível ao mergulho espacial.

---

## 🔍 3. As Quatro Lentes Espectrais de Investigação

As lentes de investigação **não são níveis adicionais de profundidade**; são **perspectivas ortogonais** aplicáveis a qualquer escopo ativo (Macro, Meso ou Micro):

```
                        [ ESCOPO ATIVO: MACRO | MESO | MICRO ]
                                           │
         ┌──────────────────┬──────────────┴──────────┬──────────────────┐
         ▼                  ▼                         ▼                  ▼
  [ 📐 Estrutural ]   [ 🔥 Risco/Churn ]       [ 🌿 Temporal ]     [ 💥 Impacto ]
  Como se organiza    Onde há complexidade     Como o código       O que pode ser
  e conecta.          acumulada e histórico.   evoluiu no Git.     afetado se mudar.
```

### Detalhamento das Lentes:
1. **Lente Estrutural**:
   - Exibe a topologia padrão: imports, chamadas, herança e contratos de interface.
   - Nós esmeralda/ciano/azul com arestas semânticas ativas.
2. **Lente de Risco (Heatmap de Churn)**:
   - Mantém a mesma posição espacial, mas aplica contornos térmicos incandescentes (laranja/vermelho) proporcionais ao churn e frequência de manutenção.
3. **Lente Temporal (Git Evolution & Commits)**:
   - Projeta a **Nave-Mãe Orbital (*Mothership*)** no ápice superior (`Y = max_Y + 160`) para commits selecionados, com anéis giroscópicos e feixes luminosos descendentes (`modifica`) mapeando as linhas alteradas (`+X / -Y`) nos arquivos da cena.
4. **Lente de Impacto (*Blast Radius*)**:
   - Isola a cadeia de propagação de efeitos colaterais (Upstream e Downstream) a partir de um nó foco.

---

## 🎯 4. Investigação de Impacto: Evidências vs. Incertezas

Analisadores estáticos genéricos não podem prometer "100% de precisão" em bases reais que utilizam código dinâmico, injeção de dependência, reflexão ou mensageria.

Para ser verdadeiramente confiável na refatoração, o DNA Graph classifica o impacto em **4 Níveis de Confiança**:

| Nível de Confiança | Classificação | Evidência Técnica | Representação Visual no Grafo |
| :--- | :--- | :--- | :--- |
| **Nível 1** | **Confirmada** | Relação resolvida diretamente pela AST (import explícito, herança de classe, chamada direta de método resolvida). | Aresta sólida com alta luminescência e brilho contínuo. |
| **Nível 2** | **Inferida** | Convenção determinística de framework (ex: rota Laravel mapeada para método de Controller via string, view Blade injetada). | Aresta com traço denso e pulsação suave. |
| **Nível 3** | **Potencial (Possível Impacto)** | Acoplamento temporal no Git (arquivos comitados juntos frequentemente), injeção de dependência por interface polimórfica, eventos pub/sub. | Aresta tracejada com partículas amarelas/âmbar em trânsito. |
| **Nível 4** | **Zona de Incerteza (Não Analisada)** | Código dinâmico (`eval`, variáveis de variáveis `$$var`, chamadas dinâmicas por reflexão, bibliotecas externas sem tipagem). | Halo pontilhado de alerta e indicador `[Incerteza]` no painel de evidências. |

> **Ganho Cognitivo**: A ferramenta informa não apenas o que ela comprovou, mas sinaliza explicitamente os pontos cegos onde o desenvolvedor deve redobrar o cuidado manual.

---

## 📐 5. Layout Determinístico em Duas Etapas & Memória Espacial

Substituir `Math.random()` por um simples hash da assinatura não é suficiente: hashes puros causam sobreposição de nós (colisões), não agrupam arquivos fortemente acoplados e causam reorganizações drásticas quando um novo arquivo é adicionado.

O DNA Graph adota o **Posicionamento Determinístico em Duas Etapas**:

```
[ Entidade / Nó ] ───► [ ETAPA 1: Posição-Base ] ───► [ ETAPA 2: Relaxamento com Restrições ] ───► [ Coordenada Final ]
                              │                                     │
                     • Região e Andar (Y)                  • Força repulsiva anti-colisão
                     • Offset por subdiretório             • Atração por acoplamento semântico
                     • Ângulo canônico ordenado            • Clamping aos limites do Prisma
```

### As Duas Etapas:
1. **Etapa 1: Posição-Base Determinística**:
   - Cada nó recebe uma coordenada inicial reproduzível baseada em:
     - Território regional ($X_0, Z_0$).
     - Nível arquitetural ($Y_0$: Nível 0 = entrada/rotas/views, Nível 1 = regras/controllers/services, Nível 2 = persistência/models).
     - Ordenação lexicográfica canônica do caminho relativo (evita dispersão aleatória).
2. **Etapa 2: Organização por Restrições (*Constraint Relaxation*)**:
   - Um layout de forças com restrições rígidas executa um número fixo de iterações ($N = 30$):
     - **Anti-colisão**: Impede que esferas se sobreponham através de raio mínimo de exclusão.
     - **Afinidade Semântica**: Nós com relações diretas sofrem leve atração elástica, mantendo classes correlacionadas próximas.
     - **Fronteira Rígida (*Clamping*)**: Nenhum nó ultrapassa as paredes do prisma territorial da sua região.
3. **Memória Espacial & Caching de Posições**:
   - As coordenadas finais calculadas são cacheadas em memória e no SQLite.
   - Quando um novo arquivo é adicionado à base, as posições dos arquivos existentes permanecem **inalteradas**; o novo arquivo é acomodado no espaço disponível mais próximo sem reshuffling do projeto.

---

## ⚡ 6. Orçamento de Performance & Renderização Sustentável

Para garantir navegação fluida em projetos reais (de centenas a milhares de arquivos), a arquitetura substitui suposições genéricas por um **Plano Técnico de Orçamento de Objetos**:

### I. Nível de Detalhe (*Level of Detail - LOD*)
* **Escopo Macro**: Apenas prismas e nós agregadores de alto nível são renderizados com materiais completos. Arquivos internos permanecem adormecidos (*lazy loading*).
* **Escopo Meso**: Ao mergulhar em uma região, os nós internos daquela região são instanciados na GPU; nós de regiões vizinhas são reduzidos a *sprites* translúcidos ou caixas aramadas simples.
* **Escopo Micro**: Símbolos atômicos (funções e métodos) só são instanciados na cena quando o usuário seleciona ou dá duplo-clique no arquivo hospedeiro.

### II. Renderização Seletiva de Rótulos (*Frustum & Density Culling*)
* Rótulos 2D em billboard consomem draw calls significativos.
* **Critério de Rótulo Ativo**:
  - Apenas nós selecionados, nós em hover ou nós de alta relevância (top hotspots / nós centrais) exibem texto 3D permanente.
  - Demais nós revelam rótulos apenas quando a câmera atinge distância focal próxima ($d < d_{threshold}$).
  - Culling por frustum: nós fora do campo de visão da câmera têm seus rótulos ocultados imediatamente.

### III. Desacoplamento do Ciclo de Vida do WebGL
* O canvas Three.js / `ForceGraph3D` **nunca é desmontado ou recriado** durante transições de escopo ou ajustes de dilatação de prismas.
* Alterações de escala dos prismas operam diretamente sobre matrizes de transformação de malhas existentes (`mesh.scale.set`) a 60 FPS, sem reinicializar o simulador.

---

## 👻 7. Contexto Fantasma (*Holographic Ghosting*)

Ao mergulhar no território do `backend`, as outras regiões (`frontend`, `database`, `infra`) **não são excluídas da cena**:
1. **Atenuação Visual**:
   - Os prismas externos recebem material aramado translúcido (`opacity: 0.06`).
   - Os nós internos dessas regiões são atenuados, exibindo apenas um contorno suave.
2. **Preservação de Pontes Inter-Regionais**:
   - Arestas que ligam arquivos do `backend` ao `database` ou ao `frontend` continuam brilhando, cruzando o espaço até o horizonte atenuado.
3. **Propósito Cognitivo**:
   - O desenvolvedor mantém a memória muscular e o senso de orientação cardeal (sabe em qual direção física está o banco ou a interface gráfica sem poluir seu campo de trabalho imediato).

---

## 🗺️ 8. Sequência de Implementação (Roadmap por Fundamentos)

A implementação segue uma ordem estrita baseada na robustez dos fundamentos semânticos antes do refinamento visual:

```
[ 1. Semântica & Identidade ] ➔ [ 2. Navegação entre Escopos ] ➔ [ 3. Layout Determinístico ]
                │
                ▼
[ 4. Contexto Fantasma ] ➔ [ 5. Impacto Evidencial ] ➔ [ 6. Lentes Espectrais ] ➔ [ 7. Otimização LOD ]
```

### Detalhamento das Etapas:

- [x] **Etapa 1: Semântica e Identidade dos Nós**
  - Padronizar esquema universal de IDs estáveis para todos os nós (`macro`, `comp:...`, `file:...`, `symbol:...`, `commit:...`).
  - Estabelecer a Tríade (Hierarquia vs. Topologia vs. Espacialização) nos schemas da API e SQLite.
- [x] **Etapa 2: Navegação entre Escopos & Histórico**
  - Implementar o contrato de estado unificado de navegação: transições entre Macro, Meso e Micro com suporte a botão voltar e breadcrumbs persistentes.
  - Preservar o histórico de saltos cognitivos sem recarregamento de página.
- [x] **Etapa 3: Layout Determinístico em Duas Etapas**
  - Implementar cálculo de posição-base estática por ordenação canônica e nível arquitetural.
  - Implementar relaxamento com restrições (anti-colisão, afinidade semântica e clamping dentro do prisma da região).
  - Caching de coordenadas estáveis no SQLite para preservar a memória espacial.
- [x] **Etapa 4: Contexto Fantasma (*Holographic Ghosting*)**
  - Manter prismas e feixes externos na cena com atenuação dinâmica de opacidade ao focar em uma região.
- [x] **Etapa 5: Investigação de Impacto com Níveis de Confiança**
  - Classificar arestas e evidências do Blast Radius nos 4 níveis (Confirmadas, Inferidas, Potenciais, Zonas de Incerteza).
  - Exibir badges de evidência no painel lateral e estilização diferenciada de arestas no canvas.
- [x] **Etapa 6: Lentes Espectrais sobre o Escopo Ativo**
  - Garantir que as lentes (Estrutural, Risco, Temporal, Impacto) operem como perspectivas intercambiáveis sem perder o escopo atual (Macro, Meso ou Micro).
- [x] **Etapa 7: Refinamento Visual, LOD & Orçamento de Performance**
  - Implementar culling seletivo de rótulos por proximidade de câmera.
  - Implementar transição suave de câmera (*Fly-through / Slerp*) ao entrar em escopos.
  - Benchmarks com repositórios reais de portes variados.

---

*DNA Graph — Onde a Arquitetura de Software se torna um Território Cognitivo Navegável.*
