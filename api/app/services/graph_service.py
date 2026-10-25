import json
import re
from pathlib import Path
from typing import Dict, Any, Optional, List
import networkx as nx
from app.core.config import settings
from app.schemas.graph import GraphResponse, Node, Edge, GraphStats, NodeDetailResponse, NodeStatus

class GraphService:
    @staticmethod
    def get_cache_path(database_id: str) -> Path:
        return settings.CACHE_DIR / f"{database_id}_graph.json"

    @staticmethod
    def is_cached(database_id: str) -> bool:
        path = GraphService.get_cache_path(database_id)
        return path.exists() and path.stat().st_size > 0

    @staticmethod
    def load_cached_graph(database_id: str) -> Optional[GraphResponse]:
        cache_path = GraphService.get_cache_path(database_id)
        if not cache_path.exists():
            return None
        try:
            data = json.loads(cache_path.read_text(encoding="utf-8"))
            boxes = data.get("bounding_boxes", [])
            levels = data.get("levels", [])
            return GraphService.build_graph_response(database_id, data["nodes"], data["edges"], bounding_boxes=boxes, levels=levels)
        except Exception:
            return None

    @staticmethod
    def save_cached_graph(database_id: str, nodes: List[Dict[str, Any]], edges: List[Dict[str, Any]], bounding_boxes: Optional[List[Dict[str, Any]]] = None, levels: Optional[List[Dict[str, Any]]] = None) -> GraphResponse:
        cache_path = GraphService.get_cache_path(database_id)
        graph_resp = GraphService.build_graph_response(database_id, nodes, edges, bounding_boxes=bounding_boxes, levels=levels)
        data = {
            "database_id": database_id,
            "nodes": [n.model_dump() for n in graph_resp.nodes],
            "edges": [e.model_dump() for e in graph_resp.edges],
            "stats": graph_resp.stats.model_dump(),
            "bounding_boxes": graph_resp.bounding_boxes,
            "levels": graph_resp.levels
        }
        cache_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
        return graph_resp

    @staticmethod
    def clear_cache(database_id: str) -> bool:
        cache_path = GraphService.get_cache_path(database_id)
        if cache_path.exists():
            cache_path.unlink()
            return True
        return False

    @staticmethod
    def get_ignored_path() -> Path:
        return settings.CACHE_DIR / "ignored_databases.json"

    @staticmethod
    def get_ignored_databases() -> set:
        path = GraphService.get_ignored_path()
        if not path.exists():
            return set()
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            return set(data)
        except Exception:
            return set()

    @staticmethod
    def ignore_database(database_id: str):
        ignored = GraphService.get_ignored_databases()
        ignored.add(database_id)
        path = GraphService.get_ignored_path()
        path.write_text(json.dumps(list(ignored), indent=2), encoding="utf-8")

    @staticmethod
    def clear_ignored():
        path = GraphService.get_ignored_path()
        if path.exists():
            path.unlink()

    @staticmethod
    def slugify(text: str) -> str:
        text = text.lower().strip()
        text = re.sub(r"[^\w\s-]", "", text)
        return re.sub(r"[\s_-]+", "_", text)

    @staticmethod
    def build_graph_response(database_id: str, raw_nodes: List[Dict[str, Any]], raw_edges: List[Dict[str, Any]], bounding_boxes: Optional[List[Dict[str, Any]]] = None, levels: Optional[List[Dict[str, Any]]] = None) -> GraphResponse:
        nodes: List[Node] = []
        node_map: Dict[str, Node] = {}

        for rn in raw_nodes:
            n_id = rn.get("id") or GraphService.slugify(rn.get("name", "node"))
            status = rn.get("status", "pending")
            if status not in ["pending", "in_progress", "completed", "blocked"]:
                status = "pending"

            node = Node(
                id=n_id,
                name=rn.get("name", n_id),
                label=rn.get("label") or rn.get("name", n_id),
                type=rn.get("type", "Feature"),
                status=status,
                description=rn.get("description", ""),
                level=rn.get("level", 0),
                region=rn.get("region", "backend"),
                region_label=rn.get("region_label"),
                region_color=rn.get("region_color"),
                region_centroid=rn.get("region_centroid"),
                box_id=rn.get("box_id", rn.get("region", "backend")),
                metadata=rn.get("metadata", {})
            )
            nodes.append(node)
            node_map[node.id] = node

        edges: List[Edge] = []
        for re_item in raw_edges:
            src = re_item.get("source")
            tgt = re_item.get("target")
            if src in node_map and tgt in node_map:
                edge = Edge(
                    source=src,
                    target=tgt,
                    type=re_item.get("type", "relates_to"),
                    label=re_item.get("label") or re_item.get("type", "relates_to").replace("_", " "),
                    directed=re_item.get("directed", True),
                    weight=re_item.get("weight", 1),
                    is_cross_region=re_item.get("is_cross_region", False),
                    cross_regions=re_item.get("cross_regions", [])
                )
                edges.append(edge)

        # Calculate Statistics & Regional breakdown
        total = len(nodes)
        completed = sum(1 for n in nodes if n.status == "completed")
        in_progress = sum(1 for n in nodes if n.status == "in_progress")
        pending = sum(1 for n in nodes if n.status == "pending")
        blocked = sum(1 for n in nodes if n.status == "blocked")
        pct = round((completed / total * 100.0), 1) if total > 0 else 0.0

        region_counts: Dict[str, int] = {}
        for n in nodes:
            reg = n.region or "backend"
            region_counts[reg] = region_counts.get(reg, 0) + 1

        regions_list = []
        for reg, cnt in sorted(region_counts.items(), key=lambda x: x[1], reverse=True):
            sample = next((n for n in nodes if n.region == reg), None)
            regions_list.append({
                "id": reg,
                "label": sample.region_label if (sample and sample.region_label) else reg.capitalize(),
                "color": sample.region_color if (sample and sample.region_color) else "#10b981",
                "count": cnt
            })

        boxes = bounding_boxes or []
        resolved_levels = levels or (boxes[0].get("levels") if boxes and isinstance(boxes[0], dict) and "levels" in boxes[0] else [])

        stats = GraphStats(
            nodes_count=total,
            relationships_count=len(edges),
            completed=completed,
            in_progress=in_progress,
            pending=pending,
            blocked=blocked,
            completion_percentage=pct,
            regions=region_counts,
            regions_list=regions_list,
            bounding_boxes_count=len(boxes)
        )

        return GraphResponse(
            database_id=database_id,
            nodes=nodes,
            edges=edges,
            stats=stats,
            bounding_boxes=boxes,
            levels=resolved_levels
        )

    @staticmethod
    def get_node_details(graph: GraphResponse, node_id: str) -> Optional[NodeDetailResponse]:
        node_map = {n.id: n for n in graph.nodes}
        target_node = node_map.get(node_id)
        if not target_node:
            return None

        depends_on: List[Node] = []
        blocks: List[Node] = []
        sub_nodes: List[Node] = []
        parent_node: Optional[Node] = None

        for edge in graph.edges:
            if edge.type in ["depende_de", "depends_on"]:
                if edge.source == node_id and edge.target in node_map:
                    depends_on.append(node_map[edge.target])
                elif edge.target == node_id and edge.source in node_map:
                    blocks.append(node_map[edge.source])
            elif edge.type in ["bloqueia", "blocks"]:
                if edge.source == node_id and edge.target in node_map:
                    blocks.append(node_map[edge.target])
                elif edge.target == node_id and edge.source in node_map:
                    depends_on.append(node_map[edge.source])
            elif edge.type in ["possui", "contains", "parent_of"]:
                if edge.source == node_id and edge.target in node_map:
                    sub_nodes.append(node_map[edge.target])
                elif edge.target == node_id and edge.source in node_map:
                    parent_node = node_map[edge.source]

        return NodeDetailResponse(
            node=target_node,
            depends_on=depends_on,
            blocks=blocks,
            sub_nodes=sub_nodes,
            parent_node=parent_node
        )

    @staticmethod
    def update_node_status(database_id: str, node_id: str, new_status: NodeStatus) -> Optional[GraphResponse]:
        graph = GraphService.load_cached_graph(database_id)
        if not graph:
            return None

        updated = False
        raw_nodes = []
        for n in graph.nodes:
            ndict = n.model_dump()
            if n.id == node_id:
                ndict["status"] = new_status
                updated = True
            raw_nodes.append(ndict)

        if not updated:
            return None

        raw_edges = [e.model_dump() for e in graph.edges]
        return GraphService.save_cached_graph(database_id, raw_nodes, raw_edges)
