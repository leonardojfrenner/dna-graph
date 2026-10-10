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
    async def generate_text(prompt: str, system_prompt: str = "") -> Optional[str]:
        api_key = settings.get_api_key()
        model_name = settings.get_model_name()

        if not api_key:
            logger.warning("No OpenRouter API key configured. Returning None.")
            return None

        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})

        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://dna-graph.local",
            "X-Title": "DNA Graph"
        }

        payload = {
            "model": model_name,
            "messages": messages,
            "temperature": 0.3
        }

        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                response = await client.post(
                    f"{settings.OPENROUTER_BASE_URL}/chat/completions",
                    headers=headers,
                    json=payload
                )

            if response.status_code != 200:
                logger.error(f"OpenRouter API error {response.status_code}: {response.text}")
                return None

            result = response.json()
            return result["choices"][0]["message"]["content"].strip()

        except httpx.TimeoutException:
            logger.warning("Timeout ao aguardar resposta do OpenRouter LLM. Usando fallback determinístico.")
            return None
        except Exception as e:
            logger.error(f"Error calling LLM generate_text: {e}")
            return None

