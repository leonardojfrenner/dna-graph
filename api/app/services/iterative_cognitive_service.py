import re
import json
import time
import logging
from pathlib import Path
from typing import Dict, Any, Optional, List, Tuple
from app.services.sqlite_index_service import sqlite_index_service
from app.services.llm_service import LLMService

logger = logging.getLogger(__name__)

class IterativeCognitiveService:
    """
    Motor do Ciclo Cognitivo Iterativo (Fase 5 - Mente Cognitiva Universal).
    Implementa as 7 etapas e as 4 responsabilidades:
    - Agente Investigador: Coleta de evidências estruturadas no SQLite (AST, tensores, chamadas, Git).
    - Avaliador Cognitivo: Análise crítica segregando Fatos, Documentado, Inferências e Desconhecido.
    - Planejador de Investigação: Formulação de perguntas priorizadas para sanar lacunas reais.
    - Coordenador do Ciclo: Controle de orçamento, critérios de convergência e parada.
    """

    def __init__(self):
        pass

    # =========================================================================
    # 1. Agente Investigador: Coleta Cirúrgica de Evidências no SQLite
    # =========================================================================

    def gather_region_evidences(
        self,
        project_id: str,
        region_id: str,
        question_focus: Optional[str] = None,
        project_path: Optional[Path] = None,
        max_symbols: int = 40,
        max_relations: int = 40
    ) -> Dict[str, Any]:
        """
        Coleta cirúrgica de evidências para a região especificada sem varredura indiscriminada.
        Suporta macro regiões ('backend', 'frontend'), componentes ('comp:path') e arquivos ('file:path').
        Quando project_path for informado, extrai trechos reais de código dos pontos investigados.
        """
        project_id = sqlite_index_service.normalize_project_id(project_id)

        target_file_ids: List[int] = []
        target_relative_paths: List[str] = []

        with sqlite_index_service.get_connection() as conn:
            # 1. Determina arquivos da região
            if region_id.startswith("file:"):
                rel_path = region_id[5:]
                row = conn.execute(
                    "SELECT id, relative_path FROM files WHERE project_id = ? AND relative_path = ?;",
                    (project_id, rel_path)
                ).fetchone()
                if row:
                    target_file_ids.append(row["id"])
                    target_relative_paths.append(row["relative_path"])
            elif region_id.startswith("comp:"):
                prefix = region_id[5:]
                rows = conn.execute(
                    "SELECT id, relative_path FROM files WHERE project_id = ? AND (relative_path = ? OR relative_path LIKE ?);",
                    (project_id, prefix, f"{prefix}/%")
                ).fetchall()
                for r in rows:
                    target_file_ids.append(r["id"])
                    target_relative_paths.append(r["relative_path"])
            else:
                # Macro região ('backend', 'frontend', 'database', etc.)
                rows = conn.execute(
                    "SELECT id, relative_path FROM files WHERE project_id = ? AND region = ? LIMIT 100;",
                    (project_id, region_id)
                ).fetchall()
                for r in rows:
                    target_file_ids.append(r["id"])
                    target_relative_paths.append(r["relative_path"])

            if not target_file_ids:
                return {
                    "region_id": region_id,
                    "files_count": 0,
                    "symbols": [],
                    "relations": [],
                    "data_flows": [],
                    "hotspots": [],
                    "code_snippets": []
                }

            # 2. Símbolos (Classes, Funções, Rotas, Tabelas)
            placeholders = ",".join("?" for _ in target_file_ids)
            sym_rows = conn.execute(f"""
                SELECT s.id, s.name, s.symbol_type, s.signature, s.line_start, f.relative_path
                FROM symbols s
                JOIN files f ON s.file_id = f.id
                WHERE s.file_id IN ({placeholders})
                ORDER BY CASE s.symbol_type 
                    WHEN 'class' THEN 1 
                    WHEN 'route' THEN 2 
                    WHEN 'table' THEN 3 
                    WHEN 'function' THEN 4 
                    ELSE 5 END, s.name ASC
                LIMIT ?;
            """, (*target_file_ids, max_symbols)).fetchall()

            symbols = [
                {
                    "name": r["name"],
                    "type": r["symbol_type"],
                    "signature": r["signature"] or "",
                    "file": r["relative_path"],
                    "line": r["line_start"]
                }
                for r in sym_rows
            ]

            # 3. Relações estruturais internas e pontes de fronteira
            rel_rows = conn.execute(f"""
                SELECT r.relation_type, r.target_name, r.is_external,
                       sf.relative_path as source_file,
                       tf.relative_path as target_file
                FROM relations r
                JOIN files sf ON r.source_file_id = sf.id
                LEFT JOIN files tf ON r.target_file_id = tf.id
                WHERE r.source_file_id IN ({placeholders}) OR r.target_file_id IN ({placeholders})
                ORDER BY r.is_external ASC, r.id ASC
                LIMIT ?;
            """, (*target_file_ids, *target_file_ids, max_relations)).fetchall()

            relations = [
                {
                    "type": r["relation_type"],
                    "source_file": r["source_file"],
                    "target_file": r["target_file"] or "external",
                    "target_name": r["target_name"],
                    "is_external": bool(r["is_external"])
                }
                for r in rel_rows
            ]

            # 4. Fluxo Tensorial de Dados (DTOs, Parâmetros e Variáveis)
            tensor_rows = conn.execute(f"""
                SELECT t.action, t.depth_level, e.name as entity_name, e.entity_kind, e.data_type,
                       sf.relative_path as source_file, tf.relative_path as target_file, t.target_name
                FROM data_flow_tensor t
                JOIN data_entities e ON t.entity_id = e.id
                JOIN files sf ON t.source_file_id = sf.id
                LEFT JOIN files tf ON t.target_file_id = tf.id
                WHERE t.source_file_id IN ({placeholders}) OR t.target_file_id IN ({placeholders})
                LIMIT 25;
            """, (*target_file_ids, *target_file_ids)).fetchall()

            data_flows = [
                {
                    "entity": r["entity_name"],
                    "kind": r["entity_kind"],
                    "action": r["action"],
                    "source_file": r["source_file"],
                    "target": r["target_file"] or r["target_name"]
                }
                for r in tensor_rows
            ]

            # 5. Git Churn e Hotspots
            churn_rows = conn.execute(f"""
                SELECT relative_path, commit_count, lines_added, lines_deleted, risk_level
                FROM git_file_churn
                WHERE project_id = ? AND relative_path IN ({",".join("?" for _ in target_relative_paths[:30])})
                ORDER BY commit_count DESC LIMIT 10;
            """, (project_id, *target_relative_paths[:30])).fetchall()

            hotspots = [
                {
                    "file": r["relative_path"],
                    "commits": r["commit_count"],
                    "churn": f"+{r['lines_added']}/-{r['lines_deleted']}",
                    "risk": r["risk_level"]
                }
                for r in churn_rows
            ]

        # 6. Extração Cirúrgica de Trechos Reais de Código (Snippets)
        code_snippets: List[Dict[str, Any]] = []
        if project_path and Path(project_path).exists():
            base_p = Path(project_path)
            candidate_files = [p for p in target_relative_paths if p.endswith((".php", ".py", ".ts", ".js", ".go", ".java", ".blade.php"))]
            
            # Prioriza arquivos correspondentes ao foco da pergunta ou componentes centrais
            q_words: List[str] = []
            if question_focus:
                q_words = [w.lower() for w in re.findall(r"\w+", question_focus) if len(w) > 3]
                candidate_files.sort(key=lambda f: (
                    -sum(1 for w in q_words if w in f.lower()),
                    0 if any(k in f.lower() for k in ["service", "controller", "model", "trait", "interface", "livewire"]) else 1
                ))

            for rel_file in candidate_files[:4]:
                full_f = base_p / rel_file
                if full_f.is_file():
                    try:
                        content = full_f.read_text(encoding="utf-8", errors="replace")
                        lines = content.splitlines()
                        if not lines:
                            continue

                        # Identifica ponto de interesse (método ou classe principal)
                        start_idx = 0
                        matched_sym = None
                        if q_words:
                            for idx, line in enumerate(lines):
                                line_lower = line.lower()
                                if any(w in line_lower for w in q_words) and any(kw in line for kw in ["function ", "class ", "trait ", "interface ", "def "]):
                                    start_idx = max(0, idx - 1)
                                    matched_sym = line.strip()
                                    break

                        if not matched_sym:
                            for idx, line in enumerate(lines[:60]):
                                if any(kw in line for kw in ["class ", "trait ", "interface ", "function ", "def "]):
                                    start_idx = max(0, idx - 1)
                                    matched_sym = line.strip()
                                    break

                        snippet_slice = lines[start_idx:start_idx + 40]
                        snippet_text = "\n".join(snippet_slice)
                        if len(snippet_text) > 1800:
                            snippet_text = snippet_text[:1800] + "\n... [truncado]"

                        code_snippets.append({
                            "file": rel_file,
                            "symbol": matched_sym or "corpo principal",
                            "line_start": start_idx + 1,
                            "snippet": snippet_text
                        })
                    except Exception as err:
                        logger.debug(f"Falha ao ler snippet cirúrgico de {rel_file}: {err}")

        return {
            "region_id": region_id,
            "files_count": len(target_file_ids),
            "files_sample": target_relative_paths[:12],
            "symbols": symbols,
            "relations": relations,
            "data_flows": data_flows,
            "hotspots": hotspots,
            "code_snippets": code_snippets
        }

    # =========================================================================
    # 2. Avaliador Cognitivo: Geração de Compreensão & Crítica Verificável
    # =========================================================================

    async def analyze_round(
        self,
        objective: str,
        questions: List[str],
        evidences: Dict[str, Any],
        previous_understanding: Optional[Dict[str, Any]] = None
    ) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        """
        Executa as Etapas 3 e 4:
        - Etapa 3: Constrói a compreensão provisória segregando estritamente Fatos, Documentado, Inferências e Desconhecido.
        - Etapa 4: Avalia o próprio aprendizado (critérios de cobertura, contradições e lacunas).
        """
        # Formata o resumo das evidências para o LLM
        ev_summary = {
            "total_files": evidences.get("files_count", 0),
            "files": evidences.get("files_sample", []),
            "symbols_sample": [f"{s['type']} {s['name']} ({s['file']})" for s in evidences.get("symbols", [])[:25]],
            "relations_sample": [f"{r['source_file']} -> {r['type']} -> {r['target_name']}" for r in evidences.get("relations", [])[:20]],
            "data_flows": [f"{df['entity']} [{df['kind']}] {df['action']} -> {df['target']}" for df in evidences.get("data_flows", [])[:15]],
            "hotspots": [f"{h['file']} ({h['commits']} commits, risco: {h['risk']})" for h in evidences.get("hotspots", [])[:5]],
            "code_snippets": [
                f"[{cs['file']}:L{cs.get('line_start', 1)} - {cs['symbol']}]\n{cs['snippet']}"
                for cs in evidences.get("code_snippets", [])[:4]
            ]
        }

        prev_context = ""
        if previous_understanding:
            prev_context = f"\nCONHECIMENTO ANTERIOR DA REGIÃO:\n{json.dumps(previous_understanding, ensure_ascii=False, indent=2)}\n"

        prompt = f"""Você é o Avaliador e Investigador Cognitivo do DNA Graph.
Sua missão é conduzir uma rodada de aprendizado rigoroso e investigativo sobre uma região específica de código.

OBJETIVO DA INVESTIGAÇÃO:
{objective}

PERGUNTAS INVESTIGADAS NESTA RODADA:
{json.dumps(questions, ensure_ascii=False, indent=2)}

{prev_context}
EVIDÊNCIAS TÉCNICAS ESTRUTURADAS (Fatos extraídos do AST, Banco, Git e Trechos Reais de Código):
{json.dumps(ev_summary, ensure_ascii=False, indent=2)}

INSTRUÇÕES RIGOROSAS:
1. Segregue sua compreensão em 4 categorias absolutas:
   - "facts": [Fato observável] Diretamente sustentados pelos símbolos, arquivos, relações e trechos reais de código (cite métodos, parâmetros e comportamentos comprovados nos snippets).
   - "documented": [Documentado] Informações declaradas em comentários, docstrings ou convenções conhecidas.
   - "inferences": [Inferência IA] Deduções lógicas sobre regras de negócio, fluxos de execução, dependências funcionais e propósito do subsistema.
   - "unknown": [Desconhecido] O que NÃO pode ser afirmado com as evidências atuais ou requer investigação futura.

2. Execute sua Auto-Avaliação Crítica:
   - "objective_answered": "complete" (se o objetivo foi plenamente esclarecido), "partial" (se esclareceu parte importante) ou "shallow" (se foi superficial).
   - "evidence_quality": "high", "medium" ou "low".
   - "contradictions": lista de contradições encontradas (ou lista vazia).
   - "gaps": lista de lacunas específicas e concretas que ainda impedem a compreensão total.
   - "progress_score": número de 0.0 a 1.0 representando o grau de avanço real desta rodada.

3. Proponha Enriquecimentos Topológicos (Relações e Nós Cognitivos com Rastreabilidade Epistêmica):
   - "proposed_relations": Conexões arquiteturais ou de negócio prováveis entre arquivos/componentes reais:
     [
       {{
         "source": "caminho/do/arquivo_origem.php",
         "target": "caminho/do/arquivo_destino.php",
         "relation_type": "calls|persists|dispatches|authenticates|handles|relates_to",
         "epistemic_state": "inferred",
         "confidence_score": 0.75,
         "justification": "Racional arquitetural detalhado explicando por que essa conexão existe",
         "evidence_reference": "Arquivo.php:L40"
       }}
     ]
   - "proposed_nodes": Conceitos arquiteturais ou regras de negócio identificadas:
     [
       {{
         "name": "Nome do Conceito Arquitetural ou Pipeline",
         "node_category": "architectural_concept|business_knowledge",
         "description": "Explicação da responsabilidade compartilhada",
         "justification": "Racional arquitetural de domínio"
       }}
     ]

RETORNE EXCLUSIVAMENTE UM OBJETO JSON VÁLIDO com a seguinte estrutura:
{{
  "provisional_understanding": {{
    "facts": ["Fato 1 com referência a arquivo/símbolo", "..."],
    "documented": ["Doc 1", "..."],
    "inferences": ["Inferência 1 fundamentada", "..."],
    "unknown": ["O que ainda não sabemos", "..."]
  }},
  "evaluation": {{
    "objective_answered": "complete|partial|shallow",
    "evidence_quality": "high|medium|low",
    "contradictions": [],
    "gaps": ["Lacuna 1", "..."],
    "progress_score": 0.85
  }},
  "proposed_relations": [],
  "proposed_nodes": []
}}
"""

        response_text = await LLMService.generate_text(
            prompt=prompt,
            system_prompt="Você é um engenheiro de software sênior, cético e rigoroso. Use os trechos reais de código para entender o propósito do negócio e as regras operacionais."
        )

        if response_text:
            try:
                clean = response_text.strip()
                if clean.startswith("```"):
                    clean = re.sub(r"^```(?:json)?\n?", "", clean)
                    clean = re.sub(r"\n?```$", "", clean)
                data = json.loads(clean.strip())
                if "provisional_understanding" in data and "evaluation" in data:
                    und = data["provisional_understanding"]
                    und["proposed_relations"] = data.get("proposed_relations", [])
                    und["proposed_nodes"] = data.get("proposed_nodes", [])
                    return und, data["evaluation"]
            except Exception as e:
                logger.warning(f"Falha ao decodificar JSON do LLM na rodada cognitiva: {e}. Usando fallback analítico.")

        # Fallback Analítico Determinístico (quando LLM offline ou sem chave)
        return self._generate_deterministic_analysis(objective, questions, evidences, previous_understanding)

    def _generate_deterministic_analysis(
        self,
        objective: str,
        questions: List[str],
        evidences: Dict[str, Any],
        previous_understanding: Optional[Dict[str, Any]] = None
    ) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        """Gera análise estruturada e propostas de relações/nós baseadas puramente nas evidências do SQLite."""
        symbols = evidences.get("symbols", [])
        relations = evidences.get("relations", [])
        data_flows = evidences.get("data_flows", [])
        hotspots = evidences.get("hotspots", [])
        code_snippets = evidences.get("code_snippets", [])
        region_id = evidences.get("region_id", "backend")

        facts = []
        for cs in code_snippets[:3]:
            facts.append(f"Trecho inspecionado em '{cs['file']}' (L{cs.get('line_start', 1)}): `{cs['symbol']}`")

        for s in symbols[:6]:
            sig_str = f" ({s['signature']})" if s.get("signature") else ""
            facts.append(f"Entidade {s['type']} '{s['name']}'{sig_str} em '{s['file']}'")

        for r in relations[:5]:
            ext_str = " (externo)" if r.get("is_external") else ""
            facts.append(f"Relação de {r['type']}: '{r['source_file']}' referencia '{r['target_name']}'{ext_str}")

        for df in data_flows[:4]:
            facts.append(f"Fluxo de dados: '{df['entity']}' [{df['kind']}] acoplado a '{df['target']}'")

        inferences = []
        if any(s["type"] == "route" for s in symbols):
            inferences.append("Região atua como ponto de entrada de requisições externas ou API.")
        if any(s["type"] == "table" for s in symbols):
            inferences.append("Região é responsável pela camada de dados e persistência física.")
        if any(r.get("is_external") for r in relations):
            inferences.append("Região faz acoplamento com bibliotecas e serviços de terceiros.")

        gaps = []
        if not data_flows:
            gaps.append("Fluxo tensorial interno de variáveis e DTOs não mapeado para esta região.")
        if len(relations) < 3:
            gaps.append("Comunicação com outras regiões do projeto possui poucos vínculos rastreados.")

        evaluation = {
            "objective_answered": "partial" if facts else "shallow",
            "evidence_quality": "high" if len(symbols) > 5 else "medium",
            "contradictions": [],
            "gaps": gaps,
            "progress_score": 0.65 if facts else 0.2
        }

        # Deduções arquiteturais determinísticas para candidatos a enriquecimento
        proposed_relations = []
        proposed_nodes = []

        classes = [s for s in symbols if s.get("type") == "class"]
        ctrls = [c for c in classes if "controller" in c["name"].lower()]
        srvs = [c for c in classes if "service" in c["name"].lower()]
        models = [c for c in classes if any(w in c["name"].lower() for w in ["model", "repository", "entity", "user", "inspection", "client"])]

        for c in ctrls:
            base_name = c["name"].lower().replace("controller", "")
            for s in srvs:
                if base_name and base_name in s["name"].lower():
                    proposed_relations.append({
                        "source": f"file:{c['file']}",
                        "target": f"file:{s['file']}",
                        "relation_type": "calls",
                        "epistemic_state": "inferred",
                        "confidence_score": 0.78,
                        "justification": f"Padrão arquitetural de domínio: '{c['name']}' coordena fluxos operacionais através de '{s['name']}'",
                        "evidence_reference": f"{c['file']}:L{c.get('line', 1)}"
                    })

        for s in srvs:
            base_name = s["name"].lower().replace("service", "")
            for m in models:
                if base_name and base_name in m["name"].lower():
                    proposed_relations.append({
                        "source": f"file:{s['file']}",
                        "target": f"file:{m['file']}",
                        "relation_type": "persists",
                        "epistemic_state": "inferred",
                        "confidence_score": 0.72,
                        "justification": f"Padrão arquitetural de persistência: '{s['name']}' manipula a entidade '{m['name']}'",
                        "evidence_reference": f"{s['file']}:L{s.get('line', 1)}"
                    })

        if len(classes) >= 2:
            clean_sub = region_id.replace("comp:", "").split("/")[-1].capitalize()
            concept_slug = f"concept:{clean_sub.lower()}_pipeline"
            proposed_nodes.append({
                "id": concept_slug,
                "name": f"Pipeline de {clean_sub}",
                "node_category": "architectural_concept",
                "description": f"Fluxo estrutural inferido de orquestração para os componentes de {clean_sub}",
                "region": region_id.replace("comp:", "").split("/")[0] if "/" in region_id else "backend",
                "epistemic_state": "inferred",
                "justification": f"Agrupamento arquitetural identificado entre {len(classes)} classes colaborativas da região"
            })

        understanding = {
            "facts": facts,
            "documented": [f"Região arquitetural '{region_id}' mapeada com {evidences.get('files_count', 0)} arquivos."],
            "inferences": inferences,
            "unknown": gaps,
            "proposed_relations": proposed_relations,
            "proposed_nodes": proposed_nodes
        }

        return understanding, evaluation

    # =========================================================================
    # Validador de Conhecimento e Anti-Alucinação (Enriquecimento Topológico)
    # =========================================================================

    def validate_and_persist_enrichment(
        self,
        project_id: str,
        cycle_id: str,
        region_id: str,
        proposed_relations: List[Dict[str, Any]],
        proposed_nodes: List[Dict[str, Any]],
        evidences: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Validador de Conhecimento e Anti-Alucinação (Seções 5 e 6 do plano):
        1. Valida nós de código contra arquivos reais existentes no SQLite. Descarta alucinações.
        2. Normaliza nós conceituais com prefixo ('concept:', 'biz:').
        3. Valida relações cognitivas:
           - Verifica existência dos nós ponta.
           - Verifica se já existe como fato determinístico (promove para 'observed').
           - Identifica corroborações (se já existia como 'inferred' e agora tem evidência técnica).
           - Persiste no SQLite com rastreabilidade epistêmica estrita.
        """
        project_id = sqlite_index_service.normalize_project_id(project_id)
        persisted_nodes = []
        rejected_nodes = []
        persisted_relations = []
        rejected_relations = []

        with sqlite_index_service.get_connection() as conn:
            valid_files = {
                r["relative_path"]
                for r in conn.execute("SELECT relative_path FROM files WHERE project_id = ?;", (project_id,)).fetchall()
            }
            existing_concepts = {
                r["id"]
                for r in conn.execute("SELECT id FROM cognitive_nodes WHERE project_id = ?;", (project_id,)).fetchall()
            }
            deterministic_rels = {
                (r["source_path"], r["target_name"], r["relation_type"])
                for r in conn.execute("""
                    SELECT sf.relative_path as source_path, r.target_name, r.relation_type
                    FROM relations r
                    JOIN files sf ON r.source_file_id = sf.id
                    WHERE r.project_id = ?;
                """, (project_id,)).fetchall()
            }

            # 1. Processa e valida nós propostos
            for node_data in proposed_nodes or []:
                name = (node_data.get("name") or "").strip()
                cat = node_data.get("node_category") or "architectural_concept"
                desc = node_data.get("description") or ""
                f_path = node_data.get("file_path") or node_data.get("relative_path")
                justification = node_data.get("justification") or ""
                ev_ref = node_data.get("evidence_reference")

                if not name:
                    continue

                if cat == "code_entity":
                    if not f_path or f_path not in valid_files:
                        rejected_nodes.append({
                            "name": name,
                            "reason": f"Arquivo físico '{f_path}' não existe no projeto (rejeitado por anti-alucinação)."
                        })
                        continue
                    node_id = f"file:{f_path}"
                    epistemic = "observed"
                else:
                    node_id = node_data.get("id")
                    if not node_id:
                        slug = re.sub(r"[^a-zA-Z0-9_]+", "_", name.lower()).strip("_")
                        prefix = "concept" if cat == "architectural_concept" else "biz"
                        node_id = f"{prefix}:{slug}"
                    epistemic = node_data.get("epistemic_state") or "inferred"

                saved_node = sqlite_index_service.replace_cognitive_node(
                    project_id=project_id,
                    node_id=node_id,
                    name=name,
                    node_category=cat,
                    description=desc,
                    region=region_id.replace("comp:", "").split("/")[0] if "/" in region_id else "backend",
                    file_path=f_path,
                    epistemic_state=epistemic,
                    evidence_reference=ev_ref,
                    cycle_id=cycle_id
                )
                existing_concepts.add(node_id)
                persisted_nodes.append(saved_node)

            # 2. Processa e valida relações propostas
            for rel_data in proposed_relations or []:
                src = (rel_data.get("source") or rel_data.get("source_id") or "").strip()
                tgt = (rel_data.get("target") or rel_data.get("target_id") or "").strip()
                r_type = (rel_data.get("relation_type") or rel_data.get("type") or "relates_to").strip()
                just = rel_data.get("justification") or ""
                ev_ref = rel_data.get("evidence_reference") or rel_data.get("evidence")
                score = float(rel_data.get("confidence_score") or 0.65)
                state = rel_data.get("epistemic_state") or "inferred"

                if not src or not tgt:
                    continue

                src_clean = src.replace("file:", "").replace("\\", "/")
                tgt_clean = tgt.replace("file:", "").replace("\\", "/")

                src_valid = (src in existing_concepts) or (src_clean in valid_files) or src.startswith("comp:")
                tgt_valid = (tgt in existing_concepts) or (tgt_clean in valid_files) or tgt.startswith("comp:")

                if not src_valid or not tgt_valid:
                    rejected_relations.append({
                        "source": src,
                        "target": tgt,
                        "relation_type": r_type,
                        "reason": f"Extremidade inexistente no projeto (src_valid={src_valid}, tgt_valid={tgt_valid})."
                    })
                    continue

                if (src_clean, tgt_clean, r_type) in deterministic_rels:
                    state = "observed"
                    score = 1.0
                elif ev_ref and any(ext in ev_ref for ext in [".php", ".js", ".ts", ".py", ":L"]):
                    state = "corroborated"
                    score = max(score, 0.88)

                saved_rel = sqlite_index_service.replace_cognitive_relation(
                    project_id=project_id,
                    source_id=src,
                    target_id=tgt,
                    relation_type=r_type,
                    epistemic_state=state,
                    confidence_score=score,
                    justification=just,
                    evidence_reference=ev_ref,
                    cycle_id=cycle_id
                )
                persisted_relations.append(saved_rel)

        return {
            "persisted_nodes": persisted_nodes,
            "rejected_nodes": rejected_nodes,
            "persisted_relations": persisted_relations,
            "rejected_relations": rejected_relations,
            "total_persisted": len(persisted_nodes) + len(persisted_relations)
        }

    # =========================================================================
    # 3. Planejador: Formulação de Novas Perguntas Priorizadas (Etapa 5)
    # =========================================================================

    def plan_next_questions(
        self,
        gaps: List[str],
        previous_questions: List[str],
        evidences: Dict[str, Any]
    ) -> List[str]:
        """
        Gera novas perguntas de investigação orientadas diretamente a sanar as lacunas identificadas.
        Garante normalização e deduplicação semântica.
        """
        if not gaps:
            return []

        prev_normalized = {re.sub(r"[^\w\s]", "", q.lower()).strip() for q in previous_questions}
        new_questions = []

        for gap in gaps[:3]:
            # Sintetiza pergunta focada na lacuna
            q_text = f"Investigar evidências para esclarecer: {gap}"
            norm = re.sub(r"[^\w\s]", "", q_text.lower()).strip()
            if norm not in prev_normalized:
                new_questions.append(q_text)
                prev_normalized.add(norm)

        # Se houver símbolos com dependências externas não respondidas
        ext_rels = [r for r in evidences.get("relations", []) if r.get("is_external")]
        if ext_rels and len(new_questions) < 2:
            target_ext = ext_rels[0]["target_name"]
            ext_q = f"Como a dependência externa '{target_ext}' afeta as regras de negócio desta região?"
            norm_ext = re.sub(r"[^\w\s]", "", ext_q.lower()).strip()
            if norm_ext not in prev_normalized:
                new_questions.append(ext_q)

        return new_questions[:3]

    # =========================================================================
    # 4. Coordenador: Decisão de Continuidade & Critérios de Parada (Etapa 6)
    # =========================================================================

    def decide_continuation(
        self,
        round_number: int,
        max_rounds: int,
        tokens_used: int,
        budget_tokens: int,
        evaluation: Dict[str, Any],
        new_questions: List[str],
        previous_rounds: List[Dict[str, Any]]
    ) -> Tuple[str, str]:
        """
        Decide de forma explícita entre:
        - 'continue'
        - 'consolidate'
        - 'stop_limit'
        - 'stop_blocked'
        """
        # 1. Limite de rodadas atingido
        if round_number >= max_rounds:
            return "stop_limit", f"Orçamento máximo de {max_rounds} rodadas foi atingido."

        # 2. Orçamento de tokens atingido
        if tokens_used >= budget_tokens:
            return "stop_limit", f"Orçamento de {budget_tokens} tokens foi atingido."

        # 3. Objetivo plenamente respondido
        if evaluation.get("objective_answered") == "complete" or not new_questions:
            return "consolidate", "O conhecimento adquirido é suficiente para o objetivo e fundamentado em evidências."

        # 4. Estagnação de progresso (duas rodadas consecutivas com progresso insignificante)
        if len(previous_rounds) >= 2:
            last_p = previous_rounds[-1].get("evaluation", {}).get("progress_score", 0.5)
            curr_p = evaluation.get("progress_score", 0.5)
            if last_p < 0.25 and curr_p < 0.25:
                return "stop_blocked", "Investigação interrompida por estagnação: rodadas consecutivas sem novas evidências."

        # 5. Dúvidas relevantes e potencial de aprendizado
        return "continue", f"Existem {len(evaluation.get('gaps', []))} lacunas críticas com evidências adicionais disponíveis para investigação."

    # =========================================================================
    # 5. Consolidador: Persistência Declarativa (.dna-graph/) e SQLite (Etapa 7)
    # =========================================================================

    def consolidate_region_knowledge(
        self,
        project_path: Path,
        project_id: str,
        region_id: str,
        region_name: str,
        cycle_id: str,
        rounds: List[Dict[str, Any]],
        cycle_status: str = "completed"
    ) -> Dict[str, Any]:
        """
        Consolida cumulativamente todos os fatos, inferências e lacunas das rodadas,
        gerando o documento Markdown Obsidian-ready em .dna-graph/regions/{slug}.md
        e persistindo o registro no SQLite.
        """
        # Deduplica cumulativamente os fatos, inferências e desconhecidos
        cumulative_facts = []
        cumulative_inferences = []
        cumulative_unknown = []
        cumulative_open_q = []

        seen_facts = set()
        seen_inf = set()
        seen_unk = set()

        for rnd in rounds:
            und = rnd.get("understanding", {})
            for f in und.get("facts", []):
                if f not in seen_facts:
                    cumulative_facts.append(f)
                    seen_facts.add(f)
            for inf in und.get("inferences", []):
                if inf not in seen_inf:
                    cumulative_inferences.append(inf)
                    seen_inf.add(inf)
            for unk in und.get("unknown", []):
                if unk not in seen_unk:
                    cumulative_unknown.append(unk)
                    seen_unk.add(unk)
            for nq in rnd.get("new_questions", []):
                if nq not in cumulative_open_q:
                    cumulative_open_q.append(nq)

        # Monta Markdown estruturado no padrão Obsidian (conforme guia.txt)
        clean_name = sqlite_index_service.slugify(region_name or region_id)
        dna_dir = project_path / ".dna-graph" / "regions"
        dna_dir.mkdir(parents=True, exist_ok=True)
        doc_file = dna_dir / f"{clean_name}.md"

        now_str = time.strftime("%Y-%m-%dT%H:%M:%S")
        summary_sentence = cumulative_inferences[0] if cumulative_inferences else f"Região '{region_name}' contendo subsistemas e regras de execução do projeto."

        md_lines = [
            "---",
            "type: region",
            f"status: {'evergreen' if cycle_status == 'completed' else 'active'}",
            f"project: \"[[../overview|{project_id}]]\"",
            f"region_id: \"{region_id}\"",
            f"region_name: \"{region_name}\"",
            f"cycle_id: \"{cycle_id}\"",
            f"rounds_executed: {len(rounds)}",
            f"updated_at: \"{now_str}\"",
            "tags:",
            "  - dna-graph",
            "  - cognitive-region",
            f"  - {clean_name}",
            "---\n",
            f"# Conhecimento Consolidado: {region_name}\n",
            f"> **Região Topológica:** `{region_id}`  ",
            f"> **Status do Aprendizado:** `{cycle_status}` ({len(rounds)} rodadas realizadas)  ",
            f"> **Data de Consolidação:** {now_str}\n",
            "## 🎯 Resumo em uma Frase",
            f"{summary_sentence}\n",
            "## 📌 Fatos Observados (Comprovados por Código e Evidências)",
        ]

        if cumulative_facts:
            for f in cumulative_facts:
                md_lines.append(f"- [Fato observável] {f}")
        else:
            md_lines.append("- *Nenhum fato observável registrado.*")

        md_lines.extend([
            "\n## 💡 Regras de Negócio e Mecânicas de Execução Deduzidas",
        ])
        if cumulative_inferences:
            for inf in cumulative_inferences:
                md_lines.append(f"- [Inferência IA] {inf}")
        else:
            md_lines.append("- *Nenhuma inferência registrada.*")

        # Entidades, Contratos e Links Relacionados (Wikilinks Obsidian)
        entities_links = []
        for rnd in rounds:
            for ev in rnd.get("evidences", []):
                if isinstance(ev, dict) and ev.get("name") and ev.get("file"):
                    entities_links.append(f"- [[{ev['file']}|{ev['name']}]] ({ev.get('type', 'símbolo')})")
                elif isinstance(ev, dict) and ev.get("source_file"):
                    entities_links.append(f"- [[{ev['source_file']}]] -> `{ev.get('type', 'relação')}` -> [[{ev.get('target_name', 'alvo')}]]")

        if entities_links:
            seen_el = set()
            dedup_el = []
            for el in entities_links:
                if el not in seen_el:
                    dedup_el.append(el)
                    seen_el.add(el)
            md_lines.extend([
                "\n## 🔗 Entidades, Contratos e Links Relacionados",
                *dedup_el[:15]
            ])

        md_lines.extend([
            "\n## ❓ Desconhecido & Lacunas Identificadas",
        ])
        if cumulative_unknown:
            for unk in cumulative_unknown:
                md_lines.append(f"- [Desconhecido] {unk}")
        else:
            md_lines.append("- *Nenhuma lacuna crítica aberta.*")

        md_lines.extend([
            "\n## 🧭 Próximos Passos & Perguntas de Investigação",
        ])
        if cumulative_open_q:
            for q in cumulative_open_q:
                md_lines.append(f"- {q}")
        else:
            md_lines.append("- *Todas as perguntas investigadas foram respondidas.*")

        md_lines.extend([
            "\n## 📜 Histórico de Auditoria das Rodadas",
        ])
        for rnd in rounds:
            dec = rnd.get("decision", "continue")
            reason = rnd.get("decision_reason", "")
            md_lines.append(f"### Rodada {rnd.get('round_number')}: {rnd.get('objective')}")
            md_lines.append(f"- **Decisão:** `{dec}` — *{reason}*")
            md_lines.append(f"- **Consumo:** {rnd.get('tokens_used', 0)} tokens | Duração: {rnd.get('duration_ms', 0)}ms\n")

        full_md = "\n".join(md_lines)
        doc_file.write_text(full_md, encoding="utf-8")

        summary = f"Região '{region_name}' consolidada com {len(cumulative_facts)} fatos comprovados e {len(cumulative_inferences)} inferências."

        # Salva no SQLite
        return sqlite_index_service.save_or_update_region_knowledge(
            project_id=project_id,
            region_id=region_id,
            region_name=region_name,
            summary=summary,
            consolidated_markdown=full_md,
            facts=cumulative_facts,
            inferences=cumulative_inferences,
            unknown=cumulative_unknown,
            open_questions=cumulative_open_q,
            last_cycle_id=cycle_id,
            rounds_count=len(rounds),
            maturity_level="consolidated" if cycle_status == "completed" else "partial"
        )

    # =========================================================================
    # 6. Orquestrador do Ciclo Completo (API de Execução)
    # =========================================================================

    def start_cycle(
        self,
        project_id: str,
        region_id: str,
        region_name: Optional[str] = None,
        objective: Optional[str] = None,
        max_rounds: int = 3,
        budget_tokens: int = 16000
    ) -> Dict[str, Any]:
        """Inicia um novo ciclo investigativo para a região (Etapa 1)."""
        project_id = sqlite_index_service.normalize_project_id(project_id)
        reg_name = region_name or region_id.split(":")[-1]

        default_obj = f"Compreender as responsabilidades, fluxo de dados e regras de negócio da região '{reg_name}'."
        obj = objective or default_obj

        cycle = sqlite_index_service.create_cognitive_cycle(
            project_id=project_id,
            region_id=region_id,
            region_name=reg_name,
            objective=obj,
            max_rounds=max_rounds,
            budget_tokens=budget_tokens
        )

        # Registra a primeira pergunta de investigação
        sqlite_index_service.save_cognitive_question(
            cycle_id=cycle["id"],
            project_id=project_id,
            region_id=region_id,
            question_text=f"Quais entidades compõem a região '{reg_name}' e como elas se comunicam?",
            source_round=1,
            status="pending"
        )

        return cycle

    async def execute_step(
        self,
        cycle_id: str,
        project_path: Path
    ) -> Dict[str, Any]:
        """
        Executa uma única rodada do ciclo (Etapas 2 a 6).
        Se a decisão for consolidar ou parar, executa automaticamente a Etapa 7.
        """
        start_time = time.time()
        cycle = sqlite_index_service.get_cognitive_cycle(cycle_id)
        if not cycle:
            raise ValueError(f"Ciclo cognitivo '{cycle_id}' não encontrado.")

        if cycle["status"] in ["completed", "budget_exhausted", "blocked"]:
            return {
                "cycle": cycle,
                "message": f"Ciclo já finalizado com status '{cycle['status']}'."
            }

        round_num = cycle["current_round"] + 1
        project_id = cycle["project_id"]
        region_id = cycle["region_id"]
        region_name = cycle["region_name"]

        # Busca perguntas pendentes para esta rodada
        questions_records = sqlite_index_service.get_cycle_questions(cycle_id)
        pending_questions = [q for q in questions_records if q["status"] == "pending"]

        if pending_questions:
            current_q_texts = [q["question_text"] for q in pending_questions[:3]]
            for q in pending_questions[:3]:
                sqlite_index_service.update_cognitive_question(q["id"], status="in_progress")
        else:
            current_q_texts = [f"Aprofundar investigação de regras e persistência em '{region_name}'."]

        # Etapa 2: Coleta de evidências
        evidences = self.gather_region_evidences(
            project_id=project_id,
            region_id=region_id,
            question_focus=current_q_texts[0],
            project_path=project_path
        )

        # Recupera rodadas anteriores para contexto
        previous_rounds = sqlite_index_service.get_cycle_rounds(cycle_id)
        prev_und = previous_rounds[-1]["understanding"] if previous_rounds else None

        # Etapas 3 e 4: Compreensão provisória e Auto-avaliação
        understanding, evaluation = await self.analyze_round(
            objective=cycle["objective"],
            questions=current_q_texts,
            evidences=evidences,
            previous_understanding=prev_und
        )

        # Enriquecimento Cognitivo da Topologia (Validador de Conhecimento e Anti-Alucinação)
        proposed_rels = understanding.get("proposed_relations", [])
        proposed_nds = understanding.get("proposed_nodes", [])
        enrichment_result = self.validate_and_persist_enrichment(
            project_id=project_id,
            cycle_id=cycle_id,
            region_id=region_id,
            proposed_relations=proposed_rels,
            proposed_nodes=proposed_nds,
            evidences=evidences
        )

        # Etapa 5: Formular novas perguntas para as lacunas
        all_asked = [q["question_text"] for q in questions_records]
        new_questions = self.plan_next_questions(evaluation.get("gaps", []), all_asked, evidences)

        # Registra novas perguntas no banco
        for nq in new_questions:
            sqlite_index_service.save_cognitive_question(
                cycle_id=cycle_id,
                project_id=project_id,
                region_id=region_id,
                question_text=nq,
                source_round=round_num + 1,
                status="pending"
            )

        # Atualiza status das perguntas desta rodada como respondidas
        for q in pending_questions[:3]:
            sqlite_index_service.update_cognitive_question(
                q["id"],
                status="answered",
                answered_round=round_num,
                answer_summary=understanding.get("facts", ["Respondido com base em AST"])[0]
            )

        duration_ms = int((time.time() - start_time) * 1000)
        tokens_est = 400 + len(json.dumps(evidences)) // 4

        # Etapa 6: Decisão de continuidade
        decision, decision_reason = self.decide_continuation(
            round_number=round_num,
            max_rounds=cycle["max_rounds"],
            tokens_used=cycle["tokens_used"] + tokens_est,
            budget_tokens=cycle["budget_tokens"],
            evaluation=evaluation,
            new_questions=new_questions,
            previous_rounds=previous_rounds
        )

        # Salva o registro completo da rodada
        round_record = sqlite_index_service.save_cognitive_round(
            cycle_id=cycle_id,
            round_number=round_num,
            objective=f"Rodada {round_num}: {current_q_texts[0]}",
            questions=current_q_texts,
            evidences=evidences.get("symbols", [])[:15] + evidences.get("relations", [])[:10],
            understanding=understanding,
            evaluation=evaluation,
            new_questions=new_questions,
            decision=decision,
            decision_reason=decision_reason,
            tokens_used=tokens_est,
            duration_ms=duration_ms
        )

        all_rounds_now = previous_rounds + [round_record]

        # Etapa 7: Consolidação se finalizado
        if decision != "continue":
            cycle_status_map = {
                "consolidate": "completed",
                "stop_limit": "budget_exhausted",
                "stop_blocked": "blocked"
            }
            final_status = cycle_status_map.get(decision, "completed")
            sqlite_index_service.update_cognitive_cycle(cycle_id, {"status": final_status})

            consolidated = self.consolidate_region_knowledge(
                project_path=project_path,
                project_id=project_id,
                region_id=region_id,
                region_name=region_name,
                cycle_id=cycle_id,
                rounds=all_rounds_now,
                cycle_status=final_status
            )
            return {
                "cycle": sqlite_index_service.get_cognitive_cycle(cycle_id),
                "round": round_record,
                "consolidated": consolidated,
                "enrichment": enrichment_result,
                "is_finished": True
            }

        return {
            "cycle": sqlite_index_service.get_cognitive_cycle(cycle_id),
            "round": round_record,
            "enrichment": enrichment_result,
            "is_finished": False
        }

    async def run_to_completion(
        self,
        cycle_id: str,
        project_path: Path
    ) -> Dict[str, Any]:
        """
        Executa rodadas consecutivas de forma autônoma até que o ciclo atinja
        a consolidação, o limite de orçamento ou condição de parada.
        """
        results = []
        is_finished = False

        while not is_finished:
            step_result = await self.execute_step(cycle_id, project_path)
            results.append(step_result.get("round"))
            is_finished = step_result.get("is_finished", False)

        final_cycle = sqlite_index_service.get_cognitive_cycle(cycle_id)
        region_id = final_cycle["region_id"]
        knowledge = sqlite_index_service.get_region_knowledge(final_cycle["project_id"], region_id)

        return {
            "cycle": final_cycle,
            "rounds_executed": len(results),
            "rounds": results,
            "knowledge": knowledge
        }

    async def learn_primary_regions(
        self,
        project_path: Path,
        project_id: Optional[str] = None,
        max_regions: int = 5,
        rounds_per_region: int = 2
    ) -> Dict[str, Any]:
        """
        Descobre automaticamente as principais regiões/componentes de código do projeto
        e executa ciclos cognitivos iterativos com coleta cirúrgica de trechos de código,
        consolidando a memória viva profunda em .dna-graph/regions/*.md e o MOC em README.md.
        """
        project_id = sqlite_index_service.normalize_project_id(project_id or project_path)

        # 1. Descobre as principais regiões no SQLite baseado nos arquivos de código
        with sqlite_index_service.get_connection() as conn:
            file_rows = conn.execute("""
                SELECT relative_path, region, language, file_type
                FROM files
                WHERE project_id = ? AND file_type = 'code'
                ORDER BY size_bytes DESC;
            """, (project_id,)).fetchall()

        if not file_rows:
            return {"status": "error", "message": "Nenhum arquivo de código indexado para este projeto."}

        # Agrupa os caminhos em componentes estruturais reais (1º e 2º nível de pasta)
        component_counts: Dict[str, int] = {}
        for r in file_rows:
            p = r["relative_path"].replace("\\", "/").strip("/")
            parts = p.split("/")
            if len(parts) >= 2:
                comp_id = f"comp:{parts[0]}/{parts[1]}"
            else:
                comp_id = f"comp:{parts[0]}"
            component_counts[comp_id] = component_counts.get(comp_id, 0) + 1

        # Ordena componentes priorizando camadas ricas em regras (services, controllers, models, traits, livewire)
        sorted_comps = sorted(
            component_counts.items(),
            key=lambda x: (
                0 if any(k in x[0].lower() for k in ["service", "controller", "http", "model", "trait", "livewire", "api", "domain", "logic", "ai"]) else 1,
                -x[1]
            )
        )

        selected_regions = [c[0] for c in sorted_comps[:max_regions]]
        results: Dict[str, Any] = {}

        for reg_id in selected_regions:
            reg_name = reg_id.split(":")[-1]
            # Cria ou busca ciclo
            cycle = self.start_cycle(
                project_id=project_id,
                region_id=reg_id,
                region_name=reg_name,
                objective=f"Investigar em profundidade a responsabilidade, regras de negócio e fluxos de código de '{reg_name}'.",
                max_rounds=rounds_per_region,
                budget_tokens=16000
            )

            # Executa até a conclusão
            res = await self.run_to_completion(cycle["id"], project_path)
            results[reg_id] = {
                "cycle_id": cycle["id"],
                "status": res["cycle"]["status"],
                "rounds_executed": res["rounds_executed"],
                "summary": res.get("knowledge", {}).get("summary", "")
            }

        # Gera MOC (Map of Content) em .dna-graph/regions/README.md
        dna_dir = project_path / ".dna-graph" / "regions"
        dna_dir.mkdir(parents=True, exist_ok=True)
        moc_file = dna_dir / "README.md"

        now_str = time.strftime("%Y-%m-%dT%H:%M:%S")
        moc_lines = [
            "---",
            "type: moc",
            f"project: \"[[../overview|{project_id}]]\"",
            f"updated_at: \"{now_str}\"",
            "tags:",
            "  - dna-graph",
            "  - moc",
            "  - regions",
            "---\n",
            "# MOC — Regiões Cognitivas e Regras Profundas de Negócio\n",
            "> Mapa de Conteúdo (MOC) consolidando o aprendizado iterativo profundo por região topológica.\n",
            "## 🧭 Regiões Investigadas e Consolidadas\n"
        ]

        for reg_id in selected_regions:
            clean_name = sqlite_index_service.slugify(reg_id.split(":")[-1] or reg_id)
            reg_info = results.get(reg_id, {})
            moc_lines.append(f"- [[{clean_name}|{reg_id.split(':')[-1]}]] — *{reg_info.get('summary', 'Conhecimento consolidado')}*")

        moc_lines.extend([
            "\n## 🔗 Links Principais do Sistema",
            "- [[../overview|Visão Geral do Produto]]",
            "- [[../domains|Domínios de Negócio & Bounded Contexts]]",
            "- [[../architecture|Arquitetura de Software]]",
            "- [[../components|Catálogo de Componentes]]\n"
        ])

        moc_file.write_text("\n".join(moc_lines), encoding="utf-8")

        return {
            "status": "success",
            "project_id": project_id,
            "regions_learned": len(selected_regions),
            "regions": results,
            "moc_file": str(moc_file)
        }

iterative_cognitive_service = IterativeCognitiveService()

