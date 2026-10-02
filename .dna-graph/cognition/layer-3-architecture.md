# Layer 3: Padrões Arquiteturais & Camadas de Código (Memória Cognitiva Multi-Onda)

## 1. Estilo Arquitetural Detectado
- **Padrão**: Arquitetura por camadas mapeada por AST, Git e Agentes Cognitivos.
- **Linguagens & Frameworks**: JavaScript/TypeScript, React, Python, Módulos do Sistema

## 2. Separação de Responsabilidades por Camada
- **Apresentação & API (Controllers / UI)**: Pontos de entrada HTTP e interfaces.
  - Pontos de Entrada: - `main.py`
- `app/main.py`
- **Serviços & Lógica de Negócio (Services / UseCases)**: Orquestração e execução de regras.
- **Modelos & Persistência (Models / Entities)**: Entidades AST e modelos de banco de dados.
  - Entidades Principais: - `GitAnalysisService (class)`
- `CheckoutController (class)`
- `DocumentValidationService (class)`
- `VisionAgent (class)`
- `DriftAnalysisService (class)`
- `AuditorAgent (class)`
- `Layer5Agent (class)`
- `Settings (class)`
- `ComplexityProfile (class)`
- `GraphService (class)`
- `IndexerService (class)`
- `LLMService (class)`
- `MarkdownService (class)`
- `RAGService (class)`
- `ervice:
    @stat (class)`

## 3. Direção das Dependências e Fluxo
`[Apresentação / UI] ──▶ [Serviços / Lógica de Negócio] ──▶ [Modelos / Banco de Dados]`
