# Diálogo Cognitivo com o Software: Sanando o Desconhecido & Dissipando Manchas

> **Especificação Arquitetural, Conceitual e de UX**  
> *Data:* 30 de Outubro de 2026  
> *Status:* Especificação Aprovada  
> *Referências:* [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md), [`plan/manchas_criticidade_cognitiva_visual.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/manchas_criticidade_cognitiva_visual.md), [`plan/ciclo_cognitivo_iterativo.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/ciclo_cognitivo_iterativo.md)  
> *Branches Relacionadas:* `fase04-motor-tensorial` & `fase05-mente-universal`

---

## 1. Visão Geral & A Mudança de Paradigma

### Do "Dashboard Analítico" ao "Interlocutor Epistêmico"
Atualmente, ferramentas de observabilidade de código e grafos de software operam no modelo passivo de **exibição de métricas**:
* O sistema calcula números (churn de Git, acoplamento AST, pontuação de risco) e pinta caixas ou nós de cores diferentes.
* O desenvolvedor observa, interpreta sozinho e precisa navegar manualmente pelos arquivos para descobrir por que algo está vermelho.

No **DNA Graph**, a premissa central é que o repositório é um **organismo cognitivo compreensível**. As 4 lentes de criticidade térmica:
1. 🛡️ **Governança & Multi-Tenant** (Ciano / Azul Elétrico)
2. ⚡ **Resiliência & IA** (Âmbar / Fogo)
3. ❓ **Zonas Cegas & Opacidade** (Roxo / Violeta)
4. 🔥 **Tensão Holística** (Magenta / Infravermelho)

Não existem apenas para "marcar onde está feio", mas para responder: **"Onde o software está pedindo socorro e onde a IA está com dúvidas sobre o que o código faz?"**.

> **A Tese do Diálogo**:  
> O desenvolvedor deve conseguir **conversar com qualquer ponto do software**. Ao mirar em uma mancha incandescente, o software deve declarar por que está sob tensão, apresentar suas dúvidas (`[Desconhecido]`), permitir que o arquiteto humano esclareça a regra de negócio e, instantaneamente, **esfriar a mancha térmica diante dos seus olhos no canvas 3D**.

---

## 2. A Arquitetura do Diálogo Epistêmico

O diálogo não é um chatbot genérico que alucina. Ele opera estritamente sobre a **Tríade Epistêmica do DNA Graph**:

```
                         ┌──────────────────────────────────────────────┐
                         │              Arquiteto Humano                │
                         │    (Decisões de Negócio, Regras, Respostas)  │
                         └──────────────────────┬───────────────────────┘
                                                │
                     ▲ Respostas / Esclarecimentos │ ▼ Perguntas Contextuais
                     │                          │
┌────────────────────┴──────────────────────────▼──────────────────────────────┐
│                    MESA DE DIÁLOGO COGNITIVO (Agente do Nó)                  │
├──────────────────────────────────────────────────────────────────────────────┤
│ 1. AST Real (SQLite): Símbolos, assinaturas, chamadas, dependências          │
│ 2. Evolução Git: Churn recente, co-commits, autoria, recência de alteração   │
│ 3. Memória Declarativa: .dna-graph/regions/*.md com marcação epistêmica      │
│    - [Fato observável]  (Comprovado na sintaxe do código)                    │
│    - [Documentado]      (Descrito em READMEs ou esclarecido pelo Arquiteto)  │
│    - [Inferência IA]    (Padrão deduzido, aguardando validação)              │
│    - [Desconhecido]     (Lacuna aberta de regra de negócio ou fluxo opaco)   │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │
                                       ▼ Recálculo Térmico Atômico
┌──────────────────────────────────────────────────────────────────────────────┐
│                Dissipação Térmica em Tempo Real no Espaço 3D                 │
│ - Entropia de lacunas cai de 85 para 10                                      │
│ - Nebulosa violeta/laranja se contrai e se extingue                          │
│ - Nó atinge a frequência ciano-esmeralda límpida (Estado Evergreen)          │
└──────────────────────────────────────────────────────────────────────────────┘
```

> [!IMPORTANT]
> **Decisão Arquitetural: Foco Exclusivo no Espaço 3D (Three.js WebGL)**  
> O visualizador 2D legado (`GraphCanvas.jsx` / Cytoscape) foi formalmente descontinuado do planejamento ativo e será removido. Todas as novas mecânicas de semiótica visual, manchas volumétricas, nebulosas térmicas, vórtices de incerteza e diálogo cognitivo são projetadas e executadas com exclusividade no **`Tensor3DCanvas`**.

---

## 3. Pilar 1: Como Ver (A Semiótica Espacial do Desconhecido no Espaço 3D)

A representação gráfica no espaço tridimensional (`Tensor3DCanvas`) comunica o nível de incerteza antes mesmo do clique:

### 3.1. Vórtices de Interrogação Orbitais (Lente ❓ Zonas Cegas)
* Quando a lente **Zonas Cegas & Opacidade** está ativa, nós com alta concentração de itens `[Desconhecido]` geram um efeito de **vórtice de névoa escura/violeta com anel de partículas giratórias**.
* Diferente da mancha de falha técnica (que emite fogo/âmbar concentrado), a mancha de opacidade emite uma **névoa difusa de incerteza**, indicando que aquele território não está necessariamente quebrado, mas é uma "caixa preta" sem documentação.

### 3.2. HUD Flutuante de Raio-X em 1ª Pessoa
Ao passar o mouse ou focar com a câmera em um nó/região crítica, projeta-se um HUD espacial translúcido (vidro escuro com a cor da lente ativa):

```
┌─────────────────────────────────────────────────────────────────────┐
│ 🔮 APP/SERVICES/DAMAGEDETECTIONSERVICE.PHP                          │
│ Tensão Composta: 84/100 [CRÍTICA] | Lente Ativa: ⚡ Resiliência      │
├─────────────────────────────────────────────────────────────────────┤
│ 💬 "Sou um serviço de orquestração de visão computacional. Minha   │
│ temperatura está alta porque faço requisições HTTP síncronas para   │
│ o servidor Python sem circuit-breaker e tenho 2 lacunas abertas."   │
├─────────────────────────────────────────────────────────────────────┤
│ ❓ 2 Lacunas Pendentes de Investigação                              │
│ 🌿 14 Commits Recentes | 438 Linhas de Churn                        │
│ ⚡ Acoplamento Crítico com: InspectionAIController                  │
├─────────────────────────────────────────────────────────────────────┤
│ [ 💬 Conversar com este Nó ]  [ 💡 Sanar Dúvidas ]  [ 🎯 Rastrear ] │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 4. Pilar 2: Como Acessar a Informação (A Tríade Epistêmica)

Ao abrir a inspeção do nó ou região, a informação não aparece como um texto corrido indiferenciado. Ela é dividida em **3 cartões de credibilidade epistêmica**:

1. **📌 O que o software sabe com certeza (`[Fato observável]` / Verde Esmeralda)**:
   - Exemplo: `Linha 42: Instancia GuzzleHttp\Client diretamente sem injeção de interface`.
   - Exemplo: `Linha 89: Rota /api/v1/inspections vinculada ao método process()`.
   - Cada fato possui um botão de link direto que abre a linha exata no código-fonte.

2. **💡 O que a IA deduziu (`[Inferência IA]` / Âmbar Alaranjado)**:
   - Exemplo: `Infere-se que o processo de detecção pode estourar o timeout padrão de 30s do PHP-FPM em imagens de alta resolução`.
   - Botões de feedback rápido: `[ ✅ Confirmar como Regra ]` / `[ ❌ Rejeitar ]`.

3. **❓ O que é desconhecido (`[Desconhecido]` / Violeta Pulsante)**:
   - Exemplo: `Não foi identificado se existe fila (Queue) de contingência caso o servidor de IA retorne 503`.
   - Exemplo: `A tabela 'damage_detections' possui limpeza automática de registros antigos?`.
   - Botões de ação direta: `[ 💡 Esclarecer Agora ]` / `[ 🔬 Investigar no Código ]`.

---

## 5. Pilar 3: O Diálogo Ativo (Os 3 Modos de Conversação)

O diálogo com o software se divide em 3 dinâmicas complementares:

### Modo A: O Software Pergunta para o Arquiteto (Sanando o Desconhecido)

O arquiteto é o detentor do contexto de negócio que o código não expressa explicitamente.

1. O usuário visualiza uma lacuna:
   > **Pergunta do Software**: *"A tabela `inspections` é isolada por tenant (`company_id`), ou existem relatórios globais que cruzam dados entre empresas?"*
2. O usuário clica em **`[ 💡 Esclarecer ]`** e digita livremente:
   > *"Todas as consultas são estritamente isoladas por tenant através do trait `BelongsToCompany`. Não existem relatórios globais acessíveis via API de usuário."*
3. **Repercussão Sistêmica Automática**:
   - A Mente Cognitiva converte o esclarecimento em `[Documentado: Input do Arquiteto]`.
   - Atualiza a nota de domínio correspondente em `.dna-graph/regions/` e persiste no SQLite.
   - O item `[Desconhecido]` é removido da lista de pendências.
   - O índice de risco $U_{cog}$ daquele componente zera.
   - **No canvas 3D, a mancha térmica violeta/vermelha encolhe e se dissipa instantaneamente.**

### Modo B: O Arquiteto Pergunta para a Região (Console Contextual do Nó)

O usuário pode fazer qualquer pergunta técnica ou arquitetural para o nó selecionado:
* *"Por que você está tão quente nesta lente de governança?"*
* *"O que acontece se o serviço de autenticação cair enquanto você está executando?"*
* *"Quais controllers vão quebrar se eu mudar a assinatura do método `analyzeDamages`?"*

**Como o Motor Responde:**
1. Monta o contexto mínimo: AST do nó + Churn Git + notas `.dna-graph/regions/` + arestas de entrada e saída.
2. Não alucina: responde baseando-se estritamente nas evidências da tríade.
3. **Spotlight Dinâmico no Canvas**: enquanto o software explica *"Os controllers A e B chamam esse método"*, ele **ilumina dinamicamente em ciano os nós e as arestas de A e B no canvas 3D**, guiando o olhar do usuário.

### Modo C: Micro-Investigação Cirúrgica Dirigida ("Vá lá e Olhe")

Quando o desenvolvedor não sabe a resposta de cabeça, ele delega a investigação para a IA:
1. O desenvolvedor clica em **`[ 🔬 Investigar no Código ]`** na pergunta em aberto.
2. O agente executa um micro-ciclo:
   - Amostra cirurgicamente as 40 linhas mais relevantes da função citada.
   - Analisa sintaxe, chamadas e tratamentos de exceção.
3. Se encontrar evidências (ex: localizou um bloco `try/catch` tratando `ConnectException`), ele converte a dúvida em `[Fato observável]` citando o arquivo e a linha.
4. A dúvida é sanada sem que o desenvolvedor precisasse sair do DNA Graph.

---

## 6. O Ciclo Virtuoso Termodinâmico

```
   ┌────────────────────────────────────────────────────────┐
   │ 1. Grafo Aquecido com Manchas Incandescentes           │
   │    Névoas violetas e laranjas sobre áreas com dúvidas. │
   └──────────────────────────┬─────────────────────────────┘
                              │
                              ▼
   ┌────────────────────────────────────────────────────────┐
   │ 2. Diálogo Contextual com a Região                     │
   │    O desenvolvedor esclarece regras ou a IA investiga. │
   └──────────────────────────┬─────────────────────────────┘
                              │
                              ▼
   ┌────────────────────────────────────────────────────────┐
   │ 3. Transição Epistêmica Atômica                        │
   │    [Desconhecido]  ──>  [Documentado / Fato Real]      │
   └──────────────────────────┬─────────────────────────────┘
                              │
                              ▼
   ┌────────────────────────────────────────────────────────┐
   │ 4. Dissipação Térmica Visível no Canvas                │
   │    Manchas encolhem, calor esfria para azul límpido.   │
   │    O sistema atinge o estado cristalino (Evergreen).   │
   └────────────────────────────────────────────────────────┘
```

---

## 7. Especificação Técnica dos Endpoints Backend

### 1. `POST /databases/{id}/cognitive/regions/{region_id}/resolve-gap`
Recebe o esclarecimento fornecido pelo desenvolvedor para uma lacuna específica.

* **Payload de Entrada**:
  ```json
  {
    "gap_text": "Tratamento de timeout não documentado em falha de rede do servidor Python",
    "resolution_type": "architect_input",
    "resolution_text": "O Nginx possui timeout de 60s e a requisição cai na fila de retry automática.",
    "node_id": "file:app/Services/DamageDetectionService.php"
  }
  ```
* **Processamento**:
  1. Remove a lacuna da seção `## ❓ Desconhecido & Lacunas` no markdown da região.
  2. Adiciona a entrada em `## 📌 Fatos & Regras Documentadas` com a tag `[Documentado: Input do Arquiteto]`.
  3. Atualiza os registros na tabela SQLite `cognitive_memory`.
  4. Dispara o recálculo do campo térmico através do `risk_engine_service.py`.
* **Retorno**:
  ```json
  {
    "status": "resolved",
    "region_id": "comp:app/Services",
    "remaining_gaps_count": 1,
    "new_risk_score": 38.5,
    "delta_risk": -45.5,
    "message": "Lacuna resolvida com sucesso. O campo de calor da região esfriou de 84 para 38.5."
  }
  ```

---

### 2. `POST /databases/{id}/cognitive/nodes/{node_id}/chat`
Permite o diálogo livre com o componente de código selecionado.

* **Payload de Entrada**:
  ```json
  {
    "message": "Por que você está tão quente nesta lente de resiliência?",
    "lens": "resilience",
    "history": []
  }
  ```
* **Processamento**:
  1. Recupera o registro AST do nó (`symbol_name`, `methods`, `relations_out`).
  2. Recupera o churn Git recente (`git_file_churn`).
  3. Recupera o markdown da região consolidada (`.dna-graph/regions/*.md`).
  4. Executa a inferência LLM via OpenRouter com prompt de personificação técnica (o nó responde na primeira pessoa fundamentando cada frase em evidências reais).
* **Retorno**:
  ```json
  {
    "reply": "Minha temperatura na lente de resiliência está em 84/100 por três motivos concretos: 1) Executo chamada HTTP síncrona na linha 112 para um servidor Python externo sem encapsulamento em fila. 2) Sofri 14 commits recentes com 438 linhas alteradas no Git, indicando instabilidade frequente. 3) Existem 2 lacunas de negócio abertas sobre como trato falhas de conexão.",
    "highlight_nodes": ["comp:app/Services", "file:app/Http/Controllers/InspectionAIController.php"],
    "highlight_edges": ["file:app/Http/Controllers/InspectionAIController.php->file:app/Services/DamageDetectionService.php"],
    "suggested_actions": [
      { "label": "Sanar dúvida sobre timeout do Python", "action": "resolve_gap", "gap_index": 0 },
      { "label": "Ver trecho da chamada HTTP (Linha 112)", "action": "view_code", "line": 112 }
    ]
  }
  ```

---

### 3. `POST /databases/{id}/cognitive/nodes/{node_id}/surgical-investigate`
Dispara uma investigação autônoma focada em uma lacuna específica.

* **Payload de Entrada**:
  ```json
  {
    "gap_text": "Verificar se existe encapsulamento em DB::transaction",
    "target_method": "storeInspectionData"
  }
  ```
* **Processamento**:
  1. Lê as 40 linhas do método `storeInspectionData`.
  2. Analisa a presença de `DB::beginTransaction` ou `DB::transaction`.
  3. Atualiza a nota da região com a prova concreta encontrada.
* **Retorno**:
  ```json
  {
    "verdict": "fact_proven",
    "evidence_text": "Confirmado: O método utiliza DB::transaction na linha 78 encapsulando todas as gravações.",
    "code_snippet": "DB::transaction(function () use ($data) { ... });",
    "line_number": 78
  }
  ```

---

## 8. Componentes de Interface no Frontend

### 8.1. `CognitiveDialogueDrawer.jsx`
Uma gaveta flutuante elegante que se abre ao clicar no botão **`[ 💬 Diálogo Cognitivo ]`** no painel de detalhes ou no HUD 3D:
* **Cabeçalho Térmico**: Exibe o badge da lente ativa, a pontuação de risco atual e o indicador de temperatura com pulso.
* **Área da Tríade Epistêmica**: Abas rápidas para alternar entre `[ Fatos (3) ]`, `[ Inferências (1) ]` e `[ Desconhecido (2) ]`.
* **Feed de Conversa**: Histórico de mensagens trocadas com o nó, com balões estilizados e botões de ação rápida anexados às respostas da IA.
* **Campo de Entrada com Sugestões**: Sugestões automáticas baseadas nas dúvidas abertas daquele nó (ex: *"Explique o que você faz"*, *"Quem depende de você?"*, *"Como resolvo sua criticidade?"*).

### 8.2. Efeitos Reativos no `Tensor3DCanvas.jsx`
* **Spotlight de Diálogo**: Quando a IA menciona outro nó na resposta, a câmera do 3D faz uma transição orbital suave e acende feixes luminosos entre o nó atual e os nós citados.
* **Animação de Dissipação**: Quando uma lacuna é resolvida via diálogo, a esfera da mancha realiza uma contração elástica com dispersão de partículas azuis/esmeraldas e emite um flash suave, indicando o resfriamento.

---

## 9. Próximos Passos de Execução

1. **Sprint 1 (Backend - Diálogo & Resolução de Lacunas)**:
   - Implementar os endpoints de `resolve-gap` e `chat` no backend FastAPI.
   - Integrar a atualização atômica de notas e recálculo de risco no `iterative_cognitive_service.py` e `risk_engine_service.py`.
2. **Sprint 2 (Frontend - Drawer de Diálogo)**:
   - Criar o componente `CognitiveDialogueDrawer.jsx` no frontend.
   - Integrar os botões de resposta rápida às lacunas no `CognitiveRegionLearningCard.jsx`.
3. **Sprint 3 (Efeitos Visuais e Vórtices 3D)**:
   - Adicionar o efeito visual de vórtices de dúvida nos nós com lacunas abertas.
   - Integrar o spotlight reativo quando o nó citar dependências na conversa.
