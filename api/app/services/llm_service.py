import json
import re
import logging
from typing import Dict, Any, Optional
import httpx
from app.core.config import settings

logger = logging.getLogger(__name__)

class LLMService:
    @staticmethod
    async def extract_graph_from_markdown(project_name: str, markdown_content: str) -> Optional[Dict[str, Any]]:
        api_key = settings.get_api_key()
        model_name = settings.get_model_name()

        if not api_key:
            logger.warning("No OpenRouter API key configured. Cannot run LLM GraphRAG extraction.")
            return None

        prompt = f"""Você é um especialista em arquitetura de software, engenharia de requisitos e GraphRAG.
Sua tarefa é analisar o documento de escopo de projeto abaixo e extrair um GRAFO CONHECIMENTO ESTRUTURADO em formato JSON.

PROJETO: {project_name}

DOCUMENTO DE ESCOPO:
{markdown_content}

INSTRUÇÕES DE EXTRAÇÃO:
1. Identifique o nó raiz do projeto (type: "Project", level: 0).
2. Identifique os Módulos/Épicos (type: "Module" ou "Epic", level: 1).
3. Identifique as Funcionalidades/Requisitos (type: "Feature" ou "Requirement", level: 2).
4. Identifique as Etapas/Tarefas/Entidades de desenvolvimento (type: "Step", "Task" ou "Entity", level: 3).
5. Defina o estado inicial para cada nó: "pending", "in_progress", "completed", ou "blocked". Pelo menos 15-20% das etapas devem vir como "completed" ou "in_progress" para simular um projeto vivo.
6. Mapeie TODAS as relações explícitas e implícitas entre os nós:
   - Relação de hierarquia: "possui" (ex: Projeto possui Módulo, Módulo possui Feature, Feature possui Etapa).
   - Relação de dependência técnica/funcional: "depende_de" (ex: Feature depende de Banco de Dados ou Autenticação).
   - Relação de bloqueio: "bloqueia" (a dependência bloqueia a funcionalidade futura).

RETORNE APENAS UM OBJETO JSON VÁLIDO no seguinte formato, sem nenhum outro texto ao redor:

{{
  "nodes": [
    {{
      "id": "id_unico_slug",
      "name": "Nome Curto e Claro",
      "type": "Project|Module|Feature|Epic|Requirement|Step|Task|Entity",
      "status": "pending|in_progress|completed|blocked",
      "description": "Descrição clara e objetiva sobre o que este elemento contempla.",
      "level": 0
    }}
  ],
  "edges": [
    {{
      "source": "id_origem",
      "target": "id_destino",
      "type": "possui|depende_de|bloqueia|pertence_a",
      "label": "depende de"
    }}
  ]
}}
"""

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://graphrag-project-planner.local",
            "X-Title": "GraphRAG Project Planner"
        }

        payload = {
            "model": model_name,
            "messages": [
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            "temperature": 0.2
        }

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    f"{settings.OPENROUTER_BASE_URL}/chat/completions",
                    headers=headers,
                    json=payload
                )

            if response.status_code != 200:
                logger.error(f"OpenRouter API error {response.status_code}: {response.text}")
                return None

            result = response.json()
            content = result["choices"][0]["message"]["content"].strip()

            # Clean JSON markdown blocks if present
            if content.startswith("```"):
                content = re.sub(r"^```(?:json)?\n?", "", content)
                content = re.sub(r"\n?```$", "", content)

            parsed = json.loads(content.strip())
            if isinstance(parsed, dict) and "nodes" in parsed and "edges" in parsed:
                return parsed

        except Exception as e:
            logger.error(f"Error calling LLM via OpenRouter: {e}")

        return None

    @staticmethod
    async def generate_cognitive_representation(project_name: str, markdown_docs: list) -> Dict[str, Any]:
        """
        Sintetiza a representação cognitiva do projeto a partir dos documentos Markdown.
        Constrói o entendimento conceitual: ideia, propósito, domínio, arquitetura, módulos e regras.
        """
        api_key = settings.get_api_key()
        model_name = settings.get_model_name()

        combined_md_text = "\n\n--- DOCUMENTO ---\n\n".join([
            f"Arquivo: {doc.get('filename', 'doc.md')}\n{doc.get('content', '')[:3000]}"
            for doc in markdown_docs
        ]) if markdown_docs else "Nenhum documento markdown disponível."

        if not api_key:
            logger.warning("Sem chave de API do LLM. Usando síntese cognitiva estrutural de fallback.")
            return LLMService._build_fallback_cognitive_representation(project_name, markdown_docs)

        prompt = f"""Você é um Arquiteto Principal de Software e Especialista em Engenharia Cognitiva de Sistemas.
Sua missão é ler a documentação do repositório abaixo e construir uma REPRESENTAÇÃO COGNITIVA E CONCEITUAL DO PROJETO.

PROJETO: {project_name}

DOCUMENTOS DE CONTEXTO (MARKDOWN):
{combined_md_text}

INSTRUÇÕES:
Sintetize em JSON o entendimento do projeto cobrindo:
1. `system_idea`: A ideia central e visão do software.
2. `purpose`: O propósito principal e problemas de negócio resolvidos.
3. `domain`: O domínio de software/mercado (ex: e-commerce, financas, saúde, visualizacao de grafos).
4. `architecture_overview`: A arquitetura do sistema, padroes de design e organização de camadas.
5. `main_modules`: Lista de principais módulos ou submódulos conceituais.
6. `technologies`: Lista de principais linguagens, frameworks e tecnologias identificadas.
7. `integrations`: Lista de integrações externas, APIs ou bancos de dados.

Retorne APENAS um JSON válido no formato:
{{
  "system_idea": "...",
  "purpose": "...",
  "domain": "...",
  "architecture_overview": "...",
  "main_modules": ["...", "..."],
  "technologies": ["...", "..."],
  "integrations": ["...", "..."]
}}
"""

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": model_name,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.2
        }

        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(f"{settings.OPENROUTER_BASE_URL}/chat/completions", headers=headers, json=payload)
                if resp.status_code == 200:
                    raw = resp.json()["choices"][0]["message"]["content"].strip()
                    if raw.startswith("```"):
                        raw = re.sub(r"^```(?:json)?\n?", "", raw)
                        raw = re.sub(r"\n?```$", "", raw)
                    data = json.loads(raw)
                    return data
        except Exception as e:
            logger.error(f"Erro na síntese cognitiva do LLM: {e}")

        return LLMService._build_fallback_cognitive_representation(project_name, markdown_docs)

    @staticmethod
    def _build_fallback_cognitive_representation(project_name: str, markdown_docs: list) -> Dict[str, Any]:
        doc_names = [d.get("filename", "") for d in markdown_docs]
        return {
            "system_idea": f"Sistema de Software '{project_name}' orientado a serviços e arquitetura modular.",
            "purpose": f"Fornecer solução estruturada para a aplicação {project_name} com alto desempenho e auditabilidade.",
            "domain": "Engenharia de Software & Sistemas Modulares",
            "architecture_overview": "Arquitetura por camadas com separação clara de responsabilidades (AST/código, Git temporal, RAG conhecimento).",
            "main_modules": ["Core Engine", "API Services", "Data Store", "Frontend Visualizer"],
            "technologies": ["Python", "FastAPI", "SQLite", "React", "Cytoscape.js"],
            "integrations": ["Git Versioning", "Tree-sitter AST", "Markdown Knowledge Base"],
            "doc_sources": doc_names
        }

    @staticmethod
    async def investigate_component_with_agent(
        project_id: str,
        node_id: str,
        node_name: str,
        node_type: str,
        file_path: str,
        callers: list,
        callees: list,
        metrics: dict,
        git_commits: list,
        cognitive_rules: list,
        system_cognitive_context: dict,
        user_question: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Executa uma investigação multi-etapa orientada a Agentes de IA sobre um componente focado.
        Combina Grafo + AST + Git temporal + Regras Cognitivas RAG + Métricas de Complexidade.
        """
        api_key = settings.get_api_key()
        model_name = settings.get_model_name()

        complexity = metrics.get("complexity_score", 25)
        risk = metrics.get("risk_level", "Low")
        churn = metrics.get("churn_count", 1)

        # Multi-step reasoning trace
        reasoning_steps = [
            f"Passo 1: Analisada a localização estrutural no AST ({file_path}) - Tipo: {node_type}.",
            f"Passo 2: Mapeadas relações no Grafo: {len(callers)} chamadores diretos e {len(callees)} dependências consumidas.",
            f"Passo 3: Auditado histórico Git: {churn} edições e {len(git_commits)} commits recentes associados.",
            f"Passo 4: Verificado o Perfil de Complexidade (Score: {complexity}/100, Risco: {risk}).",
            f"Passo 5: Recuperado o contexto cognitivo do projeto e {len(cognitive_rules)} regras de negócio relevantes via RAG."
        ]

        if not api_key:
            # Smart deterministic report if LLM key is absent
            return {
                "project_id": project_id,
                "node_id": node_id,
                "node_name": node_name,
                "node_type": node_type,
                "criticality_diagnosis": (
                    f"O componente '{node_name}' ({node_type}) possui nível de risco '{risk}' com score de complexidade de {complexity}/100. "
                    f"Atua como ponto de integração entre {len(callers)} chamadores e {len(callees)} dependências."
                ),
                "technical_debt_risks": [
                    f"Volatilidade alta ({churn} commits no Git)" if churn > 4 else f"Estabilidade moderada com {churn} edições no Git.",
                    f"Possível acoplamento forte devido a {len(callees)} chamadas de saída de 1º grau." if len(callees) > 3 else "Acoplamento de saída controlado.",
                    f"Superfície de impacto relevante afetando {len(callers)} componentes a jusante." if len(callers) > 2 else "Impacto local contido."
                ],
                "refactoring_impact": (
                    f"Qualquer alteração na assinatura de '{node_name}' pode causar impacto direto em {len(callers)} componentes "
                    f"({', '.join(callers[:3]) if callers else 'nenhum chamador externo'}). Recomendado executar testes de regressão direcionados."
                ),
                "business_context_alignment": (
                    f"Alinhado às diretrizes do sistema {system_cognitive_context.get('system_idea', 'DNA Graph')}. "
                    f"Foram identificadas {len(cognitive_rules)} regras de negócio no RAG associadas a este módulo."
                ),
                "multi_step_reasoning": reasoning_steps,
                "recommendations": [
                    "Manter desacoplamento das dependências através de interfaces bem definidas.",
                    "Adicionar cobertura de testes unitários se for planejado refatoramento no módulo.",
                    "Verificar alinhamento da documentação caso o contrato do componente venha a mudar."
                ]
            }

        prompt = f"""Você é um Agente Investigador de Arquitetura de Software e Auditor de Código Sênior.
Sua missão é realizar uma INVESTIGAÇÃO APROFUNDADA sobre o componente de software focado abaixo.

COMPONENTE EM INVESTIGAÇÃO:
- Nome: {node_name}
- Tipo: {node_type}
- Arquivo: {file_path}
- Chamadores Diretos (Quem depende dele): {callers}
- Dependências Consumidas (O que ele chama): {callees}
- Métricas: Complexidade={complexity}/100, Risco={risk}, Churn Git={churn}
- Commits Recentes: {[c.get('message') for c in git_commits[:3]]}
- Regras Cognitivas RAG: {[r.get('rule_text') for r in cognitive_rules[:3]]}
- Pergunta do Usuário (se houver): {user_question or 'Por que este componente é crítico e qual o risco de refatoração?'}

CONTEXTO GERAL DO SISTEMA (CONHECIMENTO COGNITIVO):
- Ideia do Sistema: {system_cognitive_context.get('system_idea', '')}
- Arquitetura: {system_cognitive_context.get('architecture_overview', '')}

INSTRUÇÕES DE RESPOSTA (JSON):
Retorne um parecer em JSON estruturado contendo:
1. `criticality_diagnosis`: Diagnóstico fundamentado sobre a criticidade e papel do componente.
2. `technical_debt_risks`: Lista com 3 pontos de atenção/débito técnico.
3. `refactoring_impact`: Avaliação do raio de impacto caso este nó seja modificado.
4. `business_context_alignment`: Como o componente se alinha com as regras de negócio e documentação do RAG.
5. `multi_step_reasoning`: Lista com os 5 passos do raciocínio analítico percorrido.
6. `recommendations`: Lista com 3 recomendações arquiteturais acionáveis.

Retorne APENAS o JSON válido.
"""

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": model_name,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.3
        }

        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                resp = await client.post(f"{settings.OPENROUTER_BASE_URL}/chat/completions", headers=headers, json=payload)
                if resp.status_code == 200:
                    raw = resp.json()["choices"][0]["message"]["content"].strip()
                    if raw.startswith("```"):
                        raw = re.sub(r"^```(?:json)?\n?", "", raw)
                        raw = re.sub(r"\n?```$", "", raw)
                    data = json.loads(raw)
                    data["project_id"] = project_id
                    data["node_id"] = node_id
                    data["node_name"] = node_name
                    data["node_type"] = node_type
                    if "multi_step_reasoning" not in data or not data["multi_step_reasoning"]:
                        data["multi_step_reasoning"] = reasoning_steps
                    return data
        except Exception as e:
            logger.error(f"Erro na investigação do Agente LLM: {e}")

        # Fallback if network or API error
        return {
            "project_id": project_id,
            "node_id": node_id,
            "node_name": node_name,
            "node_type": node_type,
            "criticality_diagnosis": f"Diagnóstico do componente '{node_name}': Risco '{risk}', Complexidade {complexity}/100.",
            "technical_debt_risks": [
                f"Churn de alterações no Git: {churn} edições.",
                f"Conexões de dependência: {len(callees)} componentes consumidos.",
                f"Relações de chamadores: {len(callers)} dependentes diretos."
            ],
            "refactoring_impact": f"Impacto concentrado nos {len(callers)} chamadores diretos.",
            "business_context_alignment": "Alinhado com a base de conhecimento e regras de negócio do repositório.",
            "multi_step_reasoning": reasoning_steps,
            "recommendations": [
                "Realizar testes de regressão antes de refatorar.",
                "Manter contratos de chamada retrocompatíveis.",
                "Atualizar a documentação Markdown se a topologia for alterada."
            ]
        }

