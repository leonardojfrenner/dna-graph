---
layer: overview
generated_at: "2026-10-13T18:44:23.501037"
total_files: 64
total_symbols: 215
---

# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
- [Documentado] O **GraphRAG Project Planner** é uma ferramenta full-stack projetada para transformar requisitos de software descritos em arquivos Markdown em grafos de conhecimento interativos.
- [Inferência IA] O sistema resolve a dificuldade de visualização e rastreabilidade em projetos complexos, utilizando LLMs (via OpenRouter) para extrair automaticamente entidades (Épicos, Features, Tarefas) e seus relacionamentos, permitindo o acompanhamento do status de desenvolvimento (Pendente, Em andamento, Concluído, Bloqueado) de forma hierárquica e visual.

## 2. Evidências da Estrutura do Repositório
- [Fato observável] O repositório contém 64 arquivos no total, com uma clara separação entre backend (Python/FastAPI) e frontend (React/Vite/Cytoscape.js).
- [Fato observável] Foram identificados 215 símbolos, incluindo 29 classes de domínio (ex: `Node`, `Edge`, `GraphStats`) e 18 rotas de API que gerenciam o ciclo de vida do grafo e a inspeção de nós.
- [Documentado] O projeto utiliza `Cytoscape.js` para a renderização do grafo no frontend e `Pydantic` para a validação de esquemas no backend.
- [Documentado] A persistência é baseada em arquivos Markdown de entrada (`/databases`) e cache local de grafos estruturados (`/.cache`).

## 3. Principais Módulos e Componentes Identificados
- [Fato observável] **Backend (API)**: Estruturado em `api/app/`, contendo serviços de GraphRAG, esquemas de dados e rotas REST para manipulação de grafos (`/project`, `/link`, `/node-evidence/{node_id}`).
- [Fato observável] **Frontend (UI)**: Composto por componentes React como `NodeInspectionModal`, `ProcessingModal` e `StatusBadge`, focados na interação do usuário com a topologia do projeto.
- [Fato observável] **Engine de Processamento**: O sistema utiliza um fluxo de extração baseado em LLM, configurável via `model.txt` e `api_key.txt`, centralizando a inteligência no serviço de GraphRAG.

## 4. Riscos e Observações Técnicas
- [Inferência IA] **Dependência de LLM**: A qualidade da estrutura do grafo depende diretamente da capacidade do modelo configurado em `model.txt` de interpretar corretamente a hierarquia dos arquivos Markdown.
- [Inferência IA] **Escalabilidade de Cache**: O uso de um diretório `.cache/` para grafos JSON sugere uma estratégia de performance para evitar chamadas repetitivas à API, mas pode gerar inconsistências se os arquivos Markdown originais forem alterados sem a invalidação do cache.
- [Inferência IA] **Segurança**: Embora o `.gitignore` proteja as chaves de API, a aplicação expõe endpoints de manipulação de dados que, em um ambiente de produção, exigiriam camadas adicionais de autenticação e controle de acesso, visto que atualmente o sistema parece focado em uso local ou desenvolvimento.