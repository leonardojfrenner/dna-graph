# Dna Graph — Representação Cognitiva (DNA Graph)

## 1. Ideia Central & Propósito do Sistema
GraphRAG Project Planner - Aplicação full-stack interativa para desmembramento, visualização e acompanhamento de projetos de software a partir de escopos textuais em Markdown utilizando **GraphRAG**, **FastAPI**, **OpenRouter (LLM)** e **React (Cytoscape.js)**.

**Propósito**: Aplicação full-stack interativa para desmembramento, visualização e acompanhamento de projetos de software a partir de escopos textuais em Markdown utilizando **GraphRAG**, **FastAPI**, **OpenRouter (LLM)** e **React (Cytoscape.js)**.  
**Domínio**: Inspeção, Gestão & Auditoria Multi-Tenant, Inspeção, Gestão de Serviços, Multi-Tenant, Permissões

## 2. Visão Geral da Arquitetura & Boot
- **Arquitetura**: Arquitetura modular orientada a agentes com separação visual em 4 camadas de conhecimento.
- **Comando de Inicialização (Boot)**:
- `uvicorn app.main:app --reload`
- **Pontos de Entrada (Entry Points)**:
- `main.py`
- `app/main.py`

## 3. Módulos Conceituais
- **Inspeção**
- **Gestão de Serviços**
- **Multi-Tenant**
- **Permissões**

## 4. Entidades de Domínio Mapeadas (AST Codebase Evidence)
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

## 5. Regras de Negócio & Arquitetura (Cognitive Rules)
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

## 6. Fontes de Entrada & Tecnologias
- JavaScript/TypeScript
- React
- Python
- Módulos do Sistema

## 7. Entregáveis, Integrações & Saídas
- API RESTful
