# 🏢 Estratos Semânticos Adaptativos por Nível de Escopo
## Topologia Espacial 3D & Hierarquia Fractal de Software

> **Status**: Especificação Arquitetural  
> **Data**: 25 de Outubro de 2026  
> **Branch**: `fase04-motor-tensorial`  
> **Origem**: Insight arquitetural do desenvolvedor para a evolução da visualização 3D  

---

## 1. O Princípio da Hierarquia Fractal

A física e a arquitetura clássicas de visualização de grafos cometem com frequência um erro conceitual: **tentar impor uma taxonomia estática e imutável para todos os níveis de zoom de um sistema complexo.**

No DNA Graph, introduzimos com sucesso o conceito de **Estratos Verticais ($Y$)**, organizando os nós em três pavimentos horizontais com pisos de vidro holográfico:
* **Andar Superior ($Y = +110$)**: Entrada & Rotas
* **Andar Médio ($Y = 0$)**: Services & Regras
* **Andar Inferior ($Y = -110$)**: Dados & Persistência

Essa metáfora é perfeita quando observamos a **arquitetura macro do sistema**. No entanto, quando o desenvolvedor executa um *drill-down* (duplo-clique) para entrar em um componente, diretório ou arquivo fonte, os conceitos de "rotas" e "banco de dados" deixam de fazer sentido:
* Dentro de `app/Services/`, **não existem rotas ou tabelas SQL diretas** — existem classes de domínio, orquestradores e helpers.
* Dentro do arquivo `InspectionService.php`, o modelo mental do engenheiro passa a ser: **onde está a declaração da classe? Quais são os métodos? Onde os parâmetros e DTOs estão sendo manipulados?**

### 💡 A Solução: Estratos Semânticos Adaptativos (LOD Fractal)
O software opera como uma **estrutura fractal**: a verticalidade ($Y$) sempre representa **abstração**, mas o significado semântico dos andares **se transmuta dinamicamente de acordo com o escopo atual de navegação**.

```
[Visão Macro: Sistema Todo]
  ├─ Andar 1: Rotas, APIs e Interfaces
  ├─ Andar 2: Services e Regras de Negócio
  └─ Andar 3: Models, Tabelas e Persistência
         │
         │  (Duplo-clique em um diretório: app/Services)
         ▼
[Visão Componente: Diretório / Pacote]
  ├─ Andar 1: Submódulos e Pacotes Filhos
  ├─ Andar 2: Serviços Centrais e Orquestradores
  └─ Andar 3: Contratos, Interfaces e Helpers
         │
         │  (Duplo-clique em um arquivo: InspectionService.php)
         ▼
[Visão Micro: Arquivo de Código / Classe]
  ├─ Andar 1: Classe Principal, Herança e Interfaces
  ├─ Andar 2: Métodos, Funções e Handlers
  └─ Andar 3: Variáveis, DTOs, Parâmetros e Estado
```

---

## 2. A Matriz dos 4 Escopos Fundamentais

O motor de topologia e renderização 3D adota uma matriz formal de 4 escopos de navegação:

| Escopo / Nível de Zoom | ⬆️ Andar 1: Superior ($Y = +110$) | ⚙️ Andar 2: Médio ($Y = 0$) | ⬇️ Andar 3: Inferior ($Y = -110$) |
| :--- | :--- | :--- | :--- |
| **1. Macro (Sistema Global)** | **Entrada & Interfaces**<br>• Rotas de API e Web<br>• Telas e Templates (Views/JSX)<br>• Controllers de borda | **Domínio & Aplicação**<br>• Services e Use Cases<br>• Jobs e Consumers de Fila<br>• Handlers e Middlewares | **Dados & Persistência**<br>• Models e Entidades ORM<br>• Migrações e Schemas<br>• Tabelas do Banco de Dados |
| **2. Componente (Diretório / Pacote)**<br>*(ex: `app/Services/`)* | **Pacotes & Submódulos**<br>• Subdiretórios funcionais<br>• Sub-namespaces de contexto<br>• Módulos acoplados | **Serviços Principais**<br>• Classes centrais de fluxo<br>• Orquestradores e facades<br>• Arquivos de entrada do módulo | **Contratos & Utilitários**<br>• Interfaces abstratas<br>• Traits e Mixins<br>• Helpers e Funções de apoio |
| **3. Micro (Arquivo / Classe)**<br>*(ex: `InspectionService.php`)* | **Identidade & Contratos**<br>• Declaração da Classe/Estrutura<br>• Classes Pai (`extends`)<br>• Interfaces implementadas | **Operações & Ações**<br>• Métodos públicos e privados<br>• Funções utilitárias<br>• Handlers de eventos | **Dados, DTOs & Estado**<br>• Propriedades da classe<br>• Parâmetros de entrada<br>• DTOs e Retornos manipulados |
| **4. Histórico (Subgrafo de Commit)**<br>*(Investigação Git)* | **O Commit (Nave-Mãe)**<br>• Hash, Autor e Data<br>• Mensagem do Commit<br>• Churn Total (+X / -Y) | **Arquivos Impactados**<br>• Controllers alterados<br>• Services modificados<br>• Views e Models tocados | **Micro-Alterações**<br>• Funções específicas alteradas<br>• Linhas de código críticas<br>• Hotspots de acoplamento |

---

## 3. Conexão Profunda com o Tensor de Código $\mathcal{T}[E, D, A, P, C, T]$

No motor tensorial que indexa o banco SQLite (`data_flow_tensor` e `data_entities`), modelamos a coordenada espacial $P$ (*Profundidade / Estrato Semântico*).

### Mapeamento do Tensor por Escopo
Quando o usuário executa consultas tensoriais ou ativa a lente **Fluxo de Dados (`data_flow`)**:

1. **Na Visão Macro**:
   * O dado (ex: `InspectionDTO`) nasce em uma rota (Andar 1), viaja para o controller (Andar 1), passa para o service (Andar 2) e persiste no model (Andar 3).
   * O **Túnel Volumétrico 3D (`TubeGeometry`)** percorre uma trajetória descendente do topo até o solo da caixa regional.

2. **Na Visão Micro (Dentro do Arquivo)**:
   * Ao entrar no arquivo `InspectionService.php`, o nó da classe `InspectionService` repousa no Andar 1 ($Y = +110$).
   * O método `store()` repousa no Andar 2 ($Y = 0$).
   * O parâmetro `$requestData` e a variável `$inspection` repousam no Andar 3 ($Y = -110$).
   * O conduto luminoso 3D mostra a variável entrando como parâmetro no método e descendo até a persistência interna com precisão microscópica!

```mermaid
graph TD
    subgraph Andar_1 ["⬆️ Andar 1 (Y = +110): Identidade & Contrato"]
        ClassNode["class InspectionService"]
        InterfaceNode["implements InspectionContract"]
    end

    subgraph Andar_2 ["⚙️ Andar 2 (Y = 0): Ações & Métodos"]
        MethodStore["method store(params)"]
        MethodValidate["method validateRules()"]
    end

    subgraph Andar_3 ["⬇️ Andar 3 (Y = -110): Variáveis, DTOs & Estado"]
        VarDTO["$inspectionDto (DTO)"]
        VarModel["$record (Model::create)"]
    end

    ClassNode -.->|define| MethodStore
    ClassNode -.->|implementa| InterfaceNode
    MethodStore ===|recebe| VarDTO
    VarDTO ===|persiste| VarModel
```

---

## 4. Cinemática de Transição & Visualização no Canvas 3D

Para garantir uma experiência de navegação espacial contínua e sem quebras visuais:

### 4.1. Animação de Transição de Escopo (Camera Fly-To)
* Ao dar duplo-clique para entrar em um escopo filho (ou clicar no Breadcrumb para voltar):
  1. A câmera 3D executa uma interpolação suave via curva Bézier (800ms) reposicionando o centro focal no novo escopo.
  2. Os pisos de vidro holográficos antigos realizam *fade-out* (250ms).
  3. Os novos pisos com os rótulos do novo nível executam *fade-in* holográfico com a malha blueprint correspondente.
  4. O painel superior de **Fatiamento de Andar** atualiza automaticamente seus botões e etiquetas:
     * *No Macro*: `[ 🏢 Todos | ⬆️ Entrada | ⚙️ Domínio | ⬇️ Dados ]`
     * *No Arquivo*: `[ 🏢 Todos | ⬆️ Classe | ⚙️ Métodos | ⬇️ Variáveis ]`

### 4.2. Rótulos Holográficos Dinâmicos (`createLevelSprite`)
A função geradora de sprites de andar não utiliza mais strings estáticas codificadas no frontend. Ela consome o array `levels` fornecido deterministicamente pelo motor de topologia do backend:
```json
{
  "scope_type": "file",
  "levels": [
    { "level": 0, "label": "Andar 1: Classe & Contratos", "y_offset": 110, "color": "#10b981" },
    { "level": 1, "label": "Andar 2: Métodos & Ações", "y_offset": 0, "color": "#38bdf8" },
    { "level": 2, "label": "Andar 3: Variáveis & DTOs", "y_offset": -110, "color": "#f59e0b" }
  ]
}
```

---

## 5. Implementação no Backend (`topology_engine_service.py`)

No backend FastAPI, a função que calcula caixas delimitadoras e níveis estruturais (`compute_territorial_bounding_boxes` e os resolvers de nós) passa a levar em conta o `scope_level`:

1. **Se `scope_level == 'macro'`**:
   * Usa a classificação clássica de camadas de software (`classify_level` por diretórios `Http`, `Services`, `Models`).
2. **Se `scope_level == 'component'` (diretório)**:
   * Classifica por papel no diretório: subpastas no topo, arquivos no meio, contratos/helpers na base.
3. **Se `scope_level == 'micro'` (arquivo de código)**:
   * Consulta os símbolos sintáticos do SQLite para aquele arquivo:
     * Classes e interfaces: `level = 0` ($Y = +110$).
     * Métodos e funções: `level = 1` ($Y = 0$).
     * Variáveis, propriedades, parâmetros e chamadas ORM do tensor: `level = 2` ($Y = -110$).
4. **Se `scope_level == 'commit'`**:
   * Nó de commit no topo ($Y = +160$), arquivos alterados no meio ($Y = 0$), símbolos e churn detalhado na base ($Y = -110$).

---

## 6. Vantagens Competitivas Deste Modelo

1. **Eliminação do Efeito "Caixa Preta"**:
   Em ferramentas de grafo tradicionais, fazer zoom significa apenas aumentar o tamanho das bolinhas. No DNA Graph, fazer zoom **revela uma nova dimensão física de compreensão do código**.
2. **Zero Poluição Visual**:
   Ao manter sempre três andares horizontais bem definidos em qualquer nível de zoom, o cérebro humano nunca é sobrecarregado com mais de 3 estratos cognitivos simultâneos.
3. **Harmonia com o Motor de Busca Tensorial**:
   Permite que perguntas como *"onde a variável $x$ se transforma no método $y$ da classe $z$?"* tenham resposta geométrica tridimensional imediata: basta fatiar o Andar 3 do arquivo!

---

## 7. Próximos Passos de Execução

1. **Backend**: Ajustar `topology_engine_service.py` para injetar os metadados dinâmicos de `levels` e calcular `node.level` contextualmente para escopos de arquivo (`file:path`) e componente (`comp:path`).
2. **Frontend Canvas 3D**: Ajustar `Tensor3DCanvas.jsx` para alimentar a barra de botões de andares (`[ 🏢 Todos | ⬆️ ... | ⚙️ ... | ⬇️ ... ]`) e os sprites de piso a partir de `graphData.levels` dinâmicos.
3. **Validação**: Testar drill-down em arquivos reais do `inspecflow_ai` observando a transição de andares da arquitetura macro até as variáveis atômicas da classe.
