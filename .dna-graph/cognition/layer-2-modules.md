# Layer 2: Módulos Conceituais & Organização de Domínios (Memória Cognitiva Multi-Onda)

## 1. Módulos de Domínio Identificados
- **Inspeção**
- **Gestão de Serviços**
- **Multi-Tenant**
- **Permissões**

## 2. Evidências do Código Fonte (Entidades AST Mapeadas por Módulo - Onda 2)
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

## 3. Diretrizes de Negócio & Regras Aplicáveis (Onda 3)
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

## 4. Relações & Dependências Entre Módulos
- **Dependências Internas**: Módulos de Domínio importam componentes do `Módulo Core & Commons`.
- **Comunicação Inter-Módulos**: Invocação de métodos orientados a serviços e modelos compartilhados.
