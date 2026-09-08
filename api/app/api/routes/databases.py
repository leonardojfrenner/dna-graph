from typing import List
from fastapi import APIRouter, HTTPException, Query
from app.schemas.graph import (
    DatabaseInfo,
    GraphResponse,
    NodeDetailResponse,
    StatusUpdateRequest
)
from app.services.rag_service import RAGService
from app.services.graph_service import GraphService

router = APIRouter(prefix="/databases", tags=["databases"])

@router.get("", response_model=List[DatabaseInfo])
def list_databases():
    return RAGService.list_databases()

@router.get("/{database_id}", response_model=DatabaseInfo)
def get_database(database_id: str):
    dbs = RAGService.list_databases()
    target = next((d for d in dbs if d.id == database_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Database '{database_id}' not found.")
    return target

@router.post("/{database_id}/process", response_model=GraphResponse)
async def process_database(database_id: str, reprocess: bool = Query(default=True)):
    try:
        return await RAGService.process_database(database_id, force_reprocess=reprocess)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"GraphRAG processing error: {str(e)}")

@router.get("/{database_id}/graph", response_model=GraphResponse)
async def get_graph(database_id: str):
    try:
        return await RAGService.process_database(database_id, force_reprocess=False)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving graph: {str(e)}")

@router.get("/{database_id}/nodes/{node_id}", response_model=NodeDetailResponse)
async def get_node_detail(database_id: str, node_id: str):
    graph = await RAGService.process_database(database_id, force_reprocess=False)
    details = GraphService.get_node_details(graph, node_id)
    if not details:
        raise HTTPException(status_code=404, detail=f"Node '{node_id}' not found in database '{database_id}'.")
    return details

@router.get("/{database_id}/nodes/{node_id}/dependencies")
async def get_node_dependencies(database_id: str, node_id: str):
    graph = await RAGService.process_database(database_id, force_reprocess=False)
    details = GraphService.get_node_details(graph, node_id)
    if not details:
        raise HTTPException(status_code=404, detail=f"Node '{node_id}' not found.")
    return {
        "node_id": node_id,
        "depends_on": details.depends_on,
        "blocks": details.blocks
    }

@router.put("/{database_id}/nodes/{node_id}/status", response_model=GraphResponse)
def update_node_status(database_id: str, node_id: str, payload: StatusUpdateRequest):
    updated = GraphService.update_node_status(database_id, node_id, payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Failed to update node '{node_id}'. Graph or node not found.")
    return updated
