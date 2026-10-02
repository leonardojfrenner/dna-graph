# Layer 1: Product Understanding & Visão Geral (Memória Cognitiva Multi-Onda)

## 1. Identidade e Propósito
**Ideia Central**: GraphRAG Project Planner - Aplicação full-stack interativa para desmembramento, visualização e acompanhamento de projetos de software a partir de escopos textuais em Markdown utilizando **GraphRAG**, **FastAPI**, **OpenRouter (LLM)** e **React (Cytoscape.js)**.
**Propósito de Negócio**: Aplicação full-stack interativa para desmembramento, visualização e acompanhamento de projetos de software a partir de escopos textuais em Markdown utilizando **GraphRAG**, **FastAPI**, **OpenRouter (LLM)** e **React (Cytoscape.js)**.
**Domínio de Negócio**: Inspeção, Gestão & Auditoria Multi-Tenant, Inspeção, Gestão de Serviços, Multi-Tenant, Permissões

## 2. Visão do Produto & Linguagem de Negócio
- **Ofertas Principais**: Inspeção, Gestão de Serviços, Multi-Tenant, Permissões
- **Público Alvo**: Usuários do sistema e equipe operacional
- **Conceitos do Domínio**: Inspeção, Gestão de Serviços, Multi-Tenant, Permissões

## 3. Entidades de Domínio Mapeadas (AST Codebase Evidence - Onda 2)
- `GitAnalysisService (class)`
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

## 4. Regras Arquiteturais & de Negócio (Cognitive Rules - Onda 3)
- **🚀 Visão Geral**: **Entidades do Projeto**: Projeto, Módulos, Features, Épicos, Requisitos, Etapas e Tarefas;
- **🚀 Visão Geral**: **Relacionamentos e Dependências**: Conexões hierárquicas (`possui`) e dependências técnicas (`depende_de`, `bloqueia`);
- **🚀 Visão Geral**: **Estados de Desenvolvimento**: `Pendente (○)`, `Em andamento (◐)`, `Concluído (✓)`, `Bloqueado (!)`.
- **📋 Pré-requisitos**: **Python 3.10+**
- **📋 Pré-requisitos**: **Node.js 18+** e **npm**
- **⚙️ Configuração das Credenciais e Modelo**: **Definição do Modelo**:
- **⚙️ Configuração das Credenciais e Modelo**: **Chave da API**:
- **🐍 1. Instalação e Execução do Backend (API FastAPI)**: **Windows (PowerShell)**:
- **🐍 1. Instalação e Execução do Backend (API FastAPI)**: **Windows (CMD)**:
- **🐍 1. Instalação e Execução do Backend (API FastAPI)**: **Linux / macOS**:
- **🔄 Como adicionar novas Bases Markdown**: Crie um novo arquivo `.md` dentro do diretório `databases/` (exemplo: `databases/meu-novo-projeto.md`).
- **🔄 Como adicionar novas Bases Markdown**: Escreva o escopo em seções Markdown com cabeçalhos (`#`, `##`) e listas de requisitos.

## 5. Tecnologias, Infraestrutura & Boot
- **Tecnologias**: JavaScript/TypeScript, React, Python, Módulos do Sistema
- **Integrações Externas**: API RESTful
- **Comandos de Boot**: `uvicorn app.main:app --reload`
- **Pontos de Entrada**: `main.py`, `app/main.py`

## 6. Ecossistema Macro (Componentes & Topologia)
### Componentes Mapeados:
- **DNA GRAPH**: Sistema Principal (Core System)

### Conexões Inter-Serviços:
- Requisições HTTP REST API / Comunicação local
