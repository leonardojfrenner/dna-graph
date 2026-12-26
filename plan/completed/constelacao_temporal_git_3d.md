# Constelação Temporal Git 3D: Subgrafos Holográficos, Feixes Sinápticos e Inteligência Evolutiva

> **Especificação Arquitetural, Visual e de Engenharia 3D**  
> *Data:* 31 de Outubro de 2026  
> *Status:* Especificação Aprovada para Implementação  
> *Referências:* [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md), [`plan/manchas_criticidade_cognitiva_visual.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/manchas_criticidade_cognitiva_visual.md), [`plan/dialogo_cognitivo_sanar_desconhecido.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/dialogo_cognitivo_sanar_desconhecido.md)  
> *Alvo Exclusivo de Renderização:* [`Tensor3DCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx) (Three.js + WebGL + UnrealBloomPass)

---

## 1. Diagnóstico do Problema Atual & A Mudança de Paradigma

### Por que a visualização anterior de Git parecia desconexa?
1. **Mistura espacial sem semântica**: Os commits eram injetados como esferas comuns (`posZ = avgZ + 120`) misturadas aos arquivos e classes dentro dos prismas, sem conexão cronológica entre si.
2. **Invisibilidade Multi-Escala ("Grafo dentro de Grafo")**: Na visão Macro (onde vemos grandes componentes como `comp:app/Services` ou `comp:app/Http/Controllers`), quando um commit modificava arquivos específicos *dentro* desses componentes, o usuário não enxergava o subgrafo interno sendo tocado.
3. **Recriação destrutiva do Canvas 3D**: Ligar/desligar `showCommits` ou `showCoCommits` reconstruía a instância inteira do `ForceGraph3D`, destruindo a câmera e reiniciando a física.
4. **Conflito com as Manchas Cognitivas & Redundância**: O botão de "Calor Churn" era sobrescrito pelas Manchas Cognitivas (`isHeatActive`), e as linhas de "Co-commits" repetiam ligações que já existiam no AST.

### A Nova Visão: A Dimensão Temporal como uma Constelação Orbital Conectada aos Subgrafos
Um commit não é um módulo estático do sistema — ele é um **evento evolutivo no tempo** que atravessa múltiplos territórios e subgrafos simultaneamente. Portanto, ele deve existir como um **Grafo Temporal Próprio (Constelação Orbital)** pairando fora dos prismas estruturais e disparando **feixes sinápticos curvos** que penetram os grafos-pai para iluminar os **subgrafos internos** modificados.

---

## 2. Arquitetura Visual 3D: Os 4 Pilares Espetaculares

```
                      🌌 ESTRATO ORBITAL SUPERIOR (Y + 320)
        [Cristal t-3] ══════▶ [Cristal t-2] ══════▶ [Cristal t-1 (FIX)] ══════▶ [HEAD]
                                    │                        │
                                    │ Feixe Curvo 3D         │ Feixe Laser Rubi (Bugfix)
                                    ▼                        ▼
    ┌──────────────────────────────────────────────────────────────────────────────┐
    │ 🏢 PRISMA TERRITORIAL (Ex: BACKEND)                                          │
    │                                                                              │
    │     ╭───────────────────────────────────────────╮                            │
    │     │ 🌐 Grafo Pai: comp:app/Services           │  (Membrana Translúcida)    │
    │     │                                           │                            │
    │     │    (●) PaymentService ───▶ (●) OrderSvc   │  ◀── Subgrafo Interno      │
    │     │          ▲                                │      (Grafo dentro de Grafo│
    │     ╰──────────┼────────────────────────────────╯       iluminado pelo feixe)│
    │                ┆                                                             │
    │                ┆ Ponte Tracejada Magenta (Acoplamento Oculto s/ AST)         │
    │                ▼                                                             │
    │     ╭───────────────────────────────────────────╮                            │
    │     │ 🌐 Grafo Pai: comp:app/Http/Controllers   │                            │
    │     │          (●) CheckoutController           │                            │
    │     ╰───────────────────────────────────────────╯                            │
    └──────────────────────────────────────────────────────────────────────────────┘
```

---

### Pilar 1: A "Constelação / Espinha Dorsal Temporal" (Grafo de Commits Afastado dos Prismas)
Em vez de poluir o interior das caixas territoriais, os commits formam uma **rede suspensa no Domo Orbital Superior** (afastada acima e ao redor dos prismas):

1. **Topologia em Arco / Espiral Cronológica (`Chrono-Arc`)**:
   * Os commits são posicionados deterministicamente ao longo de um arco orbital elevado (`Y = maxPrismY + 260`, distribuídos angularmente em `X/Z` por ordem cronológica do mais antigo ao mais recente `HEAD`).
2. **Arestas de Evolução Temporal (`commit_parent_chain`)**:
   * Os nós de commit **são conectados entre si** em sequência temporal (`Commit t-3 ──▶ Commit t-2 ──▶ Commit t-1 ──▶ HEAD`) por um trilho luminoso contínuo com partículas fluindo na direção do tempo.
3. **Geometria Futurista (Cristais Octaédricos + Anel Giroscópico)**:
   * Diferente de classes e arquivos (que são esferas), cada Commit é renderizado como um **Cristal Octaédrico Lapidado (`THREE.OctahedronGeometry`)** envolto por um **anel orbital inclinado (`THREE.RingGeometry`)**:
     * **Ciano / Violeta Neon (`#a855f7` / `#38bdf8`)**: Commits de evolução / feature.
     * **Rubi / Âmbar Incandescente (`#f43f5e` / `#f59e0b`)**: Commits de correção (`is_fix = true`), com brilho emissivo superior.
     * **Escala Proporcional ao Impacto**: O raio do cristal reflete `log(1 + lines_added + lines_deleted)` e a quantidade de arquivos tocados.

---

### Pilar 2: "Grafo dentro de Grafo" — Subgrafos Holográficos Internos (Macro + Micro Simultâneos)
Quando o usuário está visualizando componentes Macro (`comp:app/Services`, `comp:app/Models`, etc.) e ativa a Constelação de Commits (ou foca em um commit):

1. **Transformação do Nó Pai em Membrana Holográfica**:
   * O nó Macro (`comp:...`) que possui arquivos tocados por commits ganha uma **esfera externa translúcida de contenção (Membrana Holográfica / Shell)** levemente expandida.
2. **Materialização do Subgrafo Interno (Micro-Núcleos Satélites)**:
   * Dentro/ao redor do raio imediato desse nó Macro, materializam-se os **sub-nós dos arquivos reais modificados** (ex: `file:app/Services/PaymentService.php`), posicionados em órbita interna determinística dentro do território do componente pai.
   * Se houver relações estruturais AST entre esses micro-nós internos, elas são desenhadas como micro-filamentos conectando o subgrafo dentro do grafo pai.
3. **Conexão Direta no Subgrafo**:
   * A aresta que sai do Commit lá na Constelação Orbital **não para na casca genérica do componente**: ela atravessa a membrana do grafo pai e **conecta-se diretamente ao sub-nó (arquivo) dentro do subgrafo**!

---

### Pilar 3: Teia Sináptica Curva 3D (`QuadraticBezierCurve3` + Pulsos de Fótons)
Para evitar linhas retas rígidas cortando a cena de forma caótica:

1. **Filamentos Parabólicos de Energia (`THREE.TubeGeometry` / `THREE.Line` Curva)**:
   * Cada ligação `Commit ──▶ Subgrafo/Arquivo` é desenhada como uma curva Bezier 3D suave que desce do Domo Orbital e mergulha verticalmente no prisma até o arquivo alvo.
2. **Dois Estados de Exibição (Zero Poluição Visual)**:
   * **Estado Passivo (Constelação em Repouso)**:
     * Todos os filamentos da teia ficam visíveis com **opacidade sutil (~15% a 22%)**, criando a estética de uma arquitetura neural/orbital suspensa sobre a cidade de prismas.
   * **Estado Ativo (Hover ou Clique em um Commit ou Arquivo — "Modo Sinapse")**:
     * Os feixes conectados ao Commit (ou Arquivo) selecionado entram em **sobrecarga luminosa (opacidade 95% + Bloom + partículas viajando do Commit até os subgrafos)**.
     * Os demais feixes não relacionados recuam para 4% de opacidade.
     * Nos sub-nós atingidos, surge a leitura clara do churn daquele commit (`+X / -Y`).

---

### Pilar 4: A Lente Cognitiva **Git** Integrada às Manchas Térmicas
O Git deixa de brigar com as Manchas Cognitivas (`isHeatActive`) e ganha uma lente oficial na barra superior (`Geral | Governança | Resiliência | Opacidade | 🌿 Git`):

1. **O que está esquentando? (`trend > 0`)**:
   * Calculado comparando o churn diário dos últimos 30 dias contra os 31–120 dias anteriores.
   * Na lente **Git**, apenas componentes/arquivos com `trend > 0` e risco relevante (`G >= 30`) emitem **pulso térmico lento**. Componentes esfriando (`trend < 0`) permanecem frios e estáveis.
2. **O que vive quebrando? (`fix_ratio = commits_fix / commit_count`)**:
   * Componentes frequentemente associados a bugfixes (`fix_ratio >= 0.25`) exibem um **anel equatorial rubi/âmbar** ao redor da esfera, cuja espessura e opacidade são proporcionais ao `fix_ratio`.
3. **O que muda junto às escondidas? (`has_structural_edge = false` & `strength >= 0.5`)**:
   * Em vez de desenhar co-commits redundantes, desenhamos **Arcos Tracejados Magenta de Acoplamento Oculto** exclusivamente entre pares de arquivos/subgrafos que mudam juntos com alta força (`strength = co_count / min(commits_a, commits_b) >= 0.5`), mas **não possuem ligação estrutural no AST nem relação cognitiva conhecida**.

---

## 3. Engenharia de Performance & Compatibilidade

1. **Zero Rebuild do `ForceGraph3D` ao Alternar Estados Visuais**:
   * A Constelação de Commits, os Subgrafos Internos e os Feixes Curvos 3D serão gerenciados em um grupo dedicado na cena Three.js (`gitConstellationGroupRef`) e/ou atualizados in-place, sem destruir o `graphInstanceRef.current` nem perder a posição da câmera.
2. **Determinismo Espacial (Proibido `Math.random()`)**:
   * Todas as coordenadas do Domo Orbital e das órbitas internas dos subgrafos são calculadas via hash determinístico do ID/hash do commit e índice cronológico.
3. **100% Agnóstico de Linguagem e Repositório**:
   * Funciona para qualquer projeto indexado pelo DNA Graph (Python, PHP, JS/TS, Go, Java, etc.), tanto em bancos novos quanto já indexados (com migrations idempotentes no SQLite).

---

## 4. Plano de Execução Faseado

### ✅ Fase 1 — Backend: Métricas Inteligentes de Git & Cruzamento Estrutural (Concluída no Código)
* Identificação de commits de correção (`is_fix` via `FIX_RE`).
* Cálculo de `fix_ratio`, recência contínua (`exp(-days_ago / 45)`), `trend` (30d vs 31–120d), `first_commit_at`, `last_committed_at` e `risk_score` normalizado por percentil.
* Cálculo de `strength = co_count / min(commits_a, commits_b)` e cruzamento com `relations` + `cognitive_relations` para definir `has_structural_edge`.
* Exposição no `GET /databases/{id}/cognitive/risk-field` e nos endpoints de topologia/git.

### 🚀 Fase 2 — Frontend 3D: Lente Git Unificada + Constelação Orbital + "Grafo dentro de Grafo"
* Adição da lente **🌿 Git** (`cognitiveLens = 'git'`) integrada às Manchas Cognitivas em [`App.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/App.jsx) e [`Tensor3DCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx).
* Renderização da **Constelação Orbital de Commits** (Cristais Octaédricos em arco superior + espinha dorsal cronológica `t-2 → t-1 → HEAD`).
* Renderização dos **Subgrafos Holográficos Internos** dentro dos nós Macro (`comp:...`) quando tocados por commits.
* Renderização dos **Feixes Sinápticos Curvos 3D** (da Constelação Orbital até os subgrafos/arquivos dentro dos prismas) e dos **Arcos Tracejados Magenta de Acoplamento Oculto** (`has_structural_edge = false`), sem recriar o canvas.

### 📋 Fase 3 — Inspeção Contextual & Timeline Interativa no Painel Lateral
* Ao clicar em um Cristal de Commit na Constelação (ou em um Arquivo/Subgrafo), sincronizar o [`DetailsPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx) com a timeline de commits daquele escopo, badges de `[FIX]`, `+linhas / -linhas` e abertura rápida do Diff colorido.

### 🧠 Fase 4 — Conhecimento Cognitivo Defasado (`stale_note`)
* Cruzamento entre `last_committed_at` dos arquivos e a data de investigação de `.dna-graph/regions/*.md`, sinalizando quando o código evoluiu no Git após a última análise da IA.

### ⏱️ Fase 5 — Time-Lapse de Evolução na Constelação 3D
* Controle de reprodução temporal (`⏮ ▶ ⏭`) que percorre a Constelação de Commits no tempo, acendendo progressivamente os cristais e feixes de cada semana/mês em 60 FPS.

