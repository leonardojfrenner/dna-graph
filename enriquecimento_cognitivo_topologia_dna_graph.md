# Enriquecimento Cognitivo da Topologia — DNA Graph

> **Status:** Especificação Arquitetural Aprovada  
> **Data:** 29/10/2026  
> **Referência:** [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md), [`plan/ciclo_cognitivo_iterativo.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/ciclo_cognitivo_iterativo.md) e [`plan/plano_fase05_mente_cognitiva_universal.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/plan/plano_fase05_mente_cognitiva_universal.md)  
> **Objetivo:** Permitir que a mente cognitiva enriqueça progressivamente a topologia do DNA Graph, propondo novas relações e nós com base no conhecimento arquitetural e de domínio acumulado, sem nunca confundir hipótese com fato técnico observado.

---

## 1. Princípio Fundamental e Objetivo

O motor determinístico de AST e Git continua responsável por identificar evidências técnicas estritas do repositório: símbolos, assinaturas, imports, chamadas diretas de métodos, declarações de rotas e tabelas de banco de dados.

Entretanto, uma análise puramente sintática deixa lacunas expressivas em sistemas reais:
- Injeções de dependência resolvidas em runtime via containers IoC.
- Eventos desacoplados, filas e listeners assíncronos.
- Repositórios e DTOs que fluem por múltiplos services sem chamadas sintáticas diretas no mesmo arquivo.
- Regras de negócio, fluxos de orquestração e contratos conceituais que conectam diferentes territórios.

```
+------------------------------------------------------------------------------------+
|                               MOTOR DETERMINÍSTICO                                 |
|                       (AST + Git Churn + Rotas + Imports)                          |
|         "Descobre o que consegue provar sintaticamente no código-fonte"            |
+-----------------------------------------+------------------------------------------+
                                          | Evidências Técnicas Brutas
                                          v
+------------------------------------------------------------------------------------+
|                         MENTE COGNITIVA INVESTIGATIVA                              |
|           (Ciclos Iterativos por Regiões + Formulação de Hipóteses)                |
|      "Interpreta o fluxo, reconhece padrões de engenharia e propõe conexões"      |
+-----------------------------------------+------------------------------------------+
                                          | Propostas com Proveniência
                                          v
+------------------------------------------------------------------------------------+
|                         VALIDADOR DE CONHECIMENTO                                  |
|         (Anti-Alucinação · Checagem de Evidências · Rastreabilidade)               |
|      "Classifica estritamente: Observado vs Inferido vs Corroborado"               |
+-----------------------------------------+------------------------------------------+
                                          | Grafo Enriquecido
                                          v
+------------------------------------------------------------------------------------+
|                         TOPOLOGIA ESPACIAL 2D / 3D                                 |
|  (Arestas Sólidas = Fatos · Arestas Tracejadas = Hipóteses · Detalhes Auditáveis)   |
+-----------------------------------------+------------------------------------------+
```

> [!IMPORTANT]
> **Regra de Ouro Epistêmica:** O grafo do DNA Graph não deve representar apenas o que o parser determinístico conseguiu extrair. Ele deve evoluir para uma **representação viva do conhecimento arquitetural sobre o software**. Contudo, **toda relação e nó deve preservar sua proveniência estrita**. Uma hipótese cognitiva ou padrão arquitetural provável jamais será apresentado como se fosse uma chamada comprovada em código.

---

## 2. Três Estados Epistêmicos das Relações

Para garantir rigor técnico e evitar que inferências do modelo degradem a integridade da topologia, todas as arestas do grafo são categorizadas segundo seus estados epistêmicos:

### 2.1. Relações Observadas (`observed`)
- **Natureza:** Evidência técnica direta e verificável.
- **Fontes:** Análise sintática AST, `import`, herança de classe (`extends`/`implements`), chamadas de métodos verificadas, definições de rota do framework, migrations de banco ou histórico Git.
- **Exemplo:** `InspectionController` chama diretamente `InspectionService::process()`.
- **Garantia:** Aponta com precisão o arquivo fonte, intervalo de linhas e o símbolo que sustenta o fato.
- **Representação Visual:** Linha sólida contínua com cor correspondente ao fluxo ou território.

### 2.2. Relações Inferidas pela Mente (`inferred`)
- **Natureza:** Hipótese formulada pela mente cognitiva com base no domínio, convenções arquiteturais (ex: Controller -> Service -> Repository) ou documentação.
- **Exemplo:** O agente constata que `InspectionService` manipula regras de inspeção e existe um `InspectionRepository` na região `database`. Ele propõe que o serviço utiliza esse repositório para persistência, embora o container IoC ou reflection oculte a chamada sintática direta.
- **Rigor:** Permanece explicitamente marcada como **hipótese**. Não é promovida a fato sem novas evidências. Proximidade de nomes não é suficiente para confirmação.
- **Representação Visual:** Linha tracejada fluida com indicador visual discreto de hipótese no hover e painel de detalhes.

### 2.3. Relações Corroboradas (`corroborated`)
- **Natureza:** Hipótese inicialmente levantada pela mente que, em rodada subsequente de investigação ou inspeção cruzada de configuração/código, obteve evidências adicionais de sustentação.
- **Exemplo:** A mente investigou o construtor do service, encontrou uma interface injetada `InspectionRepositoryInterface` e localizou a resolução no ServiceProvider do framework.
- **Rastreabilidade:** A corroboração armazena exatamente quais evidências converteram a hipótese em corroboração. Se houver divergência futura ou código alterado, pode ser rebaixada ou invalidada.
- **Representação Visual:** Linha contínua com brilho refinado e selo de evidência validada nos detalhes.

---

### Tabela de Estados Epistêmicos

| Estado | Significado Arquitetural | Estilo Visual no Canvas | Evidência Exigida |
| :--- | :--- | :--- | :--- |
| `observed` | Relação sustentada por evidência técnica direta identificada pelo parser. | Linha contínua sólida | AST, arquivo, linha, rota ou commit |
| `documented` | Relação afirmada em documentação oficial (`README.md`, docs de arquitetura). | Linha pontilhada azul | Arquivo de documentação e trecho citado |
| `inferred` | Hipótese proposta pela mente com base em padrões arquiteturais. | Linha tracejada âmbar | Justificativa do agente e correlação de domínio |
| `corroborated` | Hipótese confirmada após investigação adicional de código ou config. | Linha contínua luminosa | Par evidência-hipótese validado |
| `contradicted` | Conflito identificado entre documentação e código real ou inferência falha. | Linha tracejada vermelha | Contradição explícita registrada |
| `unknown` | Relação suspeita, mas impossível de verificar com as fontes disponíveis. | Oculta ou cinza tênue | Motivo do bloqueio registrado |
| `invalidated` | Evidências demonstraram que a relação não existe ou tornou-se obsoleta. | Oculta da visão padrão | Histórico de invalidação preservado |

---

## 3. Taxonomia de Novos Nós Propostos pela Mente

A mente cognitiva não deve criar entidades indiscriminadamente para evitar ruído, nós órfãos ou alucinações. Novos nós são restritos a 3 categorias formais:

```mermaid
graph TD
    RootNode["Novos Nós Propostos pela Mente"] --> Cat1["1. Nós de Código Identificados"]
    RootNode --> Cat2["2. Nós Arquiteturais Inferidos"]
    RootNode --> Cat3["3. Nós Conceituais de Conhecimento"]

    Cat1 --> Ex1["Arquivos, classes ou métodos reais\nque o parser inicial não indexou"]
    Cat2 --> Ex2["Fluxos transversais:\n'Fluxo de Autenticação',\n'Pipeline de Inspeção'"]
    Cat3 --> Ex3["Regras de negócio e decisões:\n'Regra de Tolerância de Risco',\n'Contrato de Persistência'"]
```

### 3.1. Nós de Código Identificados
- **Definição:** Entidades executáveis reais (arquivos, classes, métodos, rotas dinâmicas) que existem no repositório, mas não foram capturadas na primeira varredura determinística.
- **Requisitos Rígidos:**
  - Devem apontar para um arquivo existente (`relative_path`) e linha verificável.
  - O sistema valida a existência física do arquivo antes de persistir o nó.
  - **Proibição:** O agente é estritamente proibido de inventar caminhos de arquivos para "completar" a topologia.

### 3.2. Nós Arquiteturais Inferidos
- **Definição:** Conceitos estruturais de alto nível que agrupam múltiplas entidades em torno de uma responsabilidade sistêmica.
- **Exemplos:**
  - `Fluxo de Autenticação JWT` (agrupando rotas, middleware e service).
  - `Pipeline de Processamento de Imagens de Inspeção`.
- **Representação:** Nós holográficos com geometria diferenciada (ex: tetraedro ou octaedro no 3D, ícone de camadas no 2D), classificados explicitamente como `node_type = 'architectural_concept'`.

### 3.3. Nós Conceituais de Conhecimento
- **Definição:** Decisões arquiteturais, restrições e regras de negócio explicativas.
- **Exemplos:**
  - `Regra: Inspeções críticas exigem aprovação sênior`.
  - `Decisão Arquitetural: Migração de monolito para microservices em andamento`.
- **Metadados:** Descrição rica, nível de certeza, referências a arquivos e vinculação com a memória cognitiva `.dna-graph/`.

---

## 4. Ciclo de Enriquecimento Cognitivo Integrado

O enriquecimento topológico é incorporado de forma nativa ao ciclo cognitivo iterativo por regiões:

```mermaid
flowchart TD
    Step1["1. Investigar Região\n(AST, Git, Docs, Relações Atuais)"] --> Step2["2. Identificar Lacunas\n(Conexões ausentes, DTOs soltos, fluxos truncados)"]
    Step2 --> Step3["3. Propor Enriquecimentos\n(Candidatos a nós e arestas com justificativa)"]
    Step3 --> Step4["4. Priorizar e Limitar\n(Filtro de utilidade · Orçamento · Sem explosão)"]
    Step4 --> Step5["5. Validar Hipóteses\n(Inspeção profunda de código · Detecção de contradições)"]
    Step5 --> Step6{"Decisão Epistêmica"}
    Step6 -->|Evidência Comprovada| Out1["Persistir como Corroborada"]
    Step6 -->|Sem Evidência Direta| Out2["Persistir como Inferida (Hipótese)"]
    Step6 -->|Evidência Conflitante| Out3["Registrar Contradição"]
    Out1 --> Step7["7. Atualizar Topologia SQLite & Grafo"]
    Out2 --> Step7
    Out3 --> Step7
    Step7 --> Step8{"Novas Dúvidas Relevantes?"}
    Step8 -->|Sim e com Orçamento| Step1
    Step8 -->|Não ou Limite Atingido| EndCycle["Consolidar e Encerrar Rodada"]
```

### Detalhamento das Etapas do Enriquecimento:

1. **Investigar:** O agente examina os nós e arestas existentes no prisma da região.
2. **Identificar Lacunas:** Descobre pontos cegos (ex: um Controller que recebe uma requisição HTTP, mas não possui nenhuma aresta de saída registrada no grafo determinístico).
3. **Propor Enriquecimentos:** Gera uma lista estruturada de candidatos (`candidate_edges` e `candidate_nodes`).
4. **Priorizar:** Descarta conexões triviais. Seleciona apenas as que esclarecem a arquitetura do domínio.
5. **Validar:**
   - *Verificação anti-alucinação:* Nós de código precisam existir no disco.
   - *Verificação anti-circularidade:* O agente não pode usar uma inferência anterior de si mesmo para "provar" uma nova inferência sem evidências independentes de código.
6. **Decisão Epistêmica:** Classifica com honestidade em `corroborated`, `inferred` ou `contradicted`.
7. **Atualizar Topologia:** Executa inserção idempotente no SQLite (`replace_cognitive_relation`).

---

## 5. Modelo de Estado e Persistência no SQLite

Para acomodar o enriquecimento cognitivo sem corromper as tabelas determinísticas puras (`relations` e `symbols`), o SQLite utiliza tabelas relacionais dedicadas e integradas por `project_id`:

```sql
-- Tabela de Relações Enriquecidas Cognitivamente
CREATE TABLE IF NOT EXISTS cognitive_relations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL,
    source_id TEXT NOT NULL,
    target_id TEXT NOT NULL,
    relation_type TEXT NOT NULL,          -- 'calls', 'persists', 'authenticates', 'dispatches', etc.
    epistemic_state TEXT NOT NULL,        -- 'observed', 'inferred', 'corroborated', 'contradicted', 'invalidated'
    confidence_score REAL NOT NULL,       -- 0.0 a 1.0 (justificado por evidências, não achismo)
    justification TEXT NOT NULL,          -- Racional arquitetural que motivou a conexão
    evidence_reference TEXT,              -- 'app/Services/AuthService.php:L45-L62' ou commit hash
    cycle_id TEXT,                        -- Vínculo com a rodada cognitiva que propôs
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(project_id, source_id, target_id, relation_type)
);

-- Tabela de Nós Conceituais e Arquiteturais
CREATE TABLE IF NOT EXISTS cognitive_nodes (
    id TEXT PRIMARY KEY,                  -- ex: 'concept:jwt_auth_flow' ou 'biz:risk_tolerance_rule'
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    node_category TEXT NOT NULL,          -- 'code_entity', 'architectural_concept', 'business_knowledge'
    description TEXT NOT NULL,
    region TEXT NOT NULL,                 -- Região territorial do prisma associada
    file_path TEXT,                       -- Opcional (apenas para code_entity)
    epistemic_state TEXT NOT NULL,        -- 'observed', 'inferred', 'corroborated'
    evidence_reference TEXT,
    cycle_id TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cog_rel_proj_state ON cognitive_relations(project_id, epistemic_state);
CREATE INDEX IF NOT EXISTS idx_cog_nodes_proj_reg ON cognitive_nodes(project_id, region);
```

---

## 6. Prevenção de Falhas Críticas (Requisitos de Segurança)

1. **Anti-Alucinação Estrutural:** O validador rejeita sumariamente qualquer proposta de aresta onde os nós envolvidos não sejam nós de código fisicamente existentes ou nós conceituais explicitamente declarados em `cognitive_nodes`.
2. **Anti-Reforço Circular:** Uma inferência $A \implies B$ jamais pode ser utilizada como evidência para validar $B \implies C$. Evidências válidas são estritamente: trechos de código, definições sintáticas, configurações do projeto e histórico Git.
3. **Idempotência Transacional:** Re-executar o ciclo cognitivo sobre a mesma região não duplica arestas nem sobrescreve evidências já validadas com suposições de menor qualidade.
4. **Resiliência a Mudanças de Código:** Quando um arquivo fonte sofre commit (`git_analyzer`), todas as arestas cognitivas que possuem aquele arquivo em `evidence_reference` recebem a flag `needs_revalidation = 1`.

---

## 7. Profundidade Hierárquica nos Prismas Macro 3D (Sem Andares Artificiais)

Conforme a diretriz refinada da arquitetura do DNA Graph:
- **Não criar andares fixos horizontais artificiais** (como Nível 0, 1, 2) que atuem como filtros rígidos.
- **Profundidade Real de Diretórios:** Na visão macro, cada prisma territorial contém os nós de nível superior que representam as raízes estruturais daquele território (ex: componentes e diretórios).
- **Indicação Sutil de Profundidade:**
  - Nós que possuem descendentes reais (subdiretórios e arquivos internos) comunicam essa profundidade através de uma **concha volumétrica semi-translúcida** e micro-constelação interna que responde à proximidade da câmera e seleção.
  - A visão macro permanece limpa e elegante, sem renderizar dezenas de nós filhos em duplicata.
- **Transição por Duplo-Clique:**
  - O duplo-clique no nó do canvas mergulha o usuário suavemente no próximo nível real da hierarquia existente, revelando os subdiretórios ou arquivos daquele componente específico.

---

## 8. Representação na Interface Visual (Canvas 3D e Cytoscape 2D)

A interface preserva a topologia estrutural como base estável e adiciona diferenciação visual nítida para o conhecimento cognitivo:

```
[ Aresta Observada ]    ----------------------------------> (Linha sólida, cor do território)
[ Aresta Inferida ]     - - - - - - - - - - - - - - - - - > (Linha tracejada âmbar / violeta)
[ Aresta Corroborada ]  ==================================> (Linha com brilho suave e pulso de fótons)
```

### No Painel de Detalhes (`DetailsPanel.jsx`):
Ao clicar em qualquer nó ou aresta enriquecida, o usuário tem acesso imediato à auditoria:
- **Origem da Informação:** Parser Determinístico vs Agente Cognitivo.
- **Estado Epistêmico:** `Observado` | `Inferido (Hipótese)` | `Corroborado` | `Em Conflito`.
- **Racional Arquitetural:** Por que essa conexão foi proposta pela mente.
- **Evidências Técnicas:** Links clicáveis para os arquivos e linhas de sustentação.
- **Incertezas Restantes:** O que ainda precisa ser verificado pelo time ou em rodadas futuras.

---

## 9. Critérios de Aceitação

- [ ] **Proposição Autônoma:** A mente cognitiva consegue identificar pelo menos uma relação não resolvida sintaticamente e propor uma aresta inferida com justificativa técnica sólida.
- [ ] **Marcação de Hipótese:** Nenhuma relação inferida é registrada como fato observado sem corroboração de evidências.
- [ ] **Sem Criação de Arquivos Fantasmas:** O sistema bloqueia qualquer nó de código que não tenha caminho físico correspondente no repositório.
- [ ] **Deduplicação Completa:** A execução repetida de ciclos na mesma região atualiza o conhecimento incrementalmente sem criar arestas duplicadas.
- [ ] **Canvas Elegante e Sem Ruído:** Arestas inferidas renderizam tracejadas e discretas, sem poluir a visão macro ou competir com as conexões fundamentais do sistema.
- [ ] **Auditabilidade:** O painel lateral expõe a justificativa, grau de certeza e evidências de qualquer nó ou relação cognitiva selecionada.

---

## 10. Ordem Recomendada de Implementação

1. **Schema SQLite:** Criar tabelas `cognitive_relations` e `cognitive_nodes` com índices e integridade referencial em [`sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py).
2. **Serviço de Enriquecimento:** Implementar métodos em [`iterative_cognitive_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/iterative_cognitive_service.py) para receber candidatos da mente, validar nós reais contra o inventário de arquivos e persistir arestas com seus estados epistêmicos.
3. **Injeção na Topologia:** Atualizar `TopologyEngineService` e endpoints REST em [`databases.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/api/routes/databases.py) para incluir arestas cognitivas enriquecidas nos grafos macro e de escopo.
4. **Renderização Diferenciada no Frontend:** Estilizar arestas tracejadas/brilhantes no [`Tensor3DCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/Tensor3DCanvas.jsx) e no Cytoscape 2D [`GraphCanvas.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/GraphCanvas.jsx).
5. **Auditoria no Painel de Detalhes:** Adicionar card de "Conhecimento & Relações Cognitivas" em [`DetailsPanel.jsx`](file:///c:/Users/leona/ws-antigravity/dna-graph/frontend/src/components/DetailsPanel.jsx).
