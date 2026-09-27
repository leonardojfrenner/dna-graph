import os
import json
import sqlite3
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, HTTPException, Query
from app.core.config import settings
from app.schemas.graph import (
    DatabaseInfo,
    GraphResponse,
    NodeDetailResponse,
    ProjectScanRequest,
    SubgraphResponse,
    StatusUpdateRequest,
    CognitiveContextResponse,
    AgentInvestigationRequest,
    AgentInvestigationResponse
)
from app.services.indexer_service import IndexerService
from app.services.graph_service import GraphService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/projects", tags=["projects"])

REGISTRY_FILE = settings.CACHE_DIR / "projects_registry.json"
REMOVED_REGISTRY_FILE = settings.CACHE_DIR / "removed_projects.json"


def _load_registry() -> Dict[str, str]:
    if not REGISTRY_FILE.exists():
        return {}
    try:
        return json.loads(REGISTRY_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_registry(registry: Dict[str, str]):
    try:
        REGISTRY_FILE.parent.mkdir(parents=True, exist_ok=True)
        REGISTRY_FILE.write_text(json.dumps(registry, indent=2, ensure_ascii=False), encoding="utf-8")
    except Exception as e:
        logger.warning(f"Error saving projects_registry.json: {e}")


def _register_project_path(project_id: str, project_path: Path):
    reg = _load_registry()
    reg[project_id] = str(project_path.resolve())
    _save_registry(reg)


def _unregister_project_path(project_id: str):
    reg = _load_registry()
    if project_id in reg:
        del reg[project_id]
        _save_registry(reg)


def _load_removed() -> set:
    if not REMOVED_REGISTRY_FILE.exists():
        return set()
    try:
        data = json.loads(REMOVED_REGISTRY_FILE.read_text(encoding="utf-8"))
        return set(data) if isinstance(data, list) else set()
    except Exception:
        return set()


def _mark_project_removed(project_id: str):
    removed = _load_removed()
    removed.add(project_id)
    try:
        REMOVED_REGISTRY_FILE.parent.mkdir(parents=True, exist_ok=True)
        REMOVED_REGISTRY_FILE.write_text(json.dumps(list(removed), indent=2), encoding="utf-8")
    except Exception as e:
        logger.warning(f"Error updating removed_projects.json: {e}")


def _unmark_project_removed(project_id: str):
    removed = _load_removed()
    if project_id in removed:
        removed.remove(project_id)
        try:
            REMOVED_REGISTRY_FILE.write_text(json.dumps(list(removed), indent=2), encoding="utf-8")
        except Exception as e:
            logger.warning(f"Error updating removed_projects.json: {e}")


def _discover_projects() -> List[Dict[str, Any]]:
    project_map: Dict[str, Dict[str, Any]] = {}
    removed_set = _load_removed()

    # 1. Registered custom projects
    reg = _load_registry()
    for pid, ppath_str in list(reg.items()):
        if pid in removed_set:
            continue
        ppath = Path(ppath_str)
        if ppath.exists():
            db_exists = IndexerService.get_db_path(ppath).exists()
            title = ppath.name.replace("-", " ").replace("_", " ").title()

            config_p = ppath / ".dna-graph" / "config.json"
            if config_p.exists():
                try:
                    cdata = json.loads(config_p.read_text(encoding="utf-8"))
                    if "project_name" in cdata:
                        title = cdata["project_name"]
                except Exception:
                    pass

            project_map[pid] = {
                "id": pid,
                "title": title,
                "path": str(ppath),
                "filename": ppath.name,
                "status": "processed" if db_exists else "unprocessed"
            }
        else:
            _unregister_project_path(pid)

    # 2. Hardcoded workspace defaults (dna-graph)
    root_p = settings.PROJECT_ROOT
    if root_p.exists() and "dna-graph" not in removed_set:
        db_exists = IndexerService.get_db_path(root_p).exists()
        if "dna-graph" not in project_map and db_exists:
            project_map["dna-graph"] = {
                "id": "dna-graph",
                "title": "DNA Graph (Workspace Core)",
                "path": str(root_p),
                "filename": "dna-graph",
                "status": "processed"
            }

    # 3. Samples in samples/ directory (only if index.sqlite exists and not removed)
    samples_dir = settings.PROJECT_ROOT / "samples"
    if samples_dir.exists():
        for sp in samples_dir.iterdir():
            if sp.is_dir():
                pid = sp.name.lower()
                if pid in removed_set:
                    continue
                db_exists = IndexerService.get_db_path(sp).exists()
                if pid not in project_map and db_exists:
                    project_map[pid] = {
                        "id": pid,
                        "title": sp.name.replace("-", " ").replace("_", " ").title(),
                        "path": str(sp),
                        "filename": sp.name,
                        "status": "processed"
                    }

    return [item for item in project_map.values() if item["id"] not in removed_set]




@router.get("", response_model=List[DatabaseInfo])
def list_projects():
    discovered = _discover_projects()
    results: List[DatabaseInfo] = []

    for item in discovered:
        pid = item["id"]
        p_path = Path(item["path"])
        db_exists = IndexerService.get_db_path(p_path).exists()

        node_count = 0
        rel_count = 0
        pct = 0.0

        if db_exists:
            try:
                g = IndexerService.load_graph(p_path, pid)
                node_count = g.stats.nodes_count
                rel_count = g.stats.relationships_count
                pct = g.stats.completion_percentage
            except Exception as e:
                logger.warning(f"Error loading project graph for {pid}: {e}")

        results.append(DatabaseInfo(
            id=pid,
            filename=item["filename"],
            title=item["title"],
            status="processed" if db_exists else "unprocessed",
            node_count=node_count,
            relationship_count=rel_count,
            completion_percentage=pct,
            file_size_bytes=0
        ))

    return results


@router.post("/scan", response_model=Dict[str, Any])
def scan_custom_project(req: ProjectScanRequest):
    p_path = Path(req.project_path).resolve()
    if not p_path.exists() or not p_path.is_dir():
        raise HTTPException(status_code=400, detail=f"Caminho de projeto inválido: {req.project_path}")

    project_id = req.project_id or p_path.name.lower().replace(" ", "_")
    _register_project_path(project_id, p_path)
    _unmark_project_removed(project_id)

    try:
        idx_res = IndexerService.index_project(p_path, project_id, force_reindex=req.force_reindex)
        return {
            "status": "success",
            "project_id": project_id,
            "project_name": idx_res["project_name"],
            "path": str(p_path),
            "files_indexed": idx_res["files_indexed"],
            "total_files": idx_res["total_files"],
            "total_symbols": idx_res["total_symbols"]
        }
    except Exception as e:
        logger.error(f"Scan error for {req.project_path}: {e}")
        raise HTTPException(status_code=500, detail=f"Erro ao indexar projeto: {str(e)}")


@router.get("/{project_id}", response_model=DatabaseInfo)
def get_project(project_id: str):
    projects = list_projects()
    target = next((p for p in projects if p.id == project_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Projeto '{project_id}' não encontrado.")
    return target


@router.post("/{project_id}/process", response_model=GraphResponse)
async def process_project(project_id: str, reprocess: bool = Query(default=True)):
    discovered = _discover_projects()
    target = next((p for p in discovered if p["id"] == project_id), None)

    if not target:
        raise HTTPException(status_code=404, detail=f"Projeto '{project_id}' não encontrado.")

    p_path = Path(target["path"])
    try:
        IndexerService.index_project(p_path, project_id, force_reindex=reprocess)
        return IndexerService.load_graph(p_path, project_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao processar projeto: {str(e)}")


@router.get("/{project_id}/graph", response_model=GraphResponse)
async def get_project_graph(project_id: str):
    discovered = _discover_projects()
    target = next((p for p in discovered if p["id"] == project_id), None)

    if not target:
        raise HTTPException(status_code=404, detail=f"Projeto '{project_id}' não encontrado.")

    p_path = Path(target["path"])
    try:
        return IndexerService.load_graph(p_path, project_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao carregar grafo do projeto: {str(e)}")


@router.get("/{project_id}/nodes/{node_id:path}/subgraph", response_model=SubgraphResponse)
async def get_node_subgraph(project_id: str, node_id: str):
    discovered = _discover_projects()
    target = next((p for p in discovered if p["id"] == project_id), None)

    if not target:
        raise HTTPException(status_code=404, detail=f"Projeto '{project_id}' não encontrado.")

    p_path = Path(target["path"])
    sub_data = IndexerService.get_subgraph(p_path, project_id, node_id)

    if not sub_data.get("node"):
        raise HTTPException(status_code=404, detail=f"Subgrafo para o nó '{node_id}' não encontrado.")

    return SubgraphResponse(
        node=sub_data["node"],
        subgraph_nodes=sub_data["subgraph_nodes"],
        subgraph_edges=sub_data["subgraph_edges"],
        git_commits=sub_data["git_commits"],
        complexity_metrics=sub_data["complexity_metrics"],
        complexity_profile=sub_data.get("complexity_profile"),
        topological_changes=sub_data.get("topological_changes", []),
        documentation_drift=sub_data.get("documentation_drift"),
        relationship_alterations=sub_data["relationship_alterations"],
        cognitive_rules=sub_data.get("cognitive_rules", [])
    )


@router.get("/{project_id}/nodes/{node_id:path}", response_model=NodeDetailResponse)
async def get_node_detail(project_id: str, node_id: str):
    discovered = _discover_projects()
    target = next((p for p in discovered if p["id"] == project_id), None)

    if not target:
        raise HTTPException(status_code=404, detail=f"Projeto '{project_id}' não encontrado.")

    p_path = Path(target["path"])
    graph = IndexerService.load_graph(p_path, project_id)
    details = GraphService.get_node_details(graph, node_id)

    if not details:
        raise HTTPException(status_code=404, detail=f"Nó '{node_id}' não encontrado no projeto '{project_id}'.")
    return details


@router.put("/{project_id}/nodes/{node_id:path}/status", response_model=GraphResponse)
def update_node_status(project_id: str, node_id: str, payload: StatusUpdateRequest):
    discovered = _discover_projects()
    target = next((p for p in discovered if p["id"] == project_id), None)

    if not target:
        raise HTTPException(status_code=404, detail=f"Projeto '{project_id}' não encontrado.")

    p_path = Path(target["path"])
    updated = IndexerService.update_node_status(p_path, project_id, node_id, payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Falha ao atualizar nó '{node_id}'.")
    return updated


@router.get("/{project_id}/cognitive-context", response_model=CognitiveContextResponse)
async def get_cognitive_context(project_id: str):
    discovered = _discover_projects()
    target = next((p for p in discovered if p["id"] == project_id), None)

    if not target:
        raise HTTPException(status_code=404, detail=f"Projeto '{project_id}' não encontrado.")

    p_path = Path(target["path"])
    return IndexerService.get_cognitive_context(p_path, project_id)


@router.post("/{project_id}/nodes/{node_id:path}/investigate", response_model=AgentInvestigationResponse)
async def investigate_node(project_id: str, node_id: str, req: Optional[AgentInvestigationRequest] = None):
    discovered = _discover_projects()
    target = next((p for p in discovered if p["id"] == project_id), None)

    if not target:
        raise HTTPException(status_code=404, detail=f"Projeto '{project_id}' não encontrado.")

    p_path = Path(target["path"])
    question = req.question if req else None
    return await IndexerService.run_agent_investigation(p_path, project_id, node_id, question)


@router.post("/{project_id}/clear", response_model=Dict[str, Any])
@router.delete("/{project_id}/clear", response_model=Dict[str, Any])
@router.delete("/{project_id}", response_model=Dict[str, Any])
def clear_project(project_id: str):
    discovered = _discover_projects()
    target = next((p for p in discovered if p["id"] == project_id), None)

    if not target:
        reg = _load_registry()
        if project_id in reg:
            target = {"path": reg[project_id], "id": project_id}

    _unregister_project_path(project_id)
    _mark_project_removed(project_id)

    if not target:
        return {
            "status": "success",
            "project_id": project_id,
            "message": f"Projeto '{project_id}' desregistrado do menu."
        }

    p_path = Path(target["path"])
    res = IndexerService.clear_project_index(p_path, project_id)
    return res



