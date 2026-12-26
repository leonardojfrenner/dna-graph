# Plano de Execução: Refinamento de Precisão Epistêmica, Telemetria Git e Markdown da ELYS

**ID do Plano:** `PLAN-005`  
**Status:** Concluído  
**Criado em:** 26 de Dezembro de 2026  
**Concluído em:** 26 de Dezembro de 2026  
**Localização:** `plan/completed/005-refinamento-precisao-elys-git-markdown.md`  
**Dependência:** Nenhuma (melhoria transversal aplicável tanto no modo Web quanto na Extensão VS Code)  
**Referências:**
- Arquitetura de Documentação: [`docs/architecture/documentation-architecture.md`](../../docs/architecture/documentation-architecture.md)
- Diretrizes do Agente: [`AGENTS.md`](../../AGENTS.md)
- Serviço Cognitivo Backend: [`api/app/services/cognitive_dialogue_service.py`](../../api/app/services/cognitive_dialogue_service.py)
- Card Flutuante Frontend: [`frontend/src/components/ElysFloatingCard.jsx`](../../frontend/src/components/ElysFloatingCard.jsx)

---

## 1. Contexto

Durante a validação prática da extensão VS Code (`PLAN-002`) sobre um repositório real (`inspecflow_ai`), a **ELYS** entregou análises arquiteturais de alto nível citando símbolos e contratos reais do código. Contudo, a inspeção crítica das respostas revelou **3 pontos finos de precisão e apresentação** que, uma vez corrigidos, elevam o rigor técnico e a clareza visual da ferramenta:

1. **Confusão entre código de runtime e artefatos de schema/migrations:** Ao observar alta contagem de referências a `Schema`/`Blueprint` (oriundas de `database/migrations/`), a ELYS inferiu equivocadamente que havia *"migrações em tempo de execução gerando overhead no banco"*.
2. **Telemetria Git subaproveitada em perguntas globais:** Ao responder *"pelos commits, qual o maior trabalho dos desenvolvedores?"*, a ELYS citou apenas 1 commit recente e preencheu o restante inferindo pela densidade de classes, em vez de ancorar a resposta nos **Top Hotspots reais (commits + churn)** e **Top Co-commits** já persistidos no SQLite.
3. **Marcadores Markdown literais no card flutuante:** Subtítulos (`### ...`) e itálicos (`*multi-tenant*`) apareceram literalmente no texto renderizado dentro do `ElysFloatingCard.jsx`.

---

## 2. Objetivo

Elevar o rigor epistêmico e a qualidade visual da **ELYS** garantindo que:
- Artefatos de migração/build/seed/testes sejam claramente distinguidos de código de execução (*runtime*) de forma **100% agnóstica de linguagem/framework**.
- Perguntas sobre esforço, histórico e manutenção recebam dados factuais do Git (Top Hotspots, churn real, co-commits e commits recentes).
- O card flutuante renderize subtítulos, itálico, negrito, listas e referências de código de forma limpa, sem marcadores crus visíveis.

---

## 3. Escopo

### Dentro do Escopo
- [ ] **1. Separação Epistêmica Runtime vs. Schema/Migrations/Suporte (`cognitive_dialogue_service.py`):**
  - Classificar explicitamente no resumo estrutural enviado ao LLM quais referências/arquivos pertencem a **migrations / schema histórico / seeds / testes** versus **código de execução (runtime)** (ex.: `migrations/`, `alembic/`, `prisma/migrations/`, `db/migrate/`, `tests/`, `spec/`).
  - Adicionar instrução explícita no *system prompt* da ELYS para nunca tratar arquivos de migração/schema histórico como overhead de runtime.
- [ ] **2. Injeção de Telemetria Real do Git no Contexto Global (`cognitive_dialogue_service.py`):**
  - Consultar diretamente no `sqlite_index_service` (com fallback seguro se o projeto não for Git):
    - **Top 10 Hotspots** (`file_path`, `commit_count`, `churn_lines`, `fix_ratio` se disponível).
    - **Top 8 Pares de Co-commits** (`file_a`, `file_b`, `co_commit_count`).
    - **Resumo dos commits mais recentes** (últimos 10–15 commits com mensagem curta e contagem de arquivos tocados).
  - Incluir bloco estruturado `TELEMETRIA GIT REAL` no contexto global da ELYS e orientar o prompt a citar arquivos e números reais quando a pergunta envolver histórico, esforço, manutenção ou risco.
- [ ] **3. Polimento do Renderizador Markdown (`ElysFloatingCard.jsx`):**
  - Tratar cabeçalhos Markdown (`##`, `###`, `####`) como subtítulos tipográficos limpos (sem exibir `#` literais).
  - Tratar itálico (`*texto*` e `_texto_`) sem colidir com negrito (`**texto**`) nem com identificadores de código (`snake_case` dentro de caminhos/símbolos).
  - Preservar destaque discreto de nomes de arquivos, pastas e símbolos do projeto em pílulas sutis.
- [ ] **4. Testes e Validação:**
  - Adicionar testes unitários em `api/tests/test_cognitive_dialogue.py` validando a separação de migrations/runtime e a presença da telemetria Git real no contexto montado pela ELYS.
  - Validar build de `frontend/` (`npm run build`) e sincronização em `vscode-extension/` (`npm run build`).

### Fora do Escopo
- Troca de provedor LLM ou reescrita da arquitetura de abas do `ElysFloatingCard.jsx`.
- Funcionalidades nativas da extensão VS Code cobertas por `PLAN-003` (*Jump to Code*, Sidebar de Hotspots, `SecretStorage`).

---

## 4. Abordagem Técnica

1. **Agnosticismo Total de Projeto:**
   - A detecção de arquivos não-runtime (migrations, seeds, fixtures, testes) usará padrões universais de diretórios/nomes (`migrations`, `migrate`, `alembic`, `prisma/migrations`, `seeds`, `seeders`, `tests`, `__tests__`, `spec`), nunca nomes específicos de um único repositório.
2. **Orçamento de Tokens Controlado:**
   - O bloco `TELEMETRIA GIT REAL` será compacto (Top 10 hotspots + Top 8 co-commits + últimos 10 commits resumidos em 1 linha cada), agregando máxima precisão factual com baixo custo de contexto (~300–500 tokens).
3. **Parser Inline Seguro no Frontend:**
   - Garantir que underscores em nomes de símbolos (`service_step_executions`, `company_id`) **não** sejam interpretados como itálico Markdown (`_..._`), restringindo itálico por underscore a fronteiras de palavra ou priorizando `*...*`.

---

## 5. Etapas de Implementação

1. **Etapa 1: Separação Runtime vs. Migrations/Suporte no Contexto Cognitivo**
   - Ajustar a agregação de símbolos/arquivos e o *system prompt* em `api/app/services/cognitive_dialogue_service.py`.
2. **Etapa 2: Bloco de Telemetria Git Real no Contexto Global**
   - Integrar consultas de Hotspots, Co-commits e Commits Recentes do `sqlite_index_service` na montagem do contexto global da ELYS.
3. **Etapa 3: Renderização Limpa de Markdown no `ElysFloatingCard.jsx`**
   - Atualizar o renderizador de mensagens para suportar `##`/`###`/`####` e `*itálico*` preservando `snake_case` e badges de código.
4. **Etapa 4: Testes, Build e Verificação Prática**
   - Rodar testes unitários do backend, `npm run build` no frontend e `npm run build` na extensão VS Code; validar repetindo as mesmas perguntas sobre `inspecflow_ai`.

---

## 6. Critérios de Conclusão

- [x] A ELYS não atribui overhead de runtime a arquivos de `migrations/` ou referências a `Schema`/`Blueprint` de migrações (classificação agnóstica `_classify_artifact_layer` + `_is_migration_schema_symbol` + Diretriz 5 no prompt).
- [x] Ao perguntar sobre o maior trabalho/esforço pelos commits, a ELYS recebe a seção `TELEMETRIA GIT REAL` com Top 10 Hotspots (commits, churn, `% fixes`, tendência), Top 8 Co-commits e últimos 10 commits.
- [x] Nenhum marcador `###` ou `*texto*` cru aparece nas respostas renderizadas no `ElysFloatingCard.jsx`, e nomes em `snake_case` (ex.: `company_id`, `service_step_executions`) permanecem intactos.
- [x] Testes unitários novos (`api/tests/test_elys_refinements.py` — 3/3) passam e os builds de `frontend/` e `vscode-extension/` concluem com 0 erros.

---

## 7. Progresso e Descobertas

- **26/12/2026:**
  - Plano criado no backlog e promovido para `plan/active/`.
  - Implementados todos os 3 pilares:
    1. Separação agnóstica Runtime vs. Migrations/Testes em `api/app/services/cognitive_dialogue_service.py`.
    2. Bloco `TELEMETRIA GIT REAL` (Top 10 Hotspots + Top 8 Co-commits + 10 commits recentes) injetado no contexto global da ELYS.
    3. Suporte a cabeçalhos `#..####`, listas numeradas e `*itálico*` preservando `snake_case` em `frontend/src/components/ElysFloatingCard.jsx`.
  - Validação automatizada: `api/tests/test_elys_refinements.py` (3 passed in 0.45s), `frontend` build e `vscode-extension` build.
