import logging
from collections import deque
from pathlib import Path
from typing import Dict, Any, List, Optional, Set, Tuple
from app.services.sqlite_index_service import sqlite_index_service

logger = logging.getLogger(__name__)

class TopologyEngineService:
    """
    Motor determinístico de Topologia de Software Real do DNA Graph.
    Responsável por:
    1. Agrupamento estrutural macro (por diretórios/camadas reais do código).
    2. Agregação ponderada de arestas com base em relações sintáticas resolvidas.
    3. Algoritmo de expansão e recolhimento topológico com preservação de arestas pontes (Edge Lifting).
    4. Projeção de impacto BFS direcionado (upstream/downstream).
    5. Projeção de fluxo funcional rastreável.
    """

    def __init__(self, index_service=None):
        self.index_service = index_service or sqlite_index_service

    @staticmethod
    def get_structural_component_for_path(rel_path: str) -> str:
        """
        Determina o componente estrutural real a partir do caminho relativo do arquivo.
        Agrupa pelo prefixo estrutural significativo (camadas reais do projeto).
        """
        p = rel_path.replace("\\", "/").strip("/")
        parts = p.split("/")

        if len(parts) == 1:
            return "comp:root"

        # Regras de convenção para frameworks comuns (ex: Laravel, Django, FastAPI)
        if parts[0] == "app":
            if len(parts) >= 3 and parts[1] == "Http" and parts[2] == "Controllers":
                if len(parts) >= 4 and parts[3] == "Api":
                    return "comp:app/Http/Controllers/Api"
                return "comp:app/Http/Controllers"
            elif len(parts) >= 2:
                return f"comp:app/{parts[1]}"
            return "comp:app"
        elif parts[0] == "database":
            if len(parts) >= 2:
                return f"comp:database/{parts[1]}"
            return "comp:database"
        elif parts[0] == "resources":
            if len(parts) >= 2:
                return f"comp:resources/{parts[1]}"
            return "comp:resources"
        elif parts[0] == "routes":
            return "comp:routes"
        elif parts[0] in ("src", "lib"):
            if len(parts) >= 2:
                return f"comp:{parts[0]}/{parts[1]}"
            return f"comp:{parts[0]}"
        else:
            return f"comp:{parts[0]}"

    def get_macro_topology(self, project_id: str) -> Dict[str, Any]:
        """
        Retorna a visualização macro dos componentes estruturais reais e suas conexões agregadas.
        """
        with self.index_service.get_connection() as conn:
            cursor = conn.cursor()

            # 1. Carrega todos os arquivos e métricas de churn do projeto
            files = cursor.execute("""
                SELECT f.id, f.relative_path, f.language, f.file_type, f.size_bytes,
                       COALESCE(c.commit_count, 0) as commit_count,
                       COALESCE(c.lines_added, 0) as lines_added,
                       COALESCE(c.lines_deleted, 0) as lines_deleted,
                       COALESCE(c.risk_score, 0.0) as risk_score,
                       COALESCE(c.risk_level, 'low') as risk_level
                FROM files f
                LEFT JOIN git_file_churn c ON f.project_id = c.project_id AND f.relative_path = c.relative_path
                WHERE f.project_id = ?
            """, (project_id,)).fetchall()

            if not files:
                return {"nodes": [], "edges": [], "stats": {"components_count": 0, "relations_count": 0}}

            # Mapeia cada arquivo para seu componente
            file_to_comp: Dict[int, str] = {}
            comp_files: Dict[str, List[Dict[str, Any]]] = {}

            for f in files:
                f_id = f["id"]
                rel_path = f["relative_path"]
                comp_id = self.get_structural_component_for_path(rel_path)
                file_to_comp[f_id] = comp_id
                if comp_id not in comp_files:
                    comp_files[comp_id] = []
                comp_files[comp_id].append(dict(f))

            # Contagem de símbolos por componente
            sym_counts = cursor.execute("""
                SELECT s.file_id, COUNT(*) as cnt
                FROM symbols s
                JOIN files f ON s.file_id = f.id
                WHERE f.project_id = ?
                GROUP BY s.file_id
            """, (project_id,)).fetchall()
            sym_by_file = {r["file_id"]: r["cnt"] for r in sym_counts}

            # Monta nós macro de componentes
            nodes: List[Dict[str, Any]] = []
            for comp_id, f_list in comp_files.items():
                label = comp_id[len("comp:"):] if comp_id.startswith("comp:") else comp_id
                tot_symbols = sum(sym_by_file.get(f["id"], 0) for f in f_list)
                tot_commits = sum(f["commit_count"] for f in f_list)
                max_risk = max((f["risk_score"] for f in f_list), default=0.0)
                risk_lvl = "low"
                if max_risk >= 0.5:
                    risk_lvl = "critical"
                elif max_risk >= 0.3:
                    risk_lvl = "high"
                elif max_risk >= 0.15:
                    risk_lvl = "medium"

                nodes.append({
                    "id": comp_id,
                    "name": label,
                    "label": label,
                    "type": "structural_component",
                    "level": 0,
                    "is_container": True,
                    "status": "completed",
                    "metrics": {
                        "files_count": len(f_list),
                        "symbols_count": tot_symbols,
                        "commits_count": tot_commits,
                        "risk_score": round(max_risk, 3),
                        "risk_level": risk_lvl
                    }
                })

            # 2. Agregação de arestas entre componentes
            # Apenas relações comprovadas e resolvidas entre arquivos internos
            rel_rows = cursor.execute("""
                SELECT r.source_file_id, r.target_file_id, r.relation_type, COUNT(*) as cnt
                FROM relations r
                JOIN files f ON r.source_file_id = f.id
                WHERE f.project_id = ? AND r.confidence = 'resolved' AND r.target_file_id IS NOT NULL AND r.is_external = 0
                GROUP BY r.source_file_id, r.target_file_id, r.relation_type
            """, (project_id,)).fetchall()

            macro_edge_counts: Dict[Tuple[str, str], Dict[str, Any]] = {}
            for row in rel_rows:
                s_fid = row["source_file_id"]
                t_fid = row["target_file_id"]
                r_type = row["relation_type"]
                cnt = row["cnt"]

                s_comp = file_to_comp.get(s_fid)
                t_comp = file_to_comp.get(t_fid)

                if s_comp and t_comp and s_comp != t_comp:
                    key = (s_comp, t_comp)
                    if key not in macro_edge_counts:
                        macro_edge_counts[key] = {
                            "weight": 0,
                            "types": {}
                        }
                    macro_edge_counts[key]["weight"] += cnt
                    macro_edge_counts[key]["types"][r_type] = macro_edge_counts[key]["types"].get(r_type, 0) + cnt

            edges: List[Dict[str, Any]] = []
            for (s_comp, t_comp), data in macro_edge_counts.items():
                predominant_type = max(data["types"].items(), key=lambda x: x[1])[0] if data["types"] else "depends_on"
                edge_id = f"macro:{s_comp}->{t_comp}"
                edges.append({
                    "id": edge_id,
                    "source": s_comp,
                    "target": t_comp,
                    "type": predominant_type,
                    "label": f"{predominant_type} ({data['weight']})",
                    "weight": data["weight"],
                    "aggregated": True,
                    "evidence_count": data["weight"]
                })

            # Ordena nós para estabilidade determinística
            nodes.sort(key=lambda n: n["id"])
            edges.sort(key=lambda e: e["id"])

            return {
                "nodes": nodes,
                "edges": edges,
                "stats": {
                    "components_count": len(nodes),
                    "relations_count": len(edges),
                    "total_evidence_weight": sum(e["weight"] for e in edges)
                }
            }

    def get_component_scope(
        self,
        project_id: str,
        component_id: str,
        parent_scope: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Retorna a visualização de escopo exclusivo (drill-down) dentro de um componente ou commit específico,
        ocultando nós externos e exibindo apenas arquivos diretos e subdiretórios como nós,
        juntamente com suas relações internas.
        """
        if component_id.startswith("commit:"):
            return self.get_commit_scope(project_id, component_id, parent_scope=parent_scope)

        with self.index_service.get_connection() as conn:
            cursor = conn.cursor()
            comp_folder = component_id.replace("comp:", "").strip("/")

            # Busca todos os arquivos e churn do projeto
            files = cursor.execute("""
                SELECT f.id, f.relative_path, f.language, f.file_type, f.size_bytes,
                       COALESCE(c.commit_count, 0) as commit_count,
                       COALESCE(c.lines_added, 0) as lines_added,
                       COALESCE(c.lines_deleted, 0) as lines_deleted,
                       COALESCE(c.risk_score, 0.0) as risk_score,
                       COALESCE(c.risk_level, 'low') as risk_level
                FROM files f
                LEFT JOIN git_file_churn c ON f.project_id = c.project_id AND f.relative_path = c.relative_path
                WHERE f.project_id = ?
            """, (project_id,)).fetchall()

            if comp_folder in ("root", ""):
                descendant_files = [
                    f for f in files
                    if "/" not in f["relative_path"] or self.get_structural_component_for_path(f["relative_path"]) == "comp:root"
                ]
            else:
                descendant_files = [
                    f for f in files
                    if f["relative_path"] == comp_folder or f["relative_path"].startswith(comp_folder + "/")
                ]

            direct_files: List[Dict[str, Any]] = []
            sub_dirs_files: Dict[str, List[Dict[str, Any]]] = {}
            node_map_by_fid: Dict[int, str] = {}

            for f in descendant_files:
                rel_p = f["relative_path"]
                if comp_folder and comp_folder != "root":
                    sub = rel_p[len(comp_folder):].lstrip("/")
                else:
                    sub = rel_p

                if "/" not in sub:
                    f_id_str = f"file:{rel_p}"
                    direct_files.append(dict(f))
                    node_map_by_fid[f["id"]] = f_id_str
                else:
                    sub_dir = sub.split("/")[0]
                    sub_comp_folder = f"{comp_folder}/{sub_dir}" if (comp_folder and comp_folder != "root") else sub_dir
                    sub_comp_id = f"comp:{sub_comp_folder}"
                    if sub_comp_id not in sub_dirs_files:
                        sub_dirs_files[sub_comp_id] = []
                    sub_dirs_files[sub_comp_id].append(dict(f))
                    node_map_by_fid[f["id"]] = sub_comp_id

            nodes: List[Dict[str, Any]] = []

            # 1. Arquivos diretos
            for f in direct_files:
                f_id_str = f"file:{f['relative_path']}"
                filename = Path(f["relative_path"]).name
                nodes.append({
                    "id": f_id_str,
                    "name": filename,
                    "label": filename,
                    "type": "file",
                    "level": 1,
                    "status": "completed",
                    "metadata": {
                        "file_id": f["id"],
                        "relative_path": f["relative_path"],
                        "language": f["language"],
                        "file_type": f["file_type"],
                        "commit_count": f["commit_count"],
                        "risk_score": f["risk_score"],
                        "risk_level": f["risk_level"]
                    }
                })

            # 2. Subdiretórios como nós de componente
            for sub_comp_id, s_files in sub_dirs_files.items():
                sub_dir_name = sub_comp_id.split("/")[-1]
                total_commits = sum(f["commit_count"] for f in s_files)
                max_risk = max((f["risk_score"] for f in s_files), default=0.0)
                risk_levels = {f["risk_level"] for f in s_files}
                if "critical" in risk_levels:
                    c_risk = "critical"
                elif "high" in risk_levels:
                    c_risk = "high"
                elif "medium" in risk_levels:
                    c_risk = "medium"
                else:
                    c_risk = "low"

                nodes.append({
                    "id": sub_comp_id,
                    "name": sub_dir_name,
                    "label": f"{sub_dir_name} ({len(s_files)})",
                    "type": "structural_component",
                    "level": 0,
                    "status": "completed",
                    "description": f"Subdiretório: {sub_comp_id[5:]} ({len(s_files)} arquivos)",
                    "metadata": {
                        "files_count": len(s_files),
                        "relative_path": sub_comp_id[5:],
                        "commit_count": total_commits,
                        "risk_score": round(max_risk, 3),
                        "risk_level": c_risk,
                        "is_subcomponent": True
                    }
                })

            # 3. Relações internas no escopo deste componente
            edges: List[Dict[str, Any]] = []
            descendant_fids = {f["id"] for f in descendant_files}
            if descendant_fids:
                placeholders = ",".join("?" for _ in descendant_fids)
                query = f"""
                    SELECT r.id, r.source_file_id, r.target_file_id, r.relation_type
                    FROM relations r
                    WHERE r.source_file_id IN ({placeholders}) AND r.target_file_id IN ({placeholders})
                      AND r.confidence = 'resolved' AND r.is_external = 0
                """
                relations = cursor.execute(query, list(descendant_fids) + list(descendant_fids)).fetchall()
                seen_edges = set()
                for rel in relations:
                    s_node = node_map_by_fid.get(rel["source_file_id"])
                    t_node = node_map_by_fid.get(rel["target_file_id"])
                    if s_node and t_node and s_node != t_node:
                        eid = f"rel:{s_node}->{t_node}:{rel['relation_type']}"
                        if eid not in seen_edges:
                            seen_edges.add(eid)
                            edges.append({
                                "id": eid,
                                "source": s_node,
                                "target": t_node,
                                "type": rel["relation_type"],
                                "label": rel["relation_type"],
                                "is_bridge": False
                            })

            # Breadcrumbs
            breadcrumbs = [{"id": "macro", "label": "Topologia Macro"}]
            if comp_folder and comp_folder != "root":
                accum = ""
                for part in comp_folder.split("/"):
                    accum = f"{accum}/{part}" if accum else part
                    breadcrumbs.append({"id": f"comp:{accum}", "label": part})

            nodes.sort(key=lambda n: (0 if n["type"] == "structural_component" else 1, n["name"]))

            return {
                "project_id": project_id,
                "component_id": component_id,
                "breadcrumbs": breadcrumbs,
                "nodes": nodes,
                "edges": edges,
                "stats": {
                    "total_files": len(descendant_files),
                    "direct_files_count": len(direct_files),
                    "subcomponents_count": len(sub_dirs_files),
                    "relations_count": len(edges)
                }
            }

    def get_commit_scope(
        self,
        project_id: str,
        commit_id: str,
        parent_scope: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Retorna o subgrafo exclusivo de um commit (drill-down por duplo-clique).
        Exibe o nó de commit conectado a todos os arquivos que ele modificou,
        com arestas de churn e relações internas entre esses arquivos.
        """
        with self.index_service.get_connection() as conn:
            cursor = conn.cursor()
            c_hash = commit_id.replace("commit:", "").strip()

            commit_row = cursor.execute("""
                SELECT commit_hash, author_name, author_email, committed_at, message, files_changed_count
                FROM git_commits
                WHERE project_id = ? AND (commit_hash = ? OR commit_hash LIKE ?)
                LIMIT 1
            """, (project_id, c_hash, f"{c_hash}%")).fetchone()

            full_hash = commit_row["commit_hash"] if commit_row else c_hash
            short_hash = full_hash[:8]
            author = commit_row["author_name"] if commit_row else "Desconhecido"
            committed_at = commit_row["committed_at"] if commit_row else None
            message = commit_row["message"] if commit_row else f"Commit {short_hash}"

            cf_rows = cursor.execute("""
                SELECT cf.relative_path, cf.lines_added, cf.lines_deleted,
                       f.id as file_id, f.language, f.file_type, f.size_bytes
                FROM git_commit_files cf
                LEFT JOIN files f ON cf.project_id = f.project_id AND cf.relative_path = f.relative_path
                WHERE cf.project_id = ? AND (cf.commit_hash = ? OR cf.commit_hash LIKE ?)
            """, (project_id, full_hash, f"{short_hash}%")).fetchall()

            files_modified_meta = [
                {
                    "relative_path": r["relative_path"],
                    "lines_added": r["lines_added"],
                    "lines_deleted": r["lines_deleted"]
                } for r in cf_rows
            ]

            commit_node = {
                "id": f"commit:{full_hash}",
                "name": f"Commit {short_hash}",
                "label": short_hash,
                "type": "commit",
                "isCommit": 1,
                "level": 0,
                "status": "completed",
                "description": message or "",
                "metadata": {
                    "commit_hash": full_hash,
                    "short_hash": short_hash,
                    "author_name": author,
                    "author_email": commit_row["author_email"] if commit_row else None,
                    "committed_at": committed_at,
                    "message": message,
                    "files_changed_count": len(cf_rows),
                    "files_modified": files_modified_meta
                }
            }

            file_nodes = []
            file_id_map = {}
            for r in cf_rows:
                rp = r["relative_path"]
                f_id_str = f"file:{rp}"
                if r["file_id"]:
                    file_id_map[r["file_id"]] = f_id_str

                c_info = cursor.execute("""
                    SELECT risk_score, risk_level, commit_count
                    FROM git_file_churn
                    WHERE project_id = ? AND relative_path = ?
                """, (project_id, rp)).fetchone()

                file_nodes.append({
                    "id": f_id_str,
                    "name": Path(rp).name,
                    "label": Path(rp).name,
                    "type": "file",
                    "level": 1,
                    "status": "completed",
                    "description": f"{rp} (+{r['lines_added']}/-{r['lines_deleted']})",
                    "metadata": {
                        "relative_path": rp,
                        "lines_added": r["lines_added"],
                        "lines_deleted": r["lines_deleted"],
                        "language": r["language"] or Path(rp).suffix.lstrip("."),
                        "risk_score": c_info["risk_score"] if c_info else 0.0,
                        "risk_level": c_info["risk_level"] if c_info else "low",
                        "commit_count": c_info["commit_count"] if c_info else 1
                    }
                })

            edges = []
            # Arestas do commit para cada arquivo modificado
            for r in cf_rows:
                edges.append({
                    "id": f"modifica:commit:{full_hash}->file:{r['relative_path']}",
                    "source": f"commit:{full_hash}",
                    "target": f"file:{r['relative_path']}",
                    "type": "modifica",
                    "label": f"+{r['lines_added']}/-{r['lines_deleted']}",
                    "lines_added": r["lines_added"],
                    "lines_deleted": r["lines_deleted"]
                })

            # Relações internas entre os arquivos tocados por este commit
            if len(file_id_map) >= 2:
                fids = list(file_id_map.keys())
                placeholders = ",".join("?" for _ in fids)
                rel_rows = cursor.execute(f"""
                    SELECT source_file_id, target_file_id, relation_type
                    FROM relations
                    WHERE source_file_id IN ({placeholders}) AND target_file_id IN ({placeholders})
                      AND confidence = 'resolved' AND is_external = 0
                """, fids + fids).fetchall()

                seen_rels = set()
                for rel in rel_rows:
                    src = file_id_map.get(rel["source_file_id"])
                    tgt = file_id_map.get(rel["target_file_id"])
                    if src and tgt and src != tgt:
                        r_key = f"{src}->{tgt}:{rel['relation_type']}"
                        if r_key not in seen_rels:
                            seen_rels.add(r_key)
                            edges.append({
                                "id": f"rel:{r_key}",
                                "source": src,
                                "target": tgt,
                                "type": rel["relation_type"],
                                "label": rel["relation_type"],
                                "is_internal": True
                            })

            # Breadcrumbs
            breadcrumbs = [{"id": "macro", "label": "Topologia Macro"}]
            if parent_scope and parent_scope != "macro":
                p_clean = parent_scope.replace("comp:", "").strip("/")
                if p_clean and p_clean != "root":
                    accum = ""
                    for part in p_clean.split("/"):
                        accum = f"{accum}/{part}" if accum else part
                        breadcrumbs.append({"id": f"comp:{accum}", "label": part})

            breadcrumbs.append({
                "id": f"commit:{full_hash}",
                "label": f"🌿 Commit {short_hash}"
            })

            nodes = [commit_node] + sorted(file_nodes, key=lambda n: n["name"])

            return {
                "project_id": project_id,
                "component_id": f"commit:{full_hash}",
                "breadcrumbs": breadcrumbs,
                "nodes": nodes,
                "edges": edges,
                "stats": {
                    "total_nodes": len(nodes),
                    "total_edges": len(edges),
                    "files_modified_count": len(cf_rows)
                }
            }


    def expand_node(
        self,
        project_id: str,
        node_id: str,
        visible_node_ids: List[str]
    ) -> Dict[str, Any]:
        """
        Executa a expansão topológica contínua de um nó preservando relações externas (Edge Lifting).
        Suporta expansão de Componente -> Arquivos e Arquivo -> Símbolos.
        """
        visible_set = set(visible_node_ids)
        with self.index_service.get_connection() as conn:
            cursor = conn.cursor()

            # Caso 1: Expansão de Componente Estrutural (comp:...)
            if node_id.startswith("comp:"):
                comp_folder = node_id[len("comp:"):]

                # Busca todos os arquivos e churn do projeto
                files = cursor.execute("""
                    SELECT f.id, f.relative_path, f.language, f.file_type, f.size_bytes,
                           COALESCE(c.commit_count, 0) as commit_count,
                           COALESCE(c.lines_added, 0) as lines_added,
                           COALESCE(c.lines_deleted, 0) as lines_deleted,
                           COALESCE(c.risk_score, 0.0) as risk_score,
                           COALESCE(c.risk_level, 'low') as risk_level
                    FROM files f
                    LEFT JOIN git_file_churn c ON f.project_id = c.project_id AND f.relative_path = c.relative_path
                    WHERE f.project_id = ?
                """, (project_id,)).fetchall()

                # Identifica arquivos descendentes deste componente
                if comp_folder in ("root", ""):
                    descendant_files = [
                        f for f in files
                        if "/" not in f["relative_path"] or self.get_structural_component_for_path(f["relative_path"]) == "comp:root"
                    ]
                else:
                    descendant_files = [
                        f for f in files
                        if f["relative_path"] == comp_folder or f["relative_path"].startswith(comp_folder + "/")
                    ]

                if not descendant_files:
                    return {"expanded_node_id": node_id, "new_nodes": [], "new_edges": [], "edges_to_remove": []}

                # Agrupamento progressivo por nível imediato de diretório
                direct_files: List[Dict[str, Any]] = []
                sub_dirs_files: Dict[str, List[Dict[str, Any]]] = {}
                child_repr_by_fid: Dict[int, str] = {}

                for f in descendant_files:
                    rel_p = f["relative_path"]
                    if comp_folder and comp_folder != "root":
                        sub = rel_p[len(comp_folder):].lstrip("/")
                    else:
                        sub = rel_p

                    if "/" not in sub:
                        # Arquivo direto na raiz deste componente
                        f_id_str = f"file:{rel_p}"
                        direct_files.append(dict(f))
                        child_repr_by_fid[f["id"]] = f_id_str
                    else:
                        # Arquivo em subdiretório: agrupar no subcomponente imediato
                        sub_dir = sub.split("/")[0]
                        sub_comp_folder = f"{comp_folder}/{sub_dir}" if (comp_folder and comp_folder != "root") else sub_dir
                        sub_comp_id = f"comp:{sub_comp_folder}"
                        if sub_comp_id not in sub_dirs_files:
                            sub_dirs_files[sub_comp_id] = []
                        sub_dirs_files[sub_comp_id].append(dict(f))
                        child_repr_by_fid[f["id"]] = sub_comp_id

                new_nodes: List[Dict[str, Any]] = []

                # 1. Cria nós para arquivos diretos
                for f in direct_files:
                    f_id_str = f"file:{f['relative_path']}"
                    filename = Path(f["relative_path"]).name
                    new_nodes.append({
                        "id": f_id_str,
                        "name": filename,
                        "label": filename,
                        "type": "file",
                        "parent": node_id,
                        "level": 1,
                        "status": "completed",
                        "metadata": {
                            "file_id": f["id"],
                            "relative_path": f["relative_path"],
                            "language": f["language"],
                            "file_type": f["file_type"],
                            "commit_count": f["commit_count"],
                            "risk_score": f["risk_score"],
                            "risk_level": f["risk_level"]
                        }
                    })

                # 2. Cria nós para subcomponentes intermediários (subdiretórios)
                for sub_comp_id, s_files in sub_dirs_files.items():
                    sub_dir_name = sub_comp_id.split("/")[-1]
                    total_commits = sum(f["commit_count"] for f in s_files)
                    max_risk = max((f["risk_score"] for f in s_files), default=0.0)
                    risk_levels = {f["risk_level"] for f in s_files}
                    if "critical" in risk_levels:
                        c_risk = "critical"
                    elif "high" in risk_levels:
                        c_risk = "high"
                    elif "medium" in risk_levels:
                        c_risk = "medium"
                    else:
                        c_risk = "low"

                    new_nodes.append({
                        "id": sub_comp_id,
                        "name": sub_dir_name,
                        "label": f"{sub_dir_name} ({len(s_files)})",
                        "type": "structural_component",
                        "parent": node_id,
                        "level": 1,
                        "status": "completed",
                        "description": f"Subcomponente: {sub_comp_id[len('comp:'):]} ({len(s_files)} arquivos)",
                        "metadata": {
                            "files_count": len(s_files),
                            "relative_path": sub_comp_id[len("comp:"):],
                            "commit_count": total_commits,
                            "risk_score": round(max_risk, 3),
                            "risk_level": c_risk,
                            "is_subcomponent": True
                        }
                    })

                # Mapas globais para resolução de Edge Lifting
                all_files_map = {f["id"]: f["relative_path"] for f in files}
                comp_by_file_id = {f["id"]: self.get_structural_component_for_path(f["relative_path"]) for f in files}

                # Busca todas as relações onde ao menos um dos arquivos é descendente deste componente
                descendant_fids = {f["id"] for f in descendant_files}
                child_id_placeholders = ",".join("?" for _ in descendant_fids)
                query = f"""
                    SELECT r.id, r.source_file_id, r.target_file_id, r.relation_type, r.confidence
                    FROM relations r
                    WHERE (r.source_file_id IN ({child_id_placeholders}) OR r.target_file_id IN ({child_id_placeholders}))
                      AND r.confidence = 'resolved' AND r.target_file_id IS NOT NULL AND r.is_external = 0
                """
                params = list(descendant_fids) + list(descendant_fids)
                relations = cursor.execute(query, params).fetchall()

                new_edges: List[Dict[str, Any]] = []
                edges_to_remove: Set[str] = set()
                seen_edges: Set[str] = set()

                def resolve_node_for_relation(fid: int, is_this_comp_descendant: bool) -> Optional[str]:
                    if is_this_comp_descendant:
                        return child_repr_by_fid.get(fid)

                    rel_path = all_files_map.get(fid)
                    if not rel_path:
                        return None

                    f_str = f"file:{rel_path}"
                    if f_str in visible_set:
                        return f_str

                    # Procura componente mais específico em visible_set
                    matching = [
                        c for c in visible_set
                        if c.startswith("comp:") and (
                            rel_path == c[5:] or rel_path.startswith(c[5:] + "/")
                        )
                    ]
                    if matching:
                        return max(matching, key=len)

                    return comp_by_file_id.get(fid)

                for rel in relations:
                    s_fid = rel["source_file_id"]
                    t_fid = rel["target_file_id"]
                    r_type = rel["relation_type"]

                    s_node = resolve_node_for_relation(s_fid, s_fid in descendant_fids)
                    t_node = resolve_node_for_relation(t_fid, t_fid in descendant_fids)

                    if not s_node or not t_node or s_node == t_node:
                        continue

                    # Relação interna entre elementos novos gerados nesta expansão
                    if s_node in child_repr_by_fid.values() and t_node in child_repr_by_fid.values():
                        edge_id = f"rel:{s_node}->{t_node}:{r_type}"
                        if edge_id not in seen_edges:
                            seen_edges.add(edge_id)
                            new_edges.append({
                                "id": edge_id,
                                "source": s_node,
                                "target": t_node,
                                "type": r_type,
                                "label": r_type,
                                "is_internal": True,
                                "is_bridge": False
                            })
                    # Relação externa: de elemento desta expansão para nó visível fora
                    elif s_node in child_repr_by_fid.values() and t_node in visible_set:
                        edge_id = f"bridge:{s_node}->{t_node}:{r_type}"
                        if edge_id not in seen_edges:
                            seen_edges.add(edge_id)
                            new_edges.append({
                                "id": edge_id,
                                "source": s_node,
                                "target": t_node,
                                "type": r_type,
                                "label": r_type,
                                "is_bridge": True
                            })
                        edges_to_remove.add(f"macro:{node_id}->{t_node}")
                    # Relação externa: de nó visível fora para elemento desta expansão
                    elif t_node in child_repr_by_fid.values() and s_node in visible_set:
                        edge_id = f"bridge:{s_node}->{t_node}:{r_type}"
                        if edge_id not in seen_edges:
                            seen_edges.add(edge_id)
                            new_edges.append({
                                "id": edge_id,
                                "source": s_node,
                                "target": t_node,
                                "type": r_type,
                                "label": r_type,
                                "is_bridge": True
                            })
                        edges_to_remove.add(f"macro:{s_node}->{node_id}")

                return {
                    "expanded_node_id": node_id,
                    "new_nodes": new_nodes,
                    "new_edges": new_edges,
                    "edges_to_remove": sorted(list(edges_to_remove))
                }

            # Caso 2: Expansão de Arquivo (file:...) para Símbolos (Classes, Funções, Rotas)
            elif node_id.startswith("file:"):
                rel_path = node_id[len("file:"):]
                file_row = cursor.execute("""
                    SELECT id FROM files WHERE project_id = ? AND relative_path = ?
                """, (project_id, rel_path)).fetchone()

                if not file_row:
                    return {"expanded_node_id": node_id, "new_nodes": [], "new_edges": [], "edges_to_remove": []}

                f_id = file_row["id"]
                symbols = cursor.execute("""
                    SELECT id, name, symbol_type, signature, line_start, line_end
                    FROM symbols
                    WHERE file_id = ?
                    ORDER BY line_start ASC
                """, (f_id,)).fetchall()

                new_nodes = []
                for s in symbols:
                    sym_id_str = f"symbol:{rel_path}:{s['name']}:{s['id']}"
                    new_nodes.append({
                        "id": sym_id_str,
                        "name": s["name"],
                        "label": s["name"],
                        "type": s["symbol_type"],
                        "parent": node_id,
                        "level": 2 if s["symbol_type"] in ("class", "table") else 3,
                        "status": "completed",
                        "metadata": dict(s)
                    })

                return {
                    "expanded_node_id": node_id,
                    "new_nodes": new_nodes,
                    "new_edges": [],
                    "edges_to_remove": []
                }

            return {"expanded_node_id": node_id, "new_nodes": [], "new_edges": [], "edges_to_remove": []}

    def collapse_node(
        self,
        project_id: str,
        node_id: str,
        visible_node_ids: List[str]
    ) -> Dict[str, Any]:
        """
        Recolhe um nó restaurando a representação agregada original sem deixar nós órfãos.
        """
        macro_topo = self.get_macro_topology(project_id)
        macro_edges = {e["id"]: e for e in macro_topo["edges"]}

        # Identifica arestas macro que devem ser restauradas com nós que ainda estão visíveis
        edges_to_restore: List[Dict[str, Any]] = []
        for e_id, e in macro_edges.items():
            if (e["source"] == node_id and e["target"] in visible_node_ids) or \
               (e["target"] == node_id and e["source"] in visible_node_ids):
                edges_to_restore.append(e)

        return {
            "collapsed_node_id": node_id,
            "edges_to_restore": edges_to_restore
        }

    def get_neighborhood_impact(
        self,
        project_id: str,
        root_id: str,
        direction: str = "both",
        depth: int = 1,
        exclude_external: bool = True,
        max_nodes: int = 40
    ) -> Dict[str, Any]:
        """
        Calcula o subgrafo de impacto (Blast Radius) via BFS direcionado a partir de um arquivo ou componente.
        """
        root_path = root_id.replace("file:", "").replace("comp:", "").strip("/")
        with self.index_service.get_connection() as conn:
            cursor = conn.cursor()

            # Encontra files iniciais (seja arquivo individual ou componente/diretório)
            root_file = cursor.execute("""
                SELECT id, relative_path FROM files WHERE project_id = ? AND relative_path = ?
            """, (project_id, root_path)).fetchone()

            start_fids: List[int] = []
            if root_file:
                start_fids.append(root_file["id"])
            else:
                dir_files = cursor.execute("""
                    SELECT id, relative_path FROM files WHERE project_id = ? AND (relative_path LIKE ? OR relative_path = ?)
                """, (project_id, f"{root_path}/%", root_path)).fetchall()
                start_fids = [df["id"] for df in dir_files]

            if not start_fids:
                return {
                    "root_id": root_id,
                    "nodes": [],
                    "edges": [],
                    "stats": {
                        "total_nodes": 0,
                        "total_edges": 0,
                        "depth_reached": 0
                    }
                }

            visited_nodes: Set[int] = set(start_fids)
            queue = deque([(fid, 0) for fid in start_fids])

            edges_result: List[Dict[str, Any]] = []

            while queue and len(visited_nodes) < max_nodes:
                curr_fid, curr_depth = queue.popleft()
                if curr_depth >= depth:
                    continue

                # Query de dependências
                queries = []
                if direction in ("downstream", "both"):
                    # O que curr_fid chama/consome
                    q = """
                        SELECT r.source_file_id, r.target_file_id, r.relation_type, f.relative_path as tgt_path
                        FROM relations r
                        JOIN files f ON r.target_file_id = f.id
                        WHERE r.source_file_id = ? AND r.confidence = 'resolved' AND r.target_file_id IS NOT NULL
                    """
                    if exclude_external:
                        q += " AND r.is_external = 0"
                    queries.append((q, "downstream"))

                if direction in ("upstream", "both"):
                    # Quem consome/chama curr_fid
                    q = """
                        SELECT r.source_file_id, r.target_file_id, r.relation_type, f.relative_path as src_path
                        FROM relations r
                        JOIN files f ON r.source_file_id = f.id
                        WHERE r.target_file_id = ? AND r.confidence = 'resolved' AND r.source_file_id IS NOT NULL
                    """
                    if exclude_external:
                        q += " AND r.is_external = 0"
                    queries.append((q, "upstream"))

                for sql, d_type in queries:
                    rows = cursor.execute(sql, (curr_fid,)).fetchall()
                    for row in rows:
                        s_fid = row["source_file_id"]
                        t_fid = row["target_file_id"]
                        r_type = row["relation_type"]

                        next_fid = t_fid if d_type == "downstream" else s_fid
                        if next_fid not in visited_nodes:
                            visited_nodes.add(next_fid)
                            queue.append((next_fid, curr_depth + 1))

                        edges_result.append({
                            "source_file_id": s_fid,
                            "target_file_id": t_fid,
                            "relation_type": r_type
                        })

            # Monta nós reais visitados com métricas de churn
            placeholders = ",".join("?" for _ in visited_nodes)
            node_rows = cursor.execute(f"""
                SELECT f.id, f.relative_path, f.language, f.file_type,
                       COALESCE(c.commit_count, 0) as commit_count,
                       COALESCE(c.risk_score, 0.0) as risk_score,
                       COALESCE(c.risk_level, 'low') as risk_level
                FROM files f
                LEFT JOIN git_file_churn c ON f.project_id = c.project_id AND f.relative_path = c.relative_path
                WHERE f.id IN ({placeholders})
            """, list(visited_nodes)).fetchall()

            nodes = []
            file_path_by_id = {}
            for nr in node_rows:
                fid = nr["id"]
                rp = nr["relative_path"]
                file_path_by_id[fid] = rp
                is_root = (fid in start_fids)
                nodes.append({
                    "id": f"file:{rp}",
                    "name": Path(rp).name,
                    "label": Path(rp).name,
                    "type": "file",
                    "is_root": is_root,
                    "level": 0 if is_root else 1,
                    "status": "completed",
                    "metadata": dict(nr)
                })

            final_edges = []
            seen_edges = set()
            for er in edges_result:
                s_p = file_path_by_id.get(er["source_file_id"])
                t_p = file_path_by_id.get(er["target_file_id"])
                if s_p and t_p:
                    eid = f"impact:file:{s_p}->file:{t_p}:{er['relation_type']}"
                    if eid not in seen_edges:
                        seen_edges.add(eid)
                        final_edges.append({
                            "id": eid,
                            "source": f"file:{s_p}",
                            "target": f"file:{t_p}",
                            "type": er["relation_type"],
                            "label": er["relation_type"]
                        })

            return {
                "root_id": f"file:{root_path}",
                "nodes": nodes,
                "edges": final_edges,
                "stats": {
                    "total_nodes": len(nodes),
                    "total_edges": len(final_edges),
                    "depth_reached": depth
                }
            }

topology_engine_service = TopologyEngineService()
