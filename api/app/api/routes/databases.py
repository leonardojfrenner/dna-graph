from typing import List, Dict, Any
from fastapi import APIRouter, HTTPException, Query
from app.schemas.graph import (
    DatabaseInfo,
    GraphResponse,
    NodeDetailResponse,
    StatusUpdateRequest,
    SubgraphResponse
)
from app.api.routes.projects import (
    list_projects,
    process_project,
    get_project_graph,
    get_node_detail as get_proj_node_detail,
    get_node_subgraph as get_proj_subgraph,
    update_node_status as update_proj_node_status,
    clear_project as clear_proj_data
)

router = APIRouter(prefix="/databases", tags=["databases"])


@router.get("", response_model=List[DatabaseInfo])
def list_databases():
    return list_projects()


@router.get("/{database_id}", response_model=DatabaseInfo)
def get_database(database_id: str):
    dbs = list_projects()
    target = next((d for d in dbs if d.id == database_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Database/Project '{database_id}' not found.")
    return target


@router.post("/{database_id}/process", response_model=GraphResponse)
async def process_database(database_id: str, reprocess: bool = Query(default=True)):
    return await process_project(database_id, reprocess=reprocess)


@router.post("/{database_id}/clear", response_model=Dict[str, Any])
@router.delete("/{database_id}/clear", response_model=Dict[str, Any])
@router.delete("/{database_id}", response_model=Dict[str, Any])
def clear_database(database_id: str):
    return clear_proj_data(database_id)



@router.get("/{database_id}/graph", response_model=GraphResponse)
async def get_graph(database_id: str):
    return await get_project_graph(database_id)



@router.get("/{database_id}/nodes/{node_id:path}/subgraph", response_model=SubgraphResponse)
async def get_node_subgraph(database_id: str, node_id: str):
    return await get_proj_subgraph(database_id, node_id)


@router.get("/{database_id}/nodes/{node_id:path}/dependencies")
async def get_node_dependencies(database_id: str, node_id: str):
    details = await get_proj_node_detail(database_id, node_id)
    return {
        "node_id": node_id,
        "depends_on": details.depends_on,
        "blocks": details.blocks
    }


@router.get("/{database_id}/nodes/{node_id:path}", response_model=NodeDetailResponse)
async def get_node_detail(database_id: str, node_id: str):
    return await get_proj_node_detail(database_id, node_id)


@router.put("/{database_id}/nodes/{node_id:path}/status", response_model=GraphResponse)
def update_node_status(database_id: str, node_id: str, payload: StatusUpdateRequest):
    return update_proj_node_status(database_id, node_id, payload)
