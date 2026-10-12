import logging
from pathlib import Path
from typing import Dict, Any, List, Optional
from app.core.config import settings
from app.services.markdown_service import MarkdownService
from app.services.llm_service import LLMService
from app.services.graph_service import GraphService
from app.schemas.graph import GraphResponse, DatabaseInfo

logger = logging.getLogger(__name__)

class RAGService:
    @staticmethod
    def list_databases() -> List[DatabaseInfo]:
        results: List[DatabaseInfo] = []
        target_dir = settings.get_target_project_path()
        if not target_dir.exists():
            return results

        proj_id = GraphService.slugify(target_dir.name)
        is_cached = GraphService.is_cached(proj_id)
        status = "processed" if is_cached else "unprocessed"

        node_count = 0
        rel_count = 0
        pct = 0.0

        if is_cached:
            cached_graph = GraphService.load_cached_graph(proj_id)
            if cached_graph:
                node_count = cached_graph.stats.nodes_count
                rel_count = cached_graph.stats.relationships_count
                pct = cached_graph.stats.completion_percentage

        results.append(DatabaseInfo(
            id=proj_id,
            filename=f"Projeto: {target_dir.name}",
            title=target_dir.name,
            status=status,
            node_count=node_count,
            relationship_count=rel_count,
            completion_percentage=pct,
            file_size_bytes=0
        ))

        return results

    @staticmethod
    async def process_database(database_id: str, force_reprocess: bool = False) -> GraphResponse:
        target_dir = settings.get_target_project_path()
        proj_id = GraphService.slugify(target_dir.name)

        # Se for o projeto adicionado ou visão geral
        if database_id in (proj_id, "overview", target_dir.name):
            if not force_reprocess and GraphService.is_cached(proj_id):
                cached = GraphService.load_cached_graph(proj_id)
                if cached:
                    return cached

            from app.services.code_parser_service import code_parser_service
            from app.services.overview_agent import overview_agent
            from app.services.sqlite_index_service import sqlite_index_service

            proj_id = sqlite_index_service.normalize_project_id(target_dir)
            summary = code_parser_service.scan_and_index_project(target_dir, proj_id)
            await overview_agent.generate_overview(target_dir, proj_id)
            graph = await RAGService.build_minimum_pilot_graph(target_dir, summary, proj_id)
            return graph

        # Caso seja uma base específica em cache
        if not force_reprocess and GraphService.is_cached(database_id):
            cached = GraphService.load_cached_graph(database_id)
            if cached:
                return cached

        # Fallback: processa o projeto
        return await RAGService.process_database(proj_id, force_reprocess=force_reprocess)


    @staticmethod
    def _build_fallback_graph(parsed_md: Dict[str, Any]) -> Dict[str, Any]:
        proj_title = parsed_md["title"]
        proj_id = GraphService.slugify(proj_title)

        nodes: List[Dict[str, Any]] = [
            {
                "id": proj_id,
                "name": proj_title,
                "type": "Project",
                "status": "in_progress",
                "description": f"Escopo principal do projeto {proj_title}.",
                "level": 0
            }
        ]
        edges: List[Dict[str, Any]] = []
        module_nodes: List[str] = []

        statuses = ["completed", "in_progress", "pending", "blocked"]
        idx = 0

        for sec in parsed_md["sections"]:
            sec_header = sec["header"]
            sec_id = GraphService.slugify(f"{proj_id}_{sec_header}")

            nodes.append({
                "id": sec_id,
                "name": sec_header,
                "type": "Module",
                "status": statuses[idx % len(statuses)],
                "description": f"Módulo do projeto: {sec_header}",
                "level": 1
            })
            idx += 1

            edges.append({
                "source": proj_id,
                "target": sec_id,
                "type": "possui",
                "label": "possui módulo"
            })
            module_nodes.append(sec_id)

            prev_item_id = None
            for item in sec["items"]:
                item_name = item.split(":")[0] if ":" in item else item[:40]
                item_id = GraphService.slugify(f"{sec_id}_{item_name}")

                nodes.append({
                    "id": item_id,
                    "name": item_name,
                    "type": "Feature" if len(item_name) > 15 else "Step",
                    "status": statuses[(idx + len(item_name)) % len(statuses)],
                    "description": item,
                    "level": 2
                })

                edges.append({
                    "source": sec_id,
                    "target": item_id,
                    "type": "possui",
                    "label": "contém etapa"
                })

                if prev_item_id:
                    edges.append({
                        "source": item_id,
                        "target": prev_item_id,
                        "type": "depende_de",
                        "label": "depende de"
                    })
                prev_item_id = item_id

        # Cross module dependency linking
        if len(module_nodes) >= 2:
            for i in range(1, len(module_nodes)):
                edges.append({
                    "source": module_nodes[i],
                    "target": module_nodes[i - 1],
                    "type": "depende_de",
                    "label": "depende de"
                })

        return {"nodes": nodes, "edges": edges}

    @staticmethod
    async def build_minimum_pilot_graph(
        project_path: Path,
        index_summary: Dict[str, Any],
        project_id: Optional[str] = None
    ) -> GraphResponse:
        from app.services.sqlite_index_service import sqlite_index_service

        proj_id = project_id or sqlite_index_service.normalize_project_id(project_path)
        proj_name = project_path.name

        raw_nodes: List[Dict[str, Any]] = [
            {
                "id": proj_id,
                "name": f"Projeto {proj_name}",
                "type": "Project",
                "status": "completed",
                "description": f"Repositório sob análise: {project_path}",
                "level": 0
            },
            {
                "id": f"{proj_id}_overview",
                "name": "Visão Geral (.dna-graph/overview.md)",
                "type": "Module",
                "status": "completed",
                "description": "Memória Cognitiva Declarativa de Visão do Produto",
                "level": 1
            },
            {
                "id": f"{proj_id}_code_ast",
                "name": f"Código & AST ({index_summary.get('code_files', 0)} arquivos)",
                "type": "Module",
                "status": "completed",
                "description": f"{index_summary.get('total_symbols', 0)} símbolos extraídos via AST determinística sem uso de LLM",
                "level": 1
            },
            {
                "id": f"{proj_id}_docs",
                "name": f"Documentação ({index_summary.get('doc_files', 0)} arquivos)",
                "type": "Module",
                "status": "completed",
                "description": "Arquivos Markdown/Texto lidos como contexto de entrada",
                "level": 1
            },
            {
                "id": f"{proj_id}_configs",
                "name": f"Configurações ({index_summary.get('config_files', 0)} arquivos)",
                "type": "Module",
                "status": "completed",
                "description": "Arquivos de configuração e build detectados",
                "level": 1
            }
        ]

        raw_edges: List[Dict[str, Any]] = [
            {"source": proj_id, "target": f"{proj_id}_overview", "type": "possui", "label": "contém memória"},
            {"source": proj_id, "target": f"{proj_id}_code_ast", "type": "possui", "label": "contém código"},
            {"source": proj_id, "target": f"{proj_id}_docs", "type": "possui", "label": "contém docs"},
            {"source": proj_id, "target": f"{proj_id}_configs", "type": "possui", "label": "contém configs"},
            {"source": f"{proj_id}_overview", "target": f"{proj_id}_code_ast", "type": "depende_de", "label": "baseado em"}
        ]

        # Add top symbols as Level 2 nodes filtered by project
        symbols = sqlite_index_service.get_all_symbols(proj_id)
        routes = [
            s for s in symbols
            if s["symbol_type"] == "route" and not ("{$" in s["name"] or "${" in s["name"] or s["name"].count("{") != s["name"].count("}"))
        ]
        classes = [s for s in symbols if s["symbol_type"] == "class"]
        tables = [s for s in symbols if s["symbol_type"] == "table"]

        for idx, r in enumerate(routes[:10]):
            r_id = GraphService.slugify(f"{proj_id}_route_{r['name']}_{idx}")
            raw_nodes.append({
                "id": r_id,
                "name": r["signature"] or r["name"],
                "type": "Feature",
                "status": "completed",
                "description": f"Rota de API extraída por AST ({r['relative_path']}:L{r['line_start']})",
                "level": 2
            })
            raw_edges.append({
                "source": f"{proj_id}_code_ast",
                "target": r_id,
                "type": "possui",
                "label": "rota api"
            })

        for idx, c in enumerate(classes[:10]):
            c_id = GraphService.slugify(f"{proj_id}_class_{c['name']}_{idx}")
            raw_nodes.append({
                "id": c_id,
                "name": f"Class {c['name']}",
                "type": "Entity",
                "status": "completed",
                "description": f"Classe extraída por AST ({c['relative_path']}:L{c['line_start']})",
                "level": 2
            })
            raw_edges.append({
                "source": f"{proj_id}_code_ast",
                "target": c_id,
                "type": "possui",
                "label": "classe"
            })

        for idx, t in enumerate(tables[:8]):
            t_id = GraphService.slugify(f"{proj_id}_table_{t['name']}_{idx}")
            raw_nodes.append({
                "id": t_id,
                "name": f"Tabela {t['name']}",
                "type": "Entity",
                "status": "completed",
                "description": f"Tabela de banco extraída por AST ({t['relative_path']}:L{t['line_start']})",
                "level": 2
            })
            raw_edges.append({
                "source": f"{proj_id}_code_ast",
                "target": t_id,
                "type": "possui",
                "label": "tabela"
            })

        graph_resp = GraphService.save_cached_graph(proj_id, raw_nodes, raw_edges)
        return graph_resp

