from typing import List
from fastapi import APIRouter, HTTPException, Query
from app.core.config import settings
from app.schemas.graph import (
    DatabaseInfo,
    GraphResponse,
    NodeDetailResponse,
    StatusUpdateRequest,
    ProjectLinkRequest,
    ProjectConfigResponse
)
from app.services.rag_service import RAGService
from app.services.graph_service import GraphService

router = APIRouter(prefix="/databases", tags=["databases"])

@router.get("", response_model=List[DatabaseInfo])
def list_databases():
    return RAGService.list_databases()

@router.get("/project", response_model=ProjectConfigResponse)
def get_current_project():
    path = settings.get_target_project_path()
    return ProjectConfigResponse(
        project_path=str(path),
        project_name=path.name,
        databases=RAGService.list_databases()
    )

@router.post("/link", response_model=ProjectConfigResponse)
def link_project(payload: ProjectLinkRequest):
    try:
        updated_path = settings.set_target_project_path(payload.project_path)
        GraphService.clear_ignored()
        return ProjectConfigResponse(
            project_path=str(updated_path),
            project_name=updated_path.name,
            databases=RAGService.list_databases()
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao vincular projeto: {str(e)}")

@router.post("/scan-index")
async def scan_and_index_project():
    try:
        from app.services.code_parser_service import code_parser_service
        from app.services.overview_agent import overview_agent
        from app.services.sqlite_index_service import sqlite_index_service
        project_path = settings.get_target_project_path()
        project_id = sqlite_index_service.normalize_project_id(project_path)

        # 1. AST Deterministic Indexing -> SQLite (.cache/index.db) com isolamento
        index_summary = code_parser_service.scan_and_index_project(project_path, project_id)

        # 2. Cognitive Overview Agent -> .dna-graph/overview.md
        overview_result = await overview_agent.generate_overview(project_path, project_id)

        # 3. Build Minimum Pilot Graph
        min_graph = await RAGService.build_minimum_pilot_graph(project_path, index_summary, project_id)

        return {
            "status": "success",
            "project_name": project_path.name,
            "project_path": str(project_path),
            "project_id": project_id,
            "index_summary": index_summary,
            "overview": overview_result,
            "graph": min_graph
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao escanear e indexar projeto: {str(e)}")

@router.get("/overview")
def get_overview_content():
    project_path = settings.get_target_project_path()
    overview_file = project_path / ".dna-graph" / "overview.md"
    if not overview_file.exists():
        raise HTTPException(status_code=404, detail="Visão Geral (.dna-graph/overview.md) não encontrada. Execute POST /databases/scan-index primeiro.")
    
    from app.services.sqlite_index_service import sqlite_index_service
    project_id = sqlite_index_service.normalize_project_id(project_path)
    return {
        "project_name": project_path.name,
        "project_id": project_id,
        "overview_markdown": overview_file.read_text(encoding="utf-8", errors="ignore"),
        "index_summary": sqlite_index_service.get_index_summary(project_id)
    }

@router.get("/node-evidence/{node_id}")
def get_node_evidence(node_id: str):
    from app.services.sqlite_index_service import sqlite_index_service
    project_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(project_path)

    node_lower = node_id.lower()
    
    if node_lower.endswith("_docs") or "doc" in node_lower:
        files = sqlite_index_service.get_files_by_type("doc", project_id)
        category = "doc"
        title = "Documentação do Projeto"
    elif node_lower.endswith("_code_ast") or "code" in node_lower:
        files = sqlite_index_service.get_files_by_type("code", project_id)
        category = "code"
        title = "Código-Fonte & AST"
    elif node_lower.endswith("_configs") or "config" in node_lower:
        files = sqlite_index_service.get_files_by_type("config", project_id)
        category = "config"
        title = "Arquivos de Configuração"
    elif node_lower.endswith("_overview") or "overview" in node_lower:
        overview_file = project_path / ".dna-graph" / "overview.md"
        content = overview_file.read_text(encoding="utf-8", errors="ignore") if overview_file.exists() else ""
        return {
            "node_id": node_id,
            "category": "overview",
            "title": "Visão Geral (.dna-graph/overview.md)",
            "files_count": 1 if content else 0,
            "overview_markdown": content,
            "files": [{
                "id": 0,
                "relative_path": ".dna-graph/overview.md",
                "language": "markdown",
                "file_type": "doc",
                "size_bytes": len(content),
                "symbols_count": 0,
                "symbols": []
            }]
        }
    elif "_class_" in node_lower or "_route_" in node_lower or "_table_" in node_lower or "_component_" in node_lower:
        # Extract potential symbol name and symbol_type from node_id
        sym_type = None
        if "_table_" in node_lower:
            sym_type = "table"
        elif "_class_" in node_lower:
            sym_type = "class"
        elif "_route_" in node_lower:
            sym_type = "route"
        elif "_component_" in node_lower:
            sym_type = "component"

        parts = node_id.split("_")
        query = parts[-2] if len(parts) >= 3 else parts[-1]
        sym = sqlite_index_service.find_symbol_by_query(query, project_id, symbol_type=sym_type)
        if not sym:
            sym = sqlite_index_service.find_symbol_by_query(query, project_id)
        if sym:
            all_syms = sqlite_index_service.get_file_symbols(sym["file_id"])
            return {
                "node_id": node_id,
                "category": "symbol",
                "title": f"Declaração: {sym.get('signature') or sym.get('name')}",
                "files_count": 1,
                "files": [{
                    "id": sym["file_id"],
                    "relative_path": sym["relative_path"],
                    "language": sym["language"],
                    "file_type": sym["file_type"],
                    "size_bytes": sym["size_bytes"],
                    "hash": "",
                    "symbols_count": len(all_syms),
                    "symbols": all_syms
                }],
                "overview_markdown": ""
            }
        files = sqlite_index_service.get_files_by_type("code", project_id)
        category = "code"
        title = f"Código-Fonte: {node_id}"
    else:
        files = sqlite_index_service.get_all_files(project_id)
        category = "project"
        title = f"Projeto {project_path.name}"

    enriched_files = []
    for f in files:
        symbols = sqlite_index_service.get_file_symbols(f["id"])
        enriched_files.append({
            "id": f["id"],
            "relative_path": f["relative_path"],
            "language": f["language"],
            "file_type": f["file_type"],
            "size_bytes": f["size_bytes"],
            "hash": f["hash"],
            "symbols_count": len(symbols),
            "symbols": symbols[:20]
        })

    return {
        "node_id": node_id,
        "category": category,
        "title": title,
        "files_count": len(enriched_files),
        "files": enriched_files,
        "overview_markdown": ""
    }

@router.get("/file-content")
def get_file_content(path: str = Query(..., description="Caminho relativo do arquivo no projeto")):
    project_path = settings.get_target_project_path()
    file_path = (project_path / path).resolve()

    # Prevenir directory traversal
    if not str(file_path).startswith(str(project_path.resolve())):
        raise HTTPException(status_code=403, detail="Acesso negado: fora do escopo do projeto.")

    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail=f"Arquivo '{path}' não encontrado no projeto.")

    try:
        content = file_path.read_text(encoding="utf-8", errors="ignore")
        return {
            "relative_path": path,
            "filename": file_path.name,
            "content": content,
            "size_bytes": file_path.stat().st_size,
            "language": file_path.suffix.lstrip(".") or "txt"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao ler arquivo: {str(e)}")



@router.delete("/{database_id}", response_model=List[DatabaseInfo])
def delete_database(database_id: str):
    GraphService.clear_cache(database_id)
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
