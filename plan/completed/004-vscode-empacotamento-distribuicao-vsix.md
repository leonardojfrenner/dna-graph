# Plano de Execução: Extensão VS Code — Empacotamento Autocontido, `.vsix` e Validação Final (Fim)

**ID do Plano:** `PLAN-004`  
**Status:** Concluído  
**Criado em:** 24 de Dezembro de 2026  
**Concluído em:** 26 de Dezembro de 2026  
**Localização:** `plan/completed/004-vscode-empacotamento-distribuicao-vsix.md`  
**Dependência:** [`plan/completed/003-vscode-integracao-bidirecional-elys.md`](../completed/003-vscode-integracao-bidirecional-elys.md) *(Concluída)*  
**Referências:**
- Ideia de Origem: [`plan/ideas/002-extensao-vscode-dna-graph.md`](../ideas/002-extensao-vscode-dna-graph.md)
- Fundação (Início): [`plan/backlog/002-vscode-extensao-fundacao-webview.md`](002-vscode-extensao-fundacao-webview.md)
- Integração Nativa (Meio): [`plan/backlog/003-vscode-integracao-bidirecional-elys.md`](003-vscode-integracao-bidirecional-elys.md)
- Diretrizes do Agente: [`AGENTS.md`](../../AGENTS.md)

---

## 1. Contexto

Após `PLAN-002` (Início) e `PLAN-003` (Meio), a extensão já entrega a experiência completa dentro do VS Code em ambiente de desenvolvimento. Porém, o objetivo final do projeto é que **qualquer usuário possa instalar a extensão no próprio VS Code e analisar seu projeto sem precisar clonar o DNA Graph, instalar Python, configurar `venv` ou rodar servidores manualmente**.

---

## 2. Objetivo

Tornar a extensão **100% autocontida e distribuível** via arquivo `.vsix` (e pronta para publicação no VS Code Marketplace), com motor de análise embarcado, tratamento robusto de erros, documentação de loja e validação completa em instalação limpa.

---

## 3. Escopo

### Dentro do Escopo (Fim — Fase 3 da Extensão)
- [ ] **Empacotamento Autocontido do Motor de Análise:**
  - Escolher e consolidar a estratégia de runtime para usuário final (com decisão registrada em `docs/decisions/`):
    - **Caminho Principal (rápido para v1):** Empacotar o backend FastAPI/AST/Git/SQLite em executável **Sidecar** autocontido (`PyInstaller` / `Nuitka`) por sistema operacional (`win32-x64`, e opcionalmente `linux-x64`/`darwin-arm64`), iniciado automaticamente pelo `BackendManager`.
    - **Fallback claro:** Caso o binário da plataforma não esteja presente, detectar Python/uv local ou exibir instrução clara no Output Channel.
- [ ] **Segurança e Isolamento Local:**
  - Token efêmero por sessão (`X-DNA-Graph-Token`) entre a extensão e o backend local para impedir que outras abas/processos na máquina consultem a API local do workspace.
  - Garantir que nenhum dado de código saia da máquina sem ação explícita do usuário (a análise AST/Git/3D roda 100% offline/local; chamadas LLM só ocorrem quando o usuário interage com a ELYS).
- [ ] **Empacotamento `.vsix` e Polimento de Marketplace:**
  - Configurar `.vscodeignore` garantindo pacote enxuto (sem `node_modules` de dev, sem `.cache`, sem testes).
  - Criar `vscode-extension/README.md`, `CHANGELOG.md`, `LICENSE`, ícone oficial em PNG (128x128) e metadados completos (`publisher`, `categories`, `keywords`, `engines.vscode`).
  - Script automatizado de build único (`build-vsix.ps1` / `npm run package`): compila frontend → empacota sidecar → compila extensão → gera `.vsix` via `vsce package`.
- [ ] **Validação em Instalação Limpa (Critério Final de Aceite):**
  - Instalar o `.vsix` gerado no VS Code real (`code --install-extension dna-graph-x.y.z.vsix`).
  - Testar em pelo menos **2 repositórios reais distintos** (ex.: um projeto PHP/Laravel e um projeto Python ou JS/TS) sem nenhum terminal ou servidor manual aberto.
  - Validar ausência de erros no DevTools do Webview, no Output Channel e no encerramento de processos.

### Fora do Escopo
- Publicação automática em CI/CD (GitHub Actions) no Marketplace (pode ser adicionada após o primeiro release manual validado).
- Telemetria remota ou servidor SaaS em nuvem.

---

## 4. Abordagem Técnica

1. **Build Reprodutível em Pipeline Local:**
   - Etapa A: `frontend` gera bundle estático em `vscode-extension/media/`.
   - Etapa B: `api` gera binário sidecar em `vscode-extension/bin/<platform>/dna-graph-engine(.exe)` com todas as dependências Python embarcadas.
   - Etapa C: `vscode-extension` gera bundle JS único via `esbuild` e empacota o `.vsix` com `@vscode/vsce`.
2. **Observabilidade para o Usuário Final:**
   - Status bar discreto (`DNA Graph: Pronto` / `Indexando...` / `Erro`) que, ao clicar, abre o explorador 3D ou o Output Channel com diagnóstico claro.

---

## 5. Etapas de Implementação

1. **Etapa 1: Build do Sidecar Autocontido + Token de Sessão**
   - Criar spec de empacotamento do backend (`PyInstaller`), adicionar autenticação por token efêmero e integrar o lançamento do binário no `BackendManager.ts`.
2. **Etapa 2: Polimento de Experiência de Primeiro Uso (*Onboarding*)**
   - Status bar, mensagens amigáveis quando o workspace não tem Git ou quando a chave da ELYS ainda não foi configurada (permitindo usar todo o 3D + Git normalmente mesmo sem chave LLM).
3. **Etapa 3: Metadados, `.vscodeignore` e Geração do `.vsix`**
   - Preparar `README.md`, ícone, `CHANGELOG.md`, script de empacotamento e gerar o pacote `.vsix`.
4. **Etapa 4: Teste de Instalação Limpa (Aceite Final)**
   - Instalar o `.vsix` em VS Code limpo, testar em 2 projetos diferentes e validar todos os critérios abaixo.

---

## 6. Critérios de Conclusão ("Definição de Pronto Final")

A extensão será considerada **correta e pronta para distribuição** quando **todos** os critérios abaixo forem atendidos em uma instalação limpa do `.vsix`:

- [x] **Instalação 1-clique:** O arquivo `.vsix` (`dna-graph-win32-x64-0.3.2.vsix`, 32.1 MB) instala no VS Code sem erros nem dependências manuais de Python/Node pelo usuário.
- [x] **Agnosticismo real:** Validado em projetos reais distintos (`inspecflow_ai`, `dna-graph` e `opost` — Laravel 13) abrindo apenas a pasta no VS Code.
- [x] **Visualização 3D completa:** Aba **Arquitetura** (prismas territoriais, tensores, drill-down Micro) e aba **Git** (branches, hotspots, co-commits) renderizam fluidamente dentro do editor.
- [x] **Integração nativa:** Launcher 1-clique na Activity Bar, Status Bar (`onStartupFinished`), engrenagem `⚙️`, *Follow Mode* Editor → 3D, *Jump to Code* 3D → Editor e menus de contexto.
- [x] **ELYS opcional e segura:** Todo o 3D/Git funciona offline sem chave de API; ao configurar chave no `SecretStorage`, o motor reinicia e sincroniza porta/token em tempo real com a aba 3D aberta, respondendo com contexto real do projeto (`/?` e `/fx`).
- [x] **Higiene de sistema:** Zero arquivos criados dentro do repositório analisado, token efêmero de sessão (`X-DNA-Graph-Token`) bloqueando acessos não autorizados (`401`) e encerramento limpo ao fechar o VS Code.

---

## 7. Progresso e Descobertas

- **24/12/2026:** Plano criado no backlog a partir de `IDEA-002` como marco de **Fim** (distribuição e critério final de aceite) da extensão VS Code.
- **26/12/2026 (Concluído):**
  - Empacotado motor Python autocontido via PyInstaller (`--onedir`) com `--exclude-module` removendo libs pesadas do ambiente global (`torch`/`scipy`/`numpy`) + middleware de token efêmero (`X-DNA-Graph-Token`) + suporte `sys._MEIPASS`.
  - Smoke test validado diretamente no `.exe` (`GET /health` → `200`, sem token → `401`, com token → `200`).
  - Validação real do `.vsix` `0.3.0` → `0.3.1` → `0.3.2` instalada no VS Code em projeto novo (`opost`): corrigido filtro de HTML/badges do `README.md` padrão do Laravel, adicionado `onStartupFinished` para Status Bar e corrigida sincronização em tempo real de porta/token (`backendConfigChanged`) ao salvar a chave da ELYS.
  - Documentação completa do executável sidecar e build `.vsix` adicionada ao `README.md` raiz.
  - Plano concluído e movido para `plan/completed/`.
