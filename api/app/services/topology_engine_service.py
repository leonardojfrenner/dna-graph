import logging
import math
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

    CANONICAL_REGIONS: Dict[str, Dict[str, Any]] = {
        "frontend": {
            "region": "frontend",
            "label": "Frontend & UI",
            "role_description": "Apresentação, Interfaces e Componentes Visuais",
            "color": "#38bdf8",
            "centroid": {"x": -520, "y": 0, "z": -80}
        },
        "backend": {
            "region": "backend",
            "label": "Backend & Regras",
            "role_description": "Domínio, Serviços e Regras de Negócio",
            "color": "#10b981",
            "centroid": {"x": 520, "y": 0, "z": -80}
        },
        "database": {
            "region": "database",
            "label": "Persistência & Dados",
            "role_description": "Persistência, Esquemas, Migrações e Dados",
            "color": "#f59e0b",
            "centroid": {"x": 0, "y": -440, "z": -160}
        },
        "infra": {
            "region": "infra",
            "label": "Infra & Config",
            "role_description": "Configurações, CI/CD, Scripts e Infraestrutura",
            "color": "#94a3b8",
            "centroid": {"x": 0, "y": 440, "z": 0}
        },
        "qa": {
            "region": "qa",
            "label": "Testes & QA",
            "role_description": "Testes Automatizados, Cobertura e Qualidade",
            "color": "#ec4899",
            "centroid": {"x": 0, "y": 0, "z": 480}
        }
    }

    @classmethod
    def classify_region(
        cls,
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

        # Checagem direta de chave canônica (ex: 'infra', 'infra/sample', 'qa', etc.)
        if first_part in cls.CANONICAL_REGIONS:
            return dict(cls.CANONICAL_REGIONS[first_part])

        # Database / Persistência
        if first_part in ("database", "migrations", "schemas", "sql", "seeders", "db", "prisma", "alembic") or \
           "migration" in p or "schema" in p or ext == ".sql" or file_type == "table":
            return dict(cls.CANONICAL_REGIONS["database"])

        # QA / Testes
        if first_part in ("test", "tests", "spec", "specs", "__tests__", "e2e", "cypress", "qa", "quality") or \
           p.endswith(".test.js") or p.endswith(".test.ts") or p.endswith(".spec.js") or p.endswith(".spec.ts") or \
           p.endswith("test.php") or p.endswith("_test.go") or Path(p).name.startswith("test_"):
            return dict(cls.CANONICAL_REGIONS["qa"])

        # Frontend / UI
        if first_part in ("resources", "frontend", "views", "templates", "public", "assets", "static", "client", "web", "ui", "pages", "components") or \
           p.startswith("src/views") or p.startswith("src/components") or p.startswith("src/pages") or p.startswith("src/ui") or \
           p.startswith("resources/views") or p.startswith("resources/js") or p.startswith("resources/css") or \
           p.startswith("app/view") or p.startswith("app/views") or p.startswith("app/livewire") or p.startswith("app/filament") or p.startswith("app/http/livewire") or \
           "/components/" in f"/{p}/" or "/views/" in f"/{p}/" or "/templates/" in f"/{p}/" or \
           p == "routes/web.php" or ext in (".blade.php", ".jsx", ".tsx", ".vue", ".svelte", ".html", ".htm", ".css", ".scss", ".sass", ".less") or \
           file_type in ("template", "component"):
            return dict(cls.CANONICAL_REGIONS["frontend"])

        # Infra / Config
        if first_part in ("config", "docker", "deploy", ".github", ".docker", "k8s", "kubernetes", "terraform", "scripts", "build", "ci", "infra", "infrastructure", "devops") or \
           first_part.startswith(".") or \
           p in ("package.json", "composer.json", "dockerfile", "docker-compose.yml", "tsconfig.json", "vite.config.js", "tailwind.config.js", "cargo.toml", "go.mod", "requirements.txt") or \
           ext in (".yaml", ".yml", ".env", ".json", ".md", ".toml", ".ini", ".conf"):
            return dict(cls.CANONICAL_REGIONS["infra"])

        # Backend / Core (Default)
        return dict(cls.CANONICAL_REGIONS["backend"])

    @classmethod
    def classify_level_with_confidence(
        cls,
        rel_path: str,
        region: str = "backend",
        file_type: Optional[str] = None
    ) -> Tuple[int, bool]:
        """
        Determina o nível/andar arquitetural vertical (0 = Topo, 1 = Intermediário, 2 = Base)
        e retorna (level, is_classified). Se não houver correspondência com segurança,
        retorna (1, False), significando 'Não classificado' no plano neutro sem atribuição arbitrária.
        """
        p = rel_path.replace("\\", "/").strip("/").lower()
        parts = p.split("/")
        first_part = parts[0] if parts else ""
        filename = parts[-1] if parts else ""

        # Nível 0: Entry points / Top level
        if "route" in p or "routes" in parts or p.endswith("web.php") or p.endswith("api.php") or \
           p in ("routes/web.php", "routes/api.php", "app.blade.php", "index.html", "app.tsx", "main.ts", "main.py") or \
           "layout" in p or "pages" in parts or ("views" in parts and ("index" in filename or "home" in filename)):
            return 0, True

        # Região: Frontend
        if region == "frontend":
            if "views" in parts or "pages" in parts or "templates" in parts or "layout" in p or "layouts" in parts:
                return 0, True
            if "components" in parts or "partials" in parts or "widgets" in parts or "livewire" in parts:
                return 1, True
            if "assets" in parts or "styles" in parts or "css" in parts:
                return 2, True
            return 1, False

        # Região: Database
        if region == "database":
            if "migrations" in parts or "schemas" in parts:
                return 0, True
            if "seeders" in parts or "factories" in parts or file_type == "table":
                return 1, True
            if "models" in parts or "entities" in parts:
                return 2, True
            return 1, False

        # Região: QA / Testes
        if region == "qa":
            if "e2e" in parts or "cypress" in parts:
                return 0, True
            if "feature" in parts or "integration" in parts:
                return 1, True
            if "unit" in parts:
                return 2, True
            return 1, False

        # Região: Infra
        if region == "infra":
            if p in ("package.json", "composer.json", "dockerfile", "docker-compose.yml", ".env") or first_part.startswith("."):
                return 0, True
            if "config" in parts:
                return 1, True
            return 2, True

        # Região: Backend (Default)
        if "controller" in p or "controllers" in parts or "handler" in p or "handlers" in parts or "resolver" in p:
            return 0, True
        if "service" in p or "services" in parts or "middleware" in parts or "job" in p or "jobs" in parts or "listener" in parts:
            return 1, True
        if "model" in p or "models" in parts or "entity" in parts or "entities" in parts or "repository" in parts or "repositories" in parts:
            return 2, True

        # Se não houver correspondência semântica segura, permanece não classificado no plano neutro (1)
        return 1, False

    @classmethod
    def classify_level(
        cls,
        rel_path: str,
        region: str = "backend",
        file_type: Optional[str] = None
    ) -> int:
        lvl, _ = cls.classify_level_with_confidence(rel_path, region, file_type)
        return lvl

    @staticmethod
    def get_scope_level_definitions(scope_type: str = "macro") -> List[Dict[str, Any]]:
        """
        Retorna as definições semânticas dos 3 andares (estratos adaptativos) para o escopo fornecido:
        - macro: Visão Global (Entrada & Telas / Domínio & Services / Dados & Tabelas)
        - component: Diretório / Pacote (Submódulos / Serviços Centrais / Contratos & Helpers)
        - file (ou micro): Arquivo / Classe (Identidade & Contratos / Métodos & Ações / Variáveis & DTOs)
        - commit: Histórico (Commit Nave-Mãe / Arquivos Impactados / Micro-Alterações)
        """
        st = (scope_type or "macro").lower()
        if st in ("file", "micro"):
            return [
                {
                    "level": 0,
                    "label": "Andar 1: Classe & Contratos",
                    "short_label": "Classe/Contratos",
                    "y_offset": 110.0,
                    "color": "#10b981",
                    "description": "Declarações de Classes, Interfaces e Herança"
                },
                {
                    "level": 1,
                    "label": "Andar 2: Métodos & Ações",
                    "short_label": "Métodos/Ações",
                    "y_offset": 0.0,
                    "color": "#38bdf8",
                    "description": "Métodos, Funções e Handlers de Execução"
                },
                {
                    "level": 2,
                    "label": "Andar 3: Variáveis & DTOs",
                    "short_label": "Variáveis/DTOs",
                    "y_offset": -110.0,
                    "color": "#f59e0b",
                    "description": "Propriedades, DTOs, Parâmetros e Estado"
                }
            ]
        elif st in ("component", "comp"):
            return [
                {
                    "level": 0,
                    "label": "Andar 1: Submódulos & Pacotes",
                    "short_label": "Submódulos/Pacotes",
                    "y_offset": 110.0,
                    "color": "#38bdf8",
                    "description": "Subdiretórios e Pacotes Filhos"
                },
                {
                    "level": 1,
                    "label": "Andar 2: Serviços Centrais",
                    "short_label": "Serviços Centrais",
                    "y_offset": 0.0,
                    "color": "#10b981",
                    "description": "Classes e Arquivos Principais do Módulo"
                },
                {
                    "level": 2,
                    "label": "Andar 3: Contratos & Helpers",
                    "short_label": "Contratos/Helpers",
                    "y_offset": -110.0,
                    "color": "#94a3b8",
                    "description": "Interfaces, Traits, Helpers, DTOs e Configs"
                }
            ]
        elif st == "commit":
            return [
                {
                    "level": 0,
                    "label": "Andar 1: Commit (Nave-Mãe)",
                    "short_label": "Commit",
                    "y_offset": 110.0,
                    "color": "#a855f7",
                    "description": "O Commit (Hash, Autor, Mensagem)"
                },
                {
                    "level": 1,
                    "label": "Andar 2: Arquivos Impactados",
                    "short_label": "Arquivos",
                    "y_offset": 0.0,
                    "color": "#38bdf8",
                    "description": "Arquivos Modificados no Commit"
                },
                {
                    "level": 2,
                    "label": "Andar 3: Micro-Alterações",
                    "short_label": "Micro-Alterações",
                    "y_offset": -110.0,
                    "color": "#f97316",
                    "description": "Símbolos e Churn Detalhado"
                }
            ]
        else: # default: "macro"
            return [
                {
                    "level": 0,
                    "label": "Andar 1: Rotas & Telas",
                    "short_label": "Rotas/UI",
                    "y_offset": 110.0,
                    "color": "#38bdf8",
                    "description": "Rotas de API/Web, Views e Entry Points"
                },
                {
                    "level": 1,
                    "label": "Andar 2: Services & Regras",
                    "short_label": "Regras/Services",
                    "y_offset": 0.0,
                    "color": "#10b981",
                    "description": "Controllers, Services, Handlers e Domínio"
                },
                {
                    "level": 2,
                    "label": "Andar 3: Dados & Persistência",
                    "short_label": "Dados/Tabelas",
                    "y_offset": -110.0,
                    "color": "#f59e0b",
                    "description": "Models, Tabelas, Migrações e Schemas"
                }
            ]

    @staticmethod
    def classify_component_file_level_with_confidence(rel_path: str, file_type: Optional[str] = None) -> Tuple[int, bool]:
        """
        Classifica o nível do arquivo dentro do escopo de componente/diretório:
        - Level 0: Subcomponentes / Submódulos (ou entry points como index/main)
        - Level 1: Serviços Centrais / Arquivos de Lógica
        - Level 2: Contratos, Interfaces, Traits, Helpers, DTOs e Configs
        Se não houver padrão claro, retorna (1, False), significando plano neutro não classificado.
        """
        p = rel_path.replace("\\", "/").strip("/").lower()
        stem = Path(p).stem.lower()

        if stem in ("index", "main", "entry", "router", "routes"):
            return 0, True

        if any(k in stem for k in ("contract", "interface", "trait", "helper", "util", "dto", "type", "enum", "config", "schema")):
            return 2, True

        if any(k in stem for k in ("service", "controller", "handler", "manager", "logic", "action", "job", "listener", "process")):
            return 1, True

        return 1, False

    @classmethod
    def classify_component_file_level(cls, rel_path: str, file_type: Optional[str] = None) -> int:
        lvl, _ = cls.classify_component_file_level_with_confidence(rel_path, file_type)
        return lvl

    @staticmethod
    def classify_symbol_level_with_confidence(symbol_type: Optional[str]) -> Tuple[int, bool]:
        """
        Classifica o nível do símbolo sintático dentro do escopo atômico de arquivo (Micro):
        - Level 0: Classe Principal, Interfaces, Traits, Herança e Estruturas
        - Level 1: Métodos, Funções, Handlers, Ações e Construtores
        - Level 2: Variáveis, Propriedades, Parâmetros, DTOs, Tabelas e Schemas
        Se o tipo de símbolo for desconhecido, retorna (1, False).
        """
        stype = (symbol_type or "").lower()
        if stype in ("class", "interface", "trait", "struct", "enum", "module", "route", "endpoint"):
            return 0, True
        elif stype in ("method", "function", "handler", "action", "constructor", "operation"):
            return 1, True
        elif stype in ("variable", "property", "field", "parameter", "dto", "state", "table", "model", "schema", "entity"):
            return 2, True
        return 1, False

    @classmethod
    def classify_symbol_level(cls, symbol_type: Optional[str]) -> int:
        lvl, _ = cls.classify_symbol_level_with_confidence(symbol_type)
        return lvl

    @classmethod
    def compute_territorial_bounding_boxes(
        cls,
        nodes: List[Dict[str, Any]],
        detected_regions: Optional[List[str]] = None,
        include_ghost_regions: bool = False,
        scope_type: str = "macro"
    ) -> List[Dict[str, Any]]:
        """
        Calcula os volumes espaciais (Bounding Boxes 3D) para cada território detectado.
        Injeta os 3 estratos adaptativos dinamicamente com base em scope_type.
        Quando include_ghost_regions=True, preserva prismas cardeais vizinhos com is_ghost=True
        (Contexto Fantasma / Holographic Ghosting).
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

        if include_ghost_regions:
            for card_reg in ("frontend", "backend", "database", "infra"):
                if card_reg not in nodes_by_region:
                    nodes_by_region[card_reg] = []

        scope_levels = cls.get_scope_level_definitions(scope_type)

        boxes = []
        for reg_id, reg_nodes in nodes_by_region.items():
            sample_node = reg_nodes[0] if reg_nodes else None
            default_info = cls.CANONICAL_REGIONS.get(reg_id) or cls.classify_region(f"{reg_id}/sample")
            color = sample_node.get("region_color") if sample_node else default_info["color"]
            label = sample_node.get("region_label") if sample_node else default_info["label"]
            role_description = (sample_node.get("region_role") if sample_node else None) or default_info.get("role_description", "")
            centroid = sample_node.get("region_centroid") if sample_node else default_info["centroid"]

            node_count = len(reg_nodes)
            is_ghost = (node_count == 0)
            width = max(340, min(750, 300 + int((node_count ** 0.5) * 60)))
            depth = max(280, min(650, 260 + int((node_count ** 0.5) * 50)))
            height = 360

            levels = [
                {
                    "level": sl["level"],
                    "label": sl["label"],
                    "short_label": sl.get("short_label", sl["label"]),
                    "y": centroid["y"] + sl["y_offset"],
                    "y_offset": sl["y_offset"],
                    "color": sl.get("color"),
                    "description": sl.get("description")
                }
                for sl in scope_levels
            ]

            boxes.append({
                "id": reg_id,
                "label": label,
                "role_description": role_description,
                "color": color,
                "centroid": centroid,
                "dimensions": {
                    "width": width,
                    "height": height,
                    "depth": depth
                },
                "levels": levels,
                "scale": 1.0,
                "nodes_count": node_count,
                "is_ghost": is_ghost,
                "opacity": 0.06 if is_ghost else 1.0
            })

        # Deduplicação espacial: impede que duas caixas ocupem o mesmo espaço 3D (ex: prisma dentro de outro prisma)
        unique_boxes = []
        seen_centroids = []
        boxes.sort(key=lambda b: (1 if b["is_ghost"] else 0, -b["nodes_count"]))
        for b in boxes:
            c = b["centroid"]
            is_collision = False
            for sc in seen_centroids:
                dist = ((c["x"] - sc["x"]) ** 2 + (c["y"] - sc["y"]) ** 2 + (c["z"] - sc["z"]) ** 2) ** 0.5
                if dist < 60:
                    is_collision = True
                    break
            if not is_collision:
                unique_boxes.append(b)
                seen_centroids.append(c)

        return unique_boxes

    def _inject_cognitive_enrichment(
        self,
        project_id: str,
        nodes: List[Dict[str, Any]],
        edges: List[Dict[str, Any]],
        file_to_node_map: Dict[str, str],
        current_region: Optional[str] = None
    ):
        """
        Injeta nós conceituais e arestas cognitivas (com estados epistêmicos)
        no grafo visível, conectando os nós existentes.
        """
        visible_node_ids = {n["id"] for n in nodes}

        # 1. Injeta nós conceituais se pertencerem à região ou escopo
        cog_nodes = self.index_service.get_cognitive_nodes(project_id, region=current_region)
        for cn in cog_nodes:
            if cn["id"] not in visible_node_ids:
                reg_info = self.classify_region(cn.get("region", "backend"))
                cat = cn["node_category"]
                nodes.append({
                    "id": cn["id"],
                    "name": cn["name"],
                    "label": cn["name"],
                    "type": "architectural_concept" if cat == "architectural_concept" else "business_rule",
                    "level": 1,
                    "is_unclassified": False,
                    "architectural_role": cn["description"],
                    "box_id": reg_info["region"],
                    "is_container": False,
                    "is_cognitive": True,
                    "node_category": cat,
                    "epistemic_state": cn["epistemic_state"],
                    "evidence_reference": cn.get("evidence_reference"),
                    "status": "completed",
                    "region": reg_info["region"],
                    "region_label": reg_info["label"],
                    "region_color": "#c084fc" if cat == "architectural_concept" else "#f59e0b",
                    "region_centroid": reg_info["centroid"],
                    "metrics": {"risk_score": 0.0, "risk_level": "low"}
                })
                visible_node_ids.add(cn["id"])

        # 2. Injeta arestas cognitivas
        cog_rels = self.index_service.get_cognitive_relations(project_id, exclude_invalidated=True)
        existing_edge_pairs = {(e["source"], e["target"]) for e in edges}

        for cr in cog_rels:
            src_raw = cr["source_id"]
            tgt_raw = cr["target_id"]

            s_node = (src_raw if src_raw in visible_node_ids else None) or file_to_node_map.get(src_raw.replace("file:", "")) or file_to_node_map.get(src_raw)
            t_node = (tgt_raw if tgt_raw in visible_node_ids else None) or file_to_node_map.get(tgt_raw.replace("file:", "")) or file_to_node_map.get(tgt_raw)

            if s_node and t_node and s_node != t_node:
                pair = (s_node, t_node)
                if pair not in existing_edge_pairs:
                    existing_edge_pairs.add(pair)
                    s_reg = self.classify_region(s_node.replace("file:", "").replace("comp:", ""))["region"]
                    t_reg = self.classify_region(t_node.replace("file:", "").replace("comp:", ""))["region"]
                    is_cross = (s_reg != t_reg)

                    state = cr["epistemic_state"]
                    edges.append({
                        "id": f"cog:{cr['id']}:{s_node}->{t_node}",
                        "source": s_node,
                        "target": t_node,
                        "type": cr["relation_type"],
                        "label": f"{cr['relation_type']} (IA: {state})",
                        "weight": 1,
                        "is_cognitive": True,
                        "epistemic_state": state,
                        "confidence_score": cr["confidence_score"],
                        "justification": cr["justification"],
                        "evidence_reference": cr.get("evidence_reference"),
                        "cycle_id": cr.get("cycle_id"),
                        "is_cross_region": is_cross,
                        "cross_regions": [s_reg, t_reg] if is_cross else []
                    })

    def compute_deterministic_base_positions(
        self,
        nodes: List[Dict[str, Any]],
        edges: List[Dict[str, Any]],
        bounding_boxes: List[Dict[str, Any]],
        project_id: Optional[str] = None,
        scope_id: str = "macro"
    ) -> List[Dict[str, Any]]:
        """
        Layout Determinístico em Duas Etapas & Memória Espacial:
        1. Posição-Base Reproduzível:
           Calculada a partir de território regional, nível arquitetural vertical (Y)
           e ordenação canônica em espiral áurea.
        2. Relaxamento com Restrições (Constraint Relaxation):
           Força repulsiva anti-colisão, afinidade semântica e confinamento rígido
           aos limites da Bounding Box do território.
        3. Caching no SQLite para preservar a memória espacial e muscular do usuário.
        """
        if not nodes:
            return nodes

        cached = {}
        if project_id:
            try:
                cached = self.index_service.get_spatial_positions(project_id, scope_id)
            except Exception as e:
                logger.warning(f"Erro ao recuperar posições cacheadas para {scope_id}: {e}")
                cached = {}

        boxes_map = {b["id"]: b for b in bounding_boxes if not b.get("is_ghost")}
        node_by_id = {n["id"]: n for n in nodes}

        # Agrupa nós por (region, level)
        groups: Dict[Tuple[str, int], List[Dict[str, Any]]] = {}
        for n in nodes:
            reg = n.get("region") or "backend"
            lvl = n.get("level", 1)
            key = (reg, lvl)
            if key not in groups:
                groups[key] = []
            groups[key].append(n)

        # Etapa 1: Posição-base determinística
        for (reg, lvl), grp_nodes in groups.items():
            grp_nodes.sort(key=lambda item: item["id"])
            box = boxes_map.get(reg)
            if box:
                centroid = box["centroid"]
                bw = float(box["dimensions"]["width"])
                bd = float(box["dimensions"]["depth"])
            else:
                def_info = self.classify_region(f"{reg}/sample")
                centroid = def_info["centroid"]
                bw, bd = 380.0, 300.0

            y_offset = 110.0 if lvl == 0 else (0.0 if lvl == 1 else -110.0)
            K = len(grp_nodes)
            r_max = min(bw, bd) * 0.38

            for idx, n in enumerate(grp_nodes):
                nid = n["id"]
                if nid in cached:
                    c = cached[nid]
                    n["x"] = round(c["x"], 1)
                    n["y"] = round(c["y"], 1)
                    n["z"] = round(c["z"], 1)
                else:
                    if K == 1:
                        rx, rz = 0.0, 0.0
                    else:
                        r = r_max * math.sqrt((idx + 0.5) / K)
                        theta = idx * 2.399963  # Ângulo áureo em radianos (~137.5°)
                        rx = r * math.cos(theta)
                        rz = r * math.sin(theta)

                    n["x"] = round(centroid["x"] + rx, 1)
                    n["y"] = round(centroid["y"] + y_offset, 1)
                    n["z"] = round(centroid["z"] + rz, 1)

                n["fx"] = n["x"]
                n["fy"] = n["y"]
                n["fz"] = n["z"]

        # Etapa 2: Relaxamento com Restrições (anti-colisão, afinidade e confinamento)
        new_nodes_exist = any(n["id"] not in cached for n in nodes)
        if new_nodes_exist:
            for _ in range(25):
                # Força repulsiva anti-colisão dentro do mesmo andar e região
                for (reg, lvl), grp in groups.items():
                    for i in range(len(grp)):
                        for j in range(i + 1, len(grp)):
                            ni, nj = grp[i], grp[j]
                            if ni["id"] in cached and nj["id"] in cached:
                                continue
                            dx = nj["x"] - ni["x"]
                            dz = nj["z"] - ni["z"]
                            dist = math.hypot(dx, dz)
                            min_d = 48.0
                            if 0.001 < dist < min_d:
                                push = (min_d - dist) / dist * 0.4
                                px = dx * push
                                pz = dz * push
                                if nj["id"] not in cached:
                                    nj["x"] += px
                                    nj["z"] += pz
                                if ni["id"] not in cached:
                                    ni["x"] -= px
                                    ni["z"] -= pz

                # Afinidade semântica suave ao longo de arestas
                for edge in edges:
                    s_id = edge.get("source")
                    t_id = edge.get("target")
                    ns = node_by_id.get(s_id)
                    nt = node_by_id.get(t_id)
                    if ns and nt and ns.get("region") == nt.get("region"):
                        dx = nt["x"] - ns["x"]
                        dz = nt["z"] - ns["z"]
                        dist = math.hypot(dx, dz)
                        if dist > 60.0:
                            pull = 0.02
                            if nt["id"] not in cached:
                                nt["x"] -= dx * pull
                                nt["z"] -= dz * pull
                            if ns["id"] not in cached:
                                ns["x"] += dx * pull
                                ns["z"] += dz * pull

                # Confinamento rígido (Clamping) aos limites da Bounding Box
                for n in nodes:
                    if n["id"] in cached:
                        continue
                    reg = n.get("region")
                    box = boxes_map.get(reg)
                    if box:
                        cx = box["centroid"]["x"]
                        cy = box["centroid"]["y"]
                        cz = box["centroid"]["z"]
                        hw = (box["dimensions"]["width"] / 2.0) * 0.85
                        hd = (box["dimensions"]["depth"] / 2.0) * 0.85
                        hh = (box["dimensions"]["height"] / 2.0) * 0.90
                        n["x"] = max(cx - hw, min(cx + hw, n["x"]))
                        n["y"] = max(cy - hh, min(cy + hh, n["y"]))
                        n["z"] = max(cz - hd, min(cz + hd, n["z"]))

            for n in nodes:
                n["x"] = round(n["x"], 1)
                n["y"] = round(n["y"], 1)
                n["z"] = round(n["z"], 1)
                n["fx"] = n["x"]
                n["fy"] = n["y"]
                n["fz"] = n["z"]

        # Etapa 3: Persistência no cache SQLite
        if project_id and nodes:
            try:
                to_save = {n["id"]: {"x": n["x"], "y": n["y"], "z": n["z"]} for n in nodes}
                self.index_service.save_spatial_positions(project_id, scope_id, to_save)
            except Exception as e:
                logger.warning(f"Erro ao persistir posições espaciais para {scope_id}: {e}")

        return nodes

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
                       COALESCE(c.risk_level, 'low') as risk_level,
                       c.fix_ratio,
                       c.trend,
                       c.first_commit_at,
                       c.last_committed_at,
                       c.recency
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
                comp_level, is_classified = self.classify_level_with_confidence(label, region_info["region"])
                if not is_classified and f_list:
                    classified_file_levels = []
                    for f in f_list:
                        lvl, fl_is_c = self.classify_level_with_confidence(f["relative_path"], region_info["region"], f.get("file_type"))
                        if fl_is_c:
                            classified_file_levels.append(lvl)
                    if classified_file_levels:
                        comp_level = min(classified_file_levels)
                        is_classified = True

                macro_levels = {defn["level"]: defn for defn in self.get_scope_level_definitions("macro")}
                arch_role = macro_levels.get(comp_level, {}).get("label", "Não classificado") if is_classified else "Não classificado"

                # Calcula a profundidade hierárquica real dos arquivos contidos neste componente
                comp_prefix = comp_id[len("comp:"):].strip("/") if comp_id.startswith("comp:") else comp_id.strip("/")
                sub_dirs = set()
                direct_files = 0
                max_depth = 1

                for f in f_list:
                    rel = f["relative_path"].replace("\\", "/").strip("/")
                    if comp_prefix and rel.startswith(comp_prefix + "/"):
                        sub_rel = rel[len(comp_prefix) + 1:]
                    else:
                        sub_rel = rel
                    parts = sub_rel.split("/")
                    if len(parts) > 1:
                        sub_dirs.add(parts[0])
                        max_depth = max(max_depth, len(parts))
                    else:
                        direct_files += 1

                hierarchy_info = {
                    "has_descendants": len(f_list) > 0,
                    "total_files": len(f_list),
                    "direct_files": direct_files,
                    "subdirs_count": len(sub_dirs),
                    "subdirs_sample": sorted(list(sub_dirs))[:6],
                    "files_sample": [Path(f["relative_path"]).name for f in f_list[:6]],
                    "depth_levels": max_depth + (1 if tot_symbols > 0 else 0),
                    "symbols_count": tot_symbols
                }

                fix_vals = [f["fix_ratio"] for f in f_list if f.get("fix_ratio") is not None]
                comp_fix_ratio = round(max(fix_vals) * 0.6 + (sum(fix_vals) / len(fix_vals)) * 0.4, 4) if fix_vals else None
                trend_vals = [f["trend"] for f in f_list if f.get("trend") is not None]
                comp_trend = round(sum(trend_vals) / len(trend_vals), 4) if trend_vals else None
                first_commits = [f["first_commit_at"] for f in f_list if f.get("first_commit_at")]
                last_commits = [f["last_committed_at"] for f in f_list if f.get("last_committed_at")]

                nodes.append({
                    "id": comp_id,
                    "name": label,
                    "label": label,
                    "type": "structural_component",
                    "level": comp_level,
                    "is_unclassified": not is_classified,
                    "architectural_role": arch_role,
                    "box_id": region_info["region"],
                    "is_container": True,
                    "hierarchy": hierarchy_info,
                    "status": "completed",
                    "region": region_info["region"],
                    "region_label": region_info["label"],
                    "region_role": region_info.get("role_description", ""),
                    "region_color": region_info["color"],
                    "region_centroid": region_info["centroid"],
                    "metrics": {
                        "files_count": len(f_list),
                        "symbols_count": tot_symbols,
                        "commits_count": tot_commits,
                        "risk_score": round(max_risk, 3),
                        "risk_level": risk_lvl,
                        "fix_ratio": comp_fix_ratio,
                        "trend": comp_trend,
                        "first_commit_at": min(first_commits) if first_commits else None,
                        "last_committed_at": max(last_commits) if last_commits else None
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

            # Injeta enriquecimento cognitivo (nós conceituais e arestas inferidas/corroboradas)
            file_to_comp_map = {f["relative_path"]: file_to_comp[f["id"]] for f in files if f["id"] in file_to_comp}
            self._inject_cognitive_enrichment(project_id, nodes, edges, file_to_comp_map)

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

            bounding_boxes = self.compute_territorial_bounding_boxes(nodes, include_ghost_regions=False, scope_type="macro")
            self.compute_deterministic_base_positions(nodes, edges, bounding_boxes, project_id=project_id, scope_id="macro")

            cog_summary = self.index_service.get_cognitive_summary(project_id)

            return {
                "nodes": nodes,
                "edges": edges,
                "bounding_boxes": bounding_boxes,
                "levels": self.get_scope_level_definitions("macro"),
                "stats": {
                    "components_count": len(nodes),
                    "relations_count": len(edges),
                    "total_evidence_weight": sum(e.get("weight", 1) for e in edges),
                    "regions_count": len([k for k, v in region_counts.items() if v > 0]),
                    "regions": region_counts,
                    "regions_list": regions_list,
                    "bounding_boxes_count": len(bounding_boxes),
                    "cognitive_relations_count": cog_summary.get("total_cognitive_relations", 0),
                    "inferred_relations_count": cog_summary.get("inferred", 0),
                    "corroborated_relations_count": cog_summary.get("corroborated", 0),
                    "cognitive_nodes_count": cog_summary.get("total_cognitive_nodes", 0)
                }
            }

    def get_component_scope(
        self,
        project_id: str,
        component_id: str,
        parent_scope: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Retorna a visualização de escopo exclusivo (drill-down) dentro de um componente, arquivo ou commit,
        ocultando nós externos e exibindo apenas elementos e relações daquele escopo.
        """
        if component_id.startswith("commit:"):
            return self.get_commit_scope(project_id, component_id, parent_scope=parent_scope)
        if component_id.startswith("file:"):
            return self.get_file_scope(project_id, component_id, parent_scope=parent_scope)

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
                       COALESCE(c.risk_level, 'low') as risk_level,
                       c.fix_ratio,
                       c.trend,
                       c.first_commit_at,
                       c.last_committed_at,
                       c.recency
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

            comp_levels = {defn["level"]: defn for defn in self.get_scope_level_definitions("component")}

            # 1. Arquivos diretos
            for f in direct_files:
                f_id_str = f"file:{f['relative_path']}"
                filename = Path(f["relative_path"]).name
                r_info = self.classify_region(f["relative_path"])
                file_lvl, is_classified = self.classify_component_file_level_with_confidence(f["relative_path"], f.get("file_type"))
                arch_role = comp_levels.get(file_lvl, {}).get("label", "Não classificado") if is_classified else "Não classificado"
                nodes.append({
                    "id": f_id_str,
                    "name": filename,
                    "label": filename,
                    "type": "file",
                    "level": file_lvl,
                    "is_unclassified": not is_classified,
                    "architectural_role": arch_role,
                    "box_id": r_info["region"],
                    "status": "completed",
                    "region": r_info["region"],
                    "region_label": r_info["label"],
                    "region_role": r_info.get("role_description", ""),
                    "region_color": r_info["color"],
                    "region_centroid": r_info["centroid"],
                    "metadata": {
                        "file_id": f["id"],
                        "relative_path": f["relative_path"],
                        "language": f["language"],
                        "file_type": f["file_type"],
                        "commit_count": f["commit_count"],
                        "lines_added": f["lines_added"],
                        "lines_deleted": f["lines_deleted"],
                        "risk_score": f["risk_score"],
                        "risk_level": f["risk_level"],
                        "fix_ratio": f.get("fix_ratio"),
                        "trend": f.get("trend"),
                        "first_commit_at": f.get("first_commit_at"),
                        "last_committed_at": f.get("last_committed_at"),
                        "recency": f.get("recency")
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
                arch_role = comp_levels[0]["label"]

                sub_prefix = sub_comp_id[5:].strip("/")
                s_sub_dirs = set()
                s_direct_files = 0
                s_max_depth = 1
                for sf in s_files:
                    s_rel = sf["relative_path"].replace("\\", "/").strip("/")
                    if sub_prefix and s_rel.startswith(sub_prefix + "/"):
                        s_sub_rel = s_rel[len(sub_prefix) + 1:]
                    else:
                        s_sub_rel = s_rel
                    s_parts = s_sub_rel.split("/")
                    if len(s_parts) > 1:
                        s_sub_dirs.add(s_parts[0])
                        s_max_depth = max(s_max_depth, len(s_parts))
                    else:
                        s_direct_files += 1

                s_hierarchy = {
                    "has_descendants": len(s_files) > 0,
                    "total_files": len(s_files),
                    "direct_files": s_direct_files,
                    "subdirs_count": len(s_sub_dirs),
                    "subdirs_sample": sorted(list(s_sub_dirs))[:6],
                    "files_sample": [Path(f["relative_path"]).name for f in s_files[:6]],
                    "depth_levels": s_max_depth
                }

                nodes.append({
                    "id": sub_comp_id,
                    "name": sub_dir_name,
                    "label": f"{sub_dir_name} ({len(s_files)})",
                    "type": "structural_component",
                    "level": 0,
                    "is_unclassified": False,
                    "architectural_role": arch_role,
                    "is_container": True,
                    "hierarchy": s_hierarchy,
                    "status": "completed",
                    "region": r_info["region"],
                    "region_label": r_info["label"],
                    "region_role": r_info.get("role_description", ""),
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

            # Injeta enriquecimento cognitivo no escopo do componente
            file_to_node_map = {}
            for df in direct_files:
                file_to_node_map[df["relative_path"]] = f"file:{df['relative_path']}"
            for s_name, s_flist in sub_dirs_files.items():
                s_comp_id = f"comp:{comp_folder}/{s_name}" if comp_folder else f"comp:{s_name}"
                for sf in s_flist:
                    file_to_node_map[sf["relative_path"]] = s_comp_id

            comp_region = self.classify_region(comp_folder)["region"] if comp_folder else None
            self._inject_cognitive_enrichment(project_id, nodes, edges, file_to_node_map, current_region=comp_region)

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

            bounding_boxes = self.compute_territorial_bounding_boxes(nodes, include_ghost_regions=True, scope_type="component")
            self.compute_deterministic_base_positions(nodes, edges, bounding_boxes, project_id=project_id, scope_id=component_id)

            cog_summary = self.index_service.get_cognitive_summary(project_id)

            return {
                "project_id": project_id,
                "component_id": component_id,
                "breadcrumbs": breadcrumbs,
                "nodes": nodes,
                "edges": edges,
                "bounding_boxes": bounding_boxes,
                "levels": self.get_scope_level_definitions("component"),
                "stats": {
                    "total_files": len(descendant_files),
                    "direct_files_count": len(direct_files),
                    "subcomponents_count": len(sub_dirs_files),
                    "relations_count": len(edges),
                    "regions": region_counts,
                    "regions_list": regions_list,
                    "bounding_boxes_count": len(bounding_boxes),
                    "cognitive_relations_count": cog_summary.get("total_cognitive_relations", 0),
                    "inferred_relations_count": cog_summary.get("inferred", 0),
                    "corroborated_relations_count": cog_summary.get("corroborated", 0),
                    "cognitive_nodes_count": cog_summary.get("total_cognitive_nodes", 0)
                }
            }

    def get_file_scope(
        self,
        project_id: str,
        file_id_or_path: str,
        parent_scope: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Retorna o escopo Micro (Código Atômico) de um arquivo específico.
        Exibe funções, métodos, rotas, tabelas e componentes internos do arquivo,
        conectando chamadas internas e pontes de arquivos externos (callers/callees).
        """
        clean_path = file_id_or_path.replace("file:", "").strip("/")
        with self.index_service.get_connection() as conn:
            cursor = conn.cursor()
            file_rec = cursor.execute("""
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
                WHERE f.project_id = ? AND f.relative_path = ?
            """, (project_id, clean_path)).fetchone()

            if not file_rec:
                return {
                    "project_id": project_id,
                    "component_id": f"file:{clean_path}",
                    "breadcrumbs": [
                        {"id": "macro", "label": "Topologia Macro"},
                        {"id": f"file:{clean_path}", "label": Path(clean_path).name, "is_file": True}
                    ],
                    "nodes": [],
                    "edges": [],
                    "bounding_boxes": [],
                    "stats": {"symbols_count": 0, "relations_count": 0}
                }

            file_id = file_rec["id"]
            file_region_info = self.classify_region(clean_path, file_type=file_rec["file_type"], language=file_rec["language"])
            file_reg = file_region_info["region"]

            symbols = cursor.execute("""
                SELECT id, file_id, name, symbol_type, signature, line_start, line_end
                FROM symbols
                WHERE file_id = ?
                ORDER BY line_start ASC
            """, (file_id,)).fetchall()

            nodes: List[Dict[str, Any]] = []
            symbol_id_to_node_id: Dict[int, str] = {}
            symbol_name_to_node_id: Dict[str, str] = {}

            file_levels = {defn["level"]: defn for defn in self.get_scope_level_definitions("file")}

            if symbols:
                for s in symbols:
                    stype = s["symbol_type"]
                    name = s["name"]
                    s_id_str = f"symbol:{clean_path}#{name}"
                    symbol_id_to_node_id[s["id"]] = s_id_str
                    symbol_name_to_node_id[name] = s_id_str

                    sym_level, is_sym_c = self.classify_symbol_level_with_confidence(stype)
                    arch_role = file_levels.get(sym_level, {}).get("label", "Não classificado") if is_sym_c else "Não classificado"

                    lines_count = (s["line_end"] - s["line_start"] + 1) if (s["line_start"] and s["line_end"]) else 0
                    nodes.append({
                        "id": s_id_str,
                        "name": name,
                        "label": name,
                        "type": stype,
                        "symbol_type": stype,
                        "scope_level": "micro",
                        "is_atomic": True,
                        "parent_id": f"file:{clean_path}",
                        "file_path": clean_path,
                        "signature": s["signature"],
                        "line_start": s["line_start"],
                        "line_end": s["line_end"],
                        "level": sym_level,
                        "is_unclassified": not is_sym_c,
                        "architectural_role": arch_role,
                        "status": "completed",
                        "region": file_reg,
                        "region_label": file_region_info["label"],
                        "region_role": file_region_info.get("role_description", ""),
                        "region_color": file_region_info["color"],
                        "region_centroid": file_region_info["centroid"],
                        "box_id": file_reg,
                        "metrics": {
                            "line_start": s["line_start"],
                            "line_end": s["line_end"],
                            "lines_count": lines_count
                        }
                    })
            else:
                file_rec_dict = dict(file_rec)
                f_lvl, is_f_c = self.classify_level_with_confidence(clean_path, file_reg, file_rec_dict.get("file_type"))
                arch_role = file_levels.get(f_lvl, {}).get("label", "Não classificado") if is_f_c else "Não classificado"
                nodes.append({
                    "id": f"file:{clean_path}",
                    "name": Path(clean_path).name,
                    "label": Path(clean_path).name,
                    "type": "file",
                    "scope_level": "micro",
                    "is_atomic": False,
                    "parent_id": None,
                    "file_path": clean_path,
                    "level": f_lvl,
                    "is_unclassified": not is_f_c,
                    "architectural_role": arch_role,
                    "status": "completed",
                    "region": file_reg,
                    "region_label": file_region_info["label"],
                    "region_role": file_region_info.get("role_description", ""),
                    "region_color": file_region_info["color"],
                    "region_centroid": file_region_info["centroid"],
                    "box_id": file_reg,
                    "metrics": dict(file_rec)
                })

            edges: List[Dict[str, Any]] = []
            seen_edge_ids = set()

            classes = [n for n in nodes if n.get("type") in ("class", "trait", "interface")]
            methods = [n for n in nodes if n.get("type") in ("method", "function")]
            routes = [n for n in nodes if n.get("type") in ("route", "endpoint")]

            if classes and methods:
                main_class = classes[0]
                for m in methods:
                    eid = f"internal:{main_class['id']}->{m['id']}:declares"
                    if eid not in seen_edge_ids:
                        seen_edge_ids.add(eid)
                        edges.append({
                            "id": eid,
                            "source": main_class["id"],
                            "target": m["id"],
                            "type": "declares",
                            "label": "declares",
                            "is_bridge": False,
                            "is_cross_region": False,
                            "confidence_level": 1,
                            "confidence_label": "Confirmada",
                            "evidence_text": "Declaração na AST"
                        })

            if routes and methods:
                for r in routes:
                    for m in methods:
                        if m["name"].lower() in r["name"].lower() or "action" in r["name"].lower():
                            eid = f"internal:{r['id']}->{m['id']}:handles"
                            if eid not in seen_edge_ids:
                                seen_edge_ids.add(eid)
                                edges.append({
                                    "id": eid,
                                    "source": r["id"],
                                    "target": m["id"],
                                    "type": "handles",
                                    "label": "handles",
                                    "is_bridge": False,
                                    "is_cross_region": False,
                                    "confidence_level": 2,
                                    "confidence_label": "Inferida",
                                    "evidence_text": "Convenção de Rota -> Ação"
                                })

            down_rels = cursor.execute("""
                SELECT r.id as r_id, r.target_name, r.relation_type, r.confidence,
                       f.relative_path as tgt_path, COALESCE(f.region, 'backend') as tgt_region, COALESCE(f.level, 0) as tgt_level
                FROM relations r
                JOIN files f ON r.target_file_id = f.id
                WHERE r.source_file_id = ? AND r.target_file_id != ? AND r.confidence = 'resolved' AND r.is_external = 0
            """, (file_id, file_id)).fetchall()

            ext_bridge_nodes = {}
            for dr in down_rels:
                tgt_p = dr["tgt_path"]
                bridge_id = f"file:{tgt_p}"
                if bridge_id not in ext_bridge_nodes:
                    reg_info = self.classify_region(tgt_p)
                    ext_bridge_nodes[bridge_id] = {
                        "id": bridge_id,
                        "name": Path(tgt_p).name,
                        "label": Path(tgt_p).name,
                        "type": "file",
                        "scope_level": "meso",
                        "is_atomic": False,
                        "is_bridge": True,
                        "file_path": tgt_p,
                        "level": dr["tgt_level"],
                        "status": "completed",
                        "region": reg_info["region"],
                        "region_label": reg_info["label"],
                        "region_color": reg_info["color"],
                        "region_centroid": reg_info["centroid"],
                        "box_id": reg_info["region"],
                        "metrics": {"is_bridge": True}
                    }

                src_id = symbol_name_to_node_id.get(dr["target_name"]) or (classes[0]["id"] if classes else nodes[0]["id"])
                eid = f"bridge:{src_id}->{bridge_id}:{dr['relation_type']}"
                if eid not in seen_edge_ids:
                    seen_edge_ids.add(eid)
                    is_cross = (file_reg != ext_bridge_nodes[bridge_id]["region"])
                    edges.append({
                        "id": eid,
                        "source": src_id,
                        "target": bridge_id,
                        "type": dr["relation_type"],
                        "label": dr["relation_type"],
                        "is_bridge": True,
                        "is_cross_region": is_cross,
                        "cross_regions": [file_reg, ext_bridge_nodes[bridge_id]["region"]] if is_cross else [],
                        "confidence_level": 1,
                        "confidence_label": "Confirmada",
                        "evidence_text": f"Chamada externa AST: {dr['relation_type']}"
                    })

            up_rels = cursor.execute("""
                SELECT r.id as r_id, r.target_name, r.relation_type, r.confidence,
                       f.relative_path as src_path, COALESCE(f.region, 'backend') as src_region, COALESCE(f.level, 0) as src_level
                FROM relations r
                JOIN files f ON r.source_file_id = f.id
                WHERE r.target_file_id = ? AND r.source_file_id != ? AND r.confidence = 'resolved' AND r.is_external = 0
            """, (file_id, file_id)).fetchall()

            for ur in up_rels:
                src_p = ur["src_path"]
                bridge_id = f"file:{src_p}"
                if bridge_id not in ext_bridge_nodes:
                    reg_info = self.classify_region(src_p)
                    ext_bridge_nodes[bridge_id] = {
                        "id": bridge_id,
                        "name": Path(src_p).name,
                        "label": Path(src_p).name,
                        "type": "file",
                        "scope_level": "meso",
                        "is_atomic": False,
                        "is_bridge": True,
                        "file_path": src_p,
                        "level": ur["src_level"],
                        "status": "completed",
                        "region": reg_info["region"],
                        "region_label": reg_info["label"],
                        "region_color": reg_info["color"],
                        "region_centroid": reg_info["centroid"],
                        "box_id": reg_info["region"],
                        "metrics": {"is_bridge": True}
                    }

                tgt_id = symbol_name_to_node_id.get(ur["target_name"]) or (classes[0]["id"] if classes else nodes[0]["id"])
                eid = f"bridge:{bridge_id}->{tgt_id}:{ur['relation_type']}"
                if eid not in seen_edge_ids:
                    seen_edge_ids.add(eid)
                    is_cross = (file_reg != ext_bridge_nodes[bridge_id]["region"])
                    edges.append({
                        "id": eid,
                        "source": bridge_id,
                        "target": tgt_id,
                        "type": ur["relation_type"],
                        "label": ur["relation_type"],
                        "is_bridge": True,
                        "is_cross_region": is_cross,
                        "cross_regions": [ext_bridge_nodes[bridge_id]["region"], file_reg] if is_cross else [],
                        "confidence_level": 1,
                        "confidence_label": "Confirmada",
                        "evidence_text": f"Consumo externo AST: {ur['relation_type']}"
                    })

            all_nodes = nodes + list(ext_bridge_nodes.values())

            # Injeta enriquecimento cognitivo no escopo atômico de arquivo
            file_to_node_map = {clean_path: (classes[0]["id"] if classes else (nodes[0]["id"] if nodes else f"file:{clean_path}"))}
            for b_id, b_node in ext_bridge_nodes.items():
                if b_node.get("file_path"):
                    file_to_node_map[b_node["file_path"]] = b_id

            self._inject_cognitive_enrichment(project_id, all_nodes, edges, file_to_node_map, current_region=file_reg)

            bounding_boxes = self.compute_territorial_bounding_boxes(all_nodes, include_ghost_regions=True, scope_type="file")
            self.compute_deterministic_base_positions(all_nodes, edges, bounding_boxes, project_id=project_id, scope_id=f"file:{clean_path}")

            breadcrumbs = [{"id": "macro", "label": "Topologia Macro"}]
            path_parts = clean_path.split("/")
            accum = ""
            for part in path_parts[:-1]:
                accum = f"{accum}/{part}" if accum else part
                breadcrumbs.append({"id": f"comp:{accum}", "label": part})
            breadcrumbs.append({"id": f"file:{clean_path}", "label": path_parts[-1], "is_file": True})

            region_counts = {}
            for n in all_nodes:
                reg = n.get("region") or "backend"
                region_counts[reg] = region_counts.get(reg, 0) + 1

            regions_list = []
            for reg, cnt in sorted(region_counts.items(), key=lambda x: x[1], reverse=True):
                sample = next((n for n in all_nodes if n.get("region") == reg), None)
                regions_list.append({
                    "id": reg,
                    "label": sample.get("region_label", reg.capitalize()) if sample else reg.capitalize(),
                    "color": sample.get("region_color", "#10b981") if sample else "#10b981",
                    "count": cnt
                })

            cog_summary = self.index_service.get_cognitive_summary(project_id)

            return {
                "project_id": project_id,
                "component_id": f"file:{clean_path}",
                "breadcrumbs": breadcrumbs,
                "nodes": all_nodes,
                "edges": edges,
                "bounding_boxes": bounding_boxes,
                "levels": self.get_scope_level_definitions("file"),
                "stats": {
                    "total_symbols": len(symbols),
                    "atomic_nodes_count": len(nodes),
                    "bridge_nodes_count": len(ext_bridge_nodes),
                    "relations_count": len(edges),
                    "regions": region_counts,
                    "regions_list": regions_list,
                    "bounding_boxes_count": len(bounding_boxes),
                    "cognitive_relations_count": cog_summary.get("total_cognitive_relations", 0),
                    "inferred_relations_count": cog_summary.get("inferred", 0),
                    "corroborated_relations_count": cog_summary.get("corroborated", 0),
                    "cognitive_nodes_count": cog_summary.get("total_cognitive_nodes", 0)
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
                "is_unclassified": False,
                "architectural_role": "Commit (Nave-Mãe)",
                "status": "completed",
                "description": message or "",
                "region": "cross_region",
                "region_label": "Temporal (Commit)",
                "region_role": "Ponto de Origem Temporal das Modificações",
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
                file_lvl = 1  # No escopo de Commit, arquivos impactados ficam no Andar 2 (Y = 0)
                file_nodes.append({
                    "id": f_id_str,
                    "name": Path(rp).name,
                    "label": Path(rp).name,
                    "type": "file",
                    "level": file_lvl,
                    "is_unclassified": False,
                    "architectural_role": "Arquivos Impactados",
                    "box_id": r_info["region"],
                    "status": "completed",
                    "region": r_info["region"],
                    "region_label": r_info["label"],
                    "region_role": r_info.get("role_description", ""),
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

            bounding_boxes = self.compute_territorial_bounding_boxes(file_nodes, include_ghost_regions=True, scope_type="commit")

            # Calcula o centróide do Ápice Superior (Mothership) centralizado acima dos prismas afetados
            active_boxes = [b for b in bounding_boxes if not b.get("is_ghost")]
            boxes_to_use = active_boxes if active_boxes else bounding_boxes
            if boxes_to_use:
                avg_x = sum(b["centroid"]["x"] for b in boxes_to_use) / len(boxes_to_use)
                max_y = max(b["centroid"]["y"] + (b["dimensions"]["height"] / 2) for b in boxes_to_use)
                avg_z = sum(b["centroid"]["z"] for b in boxes_to_use) / len(boxes_to_use)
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
            commit_node["x"] = commit_centroid["x"]
            commit_node["y"] = commit_centroid["y"]
            commit_node["z"] = commit_centroid["z"]
            commit_node["fx"] = commit_centroid["x"]
            commit_node["fy"] = commit_centroid["y"]
            commit_node["fz"] = commit_centroid["z"]

            self.compute_deterministic_base_positions(file_nodes, edges, bounding_boxes, project_id=project_id, scope_id=f"commit:{full_hash}")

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
                "levels": self.get_scope_level_definitions("commit"),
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
                           COALESCE(c.risk_level, 'low') as risk_level,
                           c.fix_ratio,
                           c.trend,
                           c.first_commit_at,
                           c.last_committed_at,
                           c.recency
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
                            "lines_added": f["lines_added"],
                            "lines_deleted": f["lines_deleted"],
                            "risk_score": f["risk_score"],
                            "risk_level": f["risk_level"],
                            "fix_ratio": f.get("fix_ratio"),
                            "trend": f.get("trend"),
                            "first_commit_at": f.get("first_commit_at"),
                            "last_committed_at": f.get("last_committed_at"),
                            "recency": f.get("recency")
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
                       COALESCE(c.risk_level, 'low') as risk_level,
                       c.fix_ratio,
                       c.trend,
                       c.first_commit_at,
                       c.last_committed_at,
                       c.recency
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
                reg_info = self.classify_region(rp, file_type=nr["file_type"], language=nr["language"])
                nodes.append({
                    "id": f"file:{rp}",
                    "name": Path(rp).name,
                    "label": Path(rp).name,
                    "type": "file",
                    "scope_level": "meso",
                    "is_root": is_root,
                    "level": 0 if is_root else 1,
                    "status": "completed",
                    "region": reg_info["region"],
                    "region_label": reg_info["label"],
                    "region_color": reg_info["color"],
                    "region_centroid": reg_info["centroid"],
                    "box_id": reg_info["region"],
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
                        r_type = er["relation_type"]
                        conf_lvl = 2 if r_type in ("handles", "relates_to") else 1
                        conf_lbl = "Inferida" if conf_lvl == 2 else "Confirmada"
                        ev_txt = "Convenção determinística de framework" if conf_lvl == 2 else f"AST resolvida: {r_type}"
                        s_reg = self.classify_region(s_p)["region"]
                        t_reg = self.classify_region(t_p)["region"]
                        is_cross = (s_reg != t_reg)
                        final_edges.append({
                            "id": eid,
                            "source": f"file:{s_p}",
                            "target": f"file:{t_p}",
                            "type": r_type,
                            "label": r_type,
                            "is_cross_region": is_cross,
                            "cross_regions": [s_reg, t_reg] if is_cross else [],
                            "confidence_level": conf_lvl,
                            "confidence_label": conf_lbl,
                            "evidence_text": ev_txt
                        })

            # Detecta e adiciona arestas de acoplamento temporal (Nível 3: Potencial)
            if len(file_path_by_id) >= 2:
                fps = list(file_path_by_id.values())
                ph = ",".join("?" for _ in fps)
                structural_pairs = self.index_service._get_structural_file_pairs_conn(conn, project_id)
                co_rows = cursor.execute(f"""
                    SELECT file_a, file_b, co_commit_count, strength, has_structural_edge
                    FROM git_co_commits
                    WHERE project_id = ? AND file_a IN ({ph}) AND file_b IN ({ph}) AND co_commit_count >= 2
                """, [project_id] + fps + fps).fetchall()

                for cr in co_rows:
                    fa, fb, cnt = cr["file_a"], cr["file_b"], cr["co_commit_count"]
                    has_struct = bool(cr["has_structural_edge"]) or ((fa, fb) in structural_pairs)
                    cid = f"impact:cocommit:{fa}<->{fb}"
                    if cid not in seen_edges and f"impact:cocommit:{fb}<->{fa}" not in seen_edges:
                        seen_edges.add(cid)
                        s_reg = self.classify_region(fa)["region"]
                        t_reg = self.classify_region(fb)["region"]
                        is_cross = (s_reg != t_reg)
                        final_edges.append({
                            "id": cid,
                            "source": f"file:{fa}",
                            "target": f"file:{fb}",
                            "type": "comitado_junto",
                            "label": f"co-commit ({cnt}x)",
                            "co_commit_count": cnt,
                            "co_count": cnt,
                            "strength": cr["strength"],
                            "has_structural_edge": has_struct,
                            "is_cross_region": is_cross,
                            "cross_regions": [s_reg, t_reg] if is_cross else [],
                            "confidence_level": 3,
                            "confidence_label": "Potencial",
                            "evidence_text": f"Acoplamento temporal: {cnt} commits em conjunto no Git"
                        })

            scope_type = "file" if root_id.startswith("file:") or root_id.startswith("symbol:") else ("component" if root_id.startswith("comp:") else "macro")
            bounding_boxes = self.compute_territorial_bounding_boxes(nodes, include_ghost_regions=True, scope_type=scope_type)
            self.compute_deterministic_base_positions(nodes, final_edges, bounding_boxes, project_id=project_id, scope_id=f"impact:{root_id}")

            return {
                "root_id": f"file:{root_path}",
                "nodes": nodes,
                "edges": final_edges,
                "bounding_boxes": bounding_boxes,
                "levels": self.get_scope_level_definitions(scope_type),
                "stats": {
                    "total_nodes": len(nodes),
                    "total_edges": len(final_edges),
                    "depth_reached": depth,
                    "bounding_boxes_count": len(bounding_boxes)
                }
            }

topology_engine_service = TopologyEngineService()
