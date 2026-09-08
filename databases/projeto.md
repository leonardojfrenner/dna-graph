# Solicitação de Desenvolvimento de Software

Olá,

Somos uma empresa que atualmente utiliza planilhas, mensagens e algumas ferramentas diferentes para organizar nossos projetos e tarefas. Isso tem dificultado o acompanhamento das atividades e, principalmente, a visualização do andamento de cada projeto.

Gostaríamos de contratar uma software house para desenvolver uma aplicação web que centralize esse processo.

O sistema deverá permitir que nossa equipe crie projetos, cadastre os integrantes, distribua tarefas e acompanhe o andamento das atividades.

## 1. Objetivo

O objetivo principal é termos uma plataforma única para gerenciamento dos nossos projetos e atividades.

Precisamos conseguir acompanhar, de forma simples:

* Quais projetos estão em andamento;
* Quem está participando de cada projeto;
* Quais tarefas estão pendentes;
* Quem é responsável por cada tarefa;
* Quais tarefas estão atrasadas;
* O que já foi concluído;
* O progresso geral dos projetos.

A aplicação deverá ser acessível pelo navegador e possuir uma interface simples e intuitiva.

## 2. Usuários

Cada colaborador deverá possuir sua própria conta de acesso.

O usuário deverá conseguir:

* Criar sua conta;
* Fazer login;
* Fazer logout;
* Recuperar a senha;
* Alterar a senha;
* Visualizar seu perfil;
* Atualizar seus dados.

Também precisamos que existam diferentes níveis de acesso dentro de um projeto.

Por exemplo, o responsável pelo projeto deverá ter mais permissões do que um integrante comum.

## 3. Projetos

Precisamos conseguir criar novos projetos.

Ao cadastrar um projeto, gostaríamos de informar:

* Nome;
* Descrição;
* Data de início;
* Data prevista para conclusão;
* Status.

Depois de criado, o projeto deverá possuir uma página própria onde seja possível visualizar suas informações, integrantes e tarefas.

Também precisamos conseguir:

* Editar projetos;
* Arquivar projetos;
* Excluir projetos.

Projetos arquivados não devem aparecer junto aos projetos ativos.

## 4. Equipe do projeto

Um projeto poderá possuir várias pessoas.

O responsável pelo projeto deverá conseguir adicionar outros usuários à equipe.

Também deverá ser possível:

* Remover integrantes;
* Definir funções para cada pessoa;
* Alterar a função de um integrante.

Gostaríamos, inicialmente, de trabalhar com três níveis:

* Responsável;
* Administrador;
* Integrante.

Cada nível deverá possuir permissões diferentes.

Por exemplo, um integrante comum não deverá conseguir excluir um projeto.

## 5. Tarefas

Dentro de cada projeto deverá ser possível cadastrar tarefas.

Uma tarefa deverá possuir pelo menos:

* Título;
* Descrição;
* Responsável;
* Prioridade;
* Prazo;
* Status.

Gostaríamos que as tarefas pudessem passar por diferentes etapas, como:

* Backlog;
* A fazer;
* Em andamento;
* Em revisão;
* Concluído.

Também precisamos definir a prioridade da tarefa:

* Baixa;
* Média;
* Alta;
* Urgente.

O responsável por uma tarefa deverá ser obrigatoriamente alguém que faça parte daquele projeto.

## 6. Visualização das tarefas

Gostaríamos de ter uma visualização que facilite entender o andamento das tarefas.

Uma possibilidade seria apresentar as tarefas separadas por status, permitindo identificar rapidamente o que está parado, em andamento ou concluído.

Também precisamos de uma listagem onde seja possível pesquisar e filtrar tarefas.

Os filtros deverão permitir, por exemplo:

* Status;
* Prioridade;
* Responsável;
* Prazo.

## 7. Detalhes da tarefa

Ao abrir uma tarefa, o usuário deverá conseguir visualizar todas as suas informações.

Também gostaríamos de permitir que os integrantes deixem comentários na tarefa.

Por exemplo, um funcionário pode informar que terminou uma parte da atividade ou solicitar alguma informação de outro integrante.

Cada comentário deverá identificar:

* Quem o escreveu;
* Quando foi realizado.

Um usuário não deverá conseguir alterar ou excluir comentários de outra pessoa.

## 8. Notificações

O sistema deverá possuir um sistema de notificações.

O usuário deverá ser avisado quando algo relevante acontecer, como:

* Uma tarefa ser atribuída a ele;
* Ser adicionado a um projeto;
* Alguém comentar em uma tarefa que ele acompanha;
* Uma tarefa tiver seu status alterado;
* Uma tarefa estiver próxima do prazo.

Gostaríamos que essas notificações fossem visualizadas dentro do próprio sistema.

## 9. Dashboard

Após entrar no sistema, o usuário deverá ter acesso a uma tela inicial com um resumo das informações mais importantes.

Gostaríamos de visualizar informações como:

* Quantidade de projetos ativos;
* Quantidade de tarefas abertas;
* Quantidade de tarefas concluídas;
* Tarefas atrasadas;
* Tarefas próximas do vencimento;
* Distribuição das tarefas por status.

Também gostaríamos de visualizar o progresso dos projetos de maneira gráfica ou visual.

## 10. Perfil do usuário

Cada usuário deverá possuir uma área de perfil.

Nessa área deverá ser possível:

* Visualizar seus dados;
* Alterar nome;
* Alterar e-mail;
* Alterar senha;
* Adicionar ou alterar foto de perfil.

## 11. Acesso e segurança

O sistema deverá possuir controle de acesso.

Um usuário autenticado não deverá conseguir acessar informações de projetos dos quais não participa.

Também precisamos garantir que cada usuário possa executar somente as ações permitidas para seu nível de acesso.

Por exemplo:

* Um integrante não pode excluir projetos;
* Um usuário não pode editar comentários de outra pessoa;
* Um usuário removido de um projeto não deve mais conseguir acessar suas informações.

## 12. API

Gostaríamos que o sistema fosse desenvolvido de forma que o backend disponibilizasse uma API.

A intenção é que futuramente possamos desenvolver aplicativos mobile ou integrar o sistema com outros serviços.

Por isso, gostaríamos que as principais funcionalidades da plataforma estivessem disponíveis através de uma API bem estruturada e documentada.

## 13. Interface

A interface deverá ser responsiva e funcionar adequadamente em:

* Computadores;
* Tablets;
* Celulares.

Gostaríamos de uma interface moderna, mas sem excesso de elementos visuais.

As principais áreas que imaginamos são:

* Login;
* Cadastro;
* Dashboard;
* Projetos;
* Detalhes do projeto;
* Tarefas;
* Detalhes da tarefa;
* Notificações;
* Perfil do usuário.

Estamos abertos a sugestões da software house quanto à organização e experiência de uso.

## 14. Infraestrutura

Esperamos que o projeto possua um ambiente adequado para desenvolvimento e implantação.

Também gostaríamos que o projeto fosse entregue com instruções para instalação e configuração do ambiente.

A solução deverá possuir banco de dados e backend separados da interface, permitindo futuras evoluções.

## 15. Testes

Esperamos que as principais funcionalidades sejam testadas antes da entrega.

Principalmente:

* Cadastro e login;
* Criação e edição de projetos;
* Controle de integrantes;
* Criação e gerenciamento de tarefas;
* Controle de permissões;
* Comentários;
* Notificações;
* Dashboard.

## 16. Entrega esperada

Ao final do projeto, esperamos receber uma aplicação funcional na qual nossa equipe consiga:

1. Criar uma conta;
2. Entrar no sistema;
3. Criar um projeto;
4. Adicionar integrantes;
5. Criar tarefas;
6. Distribuir tarefas entre os integrantes;
7. Acompanhar o andamento;
8. Comentar nas tarefas;
9. Receber notificações;
10. Acompanhar os resultados através do dashboard.

Também esperamos receber:

* O código-fonte do projeto;
* Documentação básica;
* Instruções necessárias para execução;
* Instruções para implantação.

## 17. Observações

Não temos uma definição fechada sobre a arquitetura ou tecnologias que deverão ser utilizadas.

Esperamos que a software house apresente uma proposta técnica adequada aos requisitos apresentados.

Estamos abertos a sugestões de melhorias, desde que sejam discutidas antes da implementação.

O objetivo neste primeiro momento é desenvolver uma primeira versão funcional do sistema que possa posteriormente receber novas funcionalidades.
