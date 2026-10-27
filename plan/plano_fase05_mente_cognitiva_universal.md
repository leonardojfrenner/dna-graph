# Especificação Arquitetural: Fase 5 — Mente Cognitiva & Memória Declarativa Universal

> **Status:** Proposto / Em Planejamento  
> **Data:** 25/10/2026  
> **Referência Central:** [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md)  
> **Objetivo:** Projetar e implementar a Mente Cognitiva Universal do DNA Graph — o "segundo cérebro técnico" que interpreta evidências estruturais, mantém a memória declarativa persistente em Markdown (`.dna-graph/`), reaprende incrementalmente com base em mudanças topológicas e responde perguntas de engenharia via GraphRAG híbrido integrado à visualização 3D.

---

## 1. Visão Geral & Princípio da Genericidade Absoluta

Nas Fases 1 a 4, o DNA Graph construiu uma base física e visual robusta e determinística:
* **Índice Determinístico (Memória 1):** Parser sintático agnóstico, SQLite atômico (`files`, `symbols`, `relations`, `git_commits`, `git_file_churn`, `data_entities`, `data_flow_tensor`).
* **Topologia Espacial 3D:** Confinamento territorial, volumes convexos, dutos de dados tridimensionais (`TubeGeometry`) e estratos semânticos adaptativos multi-escala por escopo.

O objetivo da **Fase 5** é preencher a lacuna cognitiva descrita em [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md), dotando o sistema de **inteligência interpretativa contínua**.

### 🌟 Regra de Ouro: 100% Genérico e Agnóstico a Tecnologias
O motor **NÃO** conterá regras hardcoded para nenhuma stack ou framework específico (Laravel, FastAPI, React, Spring, etc.). O raciocínio dos agentes opera sobre o **Metamodelo Universal do DNA Graph**:
1. **Entidades Universais:** `class`, `function`, `route`, `table`, `component`, `interface`, `module`.
2. **Relações Universais:** `import`, `calls`, `inherits`, `handles`, `relates_to`, `renders`, `references`.
3. **Fluxos Tensoriais:** Variáveis, parâmetros, instâncias e DTOs trafegando entre nós.
4. **Auto-Discovery de Documentos e Manifestos:** Leitura dinâmica de qualquer manifesto presente na raiz do repositório (`package.json`, `Cargo.toml`, `go.mod`, `composer.json`, `pyproject.toml`, `pom.xml`, `Makefile`, `README*`, `docs/**`).

Se o repositório for um backend em **Rust (Tokio)**, um microsserviço em **Go**, um monolito **PHP**, uma API **Python** ou um monorepo **TypeScript**, o comportamento cognitivo do DNA Graph será idêntico e consistente.

---

## 2. A Tríade de Memória do DNA Graph

Conforme formulado em [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md#L30-L60), a cognição do DNA Graph não duplica verdades, mas divide responsabilidades com rigor matemático:

```mermaid
flowchart TD
    subgraph Memoria1 ["Memória 1: Evidências Técnicas (Fatos Físicos)"]
        SQL[SQLite: .cache/index.db]
        AST[Hashes · AST · Dependências · Métricas Git · Tensores]
    end

    subgraph Memoria2 ["Memória 2: Conhecimento Cognitivo (Segundo Cérebro)"]
        MD[Diretório: .dna-graph/]
        OV[overview.md — Visão de Produto]
        DOM[domains.md — Bounded Contexts]
        ARC[architecture.md — Padrões e Limites]
        CMP[components.md — Módulos e Responsabilidades]
    end

    subgraph Memoria3 ["Memória 3: Recuperação & Investigação (GraphRAG)"]
        GR[GraphRAG Híbrido: Vector/BM25 + Subgrafos SQLite]
        UI[Investigação no Canvas 3D: Spotlight + Respostas Fundamentadas]
    end

    SQL -->|Alimenta Evidências| MD
    MD -->|Indexado por Chunks| GR
    SQL -->|Fornece Subgrafos e Tensores| GR
    GR -->|Projeta Resposta e Subgrafo| UI
```

---

## 3. Os 4 Pilares da Fase 5

### Pilar 1: Suíte de Agentes Cognitivos por Camada
Cada camada do software possui um agente especializado com responsabilidade bem delimitada e um contrato de saída estrito.

| Camada | Agente | Documento Alvo | O que descobre e documenta | Fontes de Evidência Consumidas |
| :--- | :--- | :--- | :--- | :--- |
| **Camada 1** | `OverviewAgent` | `.dna-graph/overview.md` | O produto, propósito de negócio, problemas que resolve, usuários, integrações externas principais. | `README*`, manifestos de projeto, rotas públicas/externas, visão macro. |
| **Camada 2** | `DomainsAgent` | `.dna-graph/domains.md` | Bounded Contexts, conceitos centrais de negócio, entidades de domínio, regras e invariantes. | Tabelas de banco, models/entidades, DTOs, tensores de dados de persistência, nomes de namespaces/pastas. |
| **Camada 3** | `ArchitectureAgent` | `.dna-graph/architecture.md` | Estilo arquitetural (Clean, MVC, Event-Driven, Hexagonal, Monólito modular), limites de fronteira, fluxos de requisição e gateways. | Topologia de relações (`import`, `handles`), estratos semânticos verticais, pontes inter-regiões, acoplamentos. |
| **Camada 4** | `ComponentsAgent` | `.dna-graph/components.md` | Responsabilidades de cada diretório/pacote principal, contratos públicos, nível de acoplamento e criticidade. | Métricas Git de churn, acoplamento temporal (`comitado_junto`), Blast Radius médio, dependências estruturais. |

#### Contrato de Rastreabilidade e Evidência
Todos os documentos gerados devem carregar obrigatoriamente os marcadores de integridade:
* `[Fato observável]`: Comprovações extraídas do código ou SQLite (ex: `A classe OrderService invoca StripeGateway::charge`).
* `[Documentado]`: Informações declaradas explicitamente em documentações ou comentários existentes no projeto.
* `[Inferência IA]`: Deduções semânticas da IA sobre regras de negócio ou intenções arquiteturais.

---

### Pilar 2: Memória Declarativa `.dna-graph/` (Obsidian-Ready)
A pasta `.dna-graph/` reside na raiz do projeto analisado (ou sob `.cache/projects/{project_id}/dna-graph/` quando em modo somente-leitura), formatada para total compatibilidade com Obsidian, VS Code, Cursor e outros agentes de IA.

#### Padrão de Links Bidirecionais (`[[wiki-links]]`)
* **Links entre conceitos:** `[[domains#Gestão de Faturas]]`, `[[architecture#Gateways de Pagamento]]`.
* **Links para arquivos reais:** `[[app/Services/BillingService.php]]` ou `[[src/engine/tensor.rs]]`.
* **Tags Temáticas:** `#dominio/financeiro`, `#arquitetura/gateway`, `#hotspot/critico`.

Qualquer desenvolvedor pode abrir essa pasta em seu cofre Obsidian e navegar interativamente pela teia de conhecimento técnico do projeto.

---

### Pilar 3: Motor de Invalidação e Atualização Incremental (Diff Cognitivo)
A premissa fundamental de [`ideia.md`](file:///c:/Users/leona/ws-antigravity/dna-graph/ideia.md#L80-L135) é: **uma alteração de código NUNCA deve reconstruir todo o conhecimento do zero.**

```mermaid
flowchart TD
    A[Alteração de Código / Git Commit] --> B[code_parser_service: Detecção de Hashes SHA-256]
    B --> C[Identificar Arquivos Modificados/Adicionados/Removidos]
    C --> D[Reindexar apenas os Arquivos Afetados no SQLite]
    D --> E[Executar BFS Direcionado de Impacto: Blast Radius]
    
    E --> F{Quais Camadas Foram Impactadas?}
    F -->|Mudança em Documentação/README| G[Acorda apenas OverviewAgent]
    F -->|Mudança em Model/Tabela/DTO| H[Acorda DomainsAgent & ComponentsAgent]
    F -->|Mudança em Estrutura/Diretório/Imports Globais| I[Acorda ArchitectureAgent]
    F -->|Mudança pontual em Método interno| J[Nenhum agente de alto nível é acordado; atualiza só AST]

    G --> K[Execução de Diff Cognitivo]
    H --> K
    I --> K

    K --> L[Agente lê Markdown Anterior + Diff de Evidências]
    L --> M[Atualização Cirúrgica de Seções Afetadas no Markdown]
    M --> N[Preservação de 90%+ do Conhecimento Existente]
```

#### Mecânica do Diff Cognitivo
1. O agente recebe:
   * O documento Markdown consolidado anterior.
   * O sumário de evidências antigas vs. novas do subgrafo afetado.
   * O `git diff` dos arquivos impactados.
2. O agente atua em modo **patch cirúrgico**: modifica apenas as seções que perderam validade, preservando decisões e explicações que continuam íntegras.
3. Economia de mais de 80% em consumo de tokens e eliminação de alucinações de regeração total.

---

### Pilar 4: GraphRAG Híbrido & Investigação no Canvas 3D
Conectar a memória interpretada (`.dna-graph/*.md`) com a topologia física visual do Canvas 3D.

#### Fluxo de Pergunta e Resposta (`POST /databases/{id}/query`)
1. **Entrada:** Desenvolvedor faz uma pergunta livre na barra superior (ex: *"Como funciona a validação de pedidos e quais serviços processam o pagamento?"*).
2. **Recuperação Híbrida (GraphRAG):**
   * **Recuperação Textual (BM25 / Embeddings leves):** Encontra os trechos relevantes em `.dna-graph/domains.md`, `architecture.md` e `components.md`.
   * **Recuperação Estrutural (SQLite & Tensor):** Encontra os nós de código (`OrderValidationService`, `PaymentGateway`), tabelas e fluxos de dados citados nos trechos recuperados.
3. **Síntese LLM:** Gera uma resposta fundamentada, citando os arquivos com links clicáveis e explicitando o grau de certeza.
4. **Acoplamento com a Interface 3D:**
   * A API retorna a resposta de texto + o array `highlight_node_ids` e `highlight_flow_entities`.
   * O frontend ativa automaticamente o **Modo Spotlight 3D**:
     * A câmera voa suavemente para enquadrar o subgrafo dos nós participantes.
     * Os nós envolvidos acendem em néon e os dutos tensoriais de fluxo de dados disparam partículas luminosas conectando a cadeia de ponta a ponta.

---

## 4. Roteiro de Implementação em Sprints (Fase 5)

### Sprint 5.1 — Suíte de Agentes Universais (`domains_agent.py`, `architecture_agent.py`, `components_agent.py`)
- [ ] Criar classe base `BaseCognitiveAgent` com injeção agnóstica de evidências do SQLite, parser de markdown e validação de marcadores (`[Fato observável]`, etc.).
- [ ] Implementar `DomainsAgent`: extrai bounded contexts a partir de tabelas, models, DTOs e fluxos tensoriais do banco.
- [ ] Implementar `ArchitectureAgent`: extrai estilos e padrões arquiteturais a partir das relações de import/calls e pontes inter-regionais.
- [ ] Implementar `ComponentsAgent`: extrai responsabilidades, criticidade e hotspots a partir de churn do Git e acoplamento temporal.
- [ ] Endpoint unificado `POST /databases/{id}/cognitive/synthesize` para orquestrar a geração da base `.dna-graph/`.

### Sprint 5.2 — Memória Declarativa `.dna-graph/` e Navegação de Conhecimento
- [ ] Gerar arquivos `.dna-graph/overview.md`, `domains.md`, `architecture.md`, `components.md` estruturados com `[[wiki-links]]`.
- [ ] Criar endpoint `GET /databases/{id}/cognitive/memory` para listar e inspecionar os documentos de memória.
- [ ] Frontend: Criar gaveta/aba de **Memória Cognitiva** no `DetailsPanel.jsx` permitindo ler e navegar os documentos Markdown com realce e links clicáveis que selecionam nós no Canvas 3D.

### Sprint 5.3 — Motor de Invalidação Incremental e Diff Cognitivo
- [ ] Criar serviço `CognitiveChangePropagationService` que mapeia hashes modificados para camadas afetadas via Blast Radius.
- [ ] Implementar prompts de edição cirúrgica (Patch Cognitivo) que recebem o markdown prévio e atualizam seletivamente apenas as seções invalidadas.
- [ ] Conectar o `POST /databases/scan-index` para disparar re-análise seletiva dos agentes apenas quando houver mudanças estruturais nas camadas relevantes.

### Sprint 5.4 — GraphRAG Híbrido & Investigação Inteligente no Canvas 3D
- [ ] Implementar mecanismo de busca e recuperação híbrida em `rag_service.py` (`query_knowledge_base`).
- [ ] Endpoint `POST /databases/{id}/query` recebendo pergunta livre e retornando resposta explicada + IDs de nós e tensores a destacar.
- [ ] Frontend: Integrar a barra de busca do `Header.jsx` para aceitar perguntas em linguagem natural, exibir o modal de resposta do copiloto e disparar o Spotlight 3D no subgrafo recuperado.

---

## 5. Critérios de Aceite e Métricas de Sucesso

1. **Agnosticismo Comprovado:** O pipeline cognitivo deve rodar e gerar documentos de alta fidelidade tanto no projeto PHP/Laravel (`InspecFlow AI`) quanto em projetos Python, TypeScript ou Go sem alterar uma única linha de código nos agentes.
2. **Eficiência Incremental:** Uma alteração pontual em um arquivo deve reexecutar no máximo 1 agente cognitivo e completar o ciclo em menos de 10 segundos, consumindo menos de 20% dos tokens de uma análise fria.
3. **Obsidian-Ready:** Os arquivos gerados em `.dna-graph/` abrem perfeitamente no Obsidian com grafo de links bidirecionais funcional.
4. **Precisão RAG:** Perguntas sobre fluxos do sistema devem recuperar as classes reais e destacar o caminho exato no Canvas 3D a 60 FPS.
