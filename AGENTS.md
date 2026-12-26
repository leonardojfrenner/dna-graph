# Instruções Gerais para Agentes de IA — Projeto DNA Graph

**Projeto:** DNA Graph — Explorador Topológico 3D, Motor Tensorial de Dados e Mente Cognitiva (ELYS)  
**Repositório / Workspace:** `c:\Users\leona\ws-antigravity\dna-graph`  
**Branch Atual:** `fase04-motor-tensorial`  
**Documentação & Governança:** `docs/` e `plan/`  
**Referências Principais:**
- Arquitetura de Documentação: [`docs/architecture/documentation-architecture.md`](docs/architecture/documentation-architecture.md)
- Estratégia Mestra: [`docs/architecture/estrategia_mestra_dna_graph.md`](docs/architecture/estrategia_mestra_dna_graph.md)
- Topologia Espacial 3D & Tensores: [`docs/architecture/topologia_espacial_3d_tensores.md`](docs/architecture/topologia_espacial_3d_tensores.md)
- Histórico Consolidado das Fases Anteriores: [`docs/decisions/historico-evolucao-fases.md`](docs/decisions/historico-evolucao-fases.md)
- Próxima Trilha no Backlog (Extensão VS Code): [`plan/backlog/002-vscode-extensao-fundacao-webview.md`](plan/backlog/002-vscode-extensao-fundacao-webview.md) → [`003`](plan/backlog/003-vscode-integracao-bidirecional-elys.md) → [`004`](plan/backlog/004-vscode-empacotamento-distribuicao-vsix.md)

---

## 1. Contexto e Objetivo do Projeto

O **DNA Graph** é um segundo cérebro técnico e explorador espacial tridimensional de software. Ele analisa repositórios reais de forma determinística (AST multi-linguagem + evolução histórica Git + fluxo tensorial de dados) e projeta a arquitetura em espaço 3D governado por tensores $\mathcal{T}(r, l, \tau) \mapsto (X, Y, Z)$, integrado a uma camada cognitiva interativa (**ELYS**) para investigação contextual, detecção de lacunas (`/?`) e análise preventiva de riscos (`/fx`).

---

## 2. Tecnologias e Estrutura do Repositório

### Backend (`/api`)
- **Stack:** Python 3.10+, FastAPI, Pydantic v2, Uvicorn, SQLite (`.cache/index.db`).
- **LLM Engine:** OpenRouter API (`google/gemini-3.1-flash-lite` e fallbacks determinísticos).
- **Serviços Chave:**
  - `code_parser_service.py`: Indexação AST multi-linguagem (Python, PHP, JS/TS, SQL, Templates) e extração tensorial.
  - `sqlite_index_service.py`: Persistência atômica por `project_id`, relações resolvidas, memória espacial e churn Git.
  - `git_analyzer_service.py`: Evolução temporal, hotspots, co-commits e diffs.
  - `topology_engine_service.py`: Topologia real, prismas territoriais, níveis arquiteturais, escopos Macro/Meso/Micro e Blast Radius.
  - `cognitive_dialogue_service.py`: Inteligência contextual da **ELYS** (global e por nó, `/fx`, `/?`).

### Frontend (`/frontend`)
- **Stack:** React 18, Vite, Three.js / `react-force-graph-3d` (`Tensor3DCanvas.jsx`), Axios, Tailwind CSS, Lucide Icons.
- **Componentes Chave:**
  - `Tensor3DCanvas.jsx`: Visualizador tridimensional principal (prismas, tensores, lentes espectrais, constelação Git).
  - `ElysFloatingCard.jsx`: Cards flutuantes multi-abas, móveis e minimizáveis para diálogo com a ELYS.
  - `DetailsPanel.jsx`, `Header.jsx`, `Sidebar.jsx`, `NodeInspectionModal.jsx`.

---

## 3. Regras e Restrições Arquiteturais Invioláveis

1. **Foco Exclusivo no Espaço 3D (Descontinuação do 2D):**
   - Todo o trabalho visual, semiótico, de manchas térmicas e de diálogo cognitivo foca **100% no visualizador tridimensional** (`Tensor3DCanvas.jsx`).
   - O visualizador 2D legado (`GraphCanvas.jsx` / Cytoscape) está deprecado, não receberá novas features e será futuramente removido.
2. **Controle de Versão Estritamente Local:**
   - **NÃO realizar `git push`** para o GitHub/remoto sem autorização explícita do usuário. Todas as alterações e commits devem permanecer estritamente locais.
3. **Incrementalismo e Compatibilidade:**
   - Fazer alterações por partes, validadas passo a passo.
   - Garantir que alterações no backend reflitam com precisão nos schemas Pydantic (`api/app/schemas/`) e nos serviços frontend (`frontend/src/services/api.js`).
4. **Agnosticismo de Projeto:**
   - O DNA Graph nunca deve depender de regras hardcoded para um único repositório. Toda classificação territorial, extração AST e síntese cognitiva deve funcionar de forma genérica para qualquer projeto vinculado via `TARGET_PROJECT_PATH`.
5. **Respeito ao Ciclo de Documentação:**
   - Seguir o fluxo definido em [`docs/architecture/documentation-architecture.md`](docs/architecture/documentation-architecture.md): `ideas → backlog → active → completed`.
   - Não transformar este `AGENTS.md` em log histórico de commits ou fases; registrar o progresso no respectivo plano em `plan/active/` e conhecimento consolidado em `docs/`.

---

## 4. Orientações para Testes e Validação

- **Backend (Pytest):**
  ```powershell
  pytest api/tests/
  ```
- **Frontend (Build de Validação Vite):**
  ```powershell
  cd frontend
  npm run build
  ```
- Sempre validar testes automatizados e/ou build após modificar contratos de API, serviços de topologia/diálogo ou componentes React.
