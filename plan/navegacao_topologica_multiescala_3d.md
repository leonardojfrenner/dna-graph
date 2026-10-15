# Navegação Topológica Multi-Escala 3D & Exploração Espacial Contínua
> **Documento de Arquitetura & UX Mestra — DNA Graph**  
> *Data: Outubro de 2026 | Projeto: DNA Graph (GraphRAG Cognitive Software Planner)*

---

## 🧭 1. Manifesto & Visão Geral

A maioria das ferramentas convencionais de visualização de código falha em um dos dois extremos:
1. **O Grafo Espaguete (Spaghetti Graph)**: Ao tentar plotar todas as dependências simultaneamente, a cena vira uma nuvem caótica e ininteligível de nós e arestas onde o desenvolvedor perde o discernimento arquitetural.
2. **A Árvore de Arquivos Disfarçada (Tree View)**: Ao tentar organizar por diretórios com recarregamento de telas, o sistema perde o valor relacional — o desenvolvedor vê a pasta, mas perde de vista como aquele arquivo se comunica com o resto do ecossistema.

O **DNA Graph** rompe com essas duas limitações ao tratar o software como uma **Cidade Tridimensional Cognitiva**. 
Navegar pelo código não é abrir pastas ou recarregar páginas: é **mudar a escala de observação espacial**, permitindo mergulhar de um panorama cósmico (Macro) até a assinatura de uma função (Micro), **sem nunca perder as referências cardeais e a orientação mental da arquitetura**.

---

## 🏙️ 2. Os Três Níveis de Profundidade Cognitiva

A exploração do software divide-se em três escalas interdependentes, cada uma com semântica e densidade de informação apropriadas:

```
┌────────────────────────────────────────────────────────────────────────┐
│  NÍVEL 1: MACRO — O ECOSSISTEMA                                        │
│  • Visão geral do território arquitetural (Prismas 3D).                │
│  • Bounding Boxes: Frontend, Backend, Database, Infra, QA.             │
│  • Pontes inter-regionais orbitais e topologia de componentes raiz.    │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │  [Duplo-clique: Mergulho Espacial]
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│  NÍVEL 2: MESO — O TERRITÓRIO INTERNO                                  │
│  • A câmera atravessa a fronteira do Prisma (Fly-through cinematográfico)│
│  • Desdobramento interno: diretórios, subpastas, arquivos e contratos. │
│  • Contexto Fantasma: prismas vizinhos viram hologramas atenuados (8%). │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │  [Foco em Arquivo / Classe]
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│  NÍVEL 3: MICRO — O ELEMENTO DE CÓDIGO                                 │
│  • Inspeção atômica de funções, métodos, rotas e tabelas.              │
│  • Fluxo de chamadas (Call Graph) e contratos semânticos.              │
│  • Rastreabilidade de commits, autor e histórico de linhas alteradas.  │
└────────────────────────────────────────────────────────────────────────┘
```

### Detalhamento das Escalas:
* **Nível 1 — Macro (Ecossistema)**:  
  O projeto aparece como um mapa planetário delimitado por **Prismas Territoriais Aramados**. O desenvolvedor enxerga os grandes volumes estruturais, os volumes de churn térmico acumulado e as pontes orbitais luminosas que conectam as fronteiras do sistema.
* **Nível 2 — Meso (Território Interno)**:  
  Ao focar um componente ou diretório (ex: `comp:app/Http/Controllers`), a câmera mergulha no interior daquele território. O conteúdo interno se revela em alta resolução (LOD - *Level of Detail*), distribuído verticalmente pelos andares de nível arquitetural ($Y$: Nível 0 para entrada, Nível 1 para regras, Nível 2 para dados). As regiões vizinhas **não são deletadas**, mas atenuadas como referências de horizonte.
* **Nível 3 — Micro (Elemento de Código)**:  
  Dentro de um arquivo específico, o grafo expõe sua anatomia: métodos, classes, traits e dependências diretas de invocação. O desenvolvedor entende o impacto de tocar em uma assinatura específica.

---

## ⚡ 3. A Dualidade da Interação: Mergulho Espacial vs. Investigação de Impacto

Um dos maiores avanços conceituais é distinguir claramente **onde estou** de **como me conecto**:

| Dimensão | Ação do Usuário | Comportamento no Grafo 3D | Propósito Cognitivo |
| :--- | :--- | :--- | :--- |
| **Opção A: Mergulho no Território** | **Duplo-clique no Nó** | A câmera viaja em *Fly-Through* até o centróide do elemento. O interior ganha vida e detalhe; regiões vizinhas viram hologramas translúcidos (*Ghosting*). | **Exploração Estrutural**: Entender o que existe dentro de um módulo ou pasta. |
| **Opção B: Investigação de Impacto** | **Botão "Investigar Impacto" (Blast Radius)** | A hierarquia de pastas se cala. O nó selecionado vira o epicentro da cena e apenas sua rede direta/indireta de dependentes e dependências (Upstream / Downstream) brilha no escuro. | **Segurança & Refatoração**: Saber com 100% de precisão o que vai quebrar se esse código for alterado. |

Ambas convivem em perfeita harmonia: o duplo-clique mergulha na estrutura, e a investigação de impacto abre a teia de causa e efeito.

---

## 🌈 4. As Quatro Perspectivas Espectrais sobre o Mesmo Território

Em vez de criar telas isoladas ou múltiplos aplicativos, o DNA Graph adota o conceito de **Perspectivas Espectrais** (como lentes de um satélite que revelam diferentes frequências sobre a mesma topologia geográfica):

```
                                  [ ESPAÇO TOPOLÓGICO 3D UNIFICADO ]
                                                  │
                 ┌──────────────────┬─────────────┴───────┬──────────────────┐
                 ▼                  ▼                     ▼                  ▼
          [ 📐 Estrutural ]   [ 🔥 Churn/Risco ]   [ 🌿 Git Commits ]  [ 💥 Blast Radius ]
          Arquivos, classes,   Mapas de calor,      Naves-Mãe orbitais  Efeito dominó de
          imports e chamadas.  hotspots e risco.    no ápice e churn.   mudanças no código.
```

1. **Perspectiva Estrutural**:
   A base da arquitetura. Nós esmeralda/ciano, arestas semânticas (`import`, `inherits`, `handles`, `renders`, `relates_to`).
2. **Perspectiva de Complexidade e Risco (Heatmap)**:
   A mesma disposição espacial dos arquivos, porém nós com alto churn de manutenção e histórico de bugs ganham halos térmicos incandescentes (laranja e vermelho), destacando os nós críticos de atenção imediata.
3. **Perspectiva Temporal (Subgrafos de Commits)**:
   Aparece a **Nave-Mãe Orbital (*Mothership*)** flutuando no Ápice Superior (`Y = max_Y + 160`) com anéis giroscópicos duplos violetas, projetando feixes luminosos descendentes (`modifica`) diretamente nos arquivos que foram tocados por aquela alteração, com contadores de linhas `+X / -Y`.
4. **Perspectiva de Impacto (Blast Radius)**:
   Foco exclusivo no raio de propagação de um arquivo ou função, traçando a rota crítica de propagação de efeitos colaterais.

---

## 🛠️ 5. Fundamentos Técnicos & Pilares de Implementação

Para garantir 60 FPS contínuos, sem saltos visuais, sem telas brancas e sem recarregamentos do canvas:

### I. Posicionamento Espacial Determinístico (Fim do `Math.random()`)
* **Problema anterior**: O uso de `Math.random()` na dispersão de nós fazia com que entrar e sair de uma pasta reorganizasse os arquivos em posições aleatórias a cada transição, destruindo a memória muscular do desenvolvedor.
* **Solução**:
  - As coordenadas locais ($X, Z$) dentro do prisma são calculadas a partir de um **hash determinístico da assinatura AST** do nó (ex: `hash(node.id) % bounds`).
  - O andar vertical ($Y$) é estritamente atrelado ao `node.level` arquitetural (Nível 0, 1 ou 2).
  - **Resultado**: Um arquivo sempre estará exatamente no mesmo centímetro do espaço 3D toda vez que o desenvolvedor visitá-lo.

### II. Contexto Fantasma (*Holographic Ghosting*) para Regiões Vizinhas
* Ao mergulhar em um prisma (ex: `backend`), os prismas vizinhos (`frontend`, `database`, `infra`) **não são deletados da cena Three.js**.
* O material das caixas e nós vizinhos recebe atenuação dinâmica:
  - `boxWireframe.material.opacity = 0.08`
  - Nós vizinhos ficam semi-invisíveis, mantendo apenas labels billboard atenuados.
  - Arestas inter-regionais que partem do prisma ativo continuam brilhando, cruzando o vácuo espacial até a caixa fantasma de destino.
* **Resultado**: O desenvolvedor sempre sabe em que direção cardeal fica o banco de dados ou a interface de usuário.

### III. Vôo de Câmera Suave (*Fly-Through / Slerp*)
* Em vez de cortes secos, a câmera transita usando interpolação esférica suave (`cameraPosition({ x, y, z }, targetLookAt, 1200)`).
* A transição visual simula um mergulho no compartimento arquitetural, proporcionando sensação espacial de presença.

### IV. Contrato de Estado de Navegação Centralizado
Centralização do fluxo de exploração em uma estrutura de estado consistente:
```typescript
interface NavigationScopeState {
  currentScopeId: string | null;     // 'macro' | 'comp:...' | 'file:...' | 'commit:...'
  depthLevel: 'macro' | 'meso' | 'micro';
  activePerspective: 'structural' | 'heat_churn' | 'git_commits' | 'blast_radius';
  focusNodeId: string | null;
  ghostOtherRegions: boolean;
  historyTrail: { id: string; label: string; scope: string }[];
}
```

---

## 🗺️ 6. Roadmap de Execução Incremental

Para manter a estabilidade do sistema e testar cada melhoria sem quebrar o ecossistema existente:

- [ ] **Etapa 1: Layout Espacial Determinístico (Zero Jitter)**
  - Substituir o jitter aleatório de `Math.random()` no mapeamento `nodes3D` por projeção baseada em hash determinístico das assinaturas AST e índices de nível.
  - Testar estabilidade de posições estáticas ao entrar e sair de escopos.
- [ ] **Etapa 2: Contexto Fantasma (*Holographic Ghosting*)**
  - Implementar atenuação de opacidade para prismas não-focados em vez de remoção destrutiva.
  - Preservar feixes e pontes inter-regionais que conectam o escopo focado ao horizonte vizinho.
- [ ] **Etapa 3: Vôo de Câmera Cinematográfico (*Fly-Through*)**
  - Ajustar o vetor de aproximação da câmera ao dar duplo-clique em um prisma ou commit, posicionando a lente suavemente na entrada do compartimento.
- [ ] **Etapa 4: Barra de Perspectivas Espectrais Unificada**
  - Integrar os controles superiores em uma barra única de lentes cognitivas: `[ 📐 Estrutural ]`, `[ 🔥 Calor Churn ]`, `[ 🌿 Commits Git ]` e `[ 💥 Impacto ]`.
- [ ] **Etapa 5: Detalhamento Atômico Micro (Funções e Classes no Grafo)**
  - Expansão do nível micro dentro do prisma do arquivo para exibir símbolos AST diretos quando selecionado.

---

*DNA Graph — Onde a Arquitetura de Software se torna um Território Navegável.*
