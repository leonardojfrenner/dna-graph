# Ciclo Cognitivo Iterativo — Aprendizado Progressivo da Mente do DNA Graph

> **Status:** Especificação Arquitetural Aprovada  
> **Data:** 28/10/2026  
> **Referência:** [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md) e [`plan/plano_fase05_mente_cognitiva_universal.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/plano_fase05_mente_cognitiva_universal.md)  
> **Objetivo:** Definir o motor de aprendizado progressivo, investigativo e auto-avaliativo da mente cognitiva do DNA Graph por regiões da topologia.

---

## 1. Princípio Fundamental

A mente cognitiva do DNA Graph não deve ser executada como uma operação única, na qual um agente lê uma região do projeto, gera uma documentação e declara que aprendeu.

A compreensão de um sistema de software deve ser construída progressivamente, por meio de ciclos de investigação, questionamento, validação e consolidação do conhecimento.

Uma primeira leitura pode revelar apenas parte da arquitetura. O agente pode compreender o propósito geral de um componente, mas desconhecer suas dependências, regras de negócio, fluxos de dados ou comportamentos indiretos.

Por isso, cada agente cognitivo deve possuir um ciclo próprio de aprendizado, capaz de reconhecer suas lacunas, formular novas perguntas e decidir se uma nova rodada de investigação realmente agregará conhecimento.

**O objetivo não é executar o maior número possível de rodadas, mas alcançar o melhor nível de compreensão justificável pelas evidências disponíveis, com custo e tempo controlados.**

---

## 2. Regiões de Investigação

O aprendizado deve ser organizado por regiões reais da topologia do DNA Graph.

Os prismas podem servir como pontos de entrada para identificar regiões arquiteturais, enquanto os níveis internos permitem aprofundar a investigação em diretórios, arquivos, classes, funções e outras entidades existentes.

Cada região deve possuir um contexto de aprendizado próprio, contendo:

- Identidade e limites da região investigada.
- Perguntas que orientam a investigação.
- Evidências técnicas já coletadas.
- Conhecimentos consolidados.
- Hipóteses ainda não verificadas.
- Dúvidas e lacunas identificadas.
- Perguntas pendentes de investigação.
- Histórico das rodadas realizadas.
- Critérios para considerar o aprendizado suficiente.

A região não deve ser tratada como uma unidade isolada. Quando uma dúvida depender de outra região, o agente poderá consultar suas relações com ela ou encaminhar a investigação para o agente responsável.

Por exemplo, compreender um controller pode exigir investigar o service chamado por ele, o DTO recebido e o repositório responsável pela persistência.

---

## 3. Ciclo de Aprendizado de Cada Agente

Cada agente cognitivo deve executar um ciclo iterativo com etapas explícitas:

```mermaid
flowchart TD
    E1["Etapa 1: Definir o Objetivo"] --> E2["Etapa 2: Investigar Evidências"]
    E2 --> E3["Etapa 3: Compreensão Provisória\n(Fatos · Docs · Inferências · Desconhecido)"]
    E3 --> E4["Etapa 4: Avaliar Próprio Aprendizado\n(Critérios de Qualidade e Rastreabilidade)"]
    E4 --> E5["Etapa 5: Formular Novas Perguntas\n(Sanar Lacunas Identificadas)"]
    E5 --> E6{"Etapa 6: Decisão de Continuidade"}
    E6 -->|Continuar| E2
    E6 -->|Consolidar| E7["Etapa 7: Consolidar Conhecimento\n(.dna-graph/ + SQLite)"]
    E6 -->|Interromper por Limite / Bloqueio| E7
```

### Etapa 1 — Definir o Objetivo
O agente recebe uma pergunta ou objetivo específico, delimitando o que precisa compreender naquela região.

Exemplos:
- Qual é a responsabilidade desta região?
- Como os componentes se comunicam?
- Onde uma determinada informação é criada, transformada e persistida?
- Quais regras de negócio são aplicadas?
- Quais dependências e comportamentos ainda não estão esclarecidos?

O objetivo precisa ser específico o suficiente para permitir avaliar o resultado do aprendizado.

### Etapa 2 — Investigar as Evidências Disponíveis
O agente consulta as fontes pertinentes, priorizando as evidências técnicas estruturadas do DNA Graph:
- AST, símbolos e assinaturas.
- Imports, chamadas e relações identificadas.
- Rotas, configurações e estruturas do framework.
- Fluxos de dados e relações de persistência.
- Histórico Git, quando relevante.
- Documentação existente e conhecimento cognitivo previamente consolidado.

O agente não deve reler indiscriminadamente todo o projeto a cada rodada. Deve buscar as evidências necessárias para responder à pergunta atual e aprofundar somente os pontos relevantes.

### Etapa 3 — Construir uma Compreensão Provisória
Com as evidências coletadas, o agente formula uma explicação do que compreendeu.

Essa explicação deve distinguir claramente:
- **`[Fato observável]`**: diretamente sustentados pelas evidências.
- **`[Documentado]`**: descrito em fontes existentes.
- **`[Inferência IA]`**: interpretações derivadas das evidências.
- **`[Desconhecido]`**: informação que ainda não pode ser determinada.

A compreensão é provisória até passar pela avaliação de qualidade.

### Etapa 4 — Avaliar o Próprio Aprendizado
O agente deve revisar sua resposta com base em critérios verificáveis.

Perguntas que devem orientar essa avaliação:
- Respondi ao objetivo original ou apenas produzi uma descrição superficial?
- Quais evidências sustentam cada conclusão importante?
- Identifiquei os principais componentes e suas relações?
- Existem contradições entre o que encontrei e o que já estava documentado?
- Estou confundindo uma relação sintática com um comportamento efetivamente comprovado?
- Existem lacunas relevantes que impedem uma resposta confiável?
- Uma nova investigação tem chance razoável de resolver alguma dessas lacunas?

O agente não pode considerar que aprendeu apenas porque conseguiu produzir uma resposta coerente. A qualidade do aprendizado deve depender da cobertura das perguntas, da qualidade das evidências, da resolução das relações importantes e da explicitação das incertezas.

### Etapa 5 — Formular Novas Perguntas
Se a avaliação identificar lacunas relevantes, o agente deverá produzir novas perguntas de investigação.

Essas perguntas devem nascer do conhecimento adquirido na rodada anterior, em vez de repetir genericamente o objetivo inicial.

Exemplo:
* **Objetivo inicial:** compreender como uma inspeção é processada.
  * *Rodada 1:* o controller recebe os dados e chama um service.
  * *Dúvida identificada:* não está claro como o service transforma os dados.
  * *Rodada 2:* investigar as operações realizadas pelo service.
  * *Nova dúvida:* o service encaminha os dados a um repositório.
  * *Rodada 3:* investigar o método de persistência e as evidências que sustentam essa conclusão.
  * *Avaliação final:* documentar o fluxo identificado, as relações comprovadas e eventuais pontos que continuam desconhecidos.

A cada rodada, o agente deve priorizar perguntas que reduzam incertezas importantes, evitando investigações que pouco contribuam para o objetivo.

### Etapa 6 — Decidir entre Continuar, Consolidar ou Interromper
Depois de cada rodada, o agente deve tomar uma decisão explícita:
- **`Continuar`**: existem dúvidas relevantes e uma investigação adicional tem potencial de resolvê-las.
- **`Consolidar`**: o conhecimento adquirido é suficiente para o objetivo atual, embora possam existir questões secundárias em aberto.
- **`Interromper por limite`**: o orçamento, o tempo ou o número máximo de rodadas foi atingido.
- **`Interromper por bloqueio`**: as evidências necessárias não estão disponíveis ou a investigação não consegue avançar.

Interromper não significa necessariamente ter compreendido tudo. Significa registrar honestamente o que foi aprendido, o que permanece desconhecido e por que o ciclo foi encerrado.

### Etapa 7 — Consolidar o Conhecimento
Ao encerrar o ciclo, o agente atualiza a memória cognitiva da região.

A consolidação deve preservar:
- O conhecimento novo e suas evidências.
- As relações identificadas.
- As hipóteses confirmadas ou descartadas.
- As incertezas ainda existentes.
- As perguntas que poderão ser retomadas futuramente.
- A proveniência e a data da investigação.

O agente deve atualizar o conhecimento existente de forma incremental, evitando duplicar notas ou substituir informações válidas por conclusões menos fundamentadas.

A consolidação também deve distinguir a compreensão atual da região do histórico de como essa compreensão foi construída.

---

## 4. Controle de Convergência e Prevenção de Ciclos Infinitos

O ciclo cognitivo precisa possuir limites explícitos. Não podemos depender apenas da decisão subjetiva do próprio agente para determinar quando parar.

Cada execução deve ter um orçamento configurável de rodadas, tempo e tokens. Além disso, o motor deve monitorar se as investigações estão produzindo progresso real.

### Critérios de Progresso
Uma rodada é considerada produtiva quando, por exemplo:
- Resolve uma dúvida relevante.
- Acrescenta evidências confiáveis.
- Esclarece uma relação anteriormente desconhecida.
- Corrige uma conclusão contraditória.
- Aumenta a cobertura do objetivo investigado.
- Reduz uma incerteza que impedia uma conclusão importante.

Uma rodada que apenas reformula a documentação existente, repete perguntas ou produz novas hipóteses sem evidências não deve ser contabilizada como progresso significativo.

### Critérios de Parada
O ciclo deve ser encerrado quando ocorrer uma ou mais das seguintes condições:
1. O objetivo atingiu os critérios mínimos de compreensão definidos.
2. Não existem dúvidas relevantes que justifiquem outra rodada.
3. Rodadas consecutivas não produziram progresso significativo.
4. As novas perguntas são repetitivas ou não podem ser respondidas com as fontes disponíveis.
5. O orçamento de tempo, tokens ou rodadas foi atingido.
6. A investigação depende de informações externas ou execução dinâmica indisponíveis.

Atingir um limite não deve resultar em uma falsa declaração de compreensão. O agente precisa encerrar com um estado explícito: `completed`, `partial`, `blocked` ou `budget_exhausted`.

### Evitar a Geração Infinita de Perguntas
As novas perguntas devem ser comparadas com as perguntas anteriores, normalizadas e deduplicadas.

Cada pergunta deve ter um estado próprio:
- `pending`
- `in_progress`
- `answered`
- `blocked`
- `discarded`

Perguntas já respondidas não devem ser reabertas sem uma nova evidência que justifique a revisão.

Perguntas bloqueadas devem possuir uma justificativa e uma condição para possível retomada, evitando que o agente tente resolvê-las indefinidamente.

---

## 5. Aprendizado Compartilhado entre Regiões

Embora cada região tenha seu próprio ciclo, a mente cognitiva precisa coordenar os agentes.

Um agente pode identificar que sua compreensão depende de outra região, encaminhando uma pergunta específica para investigação. A resposta recebida passa a ser uma nova evidência para o agente solicitante.

Por exemplo:
- O agente do controller identifica uma chamada para `InspectionService`.
- O agente responsável pelos services investiga a regra de processamento.
- O agente de persistência investiga a relação com o repositório.
- O agente coordenador consolida as conclusões necessárias para responder ao objetivo original.

A coordenação deve evitar que todos os agentes investiguem repetidamente as mesmas informações.

O conhecimento compartilhado deve manter a origem das evidências e identificar quais conclusões foram verificadas diretamente e quais foram herdadas de outras investigações.

---

## 6. Arquitetura das 4 Responsabilidades

O ciclo pode ser implementado por meio de quatro responsabilidades principais:

```mermaid
flowchart LR
    Coord["Coordenador do Ciclo\n(Orçamento · Parada · Deduplicação)"]
    Invest["Agente Investigador\n(Coleta de Evidências)"]
    Aval["Avaliador Cognitivo\n(Crítica · Contradições · Lacunas)"]
    Plan["Planejador de Investigação\n(Formulação de Novas Perguntas)"]

    Coord --> Invest
    Invest --> Aval
    Aval --> Plan
    Plan --> Coord
```

1. **Agente Investigador:** Coleta evidências e responde às perguntas da rodada.
2. **Avaliador Cognitivo:** Verifica cobertura, evidências, contradições e lacunas. Pode ser o mesmo agente em uma etapa separada, desde que a avaliação seja explícita e estruturada.
3. **Planejador de Investigação:** Transforma lacunas relevantes em perguntas priorizadas para a próxima rodada.
4. **Coordenador do Ciclo:** Controla orçamento, estados, progresso, deduplicação e critérios de parada.

Essas responsabilidades podem começar como etapas de um serviço orquestrador estruturado e ser especializadas conforme o aprendizado se aprofunde.

---

## 7. Registro Estruturado de Cada Rodada

Cada rodada produz um registro auditável persistido em banco de dados e arquivos de histórico:

```json
{
  "cycle_id": "cycle_backend_auth_01",
  "project_id": "inspecflow_ai",
  "region_id": "comp:app/Http/Controllers/Auth",
  "round_number": 1,
  "objective": "Compreender como a autenticação de usuários é processada e persistida",
  "questions_investigated": [
    "Quais classes recebem a requisição de login e quais dependências são acionadas?"
  ],
  "evidences_consulted": [
    { "type": "symbol", "name": "LoginController::login", "file": "app/Http/Controllers/Auth/LoginController.php" },
    { "type": "relation", "kind": "calls", "source": "LoginController", "target": "AuthService" }
  ],
  "provisional_understanding": {
    "facts": ["LoginController recebe LoginRequest e delega para AuthService::attemptLogin"],
    "documented": ["AuthController usa Laravel Breeze para autenticação base"],
    "inferences": ["A validação de credenciais ocorre em camada de serviço antes do token"],
    "unknown": ["Como AuthService armazena a sessão ou emite o token JWT"]
  },
  "evaluation": {
    "objective_answered": "partial",
    "evidence_quality": "high",
    "contradictions": [],
    "gaps": ["Fluxo interno de AuthService::attemptLogin não verificado"]
  },
  "new_questions": [
    "Como o método AuthService::attemptLogin valida e persiste o estado de login?"
  ],
  "progress_metric": { "new_facts": 1, "gaps_resolved": 0, "coverage_increase": 0.35 },
  "resource_usage": { "tokens": 1240, "duration_ms": 1850 },
  "decision": "continue",
  "decision_reason": "Existe lacuna crítica no fluxo de persistência da sessão que pode ser resolvida com evidências do AuthService"
}
```

---

## 8. Princípio Final

A mente cognitiva do DNA Graph deve funcionar como um processo de investigação progressiva, e não como uma leitura única seguida de geração de documentação.

Cada rodada deve partir do conhecimento acumulado, avaliar o que ainda não está suficientemente compreendido e decidir se existe uma investigação útil a realizar.

O sistema precisa saber continuar quando há potencial de aprendizado, consolidar quando já possui evidências suficientes e parar quando não há progresso ou quando os limites operacionais são atingidos.

**O objetivo não é uma mente que afirma saber tudo, mas uma mente capaz de demonstrar o que sabe, reconhecer o que não sabe e administrar racionalmente o esforço necessário para aprender mais.**
