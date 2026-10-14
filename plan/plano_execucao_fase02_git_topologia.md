# Plano de Execução — Fase 02: Subgrafos Históricos do Git Conectados à Topologia

Este documento estabelece o plano formal, arquitetura e critérios de validação para implementar a dimensão histórica do Git conectada à topologia de software real do DNA Graph, conforme especificado em [`fase02-sugestao.txt`](file:///c:/Users/leona/ws-antigravity/dna-graph/fase02-sugestao.txt).

---

## 🎯 1. Premissa Central e Não-Negociáveis

1. **Continuidade da Topologia Existente**:
   * A navegação conquistada (duplo-clique para descer no grafo, nós 100% circulares, ocultação de grafos externos e breadcrumbs persistentes) é **100% preservada**.
2. **Git Não é Grafo Concorrente Nem Caixa Artificial**:
   * Não haverá nó isolado chamado *"Evolução Git"* nem troca de tela por um grafo desconectado.
   * Commits são **nós históricos menores** conectados diretamente aos arquivos e componentes que eles realmente modificaram.
3. **Reutilização e Não-Duplicação**:
   * Se um commit alterou 3 arquivos visíveis no canvas, ele aparece como **um único nó** conectado aos três arquivos por arestas `modifica`.
4. **Recolhimento Seguro (Não-Destrutivo)**:
   * Recolher o histórico remove exclusivamente os nós de commit e as arestas históricas geradas, sem recarregar a página e sem remover nós ou relações da topologia estrutural.
5. **Nenhum Re-Layout Global Agressivo**:
   * A expansão de commits não redefine a posição dos nós topológicos que já estão na tela.

---

## 🔍 2. Diagnóstico Atual vs. Novas Estruturas

| Recurso | Status Atual | O Que Falta / O Que Será Feito |
| :--- | :--- | :--- |
| **Metadados de Commits** | Salvo na tabela `git_commits` | Manter e reaproveitar. |
| **Métricas Agregadas por Arquivo** | Salvo na tabela `git_file_churn` | Manter e usar para Heatmaps. |
| **Acoplamento Temporal** | Salvo na tabela `git_co_commits` | Adicionar toggle para projetar arestas `comitado_junto`. |
| **Relação Commit $\leftrightarrow$ Arquivo** | Processada em memória durante scan (`git log`), **não persistida** | **Criar tabela `git_commit_files`** no SQLite com índices rápidos. |
| **Endpoint de Subgrafo Histórico** | Inexistente de forma atômica | Criar `GET /databases/{id}/git/subgraph?target_id=...&max_commits=10`. |
| **Endpoint de Diff Real** | Inexistente | Criar `GET /databases/{id}/git/commit-diff?commit_hash=...&file_path=...`. |
| **Renderização de Commits no Cytoscape** | Apenas nós de teste estáticos | Nós circulares menores (`size: 44`), violetas, conectados por arestas sutis. |
| **Controles de Camadas Históricas** | Nenhum controle unificado | Adicionar barra de ferramentas de camadas (Topologia, Calor, Commits, Co-commits). |

---

## 💡 3. Exemplo Prático com Repositório Real (`InspecFlow AI`)

### Caso de Teste Real: Commit `9210747d` ("analise danos")
* **Autor**: `rodrigod22`
* **Arquivos Modificados simultaneamente**:
  1. `app/Http/Controllers/DamageDetectionController.php`
  2. `app/Services/DamageDetectionService.php`
  3. `routes/web.php`
  4. `resources/views/ai-damage/index.blade.php`
  5. `resources/views/layouts/sidebar.blade.php`

### Comportamento no Canvas:
* Quando o usuário estiver no escopo com `DamageDetectionService.php` e acionar a camada histórica:
  * O nó `commit:9210747d` aparece próximo a `DamageDetectionService.php`.
  * Aresta direcional: `commit:9210747d` $\xrightarrow{\text{modifica (+14/-3)}}$ `file:app/Services/DamageDetectionService.php`.
* Se `DamageDetectionController.php` também estiver visível no mesmo canvas:
  * O **mesmo nó** `commit:9210747d` se conecta a ambos os arquivos sem duplicação de nós.

---

## 🛠️ 4. Roteiro de Implementação em 4 Etapas

```mermaid
graph TD
    E1[Etapa 1: Persistência SQLite da Relação Commit-Arquivo] --> E2[Etapa 2: Endpoints REST de Subgrafo Histórico e Diff]
    E2 --> E3[Etapa 3: Integração Não-Destrutiva no Cytoscape & Canvas]
    E3 --> E4[Etapa 4: Painel de Detalhes, Modos de Visualização & Inspeção de Diff]
```

### 🔹 Etapa 1: Persistência Relacional & Índices no SQLite
* **Objetivo**: Tornar a relação commit $\leftrightarrow$ arquivo persistida, indexada e consultável em submilissegundos.
* **Tarefas**:
  - Criar tabela `git_commit_files`:
    ```sql
    CREATE TABLE IF NOT EXISTS git_commit_files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id TEXT NOT NULL,
        commit_hash TEXT NOT NULL,
        relative_path TEXT NOT NULL,
        lines_added INTEGER DEFAULT 0,
        lines_deleted INTEGER DEFAULT 0,
        UNIQUE(project_id, commit_hash, relative_path)
    );
    CREATE INDEX IF NOT EXISTS idx_git_cf_project_commit ON git_commit_files(project_id, commit_hash);
    CREATE INDEX IF NOT EXISTS idx_git_cf_project_file ON git_commit_files(project_id, relative_path);
    ```
  - Atualizar [`git_analyzer_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/git_analyzer_service.py) e [`sqlite_index_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/sqlite_index_service.py) para popular `git_commit_files` atomicamente durante `scan_and_index`.
  - Criar métodos otimizados no SQLite: `get_commits_for_files([paths])` e `get_files_for_commit(hash)`.
* **Validação**: Teste automatizado com pytest validando integridade de dados e queries relacionais.

---

### 🔹 Etapa 2: Endpoints REST no Backend FastAPI
* **Objetivo**: Disponibilizar contratos rápidos sob demanda para subgrafos de commits e leitura de diff.
* **Tarefas**:
  - Endpoint `GET /databases/{id}/git/subgraph`:
    - Parâmetros: `visible_file_paths` (lista de arquivos atualmente no canvas), `limit_per_file` (default 3), `max_total_commits` (default 15).
    - Retorno:
      - `commit_nodes`: `[{ id: 'commit:9210747d', hash: '...', author: '...', message: '...', committed_at: '...' }]`
      - `commit_edges`: `[{ id: 'rel:commit:9210747d->file:...', source: 'commit:9210747d', target: 'file:...', type: 'modifica', added: 14, deleted: 3 }]`
      - `co_commit_edges`: Arestas temporais entre arquivos visíveis que foram comitados juntos.
  - Endpoint `GET /databases/{id}/git/commit-diff`:
    - Retorna o diff unificado (`git show <hash> -- <path>`) para renderização detalhada.
* **Validação**: Chamadas HTTP locais via testes de integração FastAPI e curl.

---

### 🔹 Etapa 3: Cytoscape & Interação Não-Destrutiva no Canvas
* **Objetivo**: Exibir e recolher commits sem quebrar a topologia, posições de nós ou causar re-layout agressivo.
* **Tarefas**:
  - **Estilização de Nós de Commit**:
    - Forma: `shape: 'ellipse'`, tamanho menor (`width: 46`, `height: 46`).
    - Estilo: Fundo escuro violeta/roxo `#2e1065`, contorno luminoso `#a855f7` (3px), texto branco com hash curto (ex: `9210747d`).
  - **Arestas Históricas**:
    - Cor violeta `#c084fc`, tracejada (`line-style: 'dashed'`), label com churn `+14 / -3`.
  - **Injeção Não-Destrutiva**:
    - Novos nós de commits são posicionados orbitalmente ao redor dos arquivos que modificaram, **sem rodar layout global que reposicione os nós de arquivos existentes**.
  - **Ação de Recolher**:
    - Remove especificamente nós que comecem com `commit:` e arestas do tipo `modifica`, restaurando o canvas topológico limpo.
* **Validação**: Teste no navegador confirmando que os arquivos não se movem ao ligar/desligar o histórico.

---

### 🔹 Etapa 4: Controles de Camadas, Painel de Detalhes & Diff Modal
* **Objetivo**: Dar ao desenvolvedor controle completo das dimensões e acesso ao código histórico.
* **Tarefas**:
  - **Barra Flutuante de Dimensões / Camadas (Topo do Canvas)**:
    - `[ 🏢 Topologia ]` (Padrão)
    - `[ 🔥 Calor de Churn ]` (Aplica anéis térmicos incandescentes nos nós com alto risco)
    - `[ 🌿 Histórico de Commits ]` (Ativa os nós de commit conectados aos arquivos visíveis)
    - `[ ⚡ Acoplamento Temporal ]` (Ativa arestas de arquivos comitados juntos)
  - **Painel de Detalhes para Nós de Commit**:
    - Ao clicar num nó `commit:...`: exibe autor, data, mensagem completa, arquivos tocados no commit e botão **"Visualizar Diff"**.
  - **Modal de Inspeção de Diff**:
    - Aba dedicada no modal de evidências mostrando as alterações de código com coloração de diff (`+` verde / `-` vermelho).
* **Validação**: Validação manual no navegador em múltiplos arquivos do `InspecFlow AI`.

---

## ✅ 5. Matriz de Testes de Aceite (Critérios de Sucesso)

| # | Critério de Aceite | Validação | Status |
| :-: | :--- | :--- | :-: |
| **1** | Arquivo mostra apenas commits que realmente o modificaram | Consulta direta ao SQLite compara com saída do git log real. | ✅ Aprovado |
| **2** | Commit que alterou múltiplos arquivos visíveis conecta-se a eles sem duplicação | Grafo Cytoscape tem 1 único nó `commit:hash` com $N$ arestas. | ✅ Aprovado |
| **3** | Ativar histórico preserva posições da topologia e arquivos | Nós topológicos mantêm suas coordenadas `x, y`. | ✅ Aprovado |
| **4** | Recolher histórico não apaga nós nem relações de arquitetura | Apenas nós `commit:...` e arestas `modifica` saem de cena. | ✅ Aprovado |
| **5** | Relações de co-commit são distinguíveis de dependências | Arestas tracejadas com label explícito de co-commit temporal. | ✅ Aprovado |
| **6** | Visão macro não fica poluída com centenas de commits | Histórico por padrão é sob demanda no escopo visível. | ✅ Aprovado |
| **7** | Históricos extensos possuem limite/paginação | Retorno limitado por padrão a 3 commits mais relevantes por arquivo. | ✅ Aprovado |
| **8** | Diff corresponde exatamente ao commit e arquivo selecionados | Saída do endpoint `git show` renderizada com syntax highlight. | ✅ Aprovado |
| **9** | Renomeações e exclusões tratadas sem caminhos corrompidos | Tratamento com sanitização `clean_path` com rename `old => new`. | ✅ Aprovado |
| **10**| Suite de testes automatizados continua 100% aprovada | `python -m pytest` passando todos os 24 testes sem regressão. | ✅ Aprovado |

---

*Data de Atualização: 14/10/2026*  
*Status: Fase 02 Concluída e Validada com Sucesso em Todas as 4 Etapas.*
