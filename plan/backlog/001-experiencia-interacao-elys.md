# Nova experiência de interação e investigação — DNA Graph

**ID do Plano:** `PLAN-001`  
**Status:** Backlog / Pausado  
**Localização:** `plan/backlog/001-experiencia-interacao-elys.md`  
**Referências:**
- Arquitetura de Documentação: [`docs/architecture/documentation-architecture.md`](../../docs/architecture/documentation-architecture.md)
- Diretrizes do Agente: [`AGENTS.md`](../../AGENTS.md)

---

## 1. Visão geral

Quero introduzir uma nova forma de interagir com o conhecimento do projeto dentro do DNA Graph.

Atualmente, a exploração acontece principalmente pela interface gráfica, pelos grafos, pelos painéis de detalhes e pelas relações identificadas pelo motor. Quero adicionar uma camada de interação inteligente que permita consultar o conhecimento arquitetural de maneira contextual, sem precisar navegar pelos painéis existentes.

Além disso, quero oferecer um espaço de investigação visual livre, no qual o próprio desenvolvedor possa selecionar elementos de diferentes partes da arquitetura e colocá-los juntos para investigar possíveis relações, dependências e acoplamentos que ainda não foram identificados pelo sistema.

Essa funcionalidade possui dois pilares:

1. **Assistente de inteligência contextual:** uma interface de interação rápida com o conhecimento do DNA Graph.
2. **Prisma de investigação:** um espaço visual temporário para reunir grafos e investigar relações entre eles.

---

# 2. Interação rápida com a inteligência do projeto

## 2.1. Atalho global

Quero implementar um atalho global de teclado:

`Ctrl + K`

Ao pressioná-lo, deve abrir um card flutuante de interação diretamente sobre a interface atual.

**Importante: não quero um modal e nem um novo painel lateral.**

Quero um card de interação, com uma experiência semelhante à abertura de uma ferramenta de comando ou assistente contextual em editores modernos.

Características esperadas:

- Aparecer sobre a interface atual, sem substituir a tela.
- Não ocupar toda a área disponível.
- Ter hierarquia visual clara e pouca informação simultânea.
- Possuir campo de interação com a inteligência do projeto.
- Manter o contexto da tela e da seleção atual.
- Poder ser fechado sem perder o estado da visualização.
- Ter uma experiência de conversa objetiva, sem transformar a interface em um chatbot convencional.

O card deve funcionar como uma camada independente da navegação principal.

## 2.2. Comportamento contextual

O conteúdo apresentado deve depender do estado atual da exploração.

### Cenário A — Nenhum grafo selecionado

Quando o usuário pressionar `Ctrl + K` sem nenhum grafo selecionado, a inteligência deve assumir o contexto global do projeto.

Ela deve apresentar uma síntese útil do que conhece sobre o projeto, priorizando informações como:

- Visão geral e propósito do sistema.
- Principais domínios e responsabilidades.
- Como os principais componentes se comunicam.
- Fluxos arquiteturais importantes.
- Dependências e acoplamentos relevantes.
- Pontos de atenção identificados.
- Problemas conhecidos ou riscos arquiteturais.

Não quero que ela despeje todo o conhecimento armazenado.

O objetivo é apresentar uma visão inteligente e condensada, como se estivéssemos conversando com alguém que conhece profundamente a arquitetura do projeto.

A informação deve ser selecionada conforme sua relevância, e não simplesmente pela quantidade de dados disponíveis.

### Cenário B — Um grafo selecionado

Quando existir um grafo selecionado, o mesmo atalho deve abrir a mesma interface, mas agora com contexto específico daquele elemento.

A inteligência deve compreender o elemento selecionado e apresentar informações relacionadas a ele:

- Qual é sua responsabilidade dentro do sistema.
- Qual problema resolve.
- Como funciona internamente.
- Quais componentes dependem dele.
- De quais componentes ele depende.
- Quais fluxos passam por ele.
- Quais relações arquiteturais são relevantes.
- Quais alterações recentes podem ter afetado seu comportamento.

A intenção é permitir que o desenvolvedor investigue qualquer ponto da arquitetura sem precisar abrir o painel de detalhes e navegar por várias abas.

O contexto deve acompanhar o elemento selecionado. Se o usuário selecionar outro grafo e abrir novamente a interação, a inteligência deve responder considerando a nova seleção.

## 2.3. Análise preventiva de problemas

Além de explicar o código, quero que essa inteligência seja capaz de investigar possíveis problemas no elemento selecionado.

Não estou falando apenas de erros de sintaxe, erros de compilação ou problemas que ferramentas tradicionais de análise estática já identificam.

Quero identificar possíveis problemas de comportamento e inconsistências arquiteturais que podem passar despercebidos individualmente, mas provocar falhas em outras partes do sistema.

Exemplos:

- Uma alteração em uma função que quebra silenciosamente outro fluxo.
- Um componente que espera um formato de dado diferente daquele que outro componente fornece.
- Uma mudança em uma estrutura que afeta consumidores indiretos.
- Uma regra de negócio implementada de maneira inconsistente em diferentes pontos.
- Uma dependência que cria um acoplamento problemático.
- Uma função que continua funcionando isoladamente, mas compromete o comportamento de um fluxo maior.
- Uma alteração que pode invalidar alguma premissa arquitetural documentada.

A inteligência deve utilizar o conhecimento disponível no DNA Graph, considerando AST, relações, chamadas, dependências, histórico Git, documentação arquitetural e demais evidências disponíveis.

**Quero que ela pense sobre as consequências daquele elemento dentro do sistema, e não apenas sobre o código que está visualizando.**

### Apresentação dos resultados

A análise deve ser organizada por relevância, evitando uma lista extensa de possibilidades genéricas.

Cada possível problema deve apresentar:

- O que pode estar errado.
- Por que isso representa um risco.
- Qual parte do sistema pode ser afetada.
- Quais evidências sustentam a hipótese.
- Nível de confiança da análise.
- Sugestão de investigação ou correção.

É importante diferenciar problemas comprovados de hipóteses levantadas pela inteligência. Não quero que ela apresente especulações como erros confirmados.

---

# 3. Prisma de investigação — espaço visual temporário

Quero criar uma nova funcionalidade de investigação visual, utilizando o conceito de prisma já existente no DNA Graph.

A ideia é oferecer uma área de trabalho na qual o desenvolvedor possa reunir manualmente diferentes grafos para investigar relações entre eles.

A experiência deve lembrar ferramentas de edição visual que permitem criar uma área de seleção ou agrupamento e arrastar elementos para dentro dela.

## 3.1. Criação do prisma

O usuário poderá criar um prisma de investigação diretamente na interface.

Esse prisma será uma área visual independente, na qual poderá adicionar grafos de diferentes níveis da arquitetura.

Não deve ser necessário criar um novo módulo, alterar a estrutura do projeto ou modificar os grafos existentes.

O prisma funciona exclusivamente como um ambiente de investigação manual.

## 3.2. Adicionar grafos de diferentes camadas

O usuário poderá adicionar elementos de diferentes níveis da arquitetura:

- Grafos da camada macro.
- Grafos internos de um domínio.
- Arquivos.
- Classes.
- Funções.
- Outros elementos representados pelo DNA Graph.

A seleção deve ser intuitiva, permitindo que o desenvolvedor encontre um elemento na visualização principal e o adicione ao prisma de investigação.

Também deve ser possível adicionar elementos de diferentes domínios e camadas, mesmo que estejam distantes na visualização original.

## 3.3. Investigação de relações não identificadas

Este é o principal objetivo desse recurso.

Quero conseguir reunir manualmente elementos que aparentemente não possuem relação direta e pedir para a inteligência investigar se existe alguma conexão entre eles.

Por exemplo:

Imagine que eu adicione ao mesmo prisma:

- Um controller.
- Uma função de um serviço.
- Uma tabela do banco de dados.
- Uma classe de outro domínio.

O motor de relações pode não ter identificado uma conexão explícita entre todos esses elementos.

Entretanto, a inteligência poderá investigar se existe alguma relação indireta, dependência comportamental, compartilhamento de dados, regra de negócio ou acoplamento oculto.

A análise deve procurar:

- Dependências diretas e indiretas.
- Caminhos de comunicação entre os elementos.
- Compartilhamento de dados ou estruturas.
- Relações por meio de componentes intermediários.
- Dependências implícitas.
- Acoplamentos não documentados.
- Possíveis impactos de alterações entre os elementos.
- Relações que o motor atual ainda não consegue representar.

O objetivo é permitir que o desenvolvedor formule suas próprias hipóteses e utilize a inteligência do DNA Graph para investigá-las.

**Não quero que a investigação fique limitada às relações que já existem no grafo. Ela deve conseguir buscar evidências no código, no AST, no histórico Git e no conhecimento arquitetural para descobrir possíveis conexões novas.**

## 3.4. Persistência e isolamento

O prisma de investigação deve ser completamente temporário.

Não quero persistência de dados nessa funcionalidade.

- Não deve criar nós permanentes no banco de dados.
- Não deve alterar as relações existentes.
- Não deve modificar a arquitetura indexada.
- Não deve criar documentação automaticamente.
- Não deve interferir no motor de indexação.
- Não deve modificar o estado original dos grafos.

Os elementos adicionados são apenas referências aos grafos existentes.

O usuário pode adicionar, remover, reorganizar e investigar livremente.

Ao encerrar ou descartar a investigação, o ambiente temporário deve desaparecer sem deixar alterações no projeto.

A intenção é oferecer liberdade para experimentar hipóteses sem comprometer o conhecimento persistente do DNA Graph.

---

# 4. Diretrizes de experiência e interface (UX/UI)

Essa funcionalidade precisa parecer parte natural do DNA Graph, não uma ferramenta externa adicionada posteriormente.

Algumas diretrizes importantes:

- Não transformar a inteligência em um chatbot tradicional.
- Evitar excesso de informações na abertura inicial.
- Priorizar respostas contextuais e progressivas.
- Manter a interface principal visível durante a interação.
- Evitar painéis permanentes que ocupem espaço desnecessário.
- Diferenciar visualmente informações conhecidas, evidências e hipóteses.
- Permitir aprofundamento progressivo conforme a investigação.
- Manter consistência visual com os prismas e demais elementos do DNA Graph.

Quero uma experiência na qual a inteligência apareça quando necessária, compreenda onde o desenvolvedor está trabalhando e ajude a investigar sem interromper o fluxo de exploração.

---

# 5. Diretriz arquitetural

Antes de implementar, analisar a arquitetura atual do DNA Graph e identificar como essa funcionalidade deve se integrar aos serviços existentes.

É importante separar responsabilidades:

1. **Contextualização:** identificar o contexto global ou o elemento selecionado.
2. **Recuperação de conhecimento:** recuperar apenas as informações relevantes para a consulta.
3. **Análise de impacto e riscos:** investigar possíveis consequências e inconsistências.
4. **Investigação de relações:** analisar os elementos reunidos no prisma temporário.
5. **Apresentação:** organizar as respostas de maneira objetiva e contextual.

Não quero duplicar funcionalidades que já existem no motor atual.

A inteligência deve aproveitar os dados e serviços disponíveis, solicitando análises adicionais apenas quando necessário.

O prisma de investigação também deve permanecer isolado do grafo persistente, funcionando como uma camada de composição e análise temporária.

---

# 6. Objetivo final

Quero que o DNA Graph evolua para além de uma ferramenta de visualização arquitetural.

O desenvolvedor deve conseguir:

- Consultar o conhecimento global do projeto com um único atalho.
- Entender profundamente qualquer elemento selecionado.
- Investigar possíveis erros que não são evidentes no código isolado.
- Identificar consequências de alterações em outras partes do sistema.
- Criar investigações próprias reunindo elementos de diferentes camadas.
- Descobrir relações ocultas que o motor ainda não identificou.
- Explorar hipóteses sem modificar ou poluir o conhecimento persistente.

**A proposta é fazer com que o DNA Graph não apenas mostre como o software está conectado, mas também ajude o desenvolvedor a compreender, questionar e descobrir como essas conexões realmente se comportam.**