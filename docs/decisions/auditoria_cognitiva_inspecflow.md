# Auditoria Cognitiva do DNA Graph: InspecFlow AI
> **Confronto Epistêmico entre a Mente Atual (`.dna-graph/`) e o Código-Fonte Real**  
> *Data do Levantamento: 28 de Outubro de 2026*  
> *Ambiente Analisado: `C:\Users\leona\ws-tria\inspectflow\inspecflow_ai`*

---

## 1. Visão Geral da Auditoria

Esta auditoria tem por objetivo avaliar com precisão cirúrgica o estado atual de aprendizado da mente do **DNA Graph** armazenado em [`.dna-graph/`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/.dna-graph), confrontando-o com o código-fonte real do projeto **InspecFlow AI**.

### Estrutura Encontrada em `.dna-graph/`
Atualmente, o diretório de memória cognitiva do projeto contém apenas a síntese macro inicial (Camadas 1 e 2):
* [`overview.md`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/.dna-graph/overview.md) *(Visão Geral do Sistema)*
* [`domains.md`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/.dna-graph/domains.md) *(Contextos Delimitados e Domínios)*
* [`architecture.md`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/.dna-graph/architecture.md) *(Arquitetura e Padrões de Sistema)*
* [`components.md`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/.dna-graph/components.md) *(Catálogo e Riscos de Componentes)*
* Diretório `regions/`: **Ainda não criado** *(Nenhum ciclo cognitivo iterativo por região topológica foi disparado até o momento)*.

---

## 2. O que o DNA Graph Aprendeu Corretamente (Fatos & Estrutura)

O DNA Graph foi extremamente competente na **extração estática determinística (AST)** e na **análise temporal do Git**. Os seguintes dados foram aprendidos com 100% de precisão factual:

| Dimensão | O que o DNA Graph Aprendeu | Evidência no Código Real | Status |
| :--- | :--- | :--- | :--- |
| **Métricas de Código** | 348 classes, 1.439 funções/métodos, 241 rotas, 86 tabelas, 167 componentes de UI. | Varredura AST confirmada no SQLite `index.db`. | ✅ Fato Confirmado |
| **Territórios 3D** | Divisão em 5 territórios topológicos: Backend (232 arquivos), Frontend (188), Database (145), Infra (32), QA (15). | Estrutura de pastas Laravel (`app/`, `resources/`, `database/`, etc.). | ✅ Fato Confirmado |
| **Hotspots de Manutenção** | `routes/api.php` e `routes/web.php` como **CRITICAL**; `ServiceInspectionController.php` como **HIGH** (+2342 / -752 linhas, 18 commits). | Churn Git e histórico de commits extraídos via git log. | ✅ Fato Confirmado |
| **Acoplamento Temporal** | Forte co-commit entre `sidebar.blade.php`, `web.php` (13 commits) e `ServiceInspectionController.php` (7 commits). | Registros na tabela `git_co_commits`. | ✅ Fato Confirmado |
| **Entidades de Serviço** | Identificou o grupo de models `Service`, `ServiceStep`, `ServiceStepExecution`, `ServiceStepComponent`, `ServiceInvoice`, `ServiceStatus`. | Arquivos em `app/Models/Service*.php`. | ✅ Fato Confirmado |
| **Dependências Externas** | Detectou pacotes como `DomPDF` (`barryvdh/laravel-dompdf`), `Sanctum` (`laravel/sanctum`), `Livewire` (`livewire/livewire`). | `composer.json` e imports nas classes. | ✅ Fato Confirmado |

---

## 3. O que o DNA Graph NÃO Aprendeu (Pontos Cegos Críticos)

Apesar da precisão sintática, o DNA Graph sofreu de **cegueira semântica de alto nível**: ele identificou os arquivos e as tabelas, mas **não compreendeu o propósito do negócio**, reduzindo conceitos complexos a uma taxonomia mecânica e fragmentada.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   A Ilusão da Compreensão Sintática                   │
├────────────────────────────────────────────────────────────────────────┤
│ O DNA Graph enxerga:                                                   │
│   • "51 Domínios independentes baseados nos nomes das tabelas"         │
│   • "Domínio: Varieties", "Domínio: Ships", "Domínio: Users"           │
│   • "Full-Stack Modular genérico"                                      │
├────────────────────────────────────────────────────────────────────────┤
│ O que o Sistema Realmente É:                                           │
│   • Plataforma de Perícia Técnica e Classificação de Qualidade         │
│     Agropecuária de Frutas para Exportação Portuária                   │
│   • Pipeline Multimodal de IA (Visão Computacional + Áudio Pericial)   │
│   • Máquina de Estados de Inspeção com Renderizadores Dinâmicos        │
│   • Multi-tenancy com isolamento de dados por Empresa e Gates REST     │
└────────────────────────────────────────────────────────────────────────┘
```

Abaixo detalhamos os 5 pontos cegos críticos identificados no confronto:

### 🔴 Ponto Cego 1: O Verdadeiro Core Business (Agronegócio & Logística Portuária de Frutas)
* **O que o DNA Graph gerou em `domains.md`**:
  * Criou 51 domínios superficiais. Separou `Varieties`, `Ships`, `Ports`, `Terminals`, `Packages`, `Carriers` como se fossem entidades isoladas de cadastro simples.
* **A Realidade do Código Real**:
  * O InspecFlow AI é um sistema especializado para **auditoria, classificação pericial e inspeção de qualidade de frutas (ex: mangas, uvas) em trânsito para exportação internacional**.
  * Toda a malha de controllers e models gravita em torno do fluxo logístico de exportação:
    * **Entidades Portuárias/Aduaneiras**: [`PortController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/PortController.php), [`ShipController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/ShipController.php), [`NavigationAgencyController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/NavigationAgencyController.php), [`ShippingAgencyController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/ShippingAgencyController.php), [`TerminalController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/TerminalController.php), [`DispatcherController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/DispatcherController.php) *(despachantes aduaneiros)*.
    * **Entidades Comerciais**: [`ExporterController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/ExporterController.php), [`ImporterController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/ImporterController.php).
    * **Entidades Agrícolas & Danos**: [`VarietyController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/VarietyController.php) *(variedades genéticas da fruta)*, [`DamageController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/DamageController.php), [`ProductDamageController`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/ProductDamageController.php) *(defeitos na polpa, casca, manchas fúngicas, calibre inadequado)*.
  * **Conclusão**: O DNA Graph perdeu completamente a semântica de negócio do produto, tratando termos portuários e agrícolas como tabelas genéricas de banco.

---

### 🔴 Ponto Cego 2: O Pipeline Multimodal de Inteligência Artificial & Visão Computacional
* **O que o DNA Graph disse em `architecture.md` e `overview.md`**:
  * Citou apenas os nomes das classes `LlmProviderInterface` e `FruitCountResult` em listas de texto plano, sem descrever nenhuma capacidade funcional de IA.
* **A Realidade do Código Real**:
  * O projeto possui um ecossistema complexo de **Visão Computacional e IA Generativa Multimodal**:
    1. **Contagem Automatizada de Frutas em Paletes/Caixas**:
       * [`FruitCountService.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Services/FruitCountService.php): Recebe imagens em Base64 tiradas pelo inspetor no campo, processa via prompt de engenharia visual no Gemini (`GeminiProvider`) e devolve o DTO estruturado [`FruitCountResult`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/DTOs/FruitCountResult.php) com número exato de frutos, diâmetro médio e nível de confiança.
    2. **Detecção e Classificação de Danos e Patologias**:
       * [`DamageDetectionService.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Services/DamageDetectionService.php) e [`FruitDetectionService.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Services/FruitDetectionService.php): Identificam anomalias na casca (danos mecânicos, antracnose, podridão, manchas). Endpoints dedicados em `POST /fruit-detection/detect` e `POST /ai-damage/detect`.
    3. **Transcrição de Áudio Pericial por Voz**:
       * [`InspectionAIController.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/InspectionAIController.php) (`POST /ai/analyze-inspection-audio`): Inspetores no porto/armazém gravam áudios relatando as condições do contêiner. O sistema consome [`TranscriberInterface`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Contracts/TranscriberInterface.php), transcreve o áudio e extrai dados normalizados via LLM para preencher o laudo automaticamente.
    4. **Gestão e Auditoria de Custos de IA por Chamada**:
       * [`AiCostCalculator.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Services/AiCostCalculator.php) e model [`AiUsageLog.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Models/AiUsageLog.php): Monitoram tokens de entrada/saída e custos em dólares de cada chamada de IA para controle financeiro e cobrança do tenant.
  * **Conclusão**: O subsistema de IA é uma das maiores inovações do InspecFlow AI e passou praticamente desapercebido na visão da mente cognitiva do DNA Graph.

---

### 🔴 Ponto Cego 3: Motor de Workflow de Perícia e Renderizadores de Etapas
* **O que o DNA Graph disse em `components.md`**:
  * Citou apenas as tabelas `service_steps` e `service_steps_executions`.
* **A Realidade do Código Real**:
  * O cerne do sistema é uma **Máquina de Estados de Inspeção Configurável por Tipo de Serviço**:
    * Um serviço possui N etapas ordenadas (`ServiceStep`), cada uma com seu tipo (`StepType`) e componentes de formulário dinâmicos (`ServiceStepComponent`).
    * **Renderização Dinâmica Híbrida**: O sistema suporta renderizadores especializados no backend via [`StepRendererInterface.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Contracts/StepRendererInterface.php) e no navegador via `public/js/step-renderers.js`.
    * **Interface Reativa em Livewire 3**: [`InspectionForm.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Livewire/Inspections/InspectionForm.php) com a trait `HandlesPhotos.php` gerencia upload contínuo de fotos periciais com compressão antes do salvamento.
  * **Conclusão**: O DNA Graph não capturou a relação entre o fluxo de etapas, os renderizadores dinâmicos e a execução da perícia.

---

### 🔴 Ponto Cego 4: Multi-Tenancy e Governança de Permissões
* **O que o DNA Graph disse**:
  * Disse apenas que o README menciona "múltiplas empresas (multi-tenant)" e que existe a tabela `users`.
* **A Realidade do Código Real**:
  * O InspecFlow AI implementa uma arquitetura robusta de isolamento corporativo:
    1. **Isolamento Automático de Dados**:
       * A trait [`BelongsToCompany.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Traits/BelongsToCompany.php) aplica global scopes no Eloquent (`scopeForCompany`), impedindo vazamento de dados entre empresas periciais concorrentes que usem a plataforma.
    2. **Validação e Integridade Fiscal**:
       * A trait [`ValidatesCpfCnpjUniquePerCompany.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Traits/ValidatesCpfCnpjUniquePerCompany.php) garante unicidade documental restrita ao tenant.
    3. **Provisionamento de Novo Tenant**:
       * [`CompanySetupService.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Services/CompanySetupService.php) instancia toda a árvore inicial de dados cadastrais, unidades de medida e perfis de dano no momento em que uma nova empresa se cadastra.
    4. **Sistema Unificado de Permissões Web + API**:
       * [`HasPermissions.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Traits/HasPermissions.php) com cache em memória de permissões (`hasPermissionTo($action, $model)`).
       * [`ApiPermission.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Middleware/ApiPermission.php): Middleware inteligente que analisa dinamicamente a rota da API REST (ex: `api/products/123`), deduz o Model (`Product`) e o verbo (`update`), e valida a permissão sem necessidade de configuração manual em cada rota.
  * **Conclusão**: Essa arquitetura de segurança unificada é um ponto alto do projeto que não foi documentado pelo DNA Graph.

---

### 🔴 Ponto Cego 5: Geração de Laudos Oficiais e Integração WhatsApp
* **O que o DNA Graph disse**:
  * Nada sobre geração de documentos ou agentes de mensagem.
* **A Realidade do Código Real**:
  * **Emissão de Laudos Periciais em PDF**:
    * [`ReportRendererService.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Services/ReportRendererService.php) e [`ReportDataExtractorService.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Services/ReportDataExtractorService.php): Construtores de relatórios com seções modulares (`ReportSection`, `ReportTemplate`), mesclando fotos periciais, contagem de frutas e detecção de danos em PDFs oficiais formatados para exportadores internacionais (`Barryvdh\DomPDF\Facade\Pdf` e `spatie/browsershot`).
  * **Faturamento Pericial**:
    * [`ExecutionValueService.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Services/ExecutionValueService.php) e [`ServiceInvoice.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Models/ServiceInvoice.php): Cálculo automático de honorários com base na tabela de preços do serviço e etapas concluídas.
  * **Agente Conversacional WhatsApp**:
    * [`WhatsAppAgentController.php`](file:///C:/Users/leona/ws-tria/inspectflow/inspecflow_ai/app/Http/Controllers/Api/WhatsAppAgentController.php) e tabela `user_whatsapp_numbers`: Permite acionar inspeções, receber alertas de laudos e comunicar com inspetores no campo.

---

## 4. Matriz Comparativa: Mentalidade do DNA Graph vs Realidade do Projeto

| Eixo Analisado | Como o DNA Graph Interpretou | Como o InspecFlow AI Realmente Opera | Nível de Lacuna |
| :--- | :--- | :--- | :--- |
| **Domínio Central** | "Gestão genérica de serviços com 51 domínios tabelares". | Perícia e classificação de qualidade de frutas para exportação portuária. | 🔴 Crítica |
| **Inteligência Artificial** | Apenas nomes de DTOs e classes interfaces listadas. | Pipeline de visão computacional (contagem/danos) e análise de voz/áudio pericial. | 🔴 Crítica |
| **Workflow de Inspeção** | Apenas tabelas relacionais de steps. | Máquina de estados dinâmica com renderizadores híbridos (PHP + JS) e Livewire. | 🟠 Alta |
| **Multi-Tenancy** | Apenas cópia de menção do README. | Isolamento estrito por `BelongsToCompany`, auto-provisionamento e integridade fiscal. | 🟠 Alta |
| **Segurança & Permissões** | Listou tabela `users` e `password_reset_tokens`. | Middleware dinâmico Web/API com dedução automática de Model e Gates do Laravel. | 🟡 Média |
| **Saída Pericial** | Não mencionada. | Motor de laudos em PDF oficial com DomPDF/Browsershot e faturamento por etapa. | 🟡 Média |

---

## 5. Roteiro de Alimentação dos Ciclos Cognitivos Iterativos

Para que o DNA Graph alcance maturidade cognitiva real sobre o **InspecFlow AI**, as investigações por região devem ser direcionadas para solucionar essas lacunas identificadas, divididas nas 4 principais regiões topológicas:

### 1. Região `backend/ai` (Inteligência Artificial & Visão)
* **Objetivo da Rodada 1**: Mapear o fluxo da imagem desde o endpoint `api/fruit-detection/detect` até o `FruitCountService`, investigando como o prompt é estruturado e como o DTO `FruitCountResult` é preenchido.
* **Objetivo da Rodada 2**: Investigar o pipeline de áudio pericial em `InspectionAIController::analyzeAudio` e o cálculo de custos em `AiCostCalculator`.

### 2. Região `comp:app/Services/Inspection` & `comp:app/Models` (Core de Inspeção)
* **Objetivo da Rodada 1**: Esclarecer o ciclo de vida de um `Service`: como avança de status (`pending` -> `in_progress` -> `completed`), como as etapas (`ServiceStep`) são acionadas e como `ServiceStepExecution` persiste os resultados.
* **Objetivo da Rodada 2**: Compreender a extração e compilação de dados do laudo pericial em `ReportRendererService` e `ReportDataExtractorService`.

### 3. Região `backend/security_tenant` (Multi-Tenancy & Permissões)
* **Objetivo da Rodada 1**: Investigar a ação da trait `BelongsToCompany` e como `CompanySetupService` inicializa a árvore de dependências de um novo tenant.
* **Objetivo da Rodada 2**: Documentar a mecânica do middleware `ApiPermission.php` e a relação entre `Role`, `Permission` e `HasPermissions.php`.

### 4. Região `backend/logistics` (Cadeia Portuária & Exportação)
* **Objetivo da Rodada 1**: Consolidar os controllers `PortController`, `ShipController`, `TerminalController` e `DispatcherController` no contexto delimitado de Logística de Exportação e Despacho Aduaneiro.

---

> [!NOTE]
> Este documento será atualizado continuamente conforme os **Ciclos Cognitivos Iterativos** forem executados e consolidarem seus achados em `.dna-graph/regions/*.md`.
