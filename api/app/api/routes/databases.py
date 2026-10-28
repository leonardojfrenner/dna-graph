from typing import List, Optional, Dict, Any
from pathlib import Path
from fastapi import APIRouter, HTTPException, Query
from app.core.config import settings
from app.schemas.graph import (
    Node,
    DatabaseInfo,
    GraphResponse,
    NodeDetailResponse,
    StatusUpdateRequest,
    ProjectLinkRequest,
    ProjectConfigResponse,
    ExpandTopologyRequest,
    CollapseTopologyRequest,
    TopologyMacroResponse,
    TopologyExpandResponse,
    TopologyCollapseResponse,
    TopologyImpactResponse,
    TopologyScopeResponse,
    GitSubgraphRequest,
    GitSubgraphResponse,
    CommitDiffResponse,
    CognitiveSynthesizeRequest,
    CognitiveSynthesizeResponse,
    CognitiveMemoryItem,
    CognitiveLayerContentResponse,
    CognitiveCycleStartRequest,
    CognitiveCycleResponse,
    CognitiveRoundResponse,
    CognitiveCycleDetailResponse,
    CognitiveRegionKnowledgeResponse
)
from app.services.rag_service import RAGService
from app.services.graph_service import GraphService
from app.services.topology_engine_service import topology_engine_service
from app.services.sqlite_index_service import sqlite_index_service
from app.services.cognitive_orchestrator_service import cognitive_orchestrator
from app.services.iterative_cognitive_service import iterative_cognitive_service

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
        from app.services.git_analyzer_service import git_analyzer_service
        project_path = settings.get_target_project_path()
        if not project_path.exists() or not project_path.is_dir():
            raise HTTPException(status_code=400, detail=f"Diretório do projeto '{project_path}' não encontrado no disco.")
        project_id = sqlite_index_service.normalize_project_id(project_path)

        # 1. AST Deterministic Indexing -> SQLite (.cache/index.db) com isolamento
        index_summary = code_parser_service.scan_and_index_project(project_path, project_id)

        # 2. Git Evolution Engine -> SQLite (.cache/index.db)
        git_summary = git_analyzer_service.analyze_and_index_git(project_path, project_id)

        # 3. Cognitive Overview Agent -> .dna-graph/overview.md
        overview_result = await overview_agent.generate_overview(project_path, project_id)

        # 4. Build Minimum Pilot Graph (enriquecido com histórico Git e Hotspots)
        min_graph = await RAGService.build_minimum_pilot_graph(project_path, index_summary, project_id)

        return {
            "status": "success",
            "project_name": project_path.name,
            "project_path": str(project_path),
            "project_id": project_id,
            "index_summary": index_summary,
            "git_summary": git_summary,
            "overview": overview_result,
            "graph": min_graph
        }
    except (ValueError, RuntimeError) as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao escanear e indexar projeto: {str(e)}")

@router.get("/git-summary")
def get_git_summary():
    from app.services.sqlite_index_service import sqlite_index_service
    from app.services.git_analyzer_service import git_analyzer_service
    project_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(project_path)

    summary = sqlite_index_service.get_git_summary(project_id)
    if summary["total_commits"] == 0 and git_analyzer_service.is_git_repo(project_path):
        summary = git_analyzer_service.analyze_and_index_git(project_path, project_id)
    return summary

@router.get("/hotspots")
def get_hotspots(limit: int = Query(default=20, ge=1, le=100)):
    from app.services.sqlite_index_service import sqlite_index_service
    project_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(project_path)
    return sqlite_index_service.get_all_hotspots(project_id, limit=limit)

@router.get("/temporal-coupling")
def get_temporal_coupling(
    file_path: Optional[str] = Query(default=None, description="Filtrar por caminho de arquivo"),
    limit: int = Query(default=20, ge=1, le=100)
):
    from app.services.sqlite_index_service import sqlite_index_service
    project_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(project_path)
    return sqlite_index_service.get_temporal_coupling(project_id, file_path=file_path, limit=limit)

@router.get("/commits")
def get_commits(
    path: Optional[str] = Query(default=None, description="Caminho relativo do arquivo"),
    limit: int = Query(default=30, ge=1, le=100)
):
    from app.services.sqlite_index_service import sqlite_index_service
    from app.services.git_analyzer_service import git_analyzer_service
    project_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(project_path)

    if path:
        if not (project_path / path).exists():
            with sqlite_index_service.get_connection() as conn:
                row = conn.execute("SELECT project_id FROM files WHERE relative_path = ? LIMIT 1", (path,)).fetchone()
                if row:
                    for d in RAGService.list_databases():
                        if d.id == row["project_id"] and d.path:
                            cand_p = Path(d.path)
                            if (cand_p / path).exists():
                                project_path = cand_p
                                project_id = row["project_id"]
                                break
        return git_analyzer_service.get_file_commits(project_path, path, max_commits=limit)
    return sqlite_index_service.get_project_commits(project_id, limit=limit)

# =============================================================================
# Endpoints do Motor Tensorial de Busca & Fluxo de Dados (Fase 4)
# =============================================================================

@router.get("/tensor/entities")
def get_tensor_entities(
    database_id: Optional[str] = Query(None),
    kind: Optional[str] = Query(None, description="Filtro por tipo: variable, parameter, dto, model"),
    q: Optional[str] = Query(None, description="Termo de busca textual no nome da entidade")
):
    project_path = settings.get_target_project_path()
    project_id = database_id or sqlite_index_service.normalize_project_id(project_path)
    entities = sqlite_index_service.get_tensor_entities(project_id, kind=kind, query=q)
    return {
        "project_id": project_id,
        "count": len(entities),
        "entities": entities
    }

@router.get("/tensor/flow")
def get_tensor_flow(
    database_id: Optional[str] = Query(None),
    variable: Optional[str] = Query(None, description="Nome da variável ou entidade"),
    entity_id: Optional[int] = Query(None, description="ID numérico da entidade")
):
    if not variable and not entity_id:
        raise HTTPException(status_code=400, detail="Informe variable ou entity_id")
    project_path = settings.get_target_project_path()
    project_id = database_id or sqlite_index_service.normalize_project_id(project_path)
    flow = sqlite_index_service.get_tensor_flow(project_id, entity_name=variable, entity_id=entity_id)
    return {
        "project_id": project_id,
        "variable": variable,
        "entity_id": entity_id,
        "steps_count": len(flow),
        "flow": flow
    }

@router.get("/tensor/provenance")
def get_tensor_provenance(
    target_symbol_id: int = Query(..., description="ID do símbolo receptor"),
    database_id: Optional[str] = Query(None),
    param_name: Optional[str] = Query(None)
):
    project_path = settings.get_target_project_path()
    project_id = database_id or sqlite_index_service.normalize_project_id(project_path)
    provenance = sqlite_index_service.get_tensor_provenance(project_id, target_symbol_id=target_symbol_id, param_name=param_name)
    return {
        "project_id": project_id,
        "target_symbol_id": target_symbol_id,
        "provenance_count": len(provenance),
        "provenance": provenance
    }

@router.get("/tensor/slice")
def get_tensor_slice(
    database_id: Optional[str] = Query(None),
    action: Optional[str] = Query(None, description="Ação: instantiate, pass_arg, receive_param, persist, return"),
    depth: Optional[int] = Query(None, description="Nível de profundidade (1 a 5)"),
    entity: Optional[str] = Query(None, description="Nome da entidade"),
    file_id: Optional[int] = Query(None)
):
    project_path = settings.get_target_project_path()
    project_id = database_id or sqlite_index_service.normalize_project_id(project_path)
    slices = sqlite_index_service.slice_tensor(
        project_id, action=action, depth_level=depth, entity_name=entity, file_id=file_id
    )
    return {
        "project_id": project_id,
        "slice_count": len(slices),
        "slices": slices
    }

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

@router.get("/node-evidence/{node_id:path}")
def get_node_evidence(node_id: str, database_id: Optional[str] = Query(None)):
    from app.services.sqlite_index_service import sqlite_index_service
    project_path = settings.get_target_project_path()
    project_id = database_id or sqlite_index_service.normalize_project_id(project_path)

    node_lower = node_id.lower()
    extra_meta = {}
    
    if node_id.startswith("comp:"):
        comp_prefix = node_id[5:]
        all_files = sqlite_index_service.get_all_files(project_id)
        if comp_prefix == "root":
            files = [f for f in all_files if "/" not in f["relative_path"]]
        else:
            files = [f for f in all_files if f["relative_path"] == comp_prefix or f["relative_path"].startswith(comp_prefix + "/")]
        
        if not files:
            with sqlite_index_service.get_connection() as conn:
                pattern = "%" if comp_prefix == "root" else f"{comp_prefix}/%"
                p_row = conn.execute("SELECT project_id FROM files WHERE relative_path LIKE ? LIMIT 1", (pattern,)).fetchone()
                if p_row:
                    project_id = p_row["project_id"]
                    all_files = sqlite_index_service.get_all_files(project_id)
                    if comp_prefix == "root":
                        files = [f for f in all_files if "/" not in f["relative_path"]]
                    else:
                        files = [f for f in all_files if f["relative_path"] == comp_prefix or f["relative_path"].startswith(comp_prefix + "/")]

        category = "structural_component"
        title = f"Componente: {comp_prefix}"
    elif node_id.startswith("file:"):
        rel_path = node_id[5:]
        file_rec = sqlite_index_service.get_file_record(project_id, rel_path)
        if not file_rec:
            with sqlite_index_service.get_connection() as conn:
                p_row = conn.execute("SELECT project_id FROM files WHERE relative_path = ? LIMIT 1", (rel_path,)).fetchone()
                if p_row:
                    project_id = p_row["project_id"]
                    file_rec = sqlite_index_service.get_file_record(project_id, rel_path)
        files = [file_rec] if file_rec else []
        category = "file"
        title = f"Arquivo: {Path(rel_path).name}"

        if files:
            from app.services.git_analyzer_service import git_analyzer_service
            churn = sqlite_index_service.get_file_churn(project_id, rel_path)
            commits = git_analyzer_service.get_file_commits(project_path, rel_path, max_commits=15)
            temporal = sqlite_index_service.get_temporal_coupling(project_id, file_path=rel_path, limit=10)
            extra_meta = {
                "git_churn": churn,
                "recent_commits": commits,
                "temporal_coupling": temporal
            }
    elif node_id.startswith("symbol:"):
        raw = node_id[7:]
        rel_path = raw.split("#", 1)[0] if "#" in raw else raw
        file_rec = sqlite_index_service.get_file_record(project_id, rel_path)
        if not file_rec:
            with sqlite_index_service.get_connection() as conn:
                p_row = conn.execute("SELECT project_id FROM files WHERE relative_path = ? LIMIT 1", (rel_path,)).fetchone()
                if p_row:
                    project_id = p_row["project_id"]
                    file_rec = sqlite_index_service.get_file_record(project_id, rel_path)
        files = [file_rec] if file_rec else []
        category = "file"
        title = f"Símbolo: {Path(rel_path).name}"

        if files:
            from app.services.git_analyzer_service import git_analyzer_service
            churn = sqlite_index_service.get_file_churn(project_id, rel_path)
            commits = git_analyzer_service.get_file_commits(project_path, rel_path, max_commits=15)
            temporal = sqlite_index_service.get_temporal_coupling(project_id, file_path=rel_path, limit=10)
            extra_meta = {
                "git_churn": churn,
                "recent_commits": commits,
                "temporal_coupling": temporal
            }
    elif node_id.startswith("commit:"):
        c_hash = node_id[7:]
        from app.services.git_analyzer_service import git_analyzer_service
        with sqlite_index_service.get_connection() as conn:
            c_row = conn.execute("""
                SELECT commit_hash, author_name, author_email, committed_at, message, files_changed_count
                FROM git_commits
                WHERE project_id = ? AND (commit_hash = ? OR commit_hash LIKE ?)
                LIMIT 1
            """, (project_id, c_hash, f"{c_hash}%")).fetchone()

        full_hash = c_row["commit_hash"] if c_row else c_hash
        diff_res = git_analyzer_service.get_commit_diff(project_path, full_hash)
        diff_text = diff_res.get("diff", "")
        files_modified = sqlite_index_service.get_files_for_commit(project_id, full_hash)

        return {
            "node_id": node_id,
            "category": "commit",
            "title": f"Commit {full_hash[:8]}: {c_row['message'] if c_row else ''}",
            "commit_hash": full_hash,
            "author": c_row["author_name"] if c_row else None,
            "author_email": c_row["author_email"] if c_row else None,
            "committed_at": c_row["committed_at"] if c_row else None,
            "message": c_row["message"] if c_row else "",
            "files_count": len(files_modified),
            "files_modified": files_modified,
            "diff": diff_text,
            "files": []
        }
    elif node_lower.endswith("_docs") or "doc" in node_lower:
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
    elif "_git_evolution" in node_lower:
        from app.services.git_analyzer_service import git_analyzer_service
        git_summary = sqlite_index_service.get_git_summary(project_id)
        hotspots = sqlite_index_service.get_all_hotspots(project_id, limit=15)
        commits = sqlite_index_service.get_project_commits(project_id, limit=20)
        return {
            "node_id": node_id,
            "category": "git_evolution",
            "title": f"Histórico de Evolução Git ({git_summary.get('total_commits', 0)} commits)",
            "files_count": len(hotspots),
            "git_summary": git_summary,
            "hotspots": hotspots,
            "recent_commits": commits,
            "files": [],
            "overview_markdown": ""
        }
    elif "_hotspot_" in node_lower:
        from app.services.git_analyzer_service import git_analyzer_service
        hotspots = sqlite_index_service.get_all_hotspots(project_id, limit=100)
        target_h = None
        for h in hotspots:
            if GraphService.slugify(h["relative_path"]) in node_lower or Path(h["relative_path"]).stem.lower() in node_lower:
                target_h = h
                break

        rel_path = target_h["relative_path"] if target_h else ""
        file_rec = sqlite_index_service.get_file_record(project_id, rel_path) if rel_path else None
        syms = sqlite_index_service.get_file_symbols(file_rec["id"]) if file_rec else []
        commits = git_analyzer_service.get_file_commits(project_path, rel_path, max_commits=15) if rel_path else []
        temporal = sqlite_index_service.get_temporal_coupling(project_id, file_path=rel_path, limit=10) if rel_path else []

        return {
            "node_id": node_id,
            "category": "hotspot",
            "title": f"Hotspot de Manutenção: {Path(rel_path).name if rel_path else node_id}",
            "files_count": 1 if rel_path else 0,
            "git_churn": target_h,
            "recent_commits": commits,
            "temporal_coupling": temporal,
            "files": [{
                "id": file_rec["id"] if file_rec else 0,
                "relative_path": rel_path,
                "language": file_rec["language"] if file_rec else "code",
                "file_type": "code",
                "size_bytes": file_rec["size_bytes"] if file_rec else 0,
                "symbols_count": len(syms),
                "symbols": syms,
                "git_churn": target_h,
                "recent_commits": commits,
                "temporal_coupling": temporal
            }] if rel_path else [],
            "overview_markdown": ""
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
            from app.services.git_analyzer_service import git_analyzer_service
            all_syms = sqlite_index_service.get_file_symbols(sym["file_id"])
            churn = sqlite_index_service.get_file_churn(project_id, sym["relative_path"])
            commits = git_analyzer_service.get_symbol_commits(project_path, sym["relative_path"], sym["name"], max_commits=5)
            temporal = sqlite_index_service.get_temporal_coupling(project_id, file_path=sym["relative_path"], limit=5)
            return {
                "node_id": node_id,
                "category": "symbol",
                "title": f"Declaração: {sym.get('signature') or sym.get('name')}",
                "files_count": 1,
                "git_churn": churn,
                "recent_commits": commits,
                "temporal_coupling": temporal,
                "files": [{
                    "id": sym["file_id"],
                    "relative_path": sym["relative_path"],
                    "language": sym["language"],
                    "file_type": sym["file_type"],
                    "size_bytes": sym["size_bytes"],
                    "hash": "",
                    "symbols_count": len(all_syms),
                    "symbols": all_syms,
                    "git_churn": churn,
                    "recent_commits": commits,
                    "temporal_coupling": temporal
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
        churn = sqlite_index_service.get_file_churn(project_id, f["relative_path"])
        enriched_files.append({
            "id": f["id"],
            "relative_path": f["relative_path"],
            "language": f["language"],
            "file_type": f["file_type"],
            "size_bytes": f["size_bytes"],
            "hash": f["hash"],
            "symbols_count": len(symbols),
            "symbols": symbols[:20],
            "git_churn": churn
        })

    return {
        "node_id": node_id,
        "category": category,
        "title": title,
        "files_count": len(enriched_files),
        "files": enriched_files,
        "overview_markdown": "",
        **extra_meta
    }

@router.get("/file-content")
def get_file_content(path: str = Query(..., description="Caminho relativo do arquivo no projeto")):
    project_path = settings.get_target_project_path()
    file_path = (project_path / path).resolve()

    # Prevenir directory traversal
    if not str(file_path).startswith(str(project_path.resolve())):
        raise HTTPException(status_code=403, detail="Acesso negado: fora do escopo do projeto.")

    if not file_path.exists() or not file_path.is_file():
        with sqlite_index_service.get_connection() as conn:
            row = conn.execute("SELECT project_id FROM files WHERE relative_path = ? LIMIT 1", (path,)).fetchone()
            if row:
                for d in RAGService.list_databases():
                    if d.id == row["project_id"] and d.path:
                        cand_p = Path(d.path)
                        cand_file = (cand_p / path).resolve()
                        if cand_file.exists() and cand_file.is_file() and str(cand_file).startswith(str(cand_p.resolve())):
                            file_path = cand_file
                            break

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
    from app.services.sqlite_index_service import sqlite_index_service
    try:
        with sqlite_index_service.get_connection() as conn:
            conn.execute("DELETE FROM projects WHERE id = ?", (database_id,))
            conn.commit()
    except Exception:
        pass

    current_path = settings.get_target_project_path()
    current_id = sqlite_index_service.normalize_project_id(current_path)
    if database_id == current_id or not current_path.exists():
        fallback = settings.PROJECT_ROOT
        try:
            with sqlite_index_service.get_connection() as conn:
                rows = conn.execute("SELECT root_path FROM projects ORDER BY updated_at DESC").fetchall()
                for r in rows:
                    p = Path(r["root_path"])
                    if p.exists() and p.is_dir():
                        fallback = p
                        break
        except Exception:
            pass
        settings.set_target_project_path(str(fallback), persist=True)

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

@router.get("/{database_id}/nodes/{node_id:path}/dependencies")
async def get_node_dependencies(database_id: str, node_id: str):
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    graph = await RAGService.process_database(project_id, force_reprocess=False)
    details = GraphService.get_node_details(graph, node_id)
    if details:
        return {
            "node_id": node_id,
            "depends_on": details.depends_on,
            "blocks": details.blocks
        }
    det = await get_node_detail(database_id, node_id)
    return {
        "node_id": node_id,
        "depends_on": det.depends_on,
        "blocks": det.blocks
    }

@router.put("/{database_id}/nodes/{node_id:path}/status", response_model=GraphResponse)
def update_node_status(database_id: str, node_id: str, payload: StatusUpdateRequest):
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    updated = GraphService.update_node_status(project_id, node_id, payload.status)
    if not updated:
        graph = GraphService.load_cached_graph(project_id)
        if graph:
            return graph
        raise HTTPException(status_code=404, detail=f"Failed to update node '{node_id}'. Graph or node not found.")
    return updated

@router.get("/{database_id}/nodes/{node_id:path}", response_model=NodeDetailResponse)
async def get_node_detail(database_id: str, node_id: str):
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    graph = await RAGService.process_database(project_id, force_reprocess=False)
    details = GraphService.get_node_details(graph, node_id)
    if details:
        return details

    # Dynamic fallback for files or components not in the cached macro graph:
    if node_id.startswith("file:"):
        rel_path = node_id[5:]
        file_rec = sqlite_index_service.get_file_record(project_id, rel_path)
        if file_rec:
            churn = sqlite_index_service.get_file_churn(project_id, rel_path)
            risk = churn.get("risk_level", "low") if churn else "low"
            status_map = {"critical": "blocked", "high": "in_progress", "medium": "pending", "low": "completed"}

            depends_on = []
            blocks = []
            with sqlite_index_service.get_connection() as conn:
                dep_rows = conn.execute("""
                    SELECT DISTINCT f2.relative_path
                    FROM relations r
                    JOIN files f2 ON r.target_file_id = f2.id
                    WHERE r.source_file_id = ?
                """, (file_rec["id"],)).fetchall()
                for d in dep_rows:
                    depends_on.append(Node(
                        id=f"file:{d['relative_path']}",
                        name=Path(d['relative_path']).name,
                        label=Path(d['relative_path']).name,
                        type="file",
                        status="completed",
                        description=f"Arquivo de dependência: {d['relative_path']}",
                        level=1
                    ))

                block_rows = conn.execute("""
                    SELECT DISTINCT f1.relative_path
                    FROM relations r
                    JOIN files f1 ON r.source_file_id = f1.id
                    WHERE r.target_file_id = ?
                """, (file_rec["id"],)).fetchall()
                for b in block_rows:
                    blocks.append(Node(
                        id=f"file:{b['relative_path']}",
                        name=Path(b['relative_path']).name,
                        label=Path(b['relative_path']).name,
                        type="file",
                        status="completed",
                        description=f"Arquivo dependente: {b['relative_path']}",
                        level=1
                    ))

            parent_folder = Path(rel_path).parent.as_posix()
            parent_id = f"comp:{parent_folder}" if parent_folder and parent_folder != "." else "comp:root"
            parent_node = Node(
                id=parent_id,
                name=parent_folder or "root",
                label=parent_folder or "root",
                type="structural_component",
                status="completed",
                description=f"Componente contêiner: {parent_folder}",
                level=0
            )

            file_node = Node(
                id=node_id,
                name=Path(rel_path).name,
                label=Path(rel_path).name,
                type="file",
                status=status_map.get(risk, "completed"),
                description=f"Arquivo de código: {rel_path} ({file_rec['size_bytes']} bytes, {file_rec['language']})",
                level=1,
                metadata=churn or {}
            )

            return NodeDetailResponse(
                node=file_node,
                depends_on=depends_on,
                blocks=blocks,
                sub_nodes=[],
                parent_node=parent_node
            )

    elif node_id.startswith("comp:"):
        comp_prefix = node_id[5:]
        all_files = sqlite_index_service.get_all_files(project_id)
        if comp_prefix == "root":
            c_files = [f for f in all_files if "/" not in f["relative_path"]]
        else:
            c_files = [f for f in all_files if f["relative_path"] == comp_prefix or f["relative_path"].startswith(comp_prefix + "/")]

        if c_files:
            comp_node = Node(
                id=node_id,
                name=comp_prefix,
                label=comp_prefix,
                type="structural_component",
                status="completed",
                description=f"Componente estrutural {comp_prefix} contendo {len(c_files)} arquivos.",
                level=0,
                metadata={"files_count": len(c_files)}
            )
            sub_nodes = [
                Node(
                    id=f"file:{f['relative_path']}",
                    name=Path(f['relative_path']).name,
                    label=Path(f['relative_path']).name,
                    type="file",
                    status="completed",
                    description=f['relative_path'],
                    level=1
                ) for f in c_files[:20]
            ]
            return NodeDetailResponse(
                node=comp_node,
                depends_on=[],
                blocks=[],
                sub_nodes=sub_nodes,
                parent_node=None
            )

    elif node_id.startswith("symbol:"):
        raw = node_id[7:]
        if "#" in raw:
            rel_path, sym_name = raw.split("#", 1)
        else:
            rel_path, sym_name = raw, ""

        file_rec = sqlite_index_service.get_file_record(project_id, rel_path)
        sym_row = None
        if file_rec:
            with sqlite_index_service.get_connection() as conn:
                sym_row = conn.execute("""
                    SELECT id, name, symbol_type, signature, line_start, line_end
                    FROM symbols
                    WHERE file_id = ? AND name = ?
                    LIMIT 1
                """, (file_rec["id"], sym_name)).fetchone()

        sym_type = sym_row["symbol_type"] if sym_row else "código"
        line_start = sym_row["line_start"] if sym_row else 1
        line_end = sym_row["line_end"] if sym_row else line_start
        sig = sym_row["signature"] if sym_row else f"{sym_type} {sym_name}"

        parent_node = Node(
            id=f"file:{rel_path}",
            name=Path(rel_path).name,
            label=Path(rel_path).name,
            type="file",
            status="completed",
            description=f"Arquivo contêiner: {rel_path}",
            level=1
        )

        sym_node = Node(
            id=node_id,
            name=sym_name,
            label=sym_name,
            type=sym_type,
            symbol_type=sym_type,
            scope_level="micro",
            is_atomic=True,
            parent_id=f"file:{rel_path}",
            file_path=rel_path,
            signature=sig,
            line_start=line_start,
            line_end=line_end,
            status="completed",
            description=f"Símbolo atômico: {sig} ({rel_path}:{line_start})",
            level=1
        )

        depends_on = []
        blocks = []
        if file_rec:
            with sqlite_index_service.get_connection() as conn:
                call_rows = conn.execute("""
                    SELECT DISTINCT r.relation_type, f2.relative_path, s2.name as target_symbol_name, s2.symbol_type as target_sym_type
                    FROM relations r
                    LEFT JOIN files f2 ON r.target_file_id = f2.id
                    LEFT JOIN symbols s2 ON r.target_symbol_id = s2.id
                    WHERE r.source_file_id = ?
                """, (file_rec["id"],)).fetchall()
                seen_target_ids = set()
                for c in call_rows:
                    if c["relative_path"]:
                        target_id = f"symbol:{c['relative_path']}#{c['target_symbol_name']}" if c["target_symbol_name"] else f"file:{c['relative_path']}"
                        if target_id in seen_target_ids:
                            continue
                        seen_target_ids.add(target_id)
                        target_name = c["target_symbol_name"] or Path(c['relative_path']).name
                        depends_on.append(Node(
                            id=target_id,
                            name=target_name,
                            label=target_name,
                            type=c["target_sym_type"] or "file",
                            status="completed",
                            description=f"Referência: {c['relation_type']} -> {c['relative_path']}",
                            level=1
                        ))

        return NodeDetailResponse(
            node=sym_node,
            depends_on=depends_on,
            blocks=blocks,
            sub_nodes=[],
            parent_node=parent_node
        )

    elif node_id.startswith("commit:"):
        c_hash = node_id[7:]
        with sqlite_index_service.get_connection() as conn:
            c_row = conn.execute("""
                SELECT commit_hash, author_name, author_email, committed_at, message, files_changed_count
                FROM git_commits
                WHERE project_id = ? AND (commit_hash = ? OR commit_hash LIKE ?)
                LIMIT 1
            """, (project_id, c_hash, f"{c_hash}%")).fetchone()

        if c_row:
            files_modified = sqlite_index_service.get_files_for_commit(project_id, c_row["commit_hash"])
            full_hash = c_row["commit_hash"]
            c_node = Node(
                id=node_id,
                name=f"Commit {full_hash[:8]}",
                label=full_hash[:8],
                type="commit",
                status="completed",
                description=c_row["message"] or "",
                level=2,
                metadata={
                    "commit_hash": full_hash,
                    "short_hash": full_hash[:8],
                    "author_name": c_row["author_name"],
                    "author_email": c_row["author_email"],
                    "committed_at": c_row["committed_at"],
                    "message": c_row["message"],
                    "files_changed_count": c_row["files_changed_count"],
                    "files_modified": files_modified
                }
            )
            sub_nodes = [
                Node(
                    id=f"file:{fm['relative_path']}",
                    name=Path(fm['relative_path']).name,
                    label=Path(fm['relative_path']).name,
                    type="file",
                    status="completed",
                    description=f"{fm['relative_path']} (+{fm['lines_added']}/-{fm['lines_deleted']})",
                    level=1,
                    metadata=fm
                ) for fm in files_modified
            ]
            return NodeDetailResponse(
                node=c_node,
                depends_on=[],
                blocks=[],
                sub_nodes=sub_nodes,
                parent_node=None
            )

    raise HTTPException(status_code=404, detail=f"Node '{node_id}' not found in database '{database_id}'.")

@router.get("/{database_id}/topology/macro", response_model=TopologyMacroResponse)
def get_macro_topology(database_id: str):
    """
    Retorna a visualização macro com os componentes estruturais reais do software
    e suas arestas agregadas ponderadas.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    res = topology_engine_service.get_macro_topology(project_id)
    return TopologyMacroResponse(
        project_id=project_id,
        nodes=res["nodes"],
        edges=res["edges"],
        stats=res["stats"],
        bounding_boxes=res.get("bounding_boxes", []),
        levels=res.get("levels", [])
    )

@router.post("/{database_id}/topology/expand", response_model=TopologyExpandResponse)
def expand_topology_node(database_id: str, payload: ExpandTopologyRequest):
    """
    Expande um nó sob demanda preservando as conexões externas (Edge Lifting).
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    res = topology_engine_service.expand_node(project_id, payload.node_id, payload.visible_node_ids)
    return TopologyExpandResponse(
        expanded_node_id=res["expanded_node_id"],
        new_nodes=res["new_nodes"],
        new_edges=res["new_edges"],
        edges_to_remove=res["edges_to_remove"]
    )

@router.post("/{database_id}/topology/collapse", response_model=TopologyCollapseResponse)
def collapse_topology_node(database_id: str, payload: CollapseTopologyRequest):
    """
    Recolhe um nó restaurando as arestas agregadas com os nós ainda visíveis.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    res = topology_engine_service.collapse_node(project_id, payload.node_id, payload.visible_node_ids)
    return TopologyCollapseResponse(
        collapsed_node_id=res["collapsed_node_id"],
        edges_to_restore=res["edges_to_restore"]
    )

@router.get("/{database_id}/topology/impact", response_model=TopologyImpactResponse)
def get_topology_impact(
    database_id: str,
    root_id: str = Query(..., description="ID do arquivo ou componente raiz"),
    direction: str = Query("both", pattern="^(upstream|downstream|both)$"),
    depth: int = Query(1, ge=1, le=3),
    exclude_external: bool = Query(True)
):
    """
    Calcula a projeção de impacto (Blast Radius) via BFS direcionado.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    res = topology_engine_service.get_neighborhood_impact(
        project_id=project_id,
        root_id=root_id,
        direction=direction,
        depth=depth,
        exclude_external=exclude_external
    )
    return TopologyImpactResponse(
        root_id=res["root_id"],
        nodes=res["nodes"],
        edges=res["edges"],
        stats=res["stats"],
        bounding_boxes=res.get("bounding_boxes", []),
        levels=res.get("levels", [])
    )

@router.get("/{database_id}/topology/scope", response_model=TopologyScopeResponse)
def get_component_scope(
    database_id: str,
    component_id: str = Query(..., description="ID do componente ou subcomponente a focar (ex: comp:resources/views)"),
    parent_scope: Optional[str] = Query(None, description="Escopo pai anterior para manter trilha em breadcrumbs")
):
    """
    Retorna a visão de escopo focado (drill-down) dentro de um componente específico ou commit,
    ocultando nós externos e exibindo apenas arquivos diretos e subdiretórios como nós.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    res = topology_engine_service.get_component_scope(project_id, component_id, parent_scope=parent_scope)
    return TopologyScopeResponse(
        project_id=project_id,
        component_id=component_id,
        breadcrumbs=res["breadcrumbs"],
        nodes=res["nodes"],
        edges=res["edges"],
        stats=res["stats"],
        bounding_boxes=res.get("bounding_boxes", []),
        levels=res.get("levels", [])
    )

@router.get("/topology/scope", response_model=TopologyScopeResponse)
def get_component_scope_default(
    component_id: str = Query(..., description="ID do componente ou subcomponente a focar (ex: comp:resources/views)"),
    parent_scope: Optional[str] = Query(None, description="Escopo pai anterior para manter trilha em breadcrumbs")
):
    """Alias para get_component_scope no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return get_component_scope(project_id, component_id, parent_scope=parent_scope)

@router.post("/{database_id}/git/subgraph", response_model=GitSubgraphResponse)
def get_git_subgraph(database_id: str, payload: GitSubgraphRequest):
    """
    Retorna subgrafo histórico conectando commits orbitais aos arquivos visíveis.
    Garante deduplicação de nós de commits que tocam múltiplos arquivos visíveis.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id

    # Normaliza caminhos retirando prefixo 'file:' se houver
    clean_paths = []
    comp_prefixes = []
    for p in payload.visible_file_paths:
        if p.startswith("file:"):
            clean_paths.append(p[5:])
        elif p.startswith("comp:"):
            folder = p[5:].strip("/")
            if folder and folder != "root":
                comp_prefixes.append(folder)
        else:
            clean_paths.append(p)

    if comp_prefixes:
        with sqlite_index_service.get_connection() as conn:
            for prefix in comp_prefixes:
                rows = conn.execute(
                    "SELECT relative_path FROM files WHERE project_id = ? AND (relative_path = ? OR relative_path LIKE ?)",
                    (project_id, prefix, f"{prefix}/%")
                ).fetchall()
                for r in rows:
                    clean_paths.append(r["relative_path"])

    if not clean_paths:
        with sqlite_index_service.get_connection() as conn:
            rows = conn.execute(
                "SELECT DISTINCT relative_path FROM git_commit_files WHERE project_id = ? LIMIT 50",
                (project_id,)
            ).fetchall()
            clean_paths = [r["relative_path"] for r in rows]

    clean_paths = list(set(clean_paths))

    subgraph = sqlite_index_service.get_commits_for_files(
        project_id=project_id,
        file_paths=clean_paths,
        limit_per_file=payload.limit_per_file,
        max_total_commits=payload.max_total_commits
    )

    clean_set = set(clean_paths)
    all_co_commits = sqlite_index_service.get_temporal_coupling(project_id, limit=100)
    co_commit_edges = []
    for cc in all_co_commits:
        if cc["file_a"] in clean_set and cc["file_b"] in clean_set:
            co_commit_edges.append({
                "id": f"cocommit:{cc['file_a']}--{cc['file_b']}",
                "source": f"file:{cc['file_a']}",
                "target": f"file:{cc['file_b']}",
                "type": "comitado_junto",
                "label": f"co-commit ({cc['co_commit_count']}x)",
                "co_commit_count": cc["co_commit_count"]
            })

    return GitSubgraphResponse(
        commits=subgraph.get("commits", []),
        edges=subgraph.get("edges", []),
        co_commit_edges=co_commit_edges
    )

@router.post("/git/subgraph", response_model=GitSubgraphResponse)
def get_git_subgraph_default(payload: GitSubgraphRequest):
    """Alias para get_git_subgraph no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return get_git_subgraph(project_id, payload)

@router.get("/{database_id}/git/commit-diff", response_model=CommitDiffResponse)
def get_commit_diff_endpoint(
    database_id: str,
    commit_hash: str = Query(..., description="Hash do commit (completo ou curto)"),
    relative_path: Optional[str] = Query(None, description="Caminho relativo do arquivo para diff isolado")
):
    from app.services.git_analyzer_service import git_analyzer_service
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id

    with sqlite_index_service.get_connection() as conn:
        c_row = conn.execute("""
            SELECT commit_hash, author_name, author_email, committed_at, message
            FROM git_commits
            WHERE project_id = ? AND (commit_hash = ? OR commit_hash LIKE ?)
            LIMIT 1
        """, (project_id, commit_hash, f"{commit_hash}%")).fetchone()

    full_hash = c_row["commit_hash"] if c_row else commit_hash
    clean_path = relative_path[5:] if relative_path and relative_path.startswith("file:") else relative_path

    diff_res = git_analyzer_service.get_commit_diff(target_path, full_hash, clean_path)
    diff_text = diff_res.get("diff", "")

    return CommitDiffResponse(
        commit_hash=full_hash,
        relative_path=clean_path,
        diff=diff_text,
        author=c_row["author_name"] if c_row else None,
        date=c_row["committed_at"] if c_row else None,
        message=c_row["message"] if c_row else None
    )

@router.get("/git/commit-diff", response_model=CommitDiffResponse)
def get_commit_diff_endpoint_default(
    commit_hash: str = Query(..., description="Hash do commit (completo ou curto)"),
    relative_path: Optional[str] = Query(None, description="Caminho relativo do arquivo para diff isolado")
):
    """Alias para get_commit_diff_endpoint no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return get_commit_diff_endpoint(project_id, commit_hash, relative_path)

# ============================================================================
# ENDPOINTS DA MENTE COGNITIVA & MEMÓRIA DECLARATIVA .dna-graph/ (FASE 5)
# ============================================================================

@router.post("/{database_id}/cognitive/synthesize", response_model=CognitiveSynthesizeResponse)
async def synthesize_cognitive_memory(database_id: str, payload: Optional[CognitiveSynthesizeRequest] = None):
    """
    Sintetiza camadas da Mente Cognitiva em .dna-graph/ usando agentes especializados.
    Se layer for especificado, sintetiza apenas aquela camada ('overview', 'domains', 'architecture', 'components').
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id

    req_layer = payload.layer if payload else None
    if req_layer:
        try:
            res = await cognitive_orchestrator.synthesize_layer(target_path, req_layer, project_id)
            return CognitiveSynthesizeResponse(
                project_id=project_id,
                layers={
                    req_layer: {
                        "status": "success",
                        "file_path": res.get("file_path"),
                        "relative_path": res.get("relative_path", f".dna-graph/{req_layer}.md"),
                        "size_bytes": res.get("size_bytes", len(res.get("content", "").encode("utf-8"))),
                        "generated_at": res.get("generated_at")
                    }
                },
                total_layers=1,
                successful_layers=1
            )
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Erro ao sintetizar camada '{req_layer}': {str(e)}")

    full_res = await cognitive_orchestrator.synthesize_all(target_path, project_id)
    return CognitiveSynthesizeResponse(
        project_id=full_res["project_id"],
        layers=full_res["layers"],
        total_layers=full_res["total_layers"],
        successful_layers=full_res["successful_layers"]
    )

@router.post("/cognitive/synthesize", response_model=CognitiveSynthesizeResponse)
async def synthesize_cognitive_memory_default(payload: Optional[CognitiveSynthesizeRequest] = None):
    """Alias para synthesize_cognitive_memory no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return await synthesize_cognitive_memory(project_id, payload)

@router.get("/{database_id}/cognitive/memory", response_model=List[CognitiveMemoryItem])
def get_cognitive_memory_status(database_id: str):
    """
    Lista o status de todos os documentos da memória declarativa (.dna-graph/) e seus hashes no SQLite.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    items = cognitive_orchestrator.get_memory_status(target_path, project_id)
    return [CognitiveMemoryItem(**item) for item in items]

@router.get("/cognitive/memory", response_model=List[CognitiveMemoryItem])
def get_cognitive_memory_status_default():
    """Alias para get_cognitive_memory_status no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return get_cognitive_memory_status(project_id)

@router.get("/{database_id}/cognitive/memory/{layer}", response_model=CognitiveLayerContentResponse)
def get_cognitive_layer_content(database_id: str, layer: str):
    """
    Retorna o conteúdo completo de um documento cognitivo (.dna-graph/{layer}.md) com frontmatter e wiki-links.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id
    content = cognitive_orchestrator.get_layer_content(target_path, layer, project_id)
    if not content:
        raise HTTPException(status_code=404, detail=f"Documento de memória para camada '{layer}' não encontrado em .dna-graph/{layer}.md")
    return CognitiveLayerContentResponse(**content)

@router.get("/cognitive/memory/{layer}", response_model=CognitiveLayerContentResponse)
def get_cognitive_layer_content_default(layer: str):
    """Alias para get_cognitive_layer_content no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return get_cognitive_layer_content(project_id, layer)

# =========================================================================
# Endpoints REST do Ciclo Cognitivo Iterativo (Fase 5 - Mente Universal)
# =========================================================================

@router.post("/{database_id}/cognitive/cycle/start", response_model=CognitiveCycleResponse)
def start_cognitive_cycle(database_id: str, payload: CognitiveCycleStartRequest):
    """
    Inicia um novo Ciclo Cognitivo Iterativo para uma região da topologia.
    Gera o objetivo delimitado e a primeira pergunta de investigação.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id

    cycle = iterative_cognitive_service.start_cycle(
        project_id=project_id,
        region_id=payload.region_id,
        region_name=payload.region_name,
        objective=payload.objective,
        max_rounds=payload.max_rounds,
        budget_tokens=payload.budget_tokens
    )
    return CognitiveCycleResponse(**cycle)

@router.post("/cognitive/cycle/start", response_model=CognitiveCycleResponse)
def start_cognitive_cycle_default(payload: CognitiveCycleStartRequest):
    """Alias para start_cognitive_cycle no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return start_cognitive_cycle(project_id, payload)

@router.post("/{database_id}/cognitive/cycle/{cycle_id}/step")
async def execute_cognitive_cycle_step(database_id: str, cycle_id: str):
    """
    Executa uma única rodada do Ciclo Cognitivo (Etapas 2 a 6).
    Se for a rodada final ou atingir limite/convergência, consolida automaticamente o conhecimento (Etapa 7).
    """
    target_path = settings.get_target_project_path()
    try:
        return await iterative_cognitive_service.execute_step(cycle_id, target_path)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao executar rodada cognitiva: {str(e)}")

@router.post("/cognitive/cycle/{cycle_id}/step")
async def execute_cognitive_cycle_step_default(cycle_id: str):
    """Alias para execute_cognitive_cycle_step no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return await execute_cognitive_cycle_step(project_id, cycle_id)

@router.post("/{database_id}/cognitive/cycle/{cycle_id}/run-to-completion")
async def run_cognitive_cycle_to_completion(database_id: str, cycle_id: str):
    """
    Executa rodadas consecutivas de forma autônoma até convergência ou limite de orçamento.
    """
    target_path = settings.get_target_project_path()
    try:
        return await iterative_cognitive_service.run_to_completion(cycle_id, target_path)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erro ao executar ciclo até a conclusão: {str(e)}")

@router.post("/cognitive/cycle/{cycle_id}/run-to-completion")
async def run_cognitive_cycle_to_completion_default(cycle_id: str):
    """Alias para run_cognitive_cycle_to_completion no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return await run_cognitive_cycle_to_completion(project_id, cycle_id)

@router.get("/{database_id}/cognitive/cycle/{cycle_id}", response_model=CognitiveCycleDetailResponse)
def get_cognitive_cycle_detail(database_id: str, cycle_id: str):
    """
    Retorna o status completo de um ciclo, incluindo todas as rodadas, perguntas e conhecimento consolidado.
    """
    cycle = sqlite_index_service.get_cognitive_cycle(cycle_id)
    if not cycle:
        raise HTTPException(status_code=404, detail=f"Ciclo cognitivo '{cycle_id}' não encontrado.")

    rounds = sqlite_index_service.get_cycle_rounds(cycle_id)
    questions = sqlite_index_service.get_cycle_questions(cycle_id)
    knowledge = sqlite_index_service.get_region_knowledge(cycle["project_id"], cycle["region_id"])

    return CognitiveCycleDetailResponse(
        cycle=cycle,
        rounds=rounds,
        questions=questions,
        knowledge=knowledge
    )

@router.get("/cognitive/cycle/{cycle_id}", response_model=CognitiveCycleDetailResponse)
def get_cognitive_cycle_detail_default(cycle_id: str):
    """Alias para get_cognitive_cycle_detail no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return get_cognitive_cycle_detail(project_id, cycle_id)

@router.get("/{database_id}/cognitive/regions/{region_id:path}/knowledge", response_model=CognitiveRegionKnowledgeResponse)
def get_cognitive_region_knowledge(database_id: str, region_id: str):
    """
    Retorna o conhecimento cognitivo consolidado de uma região específica.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id

    knowledge = sqlite_index_service.get_region_knowledge(project_id, region_id)
    if not knowledge:
        raise HTTPException(status_code=404, detail=f"Nenhum conhecimento consolidado encontrado para região '{region_id}'.")
    return CognitiveRegionKnowledgeResponse(**knowledge)

@router.get("/cognitive/regions/{region_id:path}/knowledge", response_model=CognitiveRegionKnowledgeResponse)
def get_cognitive_region_knowledge_default(region_id: str):
    """Alias para get_cognitive_region_knowledge no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return get_cognitive_region_knowledge(project_id, region_id)

@router.get("/{database_id}/cognitive/regions", response_model=List[CognitiveRegionKnowledgeResponse])
def get_all_cognitive_regions(database_id: str):
    """
    Lista o conhecimento consolidado de todas as regiões já investigadas do projeto.
    """
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path) if database_id in ("default", "current", target_path.name) else database_id

    regions = sqlite_index_service.get_all_regions_knowledge(project_id)
    return [CognitiveRegionKnowledgeResponse(**r) for r in regions]

@router.get("/cognitive/regions", response_model=List[CognitiveRegionKnowledgeResponse])
def get_all_cognitive_regions_default():
    """Alias para get_all_cognitive_regions no projeto corrente."""
    target_path = settings.get_target_project_path()
    project_id = sqlite_index_service.normalize_project_id(target_path)
    return get_all_cognitive_regions(project_id)



