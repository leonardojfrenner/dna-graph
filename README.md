# GraphRAG Project Planner

Aplicação full-stack interativa para desmembramento, visualização e acompanhamento de projetos de software a partir de escopos textuais em Markdown utilizando **GraphRAG**, **FastAPI**, **OpenRouter (LLM)** e **React (Cytoscape.js)**.

---

## 🚀 Visão Geral

O **GraphRAG Project Planner** lê documentos `.md` contendo requisitos de software e utiliza Inteligência Artificial / LLMs para extrair um grafo de conhecimento contendo:
* **Entidades do Projeto**: Projeto, Módulos, Features, Épicos, Requisitos, Etapas e Tarefas;
* **Relacionamentos e Dependências**: Conexões hierárquicas (`possui`) e dependências técnicas (`depende_de`, `bloqueia`);
* **Estados de Desenvolvimento**: `Pendente (○)`, `Em andamento (◐)`, `Concluído (✓)`, `Bloqueado (!)`.

A aplicação permite navegar do nível macro (visão geral do projeto) ao nível micro (tarefas individuais) em um grafo visual interativo e atualizar o status de desenvolvimento em tempo real com persistência local em cache.

---

## 🛠️ Arquitetura do Projeto

```text
dna-graph/
│
├── api/                      # Backend Python + FastAPI
│   ├── app/
│   │   ├── main.py           # Aplicação FastAPI e rotas CORS
│   │   ├── api/routes/       # Endpoints REST (health, databases, nodes)
│   │   ├── core/config.py    # Leitura de credenciais e modelo
│   │   ├── schemas/graph.py  # Modelos Pydantic (Nodes, Edges, Stats)
│   │   └── services/         # GraphRAG Engine (LLM, Markdown, Graph, Cache)
│   ├── requirements.txt      # Dependências da API
│   └── venv/                 # Ambiente virtual Python
│
├── frontend/                 # Frontend React + Vite + Tailwind CSS + Cytoscape.js
│   ├── src/
│   │   ├── components/       # Componentes visuais (Sidebar, Header, GraphCanvas, DetailsPanel)
│   │   ├── services/api.js   # Cliente HTTP Axios
│   │   ├── App.jsx
│   │   └── index.css
│   └── package.json
│
├── databases/                # Bases de conhecimento (.md)
│   ├── taskflow.md
│   ├── ecommerce.md
│   ├── sistema-financeiro.md
│   └── app-delivery.md
│
├── .cache/                   # Cache local dos grafos estruturados JSON
├── model.txt                 # Definição do modelo OpenRouter (ex: google/gemini-3.1-flash-lite)
├── api_key.txt               # Chave de API do OpenRouter
├── .gitignore
└── README.md
```

---

## 📋 Pré-requisitos

* **Python 3.10+**
* **Node.js 18+** e **npm**

---

## ⚙️ Configuração das Credenciais e Modelo

1. **Definição do Modelo**:
   Edite o arquivo `model.txt` na raiz do projeto com o modelo desejado da OpenRouter:
   ```text
   google/gemini-3.1-flash-lite
   ```

2. **Chave da API**:
   Insira sua chave OpenRouter no arquivo `api_key.txt` (ou `api-key.txt`):
   ```text
   sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```
   > ⚠️ **Nota de Segurança**: Os arquivos `api_key.txt` e `api-key.txt` estão incluídos no `.gitignore` e não devem ser commitados.

---

## 🐍 1. Instalação e Execução do Backend (API FastAPI)

Navegue até a pasta `api`:

```bash
cd api
```

### Criar o ambiente virtual `venv`:

```bash
python -m venv venv
```

### Ativar o ambiente virtual:

* **Windows (PowerShell)**:
  ```powershell
  .\venv\Scripts\Activate.ps1
  ```
* **Windows (CMD)**:
  ```cmd
  venv\Scripts\activate.bat
  ```
* **Linux / macOS**:
  ```bash
  source venv/bin/activate
  ```

### Instalar as dependências:

```bash
pip install -r requirements.txt
```

### Iniciar o servidor FastAPI:

```bash
uvicorn app.main:app --reload --port 8000
```

A API estará rodando em: `http://localhost:8000` (Documentação em `http://localhost:8000/docs`).

---

## 💻 2. Instalação e Execução do Frontend (React + Vite)

Em um novo terminal, navegue até a pasta `frontend`:

```bash
cd frontend
```

### Instalar as dependências Node.js:

```bash
npm install
```

### Iniciar o servidor de desenvolvimento:

```bash
npm run dev
```

O frontend estará disponível em: `http://localhost:3000` (ou `http://localhost:5173`).

---

## 🔄 Como adicionar novas Bases Markdown

Para adicionar um novo projeto à aplicação:

1. Crie um novo arquivo `.md` dentro do diretório `databases/` (exemplo: `databases/meu-novo-projeto.md`).
2. Escreva o escopo em seções Markdown com cabeçalhos (`#`, `##`) e listas de requisitos.
3. Abra a aplicação no navegador e a nova base aparecerá instantaneamente no **Sidebar**!
4. Clique na base para processar e gerar o grafo de conhecimento via GraphRAG.

---

## 📡 Endpoints da API REST

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/health` | Verificação de status da API e configuração do LLM |
| `GET` | `/databases` | Lista todas as bases `.md` disponíveis e métricas |
| `GET` | `/databases/{id}` | Metadados de uma base específica |
| `POST` | `/databases/{id}/process` | Executa o GraphRAG LLM e atualiza o cache |
| `GET` | `/databases/{id}/graph` | Retorna o grafo estruturado em JSON |
| `GET` | `/databases/{id}/nodes/{node_id}` | Detalhes de um nó e suas dependências |
| `GET` | `/databases/{id}/nodes/{node_id}/dependencies` | Subgrafo de dependências e bloqueios |
| `PUT` | `/databases/{id}/nodes/{node_id}/status` | Atualiza o status (`pending`, `in_progress`, `completed`, `blocked`) |
