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
        from app.services.sqlite_index_service import sqlite_index_service
        results: List[DatabaseInfo] = []
        target_dir = settings.get_target_project_path()
        seen_ids = set()

        if target_dir.exists():
            proj_id = GraphService.slugify(target_dir.name)
            seen_ids.add(proj_id)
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

        try:
            with sqlite_index_service.get_connection() as conn:
                rows = conn.execute("SELECT id, name, root_path FROM projects ORDER BY updated_at DESC").fetchall()
                for r in rows:
                    p_id = r["id"]
                    if p_id in seen_ids or "mock" in p_id or "test" in p_id:
                        continue
                    root = Path(r["root_path"])
                    if not root.exists() or not root.is_dir():
                        continue
                    seen_ids.add(p_id)
                    is_cached = GraphService.is_cached(p_id)
                    node_count = 0
                    rel_count = 0
                    pct = 0.0
                    if is_cached:
                        cached_graph = GraphService.load_cached_graph(p_id)
                        if cached_graph:
                            node_count = cached_graph.stats.nodes_count
                            rel_count = cached_graph.stats.relationships_count
                            pct = cached_graph.stats.completion_percentage
                    results.append(DatabaseInfo(
                        id=p_id,
                        filename=f"Projeto: {r['name']}",
                        title=r["name"],
                        status="processed" if is_cached else "unprocessed",
                        node_count=node_count,
                        relationship_count=rel_count,
                        completion_percentage=pct,
                        file_size_bytes=0
                    ))
        except Exception:
            pass

        return results

    @staticmethod
    async def process_database(database_id: str, force_reprocess: bool = False) -> GraphResponse:
        from app.services.sqlite_index_service import sqlite_index_service
        from app.services.code_parser_service import code_parser_service
        from app.services.overview_agent import overview_agent
        from app.services.git_analyzer_service import git_analyzer_service

        target_dir = settings.get_target_project_path()
        proj_id = sqlite_index_service.normalize_project_id(target_dir)

        # Se database_id for um projeto registrado no banco SQLite
        with sqlite_index_service.get_connection() as conn:
            proj_row = conn.execute("SELECT root_path FROM projects WHERE id = ?", (database_id,)).fetchone()
            if proj_row and Path(proj_row["root_path"]).exists():
                target_dir = Path(proj_row["root_path"])
                proj_id = database_id

        # Se for o projeto adicionado ou visão geral
        if database_id in (proj_id, "overview", target_dir.name):
            if not force_reprocess and GraphService.is_cached(proj_id):
                cached = GraphService.load_cached_graph(proj_id)
                if cached:
                    return cached

            summary = code_parser_service.scan_and_index_project(target_dir, proj_id)
            git_analyzer_service.analyze_and_index_git(target_dir, proj_id)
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

        from app.services.topology_engine_service import topology_engine_service
        macro_topo = topology_engine_service.get_macro_topology(proj_id)

        raw_nodes = []
        raw_edges = []

        status_by_risk = {
            "critical": "blocked",
            "high": "in_progress",
            "medium": "pending",
            "low": "completed"
        }

        for n in macro_topo["nodes"]:
            risk = n.get("metrics", {}).get("risk_level", "low")
            raw_nodes.append({
                "id": n["id"],
                "name": n["name"],
                "label": n.get("label", n["name"]),
                "type": n.get("type", "structural_component"),
                "status": status_by_risk.get(risk, "completed"),
                "description": f"Componente Estrutural: {n.get('metrics', {}).get('files_count', 0)} arquivos, {n.get('metrics', {}).get('symbols_count', 0)} símbolos, {n.get('metrics', {}).get('commits_count', 0)} commits.",
                "level": n.get("level", 0),
                "region": n.get("region", "backend"),
                "region_label": n.get("region_label"),
                "region_color": n.get("region_color"),
                "region_centroid": n.get("region_centroid"),
                "box_id": n.get("box_id", n.get("region", "backend")),
                "metadata": n.get("metrics", {})
            })

        for e in macro_topo["edges"]:
            raw_edges.append({
                "source": e["source"],
                "target": e["target"],
                "type": e["type"],
                "label": e["label"],
                "directed": True,
                "weight": e.get("weight", 1),
                "is_cross_region": e.get("is_cross_region", False),
                "cross_regions": e.get("cross_regions", [])
            })

        boxes = macro_topo.get("bounding_boxes", [])
        levels = macro_topo.get("levels", [])
        graph_resp = GraphService.save_cached_graph(proj_id, raw_nodes, raw_edges, bounding_boxes=boxes, levels=levels)
        return graph_resp

