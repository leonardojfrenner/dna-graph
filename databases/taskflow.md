# TaskFlow - Sistema de Gerenciamento de Projetos e Tarefas

Plataforma única para centralizar o gerenciamento de projetos, colaboração de equipes e distribuição de tarefas em tempo real.

## 1. Módulo de Autenticação e Segurança
- **Criar Conta**: Permitir cadastro com nome, e-mail e senha.
- **Login / Logout**: Autenticação via JWT com suporte a renovação de sessão.
- **Controle de Acesso (RBAC)**: Níveis de permissão (Responsável, Administrador, Integrante).
- **Recuperação de Senha**: Envio de token via e-mail para redefinição segura.

## 2. Módulo de Projetos
- **Cadastro de Projetos**: Nome, descrição, data de início, previsão de entrega e status inicial.
- **Visão Detalhada de Projeto**: Dashboard individual exibindo métricas, integrantes e progresso.
- **Gestão do Ciclo de Vida**: Editar dados, arquivar projetos finalizados e exclusão restrita a administradores.

## 3. Módulo de Equipes e Permissões
- **Adicionar Integrantes**: Convidar membros cadastrados para a equipe do projeto.
- **Atribuição de Papéis**: Definir e alterar funções (Responsável, Administrador, Integrante).
- **Remoção de Membros**: Revogar acessos mantendo o histórico de atividades.

## 4. Módulo de Tarefas e Kanban
- **Criar Tarefa**: Título, descrição, integrante responsável, prioridade (Baixa, Média, Alta, Urgente) e prazo.
- **Fluxo de Trabalho**: Transição entre Backlog → A Fazer → Em Andamento → Em Revisão → Concluído.
- **Filtros e Busca**: Pesquisa por texto e filtros combinados de status, prioridade e responsável.
- **Comentários**: Discussão em cada tarefa com identificação do autor e timestamp.

## 5. Módulo de Notificações e Dashboard
- **Central de Notificações**: Alertas em tempo real sobre atribuição de tarefas, menções e prazos.
- **Dashboard Executivo**: Gráficos de progresso geral, distribuição de status e alertas de atrasos.

## 6. API REST e Infraestrutura
- **Endpoints REST**: API completa e documentada em OpenAPI / Swagger.
- **Banco de Dados**: Migrations automatizadas e modelagem relacional otimizada.
