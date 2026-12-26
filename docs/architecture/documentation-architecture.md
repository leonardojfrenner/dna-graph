# Arquitetura de Documentação e Gestão do Conhecimento — DNA Graph

## 1. Objetivo

Este documento estabelece o padrão de organização, manutenção e evolução da documentação do projeto **DNA Graph**.

O objetivo é manter uma separação clara entre:
- Instruções para agentes de IA (`AGENTS.md`).
- Planejamento de funcionalidades e melhorias (`plan/`).
- Conhecimento técnico consolidado (`docs/architecture/`).
- Decisões arquiteturais e auditorias (`docs/decisions/`).
- Guias operacionais (`docs/guides/`).

Essa estrutura deve ser respeitada tanto pelo desenvolvedor quanto por todos os agentes que atuam no projeto.

---

## 2. Estrutura de Diretórios

```text
/
├── AGENTS.md
├── plan/
│   ├── ideas/
│   ├── backlog/
│   ├── active/
│   └── completed/
├── docs/
│   ├── architecture/
│   ├── decisions/
│   └── guides/
├── api/
└── frontend/
```

---

## 3. Responsabilidade de Cada Diretório

### `AGENTS.md`
Arquivo localizado na raiz do projeto. Define as instruções gerais que orientam o comportamento dos agentes de IA:
- Contexto e objetivo do projeto.
- Tecnologias e convenções de desenvolvimento.
- Restrições arquiteturais invioláveis (ex.: foco 100% 3D, controle de versão local).
- Orientações para testes e validação.
- Referências aos documentos que devem ser consultados.

> **Regra:** Não deve funcionar como log histórico de desenvolvimento nem concentrar todos os planejamentos.

### `plan/`
Responsável pelo planejamento e acompanhamento da evolução do projeto. Cada iniciativa relevante possui seu próprio documento Markdown.

- **`plan/ideas/`**: Ideias exploratórias, hipóteses e possibilidades futuras ainda não priorizadas (`IDEA-XXX`).
- **`plan/backlog/`**: Funcionalidades e melhorias aprovadas para desenvolvimento futuro, mas ainda não iniciadas (`PLAN-XXX`).
- **`plan/active/`**: Planejamentos atualmente em execução. Atualizados conforme a implementação avança com etapas concluídas, descobertas e pendências.
- **`plan/completed/`**: Planos cuja implementação foi concluída, preservados como histórico de planejamento e execução.

### `docs/`
Responsável pelo conhecimento técnico consolidado do projeto.

- **`docs/architecture/`**: Documentação sobre a arquitetura, modelo tensorial, topologia 3D, mente cognitiva e comunicação entre componentes.
- **`docs/decisions/`**: Registro de decisões arquiteturais (ADRs), análises comparativas e auditorias técnicas relevantes.
- **`docs/guides/`**: Guias práticos de configuração, execução, operação e referência técnica.

---

## 4. Ciclo de Vida dos Planejamentos

```text
ideas → backlog → active → completed
```

- As transições não são obrigatórias em todos os casos (uma ideia pode ser descartada ou um plano pode entrar direto no backlog).
- O documento deve sempre permanecer no diretório correspondente ao seu estado atual.
- Novos planos devem usar numeração sequencial no nome do arquivo (ex.: `001-nome-do-plano.md`, `002-...`).

---

## 5. Padrão dos Documentos de Planejamento

Sempre que aplicável, um plano deve iniciar com cabeçalho de metadados (`ID do Plano`, `Status`, `Criado em`, `Localização`, `Dependência`, `Referências`) e conter:

1. **Contexto**: situação atual e problema identificado.
2. **Objetivo**: resultado esperado.
3. **Escopo**: o que está dentro e o que está fora da iniciativa.
4. **Abordagem Técnica**: soluções e estratégias adotadas.
5. **Etapas de Implementação**: sequência prática de entregas.
6. **Critérios de Conclusão**: condições objetivas para encerrar o plano.
7. **Progresso e Descobertas**: registro cronológico durante a execução.

---

## 6. Regras para Agentes de IA

1. Consultar `AGENTS.md` antes de iniciar atividades no projeto.
2. Consultar os planejamentos em `plan/active/` relacionados à tarefa antes de implementar.
3. Não tratar ideias (`plan/ideas/`) ou backlog (`plan/backlog/`) como funcionalidades já implementadas.
4. Atualizar o planejamento correspondente em `plan/active/` conforme o trabalho avança.
5. Não alterar `AGENTS.md` por mudanças pontuais de implementação.
6. Atualizar `docs/architecture/` quando houver mudanças relevantes no funcionamento ou na arquitetura.
7. Registrar decisões arquiteturais importantes e auditorias em `docs/decisions/`.
8. Não criar documentos redundantes quando já existir documentação cobrindo o assunto.
9. Não mover um planejamento para `plan/completed/` enquanto seus critérios de conclusão não forem atendidos.
10. Preservar o histórico e as decisões anteriores relevantes.

---

## 7. Resumo de Responsabilidades

| Localização | Responsabilidade |
|---|---|
| `AGENTS.md` | Como trabalhar no projeto |
| `plan/` | O que pretendemos fazer e o que estamos executando |
| `docs/architecture/` | Como o sistema é estruturado |
| `docs/decisions/` | Por que determinadas decisões foram tomadas e auditorias |
| `docs/guides/` | Como executar, configurar ou utilizar algo |
