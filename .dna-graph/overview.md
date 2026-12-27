---
layer: overview
generated_at: "2026-12-26T22:36:13.550198"
total_files: 136
total_symbols: 704
total_routes: 75
---

# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
- [Documentado] **DNA Graph** é um segundo cérebro técnico e explorador espacial tridimensional de software que funciona tanto como **extensão para o VS Code** quanto em modo web.

## 2. Diferenciais & Tecnologias Centrais
- [Fato observável] O projeto implementa capacidades especializadas de: **regras de negócio convencionais e persistência transacional**.

- [Fato observável] Integrações e ecossistema externo detectado: `pathlib.Path`, `typing.Dict`, `typing.Any`, `typing.Optional`, `typing.List`, `react`, `typing.Tuple`, `typing.Set`, `os`, `pytest`.

## 3. Mapa Cognitivo do Sistema
- [[domains|Domínios de Negócio]]: Contextos delimitados, entidades de domínio e persistência relacional.
- [[architecture|Arquitetura de Software]]: Padrões arquiteturais, territórios e fronteiras de camadas.
- [[components|Catálogo de Componentes]]: Módulos estruturais, hotspots de churn e acoplamento temporal.

## 4. Evidências da Estrutura do Repositório
- [Fato observável] Repositório possui 71 arquivos de código, 50 de documentação e 11 de configuração.
- [Fato observável] Territórios Topológicos: Frontend (27 arquivos), Backend (41 arquivos), Database (2 arquivos), Infra (56 arquivos), QA (10 arquivos).
- [Fato observável] Foram extraídas 78 classes, 543 funções, 75 rotas de API, 0 tabelas de banco e 8 componentes de UI.

## 5. Principais Serviços, Contratos e Entidades Identificados
- [Fato observável] **Serviços Centrais (Core Services):** [[api/app/services/architecture_agent.py|ArchitectureAgent]], [[api/app/services/base_cognitive_agent.py|BaseCognitiveAgent]], [[api/app/services/code_parser_service.py|CodeParserService]], [[api/app/services/cognitive_dialogue_service.py|CognitiveDialogueService]], [[api/app/services/cognitive_orchestrator_service.py|CognitiveOrchestratorService]], [[api/app/services/components_agent.py|ComponentsAgent]], [[api/app/services/domains_agent.py|DomainsAgent]], [[api/app/services/framework_profile_service.py|FrameworkProfileService]], [[api/app/services/git_analyzer_service.py|GitAnalyzerService]], [[api/app/services/graph_service.py|GraphService]], [[api/app/services/iterative_cognitive_service.py|IterativeCognitiveService]], [[api/app/services/llm_service.py|LLMService]].
- [Fato observável] **Contratos e Interfaces:** Implementação direta sem interfaces segregadas.
- [Fato observável] **DTOs & Contratos de Dados:** [[api/app/schemas/graph.py|GraphResponse]], [[api/app/schemas/graph.py|StatusUpdateRequest]], [[api/app/schemas/graph.py|NodeDetailResponse]], [[api/app/schemas/graph.py|HealthResponse]], [[api/app/schemas/graph.py|ProjectLinkRequest]], [[api/app/schemas/graph.py|ProjectConfigResponse]], [[api/app/schemas/graph.py|ExpandTopologyRequest]], [[api/app/schemas/graph.py|CollapseTopologyRequest]].
- [Fato observável] **Tabelas de Banco:** Nenhuma identificada.
- [Fato observável] **Rotas de API:** `GET /project`, `POST /link`, `POST /scan-index`, `GET /git-summary`, `GET /hotspots`, `GET /temporal-coupling`, `GET /commits`, `GET /tensor/entities`, `GET /tensor/flow`, `GET /tensor/provenance`.

## 6. Riscos e Observações Técnicas
- [Inferência IA] Recomenda-se manter os testes de integração e o monitoramento das fronteiras entre serviços atualizados.
