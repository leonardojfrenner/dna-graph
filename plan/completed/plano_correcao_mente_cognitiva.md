# Plano Mestre: Arquitetura Cognitiva Universal e Agnóstica do DNA Graph
> **Evolução da Mente Cognitiva: Da Heurística Hardcoded à Descoberta Topológica Emergente**  
> *Data: 28 de Outubro de 2026*  
> *Status: Aprovado para Implementação*

---

## 1. Princípio Fundamental: A Regra de Ouro da Amnésia de Domínio

O DNA Graph é uma plataforma universal de engenharia reversa e mapeamento cognitivo de software. Para cumprir essa missão:

> [!IMPORTANT]
> **A Regra de Ouro da Amnésia de Domínio**:
> Nenhuma string, nome de classe, nome de tabela, prefixo de negócio ou conceito específico de um projeto (ex: `InspecFlow`, `Fruit`, `Ship`, `Port`, `BelongsToCompany`, `Damage`) pode existir dentro do código do DNA Graph (`api/app/`).
> 
> Qualquer acoplamento desse tipo é categorizado formalmente como um **bug arquitetural de overfitting**.

### O Papel dos Projetos Reais
O **InspecFlow AI** (e qualquer outro repositório real) atua exclusivamente como **Gabarito de Teste Cego (Ground Truth Benchmark)**:
* O motor cognitivo do DNA Graph deve escanear o projeto **sem nenhum conhecimento prévio**.
* A inteligência é validada se o sistema for capaz de **descobrir por conta própria** a cadeia logística portuária, os fluxos de IA multimodal e o isolamento multi-tenant, baseando-se unicamente em **estrutura matemática de grafo, morfologia de código e inferência lexical**.

---

## 2. A Arquitetura Universal em 3 Camadas

Para garantir generalidade absoluta para qualquer linguagem e stack (Laravel, FastAPI, Spring, Express, Django, Go, etc.), o sistema divide-se em 3 camadas desacopladas:

```
  ┌────────────────────────────────────────────────────────────────────────┐
  │                 ARQUITETURA COGNITIVA UNIVERSAL (3 CAMADAS)            │
  └───────────────────────────────────┬────────────────────────────────────┘
                                      │
         ┌────────────────────────────┼────────────────────────────┐
         │                            │                            │
         ▼                            ▼                            ▼
  ┌───────────────┐            ┌───────────────┐            ┌───────────────┐
  │   CAMADA 1    │            │   CAMADA 2    │            │   CAMADA 3    │
  │ Sensor AST    │            │ Perfis        │            │ Semântica     │
  │ Neutro        │            │ Declarativos  │            │ Emergente     │
  │ (Apenas Fatos)│            │ de Framework  │            │ (Grafo + LLM) │
  └───────────────┘            └───────────────┘            └───────────────┘
```

---

### Camada 1: O Sensor Sintático Neutro (Parser Estrutural Puro)

O parser [`code_parser_service.py`](file:///c:/Users/leona/ws-antigravity/dna-graph/api/app/services/code_parser_service.py) deixa de interpretar significados de negócio e limita-se a extrair **topologia neutra e relações gramaticais puras**:

1. **Símbolos Brutos**: Classes, interfaces, traits/mixins, funções/métodos, propriedades, parâmetros e tipos de dados.
2. **Relações Gramaticais Explícitas**:
   * `inherits`: Classe A estende Classe B.
   * `implements`: Classe A implementa Interface I.
   * `uses_trait`: Classe A consome Trait/Mixin T (registrado genericamente, sem saber o que a trait faz).
   * `imports`: Arquivo X consome Módulo Y (interno ou biblioteca externa).
   * `calls`: Função F invoca Método M.
3. **Morfologia Estrutural (Assinatura do Símbolo)**:
   * Contagem de propriedades públicas/privadas.
   * Presença de construtor e aridade de injeção de dependências.
   * Ausência de instruções imperativas (métodos apenas de acesso vs métodos com lógica).

---

### Camada 2: Perfis Declarativos de Framework (Plugins de Stack)

Nenhuma expressão regular ou convenção de framework (`Route::`, `app.get()`, `@router.get`, `Schema::create`) deve ficar fixa no código Python.

1. **Configuração Declarativa em Arquivos Externos**:
   * Criação do diretório `api/app/profiles/` contendo arquivos JSON/YAML de especificação de sintaxe:
     * `laravel.json`: padrões de rotas, migrações Eloquent, injeção de service container.
     * `fastapi.json`: decorators de rotas, classes Pydantic, dependências `Depends()`.
     * `express.json`: middlewares, chamadas `router.*()`.
     * `django.json`: classes `models.Model`, `urlpatterns`.
2. **Auto-Descoberta Baseada em Manifestos**:
   * Ao iniciar o escaneamento, o DNA Graph inspeciona os manifestos do projeto (`composer.json`, `package.json`, `pyproject.toml`, `Cargo.toml`).
   * Detectando o framework, o parser carrega dinamicamente o perfil correspondente.
   * **Extensibilidade**: Para suportar um novo framework ou linguagem, basta adicionar um arquivo de perfil, sem tocar em uma única linha do código-fonte do DNA Graph.

---

### Camada 3: Inferência Semântica e Topológica Emergente

É nesta camada que o significado do software é **descoberto organicamente**, combinando matemática de grafos, heurística morfológica e raciocínio de LLM.

#### 3.1 Papéis Arquiteturais por Sinais Combinados
Em vez de checar nomes ou sufixos hardcoded, os papéis são atribuídos por evidência matemática:

* **DTO / Value Object (Entidade de Transferência de Dados)**:
  * *Sinal de Forma*: Classe contendo quase que exclusivamente propriedades, construtor de atribuição, sem injeção de serviços e sem chamadas externas.
  * *Sinal de Grafo*: Alto fan-in (muitas classes a utilizam como parâmetro de entrada ou tipo de retorno), mas fan-out próximo de zero (ela não chama nenhuma outra classe).
  * *Nível de Confiança*: Atribuído com score de 0.0 a 1.0.
* **Serviço / Orquestrador de Aplicação**:
  * *Sinal de Forma*: Construtor com múltiplas dependências injetadas (repositórios, adaptadores, clientes).
  * *Sinal de Grafo*: Alto fan-out (chama métodos em múltiplos models e gateways).
* **Padrão Multi-Tenant Emergente**:
  * O sistema não procura por `BelongsToCompany`. Ele analisa o grafo de dados do SQLite e observa:
    - Uma coluna chave estrangeira idêntica (ex: `*_id`) está presente em mais de 50% das tabelas do banco de dados apontando para uma mesma tabela de conta/empresa.
    - Múltiplos models importam e aplicam a mesma trait/mixin comum.
    - *Conclusão Emergente*: O agente cognitivo deduz e documenta: *"Padrão de isolamento Multi-Tenant detectado com abrangência em X% das entidades"*.

#### 3.2 Bounded Contexts por Detecção de Comunidades no Grafo (Community Detection)
Em vez do agrupamento ingênuo por split de prefixo (`re.split` ➔ 51 domínios), a mente utiliza **algoritmos matemáticos de clusterização de grafos**:

1. **Grafo de Coesão Relacional**:
   * Constrói-se um grafo onde os nós são as tabelas, models e DTOs, e as arestas são as relações reais registradas no SQLite (`references`, `relates_to`, `handles`, `calls`).
2. **Modularidade e Agrupamento Não-Supervisionado**:
   * Aplicação de algoritmo de particionamento (como Louvain, Girvan-Newman ou Label Propagation).
   * O algoritmo divide a malha naturalmente em **4 a 7 clusters densamente interconectados**.
   * Não há nenhum nome pré-definido pelo programador; os grupos emergem da própria topologia do código.

#### 3.3 Nomeação Tardia (Late Naming via LLM / TF-IDF)
Após o algoritmo isolar matematicamente a Comunidade 1, Comunidade 2, etc.:
* O sistema extrai os **símbolos centrais de cada cluster** (maior centralidade de grau e eigenvector) e as palavras mais salientes.
* O LLM recebe apenas essa lista de símbolos já agrupados e atua exclusivamente como **batizador**:
  - Exemplo: Recebendo `[Service, ServiceStep, ServiceStepExecution, ServiceStatus]`, o LLM batiza: *"Contexto: Execução e Etapas de Serviços"*.
* **Fallback Determinístico Total**: Se o LLM estiver desconectado, o cluster é nomeado automaticamente pelo termo léxico mais frequente entre os símbolos daquele grupo (sem quebrar a execução).

#### 3.4 Catálogo Declarativo de Capacidades (Extensível)
Em vez de procurar classes específicas de IA ou de arquivos, cria-se um arquivo de dados declarativo (`config/capabilities.json`):
```json
{
  "capacities": {
    "ia_generativa": ["openai", "google/generative-ai", "anthropic", "langchain"],
    "visao_computacional": ["opencv", "ultralytics", "torchvision"],
    "geracao_documentos": ["dompdf", "browsershot", "weasyprint", "reportlab"],
    "pagamentos": ["stripe", "mercadopago", "asaas", "braintree"]
  }
}
```
* Qualquer classe ou arquivo que importe uma dessas bibliotecas recebe automaticamente uma **tag de subsistema**.
* Se um projeto em Python usar `torchvision` ou um em PHP usar `google/generative-ai`, a tag de capacidade é atribuída da mesma forma universal.

#### 3.5 Propósito do Negócio por Saliência Lexical (TF-IDF do Repositório)
Para que a Visão Geral (`overview.md`) descubra o negócio real sem hardcode:
1. Extração de vocabulário de identificadores e do `README.md`.
2. Termos genéricos de programação (`get`, `set`, `id`, `user`, `status`, `request`, `response`, `index`) têm seu peso reduzido.
3. Os termos com maior frequência relativa exclusiva naquele projeto formam a **nuvem de essência do negócio**.
4. O LLM utiliza essa nuvem de essência e os manifestos para sintetizar o propósito do sistema com fidelidade imediata.

---

## 3. Matriz de Transformação: Hardcoded vs Universal

| Aspecto | O que Estava no Plano Anterior (Hardcoded) | Como Fica na Nova Arquitetura Universal |
| :--- | :--- | :--- |
| **DTOs** | Regex buscando `DTOs/` ou classes terminadas em `DTO`. | Inferência morfológica: classe só com propriedades, sem chamadas externas e com alto fan-in. |
| **Multi-Tenancy** | Busca específica pela string `BelongsToCompany`. | Detecção de padrão estrutural: chave estrangeira comum recorrente em >50% das tabelas e trait compartilhada. |
| **Domínios de Negócio** | 6 domínios pré-definidos com nomes de frutas e portos. | Comunidades de grafo não-supervisionadas (Louvain), batizadas tardiamente pelo LLM / TF-IDF. |
| **Subsistemas (IA, PDF)** | Listas com `FruitDetectionService`, `GeminiProvider`. | Catálogo declarativo externo mapeando bibliotecas de terceiros para capacidades funcionais. |
| **Frameworks e Rotas** | Expressões regulares do Laravel dentro das funções Python. | Perfis declarativos externos (`profiles/*.json`) carregados com base nos manifestos. |
| **InspecFlow AI** | Conhecimento inserido no parser. | Gabarito de validação cega: o sistema deve descobrir a verdade do projeto sem nenhuma pista. |

---

## 4. Cronograma de Implementação Passo a Passo

```
Sprint 1: Sensor Neutro & Perfis
  ├── Desacoplar regex do parser para api/app/profiles/laravel.json
  └── Extrair gramática pura: implements, uses_trait, inherits para o SQLite

Sprint 2: Morfologia de Papéis & Catálogo de Capacidades
  ├── Algoritmo de classificação de papéis por forma (fan-in / fan-out / propriedades)
  └── Catálogo externo capabilities.json para tagging de subsistemas

Sprint 3: Comunidades de Grafo & Late Naming em DomainsAgent
  ├── Substituição do prefix split por detecção de comunidades (relations SQLite)
  └── Batismo tardio de clusters via LLM e TF-IDF

Sprint 4: Validação Cega Multi-Projeto (Benchmark)
  ├── Teste cego no InspecFlow AI (verificar convergência de domínios sem hardcode)
  ├── Teste cego no DNA Graph (stack Python/FastAPI)
  └── Garantia de 100% dos 39 testes automatizados passando
```

---

## 5. Critérios de Sucesso e Verificação

1. **Zero Strings de Projeto**: Uma busca por termos específicos do InspecFlow (`Fruit`, `Port`, `Ship`, `BelongsToCompany`, etc.) na pasta `api/app/` deve retornar **exatamente zero resultados**.
2. **Convergência Orgânica de Domínios**: No teste cego sobre o InspecFlow AI, o `domains_agent.py` deve reduzir as 86 tabelas para entre 5 e 8 clusters coesos de forma 100% não-supervisionada.
3. **Descoberta de Capacidades**: O subsistema de IA e o motor de laudos devem ser identificados exclusivamente pela presença de SDKs mapeados no catálogo de capacidades.
4. **Portabilidade Multi-Stack**: O mesmo pipeline executado sobre o repositório `dna-graph` (Python/FastAPI) deve identificar os contextos de `Topologia`, `Git Evolution`, `Indexação AST` e `Memória Cognitiva` sem nenhuma configuração manual.
