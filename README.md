# DNA Graph — Explorador Topológico 3D & Mente Cognitiva (ELYS)

**DNA Graph** é um segundo cérebro técnico e explorador espacial tridimensional de software que funciona tanto como **extensão para o VS Code** quanto em modo web.

Diferente de visualizadores de grafos tradicionais baseados em física aleatória, o DNA Graph analisa repositórios reais de forma determinística (AST multi-linguagem + histórico Git + fluxo tensorial de dados) e projeta a arquitetura no espaço 3D segundo um modelo tensorial:

$$\mathcal{T}(r, l, \tau) \;\longrightarrow\; \mathbf{P}(X, Y, Z) \in \mathbb{R}^3$$

* **Eixo X ($r$ — Território):** Distribui módulos por domínios arquiteturais (Frontend, Controllers, Services, Database, Infra).
* **Eixo Y ($l$ — Estrato Hierárquico):** Organiza camadas por nível de abstração (Entrada → Regras → Persistência).
* **Eixo Z ($\tau$ — Tempo & Criticidade):** Projeta profundidade temporal, churn e calor de manutenção extraídos do Git.

### Principais Recursos
* **Aba Arquitetura 3D:** Prismas territoriais aramados, navegação multi-escala (Macro → Meso → Micro/símbolos atômicos) e fluxo de dependências.
* **Aba Git:** Linha do tempo de branches, **Top Hotspots** de manutenção e detecção de **co-commits** (acoplamento temporal oculto).
* **ELYS (Camada Cognitiva):** Cards flutuantes multi-abas para conversar com o projeto em visão global ou focada em um nó — incluindo investigação de lacunas (`/?`) e análise preventiva de falhas (`/fx`).
* **Integração Nativa no VS Code:** Abertura em 1 clique, **Teletransporte Automático (*Follow Mode*)** do editor para o 3D em Split View, ***Jump to Code*** na linha exata, menus de contexto e armazenamento seguro de credenciais via `SecretStorage`.

---

## 🛠️ Estrutura do Repositório

```text
dna-graph/
├── api/                 # Backend Python (FastAPI, AST multi-linguagem, SQLite, Git, ELYS)
├── frontend/            # Interface 3D (React 18, Vite, Three.js / 3d-force-graph, Tailwind)
├── vscode-extension/    # Extensão VS Code (TypeScript, Webview 3D, BackendManager, Follow Mode)
├── docs/                # Documentação técnica consolidada (architecture/, decisions/, guides/)
├── plan/                # Gestão de planos (ideas/, backlog/, active/, completed/)
├── .vscode/launch.json  # Configuração de debug (F5) para rodar a extensão no VS Code
└── AGENTS.md            # Diretrizes para desenvolvimento e agentes de IA
```

---

## 📋 Pré-requisitos

Antes de começar, certifique-se de ter instalado na máquina:

* **Git**
* **Python 3.10+** (recomendado 3.12)
* **Node.js 18+** e **npm**
* **Visual Studio Code 1.85+**

---

## 🚀 Instalação Passo a Passo (Clonando do GitHub)

### 1. Clonar o repositório

```bash
git clone https://github.com/leonardojfrenner/dna-graph.git
cd dna-graph
```

### 2. Instalar as dependências do Backend (Python)

```powershell
cd api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ..
```

> **Linux / macOS:** use `source .venv/bin/activate` no lugar de `.\.venv\Scripts\Activate.ps1`.
> A extensão detecta automaticamente a pasta `.venv` (ou `venv`) dentro de `api/` ou da raiz do projeto.

### 3. Instalar e compilar o Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run build
cd ..
```

### 4. Instalar e compilar a Extensão do VS Code

```powershell
cd vscode-extension
npm install
npm run build
cd ..
```

O comando `npm run build` em `vscode-extension/` sincroniza automaticamente o build do frontend (`frontend/dist` → `vscode-extension/media`) e gera o bundle TypeScript da extensão (`vscode-extension/dist/extension.js`).

---

## 🧩 Como Rodar a Extensão no VS Code (Modo Debug com `F5`)

Este é o fluxo principal para usar e depurar o DNA Graph dentro do VS Code:

### 1. Iniciar o Extension Development Host
1. Abra a pasta raiz **`dna-graph`** no VS Code.
2. Pressione **`F5`** (ou abra a aba **Run and Debug** `Ctrl+Shift+D` → selecione **`Executar Extensão DNA Graph (F5)`**).
3. O VS Code abrirá automaticamente uma **segunda janela** intitulada `[Extension Development Host]` já com a extensão **DNA Graph 3D** ativa.

### 2. Abrir o projeto que você deseja analisar
1. Na janela `[Extension Development Host]`, clique em **`Arquivo → Abrir Pasta...`** e abra **qualquer repositório local** (PHP/Laravel, Python, JS/TS, etc.).
2. Clique no ícone do **DNA Graph 3D** na barra lateral esquerda (*Activity Bar*) — ou no botão **`DNA Graph 3D`** na barra inferior (*Status Bar*).
3. Com **1 clique**, a extensão:
   * Encontra uma porta local livre (`127.0.0.1`);
   * Sobe o motor Python/FastAPI automaticamente apontando para o workspace aberto;
   * Armazena o banco SQLite de índice em um diretório isolado do VS Code (sem criar arquivos dentro do projeto analisado);
   * Abre a aba **`DNA Graph 3D`** pronta para navegação e devolve a lateral para o seu Explorer de arquivos.

### 3. Configurar a Chave API da ELYS (Opcional)
Todo o mapa 3D, prismas e análise Git funcionam **100% offline**. Para ativar o diálogo completo com a **ELYS** (via OpenRouter):
1. Clique no ícone de **engrenagem (`⚙️`)** no canto superior direito da aba do DNA Graph.
2. Clique em **`Chave API (ELYS)`** e cole sua chave do OpenRouter (`sk-or-v1-...`).
3. A chave é salva com segurança no **`SecretStorage`** nativo do VS Code (nunca em arquivos de texto no repositório).

### 4. Fluxo de Uso no Dia a Dia (Split View)
* **Teletransporte Automático (*Follow Mode*):** Deixe o código na coluna esquerda e o DNA Graph 3D na direita. Ao clicar em qualquer arquivo no editor, a câmera 3D voa automaticamente até o nó correspondente. Use o botão **`Seguir`** no topo para ligar/desligar ou alternar entre **`Foco`** (território) e **`Micro`** (mergulhar direto nos símbolos internos).
* **Jump to Code:** Clique em **`Ver Código`** dentro da ELYS ou do painel de detalhes para abrir o arquivo real na linha exata ao lado do grafo.
* **Menu de Contexto:** Clique com o botão direito em qualquer arquivo no editor ou no Explorer para:
  * `DNA Graph: Mostrar este arquivo no 3D`
  * `DNA Graph: Mergulhar neste arquivo (Micro 3D)`
  * `DNA Graph: Perguntar à ELYS sobre este arquivo`

---

## 🐛 Como Funciona o Debug Console e os Logs

Durante a execução com **`F5`**, você tem **3 painéis de diagnóstico** complementares:

| Onde olhar | Atalho / Como abrir | O que mostra |
|---|---|---|
| **Debug Console** *(na janela principal do VS Code)* | `Ctrl+Shift+Y` | Logs do Extension Host (TypeScript), exceções da extensão e avaliação de variáveis em breakpoints colocados em `vscode-extension/src/*.ts`. |
| **Output Channel `DNA Graph`** *(na janela `[Extension Development Host]`)* | Clique em `⚙️ → Ver Logs do Motor` (ou `Ctrl+Shift+U` e escolha `DNA Graph`) | Saída em tempo real do motor backend Python/Uvicorn: porta escolhida, caminho do Python/venv, workspace alvo, storage isolado, rotas HTTP e erros de análise. |
| **Webview Developer Tools** *(na janela `[Extension Development Host]`)* | `Ctrl+Shift+P` → `Developer: Open Webview Developer Tools` | Console do Chromium, aba Network (chamadas HTTP à API local) e inspeção DOM/WebGL do frontend React + Three.js rodando dentro da aba 3D. |

> **Dica de desenvolvimento:** Sempre que alterar código em `frontend/`, rode `npm run build` em `frontend/` e `npm run build` em `vscode-extension/`, depois pressione `Ctrl+R` na janela de teste (ou reinicie com `Ctrl+Shift+F5`). Se alterar apenas TypeScript em `vscode-extension/src/`, basta rodar `npm run compile` (ou manter `npm run watch` aberto).

---

## 📦 Distribuição Autocontida (`.vsix` + Executável Sidecar)

Para distribuir o DNA Graph a qualquer usuário Windows **sem exigir Python, `venv`, Node.js ou clone do repositório**, o projeto empacota a extensão em um arquivo `.vsix` autocontido (`dna-graph-win32-x64-*.vsix`).

### Como o executável funciona por baixo dos panos

1. **Motor Embutido (`dna-graph-engine.exe`):** O backend FastAPI + parser AST + analisador Git + SQLite + perfis de frameworks (`app/profiles/`, `app/config/`) é compilado via **PyInstaller (`--onedir`)** e embutido em `bin/win32-x64/dna-graph-engine/` dentro do `.vsix`.
2. **Inicialização Automática:** Ao abrir o DNA Graph no VS Code, o `BackendManager` detecta automaticamente o executável embutido (usando Python local apenas como fallback em modo de desenvolvimento), escolhe uma porta livre em `127.0.0.1` e aponta o motor para o workspace aberto.
3. **Isolamento & Segurança Local:**
   * O banco SQLite (`index.db`) fica salvo no diretório de storage da própria extensão (`context.storageUri`), **sem criar nenhum arquivo dentro do repositório do usuário**.
   * A cada sessão, a extensão gera um **token efêmero aleatório** (`DNA_GRAPH_SESSION_TOKEN`) validado no header `X-DNA-Graph-Token` — bloqueando chamadas externas não autorizadas (`401`) na porta local.
   * Ao salvar ou remover a chave API da ELYS pela engrenagem `⚙️` (`SecretStorage`), o motor reinicia com a nova credencial em memória e sincroniza automaticamente a nova porta e token com a aba 3D aberta.
   * Ao fechar o VS Code, o processo filho é encerrado de forma limpa (zero processos órfãos).

### Instalar o `.vsix` gerado

```powershell
code --install-extension "vscode-extension\dna-graph-win32-x64-0.3.2.vsix"
```

*(Ou pela interface do VS Code: abra **Extensions** `Ctrl+Shift+X` → clique em `...` → **Install from VSIX...** e selecione o arquivo.)*

### Gerar um novo pacote `.vsix` (Windows x64)

O script [scripts/build-vsix.ps1](scripts/build-vsix.ps1) automatiza todo o pipeline (build do frontend Vite → empacotamento do sidecar com PyInstaller → compilação TypeScript → empacotamento via `@vscode/vsce`):

```powershell
# Pipeline completo (frontend + sidecar Python + extensão + .vsix)
powershell -ExecutionPolicy Bypass -File .\scripts\build-vsix.ps1

# Atalhos úteis durante ajustes rápidos:
powershell -ExecutionPolicy Bypass -File .\scripts\build-vsix.ps1 -SkipFrontend  # pula o Vite build
powershell -ExecutionPolicy Bypass -File .\scripts\build-vsix.ps1 -SkipSidecar   # reutiliza o .exe já compilado
```

---

## 🌐 Executando no Modo Web (Opcional)

Caso prefira rodar a interface direto no navegador fora do VS Code:

1. **Backend (`api/`):**
   ```powershell
   cd api
   .\.venv\Scripts\Activate.ps1
   uvicorn app.main:app --reload --port 8000
   ```
2. **Frontend (`frontend/`):**
   ```powershell
   cd frontend
   npm run dev
   ```
3. Acesse `http://localhost:3000`. Para habilitar a ELYS no modo web, defina a variável de ambiente `OPENROUTER_API_KEY` ou crie um arquivo `api_key.txt` na raiz (ignorado pelo `.gitignore`).

---

## 🧪 Testes e Validação

* **Backend (Pytest):**
  ```powershell
  cd api
  python -m pytest tests/
  ```
* **Frontend (Build de produção Vite):**
  ```powershell
  cd frontend
  npm run build
  ```
* **Extensão VS Code (Typecheck + Build):**
  ```powershell
  cd vscode-extension
  npm run typecheck
  npm run build
  ```
