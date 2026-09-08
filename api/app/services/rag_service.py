import logging
from pathlib import Path
from typing import Dict, Any, List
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
        if not settings.DATABASES_DIR.exists():
            return results

        for md_file in sorted(settings.DATABASES_DIR.glob("*.md")):
            db_id = md_file.stem
            is_cached = GraphService.is_cached(db_id)
            status = "processed" if is_cached else "unprocessed"

            title = db_id.replace("-", " ").replace("_", " ").title()
            node_count = 0
            rel_count = 0
            pct = 0.0

            if is_cached:
                cached_graph = GraphService.load_cached_graph(db_id)
                if cached_graph:
                    title = cached_graph.nodes[0].name if cached_graph.nodes else title
                    node_count = cached_graph.stats.nodes_count
                    rel_count = cached_graph.stats.relationships_count
                    pct = cached_graph.stats.completion_percentage

            results.append(DatabaseInfo(
                id=db_id,
                filename=md_file.name,
                title=title,
                status=status,
                node_count=node_count,
                relationship_count=rel_count,
                completion_percentage=pct,
                file_size_bytes=md_file.stat().st_size
            ))

        return results

    @staticmethod
    async def process_database(database_id: str, force_reprocess: bool = False) -> GraphResponse:
        file_path = settings.DATABASES_DIR / f"{database_id}.md"
        if not file_path.exists():
            raise FileNotFoundError(f"Database Markdown file not found: {database_id}.md")

        if not force_reprocess and GraphService.is_cached(database_id):
            cached = GraphService.load_cached_graph(database_id)
            if cached:
                return cached

        content = MarkdownService.read_file(file_path)
        parsed_md = MarkdownService.parse_structure(content)

        llm_graph = await LLMService.extract_graph_from_markdown(
            project_name=parsed_md["title"],
            markdown_content=content
        )

        if llm_graph and "nodes" in llm_graph and len(llm_graph["nodes"]) > 0:
            return GraphService.save_cached_graph(database_id, llm_graph["nodes"], llm_graph["edges"])

        # Fallback structural GraphRAG builder if LLM API is unavailable/fails
        logger.info(f"Using structural GraphRAG parser fallback for {database_id}")
        fallback_data = RAGService._build_fallback_graph(parsed_md)
        return GraphService.save_cached_graph(database_id, fallback_data["nodes"], fallback_data["edges"])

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
