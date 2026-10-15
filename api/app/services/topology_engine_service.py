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

    @staticmethod
    def classify_region(
        rel_path: str,
        file_type: Optional[str] = None,
        language: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Classifica o arquivo ou componente em um dos Territórios Espaciais fundamentais ou dinâmicos:
        - 'frontend': UI, templates, assets, rotas web, componentes visuais.
        - 'backend': Controllers, services, models, rotas de API, lógica de negócio.
        - 'database': Migrações, seeds, tabelas ORM, schemas SQL.
        - 'infra': Configurações, docker, dependências, scripts de build.
        - 'qa': Testes unitários, de integração e e2e.
        """
        p = rel_path.replace("\\", "/").strip("/").lower()
        parts = p.split("/")
        first_part = parts[0] if parts else ""
        ext = Path(p).suffix.lower()

        # Database / Persistência
        if first_part in ("database", "migrations", "schemas", "sql", "seeders", "db", "prisma", "alembic") or \
           "migration" in p or "schema" in p or ext == ".sql" or file_type == "table":
            return {
                "region": "database",
                "label": "Persistência & Dados",
                "color": "#f59e0b",
                "centroid": {"x": 0, "y": -400, "z": -150}
            }

        # QA / Testes
        if first_part in ("test", "tests", "spec", "specs", "__tests__", "e2e", "cypress") or \
           p.endswith(".test.js") or p.endswith(".test.ts") or p.endswith(".spec.js") or p.endswith(".spec.ts") or \
           p.endswith("test.php") or p.endswith("_test.go") or Path(p).name.startswith("test_"):
            return {
                "region": "qa",
                "label": "Testes & QA",
                "color": "#ec4899",
                "centroid": {"x": 0, "y": 0, "z": 380}
            }

        # Frontend / UI
        if first_part in ("resources", "frontend", "views", "templates", "public", "assets", "static", "client", "web", "ui", "pages", "components") or \
           p.startswith("src/views") or p.startswith("src/components") or p.startswith("src/pages") or p.startswith("src/ui") or \
           p.startswith("resources/views") or p.startswith("resources/js") or p.startswith("resources/css") or \
           p == "routes/web.php" or ext in (".blade.php", ".jsx", ".tsx", ".vue", ".svelte", ".html", ".htm", ".css", ".scss", ".sass", ".less") or \
           file_type in ("template", "component"):
            return {
                "region": "frontend",
                "label": "Frontend & UI",
                "color": "#38bdf8",
                "centroid": {"x": -450, "y": 0, "z": 0}
            }

        # Infra / Config
        if first_part in ("config", "docker", "deploy", ".github", ".docker", "k8s", "kubernetes", "terraform", "scripts", "build", "ci") or \
           first_part.startswith(".") or \
           p in ("package.json", "composer.json", "dockerfile", "docker-compose.yml", "tsconfig.json", "vite.config.js", "tailwind.config.js", "cargo.toml", "go.mod", "requirements.txt") or \
           ext in (".yaml", ".yml", ".env", ".json", ".md", ".toml", ".ini", ".conf"):
            return {
                "region": "infra",
                "label": "Infra & Config",
                "color": "#94a3b8",
                "centroid": {"x": 0, "y": 420, "z": 100}
            }

        # Backend / Core (Default)
        return {
            "region": "backend",
            "label": "Backend & Regras",
            "color": "#10b981",
            "centroid": {"x": 450, "y": 0, "z": 0}
        }

    @staticmethod
    def classify_level(
        rel_path: str,
        region: str = "backend",
        file_type: Optional[str] = None
    ) -> int:
        """
        Determina o nível/andar arquitetural vertical (0 = Topo, 1 = Intermediário, 2 = Base):
        - Nível 0: Portas de entrada, Rotas, Telas/Views principais, Schemas raiz, E2E.
        - Nível 1: Controllers, Services, Handlers, Middleware, Componentes reusáveis, Feature tests.
        - Nível 2: Models, Repositories, Schemas de dados, Migrations, Tabelas, Utils, Unit tests.
        """
        p = rel_path.replace("\\", "/").strip("/").lower()
        parts = p.split("/")
        first_part = parts[0] if parts else ""
        filename = parts[-1] if parts else ""

        # Nível 0: Entry points / Top level
        if "route" in p or "routes" in parts or p.endswith("web.php") or p.endswith("api.php") or \
           p in ("routes/web.php", "routes/api.php", "app.blade.php", "index.html", "app.tsx", "main.ts", "main.py") or \
           "layout" in p or "pages" in parts or ("views" in parts and ("index" in filename or "home" in filename)):
            return 0

        # Região: Frontend
        if region == "frontend":
            if "views" in parts or "pages" in parts or "templates" in parts:
                return 0
            if "components" in parts or "partials" in parts or "widgets" in parts:
                return 1
            return 2

        # Região: Database
        if region == "database":
            if "migrations" in parts or "schemas" in parts:
                return 0
            if "seeders" in parts or "factories" in parts or file_type == "table":
                return 1
            return 2

        # Região: QA / Testes
        if region == "qa":
            if "e2e" in parts or "cypress" in parts:
                return 0
            if "feature" in parts or "integration" in parts:
                return 1
            return 2

        # Região: Infra
        if region == "infra":
            if p in ("package.json", "composer.json", "dockerfile", "docker-compose.yml", ".env") or first_part.startswith("."):
                return 0
            if "config" in parts:
                return 1
            return 2

        # Região: Backend (Default)
        if "controller" in p or "controllers" in parts or "handler" in p or "handlers" in parts or "resolver" in p:
            return 0
        if "service" in p or "services" in parts or "middleware" in parts or "job" in p or "jobs" in parts or "listener" in parts:
            return 1
        if "model" in p or "models" in parts or "entity" in parts or "entities" in parts or "repository" in parts or "repositories" in parts:
            return 2

        depth = max(0, len(parts) - 2)
        return min(2, depth)

    @classmethod
    def compute_territorial_bounding_boxes(
        cls,
        nodes: List[Dict[str, Any]],
        detected_regions: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        """
        Calcula os volumes espaciais (Bounding Boxes 3D) para cada território detectado.
        Cada caixa contém:
        - id, label, color
        - centroid: {x, y, z}
        - dimensions: {width, height, depth}
        - levels: andares horizontais com alturas Y relativas
        - scale: fator de dilatação elástica padrão 1.0
        """
        nodes_by_region: Dict[str, List[Dict[str, Any]]] = {}
        for n in nodes:
            reg = n.get("region")
            if not reg or reg == "cross_region":
                continue
            if reg not in nodes_by_region:
                nodes_by_region[reg] = []
            nodes_by_region[reg].append(n)

        if detected_regions:
            for r in detected_regions:
                if r != "cross_region" and r not in nodes_by_region:
                    nodes_by_region[r] = []

        boxes = []
        for reg_id, reg_nodes in nodes_by_region.items():
            sample_node = reg_nodes[0] if reg_nodes else None
            default_info = cls.classify_region(f"{reg_id}/sample")
            color = sample_node.get("region_color") if sample_node else default_info["color"]
            label = sample_node.get("region_label") if sample_node else default_info["label"]
            centroid = sample_node.get("region_centroid") if sample_node else default_info["centroid"]

            node_count = len(reg_nodes)
            width = max(340, min(750, 300 + int((node_count ** 0.5) * 60)))
            depth = max(280, min(650, 260 + int((node_count ** 0.5) * 50)))
            height = 360

            levels = [
                {"level": 0, "label": "Nível 0: Entrada & Rotas", "y": centroid["y"] + 110},
                {"level": 1, "label": "Nível 1: Controllers & Regras", "y": centroid["y"]},
                {"level": 2, "label": "Nível 2: Dados & Persistência", "y": centroid["y"] - 110}
            ]

            boxes.append({
                "id": reg_id,
                "label": label,
                "color": color,
                "centroid": centroid,
                "dimensions": {
                    "width": width,
                    "height": height,
                    "depth": depth
                },
                "levels": levels,
                "scale": 1.0,
                "nodes_count": node_count
            })

        boxes.sort(key=lambda b: b["nodes_count"], reverse=True)
        return boxes

    def get_macro_topology(self, project_id: str) -> Dict[str, Any]:
        """
        Retorna a visualização macro dos componentes estruturais reais e suas conexões agregadas.
        """
        with self.index_service.get_connection() as conn:
            cursor = conn.cursor()

            # 1. Carrega todos os arquivos e métricas de churn do projeto
            files = cursor.execute("""
                SELECT f.id, f.relative_path, f.language, f.file_type, f.size_bytes,
                       COALESCE(f.region, 'backend') as region,
                       COALESCE(f.level, 0) as level,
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

                region_info = self.classify_region(label)
                comp_level = min((f.get("level", 0) for f in f_list), default=0)
                nodes.append({
                    "id": comp_id,
                    "name": label,
                    "label": label,
                    "type": "structural_component",
                    "level": comp_level,
                    "box_id": region_info["region"],
                    "is_container": True,
                    "status": "completed",
                    "region": region_info["region"],
                    "region_label": region_info["label"],
                    "region_color": region_info["color"],
                    "region_centroid": region_info["centroid"],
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
                s_lbl = s_comp[len("comp:"):] if s_comp.startswith("comp:") else s_comp
                t_lbl = t_comp[len("comp:"):] if t_comp.startswith("comp:") else t_comp
                s_reg = self.classify_region(s_lbl)["region"]
                t_reg = self.classify_region(t_lbl)["region"]
                is_cross = (s_reg != t_reg)
                edges.append({
                    "id": edge_id,
                    "source": s_comp,
                    "target": t_comp,
                    "type": predominant_type,
                    "label": f"{predominant_type} ({data['weight']})",
                    "weight": data["weight"],
                    "aggregated": True,
                    "evidence_count": data["weight"],
                    "is_cross_region": is_cross,
                    "cross_regions": [s_reg, t_reg] if is_cross else []
                })

            # Ordena nós para estabilidade determinística
            nodes.sort(key=lambda n: n["id"])
            edges.sort(key=lambda e: e["id"])

            region_counts: Dict[str, int] = {}
            for n in nodes:
                reg = n.get("region") or "backend"
                region_counts[reg] = region_counts.get(reg, 0) + 1

            for rk in ("frontend", "backend", "database", "infra"):
                if rk not in region_counts:
                    region_counts[rk] = 0

            regions_list = []
            for reg, cnt in sorted(region_counts.items(), key=lambda x: x[1], reverse=True):
                if cnt > 0:
                    sample = next((n for n in nodes if n.get("region") == reg), None)
                    regions_list.append({
                        "id": reg,
                        "label": sample.get("region_label", reg.capitalize()) if sample else reg.capitalize(),
                        "color": sample.get("region_color", "#10b981") if sample else "#10b981",
                        "count": cnt
                    })

            bounding_boxes = self.compute_territorial_bounding_boxes(nodes)

            return {
                "nodes": nodes,
                "edges": edges,
                "bounding_boxes": bounding_boxes,
                "stats": {
                    "components_count": len(nodes),
                    "relations_count": len(edges),
                    "total_evidence_weight": sum(e["weight"] for e in edges),
                    "regions_count": len([k for k, v in region_counts.items() if v > 0]),
                    "regions": region_counts,
                    "regions_list": regions_list,
                    "bounding_boxes_count": len(bounding_boxes)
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
                       COALESCE(f.region, 'backend') as region,
                       COALESCE(f.level, 0) as level,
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
                r_info = self.classify_region(f["relative_path"])
                file_lvl = f["level"] if "level" in f and f["level"] is not None else self.classify_level(f["relative_path"], region=r_info["region"])
                nodes.append({
                    "id": f_id_str,
                    "name": filename,
                    "label": filename,
                    "type": "file",
                    "level": file_lvl,
                    "box_id": r_info["region"],
                    "status": "completed",
                    "region": r_info["region"],
                    "region_label": r_info["label"],
                    "region_color": r_info["color"],
                    "region_centroid": r_info["centroid"],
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

                r_info = self.classify_region(sub_comp_id[5:])
                nodes.append({
                    "id": sub_comp_id,
                    "name": sub_dir_name,
                    "label": f"{sub_dir_name} ({len(s_files)})",
                    "type": "structural_component",
                    "level": 0,
                    "status": "completed",
                    "region": r_info["region"],
                    "region_label": r_info["label"],
                    "region_color": r_info["color"],
                    "region_centroid": r_info["centroid"],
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
                            s_p = s_node[5:] if s_node.startswith("file:") else s_node[len("comp:"):] if s_node.startswith("comp:") else s_node
                            t_p = t_node[5:] if t_node.startswith("file:") else t_node[len("comp:"):] if t_node.startswith("comp:") else t_node
                            s_reg = self.classify_region(s_p)["region"]
                            t_reg = self.classify_region(t_p)["region"]
                            is_cross = (s_reg != t_reg)
                            edges.append({
                                "id": eid,
                                "source": s_node,
                                "target": t_node,
                                "type": rel["relation_type"],
                                "label": rel["relation_type"],
                                "is_bridge": False,
                                "is_cross_region": is_cross,
                                "cross_regions": [s_reg, t_reg] if is_cross else []
                            })

            # Breadcrumbs
            breadcrumbs = [{"id": "macro", "label": "Topologia Macro"}]
            if comp_folder and comp_folder != "root":
                accum = ""
                for part in comp_folder.split("/"):
                    accum = f"{accum}/{part}" if accum else part
                    breadcrumbs.append({"id": f"comp:{accum}", "label": part})

            nodes.sort(key=lambda n: (0 if n["type"] == "structural_component" else 1, n["name"]))

            region_counts: Dict[str, int] = {}
            for n in nodes:
                reg = n.get("region") or "backend"
                region_counts[reg] = region_counts.get(reg, 0) + 1

            regions_list = []
            for reg, cnt in sorted(region_counts.items(), key=lambda x: x[1], reverse=True):
                if cnt > 0:
                    sample = next((n for n in nodes if n.get("region") == reg), None)
                    regions_list.append({
                        "id": reg,
                        "label": sample.get("region_label", reg.capitalize()) if sample else reg.capitalize(),
                        "color": sample.get("region_color", "#10b981") if sample else "#10b981",
                        "count": cnt
                    })

            bounding_boxes = self.compute_territorial_bounding_boxes(nodes)

            return {
                "project_id": project_id,
                "component_id": component_id,
                "breadcrumbs": breadcrumbs,
                "nodes": nodes,
                "edges": edges,
                "bounding_boxes": bounding_boxes,
                "stats": {
                    "total_files": len(descendant_files),
                    "direct_files_count": len(direct_files),
                    "subcomponents_count": len(sub_dirs_files),
                    "relations_count": len(edges),
                    "regions": region_counts,
                    "regions_list": regions_list,
                    "bounding_boxes_count": len(bounding_boxes)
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
                       f.id as file_id, f.language, f.file_type, f.size_bytes,
                       COALESCE(f.region, 'backend') as region,
                       COALESCE(f.level, 0) as level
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
                "region": "cross_region",
                "region_label": "Temporal (Commit)",
                "region_color": "#a855f7",
                "region_centroid": {"x": 0, "y": 0, "z": 200},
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

                r_info = self.classify_region(rp)
                file_lvl = r["level"] if "level" in r and r["level"] is not None else self.classify_level(rp, region=r_info["region"])
                file_nodes.append({
                    "id": f_id_str,
                    "name": Path(rp).name,
                    "label": Path(rp).name,
                    "type": "file",
                    "level": file_lvl,
                    "box_id": r_info["region"],
                    "status": "completed",
                    "region": r_info["region"],
                    "region_label": r_info["label"],
                    "region_color": r_info["color"],
                    "region_centroid": r_info["centroid"],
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
                r_info = self.classify_region(r['relative_path'])
                edges.append({
                    "id": f"modifica:commit:{full_hash}->file:{r['relative_path']}",
                    "source": f"commit:{full_hash}",
                    "target": f"file:{r['relative_path']}",
                    "type": "modifica",
                    "label": f"+{r['lines_added']}/-{r['lines_deleted']}",
                    "lines_added": r["lines_added"],
                    "lines_deleted": r["lines_deleted"],
                    "target_region": r_info["region"],
                    "is_cross_region": True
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
                            s_clean = src[5:] if src.startswith("file:") else src
                            t_clean = tgt[5:] if tgt.startswith("file:") else tgt
                            s_reg = self.classify_region(s_clean)["region"]
                            t_reg = self.classify_region(t_clean)["region"]
                            is_cross = (s_reg != t_reg)
                            edges.append({
                                "id": f"rel:{r_key}",
                                "source": src,
                                "target": tgt,
                                "type": rel["relation_type"],
                                "label": rel["relation_type"],
                                "is_internal": not is_cross,
                                "is_cross_region": is_cross,
                                "cross_regions": [s_reg, t_reg] if is_cross else []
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

            bounding_boxes = self.compute_territorial_bounding_boxes(file_nodes)

            # Calcula o centróide do Ápice Superior (Mothership) centralizado acima dos prismas afetados
            if bounding_boxes:
                avg_x = sum(b["centroid"]["x"] for b in bounding_boxes) / len(bounding_boxes)
                max_y = max(b["centroid"]["y"] + (b["dimensions"]["height"] / 2) for b in bounding_boxes)
                avg_z = sum(b["centroid"]["z"] for b in bounding_boxes) / len(bounding_boxes)
                commit_centroid = {
                    "x": round(avg_x, 1),
                    "y": round(max_y + 160, 1),
                    "z": round(avg_z + 80, 1)
                }
            elif file_nodes:
                avg_x = sum(f.get("region_centroid", {}).get("x", 0) for f in file_nodes) / len(file_nodes)
                avg_y = sum(f.get("region_centroid", {}).get("y", 0) for f in file_nodes) / len(file_nodes)
                avg_z = sum(f.get("region_centroid", {}).get("z", 0) for f in file_nodes) / len(file_nodes)
                commit_centroid = {
                    "x": round(avg_x, 1),
                    "y": round(avg_y + 240, 1),
                    "z": round(avg_z + 80, 1)
                }
            else:
                commit_centroid = {"x": 0, "y": 240, "z": 80}

            commit_node["region_centroid"] = commit_centroid

            nodes = [commit_node] + sorted(file_nodes, key=lambda n: n["name"])

            region_counts: Dict[str, int] = {}
            for n in nodes:
                reg = n.get("region") or "backend"
                region_counts[reg] = region_counts.get(reg, 0) + 1

            regions_list = []
            for reg, cnt in sorted(region_counts.items(), key=lambda x: x[1], reverse=True):
                if cnt > 0:
                    sample = next((n for n in nodes if n.get("region") == reg), None)
                    regions_list.append({
                        "id": reg,
                        "label": sample.get("region_label", reg.capitalize()) if sample else reg.capitalize(),
                        "color": sample.get("region_color", "#10b981") if sample else "#10b981",
                        "count": cnt
                    })

            return {
                "project_id": project_id,
                "component_id": f"commit:{full_hash}",
                "breadcrumbs": breadcrumbs,
                "nodes": nodes,
                "edges": edges,
                "bounding_boxes": bounding_boxes,
                "stats": {
                    "total_nodes": len(nodes),
                    "total_edges": len(edges),
                    "files_modified_count": len(cf_rows),
                    "regions": region_counts,
                    "regions_list": regions_list,
                    "bounding_boxes_count": len(bounding_boxes)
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
