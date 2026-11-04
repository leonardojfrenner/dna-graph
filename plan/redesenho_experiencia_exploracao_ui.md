# Redesenho da Experiência de Exploração — DNA Graph

## 1. Diagnóstico da Interface Atual (Análise Crítica)

A análise da interface atual (evidenciada na captura de tela anotada e na inspeção de `App.jsx`, `Header.jsx`, `Sidebar.jsx`, `DetailsPanel.jsx` e `Tensor3DCanvas.jsx`) revela por que a experiência parece um painel administrativo sobrecarregado em vez de um ambiente vivo de exploração arquitetural:

### 1.1. Espaço Desperdiçado (O Grafo Espremido no Centro)
* **Coluna Esquerda Permanente (`Sidebar.jsx` — 320px fixos)**: Ocupa uma faixa vertical inteira da tela apenas para exibir o input `"Vincular Projeto Real"`, o botão `"Escanear AST & Cérebro"` e um card dizendo `"1 PROJETO • inspecflow_ai"`. Uma vez vinculado o repositório, essa coluna perde 95% da sua utilidade durante a exploração, mas continua consumindo 320px.
* **Coluna Direita Permanente (`DetailsPanel.jsx` — 320px fixos)**: Mesmo quando **nenhum elemento está selecionado** no grafo, o painel lateral permanece aberto exibindo `"VISÃO GERAL DO PROJETO"` com métricas genéricas (`Total de Nós: 31`, `Relacionamentos: 32`) e barras de progresso legadas.
* **Resultado**: Somando `320px` (esquerda) + `320px` (direita) + duas barras superiores + barra inferior, **quase metade da área útil do monitor é ocupada por molduras estáticas**.

### 1.2. Elementos Redundantes e Conflitantes (A Dupla Barra no Topo)
* **Duas Barras de Lentes Empilhadas**:
  1. No `Header.jsx`: `[ Estrutura | Fluxo Dados | Evolução Git | Risco & Blast ]`.
  2. Logo abaixo, flutuando no `Tensor3DCanvas.jsx`: `[ Manchas Cognitivas | Geral | Resiliência | Governança | Opacidade | 🌿 Git | Constelação Git | Acoplamento Oculto | Prismas ]`.
  * **Problema**: O usuário não sabe qual barra manda na cena. Clicar em `"Evolução Git"` no topo ou em `"🌿 Git"` na barra de baixo ou em `"Constelação Git"` parecem ações concorrentes sobre o mesmo tema.
* **Cinco Pontos de Entrada Distintos para o Git**:
  1. Botão `Evolução Git` no Header;
  2. Sub-lente `🌿 Git` nas Manchas Cognitivas;
  3. Toggle `Constelação Git` na barra flutuante;
  4. Toggle `Acoplamento Oculto` na barra flutuante;
  5. Aba `Topologia & Git` + Card `Evolução Git & Hotspots` no painel direito.
* **Três Botões para Centralizar/Resetar a Visão**:
  * Botão `Maximize2` no Header direito;
  * Botão `Visão Geral (31)` na barra inferior esquerda;
  * Botão `Maximize2` na barra inferior direita.
* **Três Botões para Processar/Indexar**:
  * `Escanear AST & Cérebro` na Sidebar;
  * Ícone de refresh no card do projeto na Sidebar;
  * Botão `Reprocessar` no Header direito.

### 1.3. Controles Legados ou Sem Propósito Claro
* **Contadores de Tarefas da v1 (`Progresso Geral 61.3%`, `Concluídos: 19`, `Em andamento: 2`, `Pendentes: 9`, `Bloqueados: 1`) e Dropdown `Todos os Status`**: Herança de quando o projeto era um *GraphRAG Project Planner* para documentos `.md`. Em um repositório de código real, rotular classes e serviços como *"61.3% concluído"* ou filtrar por *"Em andamento"* gera confusão e ocupa o espaço nobre onde a **Mente DNA** deveria brilhar.
* **Toggle `2D | 3D Tensor`**: O modo 2D está deprecado e o nome `"3D Tensor"` expõe a tecnologia interna em vez do benefício.
* **Dropdown `Todos os Níveis (Macro / Micro)`**: Compete com a própria navegação espacial (mergulhar em um componente via duplo-clique e navegar pelo breadcrumb).
* **Botão `Soltar Fixações` Sempre Visível**: Aparece no canto superior esquerdo mesmo quando nenhum nó foi movido manualmente.

### 1.4. Funcionalidades Essenciais Escondidas
* **A Mente DNA (`.dna-graph`) está oculta em 2º plano**: O conhecimento consolidado das regiões, as evidências (`[Fato observável]`, `[Inferência IA]`, `[Desconhecido]`), as relações arquiteturais descobertas pela IA, os ciclos de aprendizado por região e o Diálogo Cognitivo em 1ª pessoa ficam escondidos atrás de uma pequena aba secundária (`Mente .dna-graph`) ou exigem vários cliques.
* **Sincronia Conhecimento vs. Código (Drift Cognitivo)**: Não fica visível de imediato se uma região do código mudou recentemente no Git após a última análise da Mente DNA.

### 1.5. Tradução de Jargões Técnicos para Linguagem Humana de Investigação

| Termo Atual (Interno/Técnico) | Como o Usuário Pensa / Nova Linguagem Proposta |
| :--- | :--- |
| `PROJECT GRAPH - GRAPH RAG PLANNER` | **DNA Graph** |
| `Escanear AST & Cérebro` + `Reprocessar` | **Sincronizar Projeto** (atualiza código, Git e Mente DNA em uma ação clara) |
| `Constelação Git` (nós orbitais separados) | Removido como grafo separado → integrado à lente **Evolução & Git** sobre a própria topologia |
| `Acoplamento Oculto` | **Mudam Juntos** *(Arquivos alterados juntos sem vínculo direto no código)* |
| `Risco & Blast` + `Manchas Cognitivas` | **Saúde & Atenção** *(Onde estão os pontos críticos, instáveis ou pouco compreendidos)* |
| `Mente .dna-graph` | **Mente DNA** *(Conhecimento arquitetural, evidências, hipóteses e lacunas)* |
| `Fluxo Dados (fluxo:DTO)` | **Fluxo de Dados** *(Rastrear o caminho de um dado/objeto pelo sistema)* |

---

## 2. Nova Arquitetura de Experiência e Layout

### Princípio Estrutural: Canvas 100% Tela Cheia + HUD Contextual Flutuante

Eliminamos as duas colunas fixas laterais (`Sidebar` de 320px e `DetailsPanel` fixo de 320px) e fundimos as duas barras superiores em **um único Header compacto e translúcido**. O grafo 3D passa a ocupar **100% da janela (`100vw x 100vh`)**.

```
+--------------------------------------------------------------------------------------------------+
| [🧬 DNA Graph | 📁 inspecflow_ai ▾]     [ 🕸️ Arquitetura | 🧠 Mente DNA | ⏱️ Evolução Git | ⚡ Fluxo ]     [🔍 Buscar... (⌘K)] [🔄] |
+--------------------------------------------------------------------------------------------------+
|                                                                                                  |
|  [🏠 Macro / 📁 Backend / ...]  (Só aparece quando dentro de um escopo)                          |
|  [💡 Sub-filtros discretos da Lente Ativa] (Ex: no modo Git: Frequência | Correções | Mudam Juntos)|
|                                                                                                  |
|                                                                                                  |
|                                                                                                  |
|                                  ESPAÇO 3D INTEGRAL (100% DA TELA)                               |
|                            O Grafo é o protagonista absoluto da cena                             |
|                                                                                                  |
|                                                                                                  |
|                                                                                                  |
|                                                                                                  |
|  [ Regiões: Todas (31) • Backend (18) • Banco (5) • UI (5) • Infra (2) ]          [🎯] [🌐] [ℹ️] |
+--------------------------------------------------------------------------------------------------+
```

Quando o usuário **seleciona um nó/região** ou **abre a Mente DNA**, surge à direita um **Painel Contextual Flutuante (Inspector Drawer)** sobreposto com `backdrop-blur`, sem espremer nem reconstruir o canvas 3D:

```
+-----------------------------------------------------------------+--------------------------------+
| Header Único                                                    | 🧠 Mente DNA / Inspector   [✕] |
+-----------------------------------------------------------------+--------------------------------+
|                                                                 | Contexto: PaymentService.php   |
|                                                                 | [ Conhecimento | Código | Git ]|
|                                                                 |                                |
|                 GRAFO 3D CONTINUA VISÍVEL                       | • O que a Mente DNA sabe       |
|              E PRESERVA POSIÇÃO/ORIENTAÇÃO                      | • Evidências & Hipóteses       |
|                                                                 | • Lacunas / Desconhecidos      |
|                                                                 | • [💬 Conversar com elemento]  |
|                                                                 | • Histórico Git & Mudam Juntos |
+-----------------------------------------------------------------+--------------------------------+
```

---

## 3. Revisão do Header (De 14 Controles para 4 Elementos Essenciais)

Aplicando as 5 perguntas de validação a cada item do header atual:

| Controle Atual | Decisão | Justificativa |
| :--- | :--- | :--- |
| **Sidebar Fixa de Projeto** | **Transformar em Menu Popover no Canto Esquerdo (`📁 inspecflow_ai ▾`)** | Trocar de repositório ou reindexar é uma ação pontual. Um popover elegante no próprio nome do projeto libera 320px horizontais permanentes. |
| **Dupla Barra de Lentes (Header + Barra Flutuante)** | **Unificar em 4 Modos de Investigação no Centro do Header** | Elimina a competição entre as duas barras e traduz tudo para o objetivo do usuário. |
| **Toggle `2D \| 3D Tensor`** | **Remover do Header** | Conforme diretriz do projeto, o espaço 3D é a visualização oficial. |
| **Dropdown `Todos os Status`** | **Remover** | Conceito legado de lista de tarefas; não agrega à análise arquitetural. |
| **Dropdown `Todos os Níveis`** | **Remover do Header** | A navegação macro/micro já acontece naturalmente clicando nas regiões ou mergulhando com duplo-clique. |
| **Botão `Maximize2` (Reset)** | **Manter apenas no dock de câmera inferior direito (`🎯`)** | Evita ter 3 botões de centralizar espalhados pela tela. |
| **Botão `PanelRight`** | **Substituir por abertura contextual + botão `🧠 Mente DNA`** | O painel abre automaticamente ao clicar em qualquer elemento ou ao acionar a Mente DNA. |
| **Busca (`Omnibox`)** | **Manter e Aprimorar (`🔍 Buscar arquivo, símbolo, fluxo ou pergunta...`)** | Permite localizar instantaneamente qualquer arquivo, classe, variável ou commit sem poluir a tela. |

### Os 4 Modos de Investigação no Header Central (Unificados)

Em vez de duas barras com 13 botões técnicos, o centro do Header apresenta **4 modos claros de investigação**:

1. **`🕸️ Arquitetura` (Padrão)**:
   * Foco limpo na estrutura do sistema, regiões semânticas (prismas sutis), componentes, arquivos e suas dependências reais (AST + relações corroboradas).
   * Sem manchas de calor forçadas nem linhas extras competindo pela atenção.
2. **`🧠 Mente DNA` (Protagonismo Cognitivo)**:
   * Ilumina o grau de compreensão do sistema sobre a topologia:
     * **Conhecimento Consolidado vs. Zonas Cegas (Lacunas/Desconhecidos)**;
     * **Relações e Hipóteses inferidas pela IA** (`[Fato]`, `[Inferido]`, `[Hipótese]`);
     * **Alerta de Desatualização (Drift)**: destaca regiões ou arquivos que receberam commits recentes no Git depois da última síntese da Mente DNA;
     * Abre o **Painel da Mente DNA** com o entendimento vivo do projeto e das regiões, permitindo iniciar ciclos de aprendizado ou conversar com áreas desconhecidas.
3. **`⏱️ Evolução & Git` (Investigação Histórica sobre a Própria Topologia)**:
   * **Sem criar um grafo separado de commits flutuando no espaço!** Todo o sinal do Git é projetado diretamente sobre os próprios nós e regiões existentes da arquitetura, com um seletor contextual discreto logo abaixo do header para responder perguntas diretas:
     * **🔥 Atividade & Recência** *(Quais partes concentram alterações e o que mudou recentemente?)*
     * **🛠️ Estabilidade & Correções** *(Onde se concentram commits de bugfix/correção?)*
     * **🔗 Mudam Juntos** *(Quais arquivos costumam ser alterados juntos no Git mesmo sem ligação direta no código?)*
4. **`⚡ Fluxo & Impacto`**:
   * Permite selecionar um objeto/DTO/variável para ver sua trajetória viva pela arquitetura ou clicar em um componente para enxergar seu **Raio de Impacto** (quem depende dele e de quem ele depende).

---

## 4. A Nova Experiência do Git (Contextual, Direta e Sem Grafos Paralelos)

Para atender integralmente à diretriz *"Não criar grafos, nós ou elementos permanentes apenas para representar métricas que podem ser sobrepostas à topologia existente"*:

1. **Remoção da "Constelação Git" (Domo Orbital de Cristais)**:
   * Desativamos e removemos os cristais octaédricos flutuantes no topo da cena e os feixes permanentes que criavam um segundo grafo concorrente.
2. **Sobreposição Inteligente na Própria Topologia**:
   * Quando o usuário ativa o modo **`⏱️ Evolução & Git`**, os próprios componentes e arquivos do grafo respondem visualmente à pergunta escolhida:
     * **Filtro `Atividade Recente`**: Intensidade luminosa e halo suave nos arquivos/regiões que estão aquecendo nos últimos 30 dias, esmaecendo o que está estável/frio.
     * **Filtro `Sinais de Instabilidade (Correções)`**: Destaca em âmbar/rubi os nós com histórico recorrente de commits de correção (`fix_ratio`), mostrando onde o sistema costuma quebrar.
     * **Filtro `Mudam Juntos`**: Desenha linhas tracejadas discretas apenas entre os pares de arquivos que mudam frequentemente juntos nos commits mas não possuem dependência estrutural direta, revelando acoplamentos implícitos sem poluir toda a cena.
     * **Filtro `Conhecimento Desatualizado`**: Destaca componentes cujo código sofreu alterações no Git após a última leitura da Mente DNA.
3. **Investigação de Commits a partir dos Próprios Arquivos e Regiões**:
   * Ao clicar em qualquer arquivo ou região no grafo, a aba **Evolução Git** do Painel Contextual mostra imediatamente:
     * Resumo claro de estabilidade (frequência de mudanças, tendência recente, proporção de correções);
     * Lista de arquivos que **mudam junto** com ele (clicáveis para focar no grafo);
     * **Linha do tempo dos commits reais** que tocaram aquele arquivo/região: ao passar o mouse ou clicar em um commit da lista, o grafo **ilumina no próprio espaço 3D todos os outros arquivos que foram modificados naquele mesmo commit** e permite abrir o `diff` exato sem sair do contexto!

---

## 5. Protagonismo Real para a Mente DNA

A **Mente DNA** deixa de ser uma sub-aba escondida e passa a ser um pilar central da interface:

1. **Acesso de Primeira Classe no Header (`🧠 Mente DNA`)**:
   * Ao entrar no modo **`🧠 Mente DNA`**, o usuário vê imediatamente o estado de conhecimento do software no grafo e no painel contextual:
     * **Cobertura Cognitiva por Região**: Quais regiões já foram investigadas pela Mente DNA, quantos ciclos de aprendizado foram realizados e qual o nível de confiança atual.
     * **Mapa de Lacunas e Desconhecidos**: Onde estão as caixas-pretas (arquivos complexos ainda sem documentação ou com pontos `[Desconhecido]` pendentes).
     * **Sincronia com o Código**: Indica se o conhecimento da região está **Atualizado** com o último commit ou se há **Alterações Recentes no Código** que pedem um novo ciclo de investigação.
2. **Conhecimento Verificável e Evidências em Evidência**:
   * Ao clicar em uma região (ex: *Backend & Regras*, *Persistência & Dados*) ou em um componente/arquivo:
     * O Painel Contextual exibe em destaque o **Resumo Arquitetural da Mente DNA**, separando visualmente:
       * 🟢 **Fatos Observados** (comprovados via AST/código e clicáveis para abrir a linha exata);
       * 🟣 **Inferências & Hipóteses Arquiteturais** (relações deduzidas pela IA com justificativa);
       * amber/rose **Pontos Desconhecidos / Dúvidas Abertas** (com botão direto **`[ 💬 Esclarecer / Investigar com a Mente DNA ]`** que abre o diálogo focado naquele ponto).
3. **Aprendizado Progressivo Visível**:
   * O usuário pode disparar um ciclo de investigação da Mente DNA diretamente sobre a região ou componente que está explorando e ver o novo conhecimento (novos fatos, relações corroboradas e redução de lacunas) se refletir imediatamente no grafo.

---

## 6. O Novo Painel Contextual (Inspector Sob Demanda)

* **Comportamento**:
  * **Recolhido por padrão ao abrir o grafo** (ou ao clicar no fundo vazio / pressionar `Esc`), deixando 100% da tela livre para a topologia 3D.
  * **Abre suavemente à direita** quando o usuário:
    1. Seleciona qualquer nó, componente ou região no grafo;
    2. Clica no modo **`🧠 Mente DNA`** para inspecionar a inteligência global/regional do projeto;
    3. Seleciona um fluxo de dados ou commit na busca.
* **Estrutura Interna Limpa (Orientada ao Elemento Selecionado)**:
  * **Cabeçalho do Elemento**: Nome, tipo (Região / Componente / Arquivo), caminho real e ações rápidas:
    * `[ 🔍 Mergulhar no Escopo ]` (se for diretório/componente)
    * `[ 📄 Ver Código-Fonte ]`
    * `[ 💬 Conversar com a Mente DNA ]`
  * **3 Abas Contextuais Diretas** (sem cards administrativos de tarefas):
    1. **`🧠 Conhecimento DNA`**: O que este elemento faz na arquitetura, papel na região, evidências (`[Fato]`, `[Inferência]`), lacunas em aberto e status de sincronia com o código.
    2. **`🕸️ Relações & Fluxo`**: Quem chama este elemento (*Upstream*), quem ele chama (*Downstream*), entidades/DTOs que passam por ele e botão para visualizar o **Raio de Impacto** no grafo.
    3. **`⏱️ Histórico Git`**: Indicadores claros de mudanças recentes, taxa de correções, arquivos que **mudam junto** com ele e timeline de commits reais (clicar em um commit ilumina no grafo os arquivos alterados juntos e exibe o `diff`).

---

## 7. Barra Inferior Enxuta (Navegação de Regiões & Câmera)

* **Esquerda (Pílulas de Regiões do Projeto)**:
  * Mantém a navegação rápida pelas regiões reais do sistema (`Todas`, `Backend & Regras`, `Persistência & Dados`, `Frontend & UI`, etc.), porém mais compacta e com indicador visual sutil da maturidade cognitiva de cada região.
  * O botão `Soltar Fixações` só aparece se houver algum nó efetivamente fixado manualmente pelo usuário.
* **Direita (Controles Discretos de Câmera 3D)**:
  * Apenas 3 ícones compactos com tooltip:
    * `🎯` Centralizar câmera na visão atual;
    * `🌐` Alternar rotação automática suave;
    * `ℹ️` Popover compacto de legenda visual (adaptado dinamicamente ao modo ativo: Arquitetura, Mente DNA, Evolução Git ou Fluxo).

