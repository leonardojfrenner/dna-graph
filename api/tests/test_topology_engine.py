import tempfile
import shutil
from pathlib import Path
import pytest
from app.services.sqlite_index_service import SQLiteIndexService
from app.services.code_parser_service import CodeParserService
from app.services.topology_engine_service import TopologyEngineService

@pytest.fixture
def temp_topology_env():
    temp_dir = tempfile.mkdtemp()
    db_path = Path(temp_dir) / "test_topology.db"
    index_service = SQLiteIndexService(db_path=db_path)
    parser_service = CodeParserService(index_service=index_service)
    topology_service = TopologyEngineService(index_service=index_service)

    proj_dir = Path(temp_dir) / "sample_project"
    proj_dir.mkdir()

    # Cria estrutura com dois subsistemas e relacoes
    (proj_dir / "app" / "Http" / "Controllers").mkdir(parents=True)
    (proj_dir / "app" / "Services").mkdir(parents=True)
    (proj_dir / "app" / "Models").mkdir(parents=True)

    # 1. Model
    model_file = proj_dir / "app" / "Models" / "Order.php"
    model_file.write_text("<?php\nnamespace App\\Models;\nclass Order {}\n", encoding="utf-8")

    # 2. Service (usa Model)
    service_file = proj_dir / "app" / "Services" / "OrderService.php"
    service_file.write_text("<?php\nnamespace App\\Services;\nuse App\\Models\\Order;\nclass OrderService {}\n", encoding="utf-8")

    # 3. Controller (usa Service)
    ctrl_file = proj_dir / "app" / "Http" / "Controllers" / "OrderController.php"
    ctrl_file.write_text("<?php\nnamespace App\\Http\\Controllers;\nuse App\\Services\\OrderService;\nclass OrderController {}\n", encoding="utf-8")

    project_id = "sample_proj"
    parser_service.scan_and_index_project(proj_dir, project_id=project_id)

    yield {
        "index_service": index_service,
        "topology_service": topology_service,
        "project_id": project_id,
        "proj_dir": proj_dir
    }

    shutil.rmtree(temp_dir, ignore_errors=True)

class TestTopologyEngine:
    def test_01_macro_topology_aggregation(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]

        macro = topo_svc.get_macro_topology(proj_id)
        nodes = macro["nodes"]
        edges = macro["edges"]

        node_ids = {n["id"] for n in nodes}
        # Invariante 1: Agregação deve conter os três componentes reais criados
        assert "comp:app/Http/Controllers" in node_ids
        assert "comp:app/Services" in node_ids
        assert "comp:app/Models" in node_ids

        # Verifica arestas macro agregadas
        edge_pairs = {(e["source"], e["target"]) for e in edges}
        assert ("comp:app/Http/Controllers", "comp:app/Services") in edge_pairs
        assert ("comp:app/Services", "comp:app/Models") in edge_pairs

    def test_02_edge_lifting_and_bridge_preservation(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]

        macro = topo_svc.get_macro_topology(proj_id)
        visible_node_ids = [n["id"] for n in macro["nodes"]]

        # Expande comp:app/Services enquanto Controllers e Models permanecem visíveis
        exp = topo_svc.expand_node(proj_id, "comp:app/Services", visible_node_ids)

        new_nodes = exp["new_nodes"]
        new_edges = exp["new_edges"]
        edges_to_remove = exp["edges_to_remove"]

        # Novo nó deve ser o arquivo OrderService.php
        new_node_ids = {n["id"] for n in new_nodes}
        assert "file:app/Services/OrderService.php" in new_node_ids

        # Invariante 2: Edge Lifting - Deve haver aresta ponte chegando de comp:app/Http/Controllers
        incoming_bridges = [
            e for e in new_edges
            if e["source"] == "comp:app/Http/Controllers" and e["target"] == "file:app/Services/OrderService.php"
        ]
        assert len(incoming_bridges) == 1
        assert incoming_bridges[0]["is_bridge"] is True

        # Deve haver aresta ponte saindo para comp:app/Models
        outgoing_bridges = [
            e for e in new_edges
            if e["source"] == "file:app/Services/OrderService.php" and e["target"] == "comp:app/Models"
        ]
        assert len(outgoing_bridges) == 1
        assert outgoing_bridges[0]["is_bridge"] is True

        # As arestas macro correspondentes devem ser sinalizadas para remoção temporária
        assert "macro:comp:app/Http/Controllers->comp:app/Services" in edges_to_remove
        assert "macro:comp:app/Services->comp:app/Models" in edges_to_remove

    def test_03_collapse_reversibility(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]

        macro = topo_svc.get_macro_topology(proj_id)
        initial_edges = {e["id"] for e in macro["edges"]}
        visible_node_ids = [n["id"] for n in macro["nodes"]]

        # Expande
        exp = topo_svc.expand_node(proj_id, "comp:app/Services", visible_node_ids)

        # Recolhe
        col = topo_svc.collapse_node(proj_id, "comp:app/Services", visible_node_ids)
        restored_edge_ids = {e["id"] for e in col["edges_to_restore"]}

        # Invariante 3: Todas as arestas macro removidas na expansão devem ser restauradas no recolhimento
        for r_edge in exp["edges_to_remove"]:
            assert r_edge in restored_edge_ids

    def test_04_directed_impact_blast_radius(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]

        # Análise de impacto a partir de OrderService.php
        impact = topo_svc.get_neighborhood_impact(
            project_id=proj_id,
            root_id="file:app/Services/OrderService.php",
            direction="both",
            depth=1
        )

        impact_node_ids = {n["id"] for n in impact["nodes"]}
        # Invariante 4: Quem consome (Controller) e o que ele consome (Model) devem estar presentes
        assert "file:app/Services/OrderService.php" in impact_node_ids
        assert "file:app/Http/Controllers/OrderController.php" in impact_node_ids
        assert "file:app/Models/Order.php" in impact_node_ids

    def test_05_progressive_subcomponent_expansion(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]
        proj_dir = temp_topology_env["proj_dir"]
        parser_svc = CodeParserService(index_service=temp_topology_env["index_service"])

        # Cria estrutura aninhada com arquivos diretos e subdiretórios
        views_dir = proj_dir / "resources" / "views"
        views_dir.mkdir(parents=True)
        (views_dir / "welcome.blade.php").write_text("<h1>Welcome</h1>", encoding="utf-8")
        
        var_dir = views_dir / "varieties"
        var_dir.mkdir(parents=True)
        (var_dir / "create.blade.php").write_text("<form>create</form>", encoding="utf-8")
        (var_dir / "edit.blade.php").write_text("<form>edit</form>", encoding="utf-8")

        parser_svc.scan_and_index_project(proj_dir, project_id=proj_id)

        macro = topo_svc.get_macro_topology(proj_id)
        visible_ids = [n["id"] for n in macro["nodes"]]

        # 1. Expande comp:resources/views
        exp_views = topo_svc.expand_node(proj_id, "comp:resources/views", visible_ids)
        views_nodes = {n["id"]: n for n in exp_views["new_nodes"]}

        # Deve conter o arquivo direto
        assert "file:resources/views/welcome.blade.php" in views_nodes
        assert views_nodes["file:resources/views/welcome.blade.php"]["type"] == "file"

        # Deve conter o subcomponente intermediário para 'varieties' (e NÃO os arquivos de varieties diretamente)
        assert "comp:resources/views/varieties" in views_nodes
        assert views_nodes["comp:resources/views/varieties"]["type"] == "structural_component"
        assert "file:resources/views/varieties/create.blade.php" not in views_nodes

        # 2. Expande o subcomponente comp:resources/views/varieties
        visible_ids_2 = visible_ids + list(views_nodes.keys())
        exp_var = topo_svc.expand_node(proj_id, "comp:resources/views/varieties", visible_ids_2)
        var_nodes = {n["id"]: n for n in exp_var["new_nodes"]}

        # Agora sim os arquivos diretos de varieties devem ser gerados
        assert "file:resources/views/varieties/create.blade.php" in var_nodes
        assert "file:resources/views/varieties/edit.blade.php" in var_nodes

    def test_06_commit_subgraph_scope_drilldown(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        index_svc = temp_topology_env["index_service"]
        proj_id = temp_topology_env["project_id"]

        commit_hash = "abc123456789abcdef0123456789abcdef012345"
        with index_svc.get_connection() as conn:
            conn.execute("""
                INSERT INTO git_commits (project_id, commit_hash, author_name, author_email, committed_at, message, files_changed_count)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (proj_id, commit_hash, "Leonardo", "leo@test.com", "2026-10-14 18:00:00", "Refactor Order flow", 2))

            conn.execute("""
                INSERT INTO git_commit_files (project_id, commit_hash, relative_path, lines_added, lines_deleted)
                VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)
            """, (
                proj_id, commit_hash, "app/Http/Controllers/OrderController.php", 15, 3,
                proj_id, commit_hash, "app/Services/OrderService.php", 42, 8
            ))

        # Testa o drill-down polimórfico via get_component_scope
        res = topo_svc.get_component_scope(proj_id, f"commit:{commit_hash}", parent_scope="comp:app/Http/Controllers")

        assert res["component_id"] == f"commit:{commit_hash}"
        nodes = {n["id"]: n for n in res["nodes"]}
        edges = res["edges"]

        # 1. Nó raiz do commit
        assert f"commit:{commit_hash}" in nodes
        c_node = nodes[f"commit:{commit_hash}"]
        assert c_node["type"] == "commit"
        assert c_node["isCommit"] == 1
        assert c_node["label"] == commit_hash[:8]

        # 2. Nós dos arquivos modificados
        assert "file:app/Http/Controllers/OrderController.php" in nodes
        assert "file:app/Services/OrderService.php" in nodes

        # 3. Arestas de modifica com labels de churn
        mod_edges = [e for e in edges if e["type"] == "modifica"]
        assert len(mod_edges) == 2
        ctrl_mod = next(e for e in mod_edges if e["target"] == "file:app/Http/Controllers/OrderController.php")
        assert ctrl_mod["label"] == "+15/-3"
        svc_mod = next(e for e in mod_edges if e["target"] == "file:app/Services/OrderService.php")
        assert svc_mod["label"] == "+42/-8"

        # 4. Relação interna AST preservada entre os arquivos alterados no commit
        ast_edges = [e for e in edges if e["type"] != "modifica"]
        assert len(ast_edges) >= 1
        assert any(e["source"] == "file:app/Http/Controllers/OrderController.php" and e["target"] == "file:app/Services/OrderService.php" for e in ast_edges)

        # 5. Breadcrumbs com trilha completa e ícone de commit
        bc = res["breadcrumbs"]
        assert bc[0]["id"] == "macro"
        assert any(b["id"] == "comp:app/Http/Controllers" for b in bc)
        assert bc[-1]["id"] == f"commit:{commit_hash}"
        assert f"Commit {commit_hash[:8]}" in bc[-1]["label"]

    def test_07_semantic_regions_and_cross_region_bridges(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]

        # 1. Teste de classificação determinística de regiões
        assert topo_svc.classify_region("resources/views/order.blade.php")["region"] == "frontend"
        assert topo_svc.classify_region("routes/web.php")["region"] == "frontend"
        assert topo_svc.classify_region("app/View/Components/AppLayout.php")["region"] == "frontend"
        assert topo_svc.classify_region("app/Livewire/OrderCounter.php")["region"] == "frontend"
        assert topo_svc.classify_region("app/Http/Controllers/OrderController.php")["region"] == "backend"
        assert topo_svc.classify_region("app/Services/OrderService.php")["region"] == "backend"
        assert topo_svc.classify_region("database/migrations/2026_01_01_create_orders.php")["region"] == "database"
        assert topo_svc.classify_region("config/database.php")["region"] == "infra"
        assert topo_svc.classify_region("package.json")["region"] == "infra"

        assert topo_svc.classify_level("routes/web.php", region="frontend") == 0
        assert topo_svc.classify_level("app/View/Components/AppLayout.php", region="frontend") == 0
        assert topo_svc.classify_level("app/View/Components/Alert.php", region="frontend") == 1
        assert topo_svc.classify_level("app/Http/Controllers/OrderController.php", region="backend") == 0
        assert topo_svc.classify_level("app/Services/OrderService.php", region="backend") == 1
        assert topo_svc.classify_level("database/migrations/2026_01_01_create_orders.php", region="database") == 0

        # 2. Teste de enriquecimento na topologia macro
        macro = topo_svc.get_macro_topology(proj_id)
        nodes = macro["nodes"]
        stats = macro["stats"]

        for n in nodes:
            assert "region" in n
            assert "region_label" in n
            assert "region_color" in n
            assert "region_centroid" in n
            assert "level" in n
            assert "box_id" in n

        assert stats["regions_count"] >= 1
        assert "regions" in stats
        assert "bounding_boxes" in macro
        assert len(macro["bounding_boxes"]) >= 1
        box = macro["bounding_boxes"][0]
        assert "id" in box
        assert "label" in box
        assert "color" in box
        assert "centroid" in box
        assert "dimensions" in box
        assert "levels" in box
        assert "scale" in box

        # 3. Teste no escopo de componente e commit
        scope = topo_svc.get_component_scope(proj_id, "comp:app/Http/Controllers")
        assert "bounding_boxes" in scope
        for sn in scope["nodes"]:
            assert "region" in sn
            assert "level" in sn
            assert "box_id" in sn
            assert sn["region"] in ("backend", "frontend", "database", "infra")

    def test_08_file_micro_scope_and_atomic_code(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]

        # Drill-down no arquivo OrderController.php (Micro Escopo)
        file_scope = topo_svc.get_component_scope(proj_id, "file:app/Http/Controllers/OrderController.php")

        assert file_scope["component_id"] == "file:app/Http/Controllers/OrderController.php"
        bc = file_scope["breadcrumbs"]
        assert bc[0]["id"] == "macro"
        assert bc[-1]["id"] == "file:app/Http/Controllers/OrderController.php"
        assert bc[-1].get("is_file") is True

        nodes = file_scope["nodes"]
        assert len(nodes) >= 1

        # Deve conter símbolo atômico
        atomic_nodes = [n for n in nodes if n.get("is_atomic")]
        assert len(atomic_nodes) >= 1
        class_node = atomic_nodes[0]
        assert class_node["name"] == "OrderController"
        assert class_node["scope_level"] == "micro"
        assert "x" in class_node and "y" in class_node and "z" in class_node

        # Deve conter nós pontes externos (OrderService.php chamado)
        bridge_nodes = [n for n in nodes if n.get("is_bridge")]
        assert any(bn["id"] == "file:app/Services/OrderService.php" for bn in bridge_nodes)

        # Deve conter arestas com nível de confiança
        edges = file_scope["edges"]
        assert len(edges) >= 1
        for e in edges:
            assert "confidence_level" in e
            assert e["confidence_level"] in (1, 2, 3, 4)
            assert "confidence_label" in e

        # Deve conter Bounding Boxes com Contexto Fantasma (Ghosting)
        boxes = file_scope["bounding_boxes"]
        assert len(boxes) >= 1
        ghost_boxes = [b for b in boxes if b.get("is_ghost")]
        active_boxes = [b for b in boxes if not b.get("is_ghost")]
        assert len(active_boxes) >= 1
        assert len(ghost_boxes) >= 1  # Contexto fantasma para outras regiões cardeais

    def test_09_deterministic_layout_and_impact_confidence(self, temp_topology_env):
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]

        # 1. Macro nodes têm coordenadas determinísticas
        macro = topo_svc.get_macro_topology(proj_id)
        for n in macro["nodes"]:
            assert "x" in n and "y" in n and "z" in n
            assert "fx" in n and "fy" in n and "fz" in n

        # 2. Impacto com Níveis de Confiança
        impact = topo_svc.get_neighborhood_impact(
            project_id=proj_id,
            root_id="file:app/Http/Controllers/OrderController.php",
            direction="both",
            depth=2
        )
        assert len(impact["nodes"]) >= 2
        assert len(impact["edges"]) >= 1
        assert "bounding_boxes" in impact
        assert len(impact["bounding_boxes"]) >= 1

        for e in impact["edges"]:
            assert "confidence_level" in e
            assert e["confidence_level"] in (1, 2, 3, 4)
            assert "confidence_label" in e
            assert "evidence_text" in e

    def test_10_adaptive_strata_multi_scale(self, temp_topology_env):
        """
        Valida que cada escopo (Macro, Componente, Arquivo Micro, Commit)
        fornece os 3 estratos semânticos adaptativos contextualmente corretos.
        """
        topo_svc = temp_topology_env["topology_service"]
        proj_id = temp_topology_env["project_id"]

        # 1. Escopo Macro (Global)
        macro = topo_svc.get_macro_topology(proj_id)
        assert "levels" in macro
        m_levels = macro["levels"]
        assert len(m_levels) == 3
        assert m_levels[0]["short_label"] == "Rotas/UI"
        assert m_levels[1]["short_label"] == "Regras/Services"
        assert m_levels[2]["short_label"] == "Dados/Tabelas"
        assert macro["bounding_boxes"][0]["levels"][0]["label"] == "Andar 1: Rotas & Telas"

        # 2. Escopo Componente (Diretório)
        comp_scope = topo_svc.get_component_scope(proj_id, "comp:app/Services")
        assert "levels" in comp_scope
        c_levels = comp_scope["levels"]
        assert len(c_levels) == 3
        assert c_levels[0]["short_label"] == "Submódulos/Pacotes"
        assert c_levels[1]["short_label"] == "Serviços Centrais"
        assert c_levels[2]["short_label"] == "Contratos/Helpers"
        assert comp_scope["bounding_boxes"][0]["levels"][0]["label"] == "Andar 1: Submódulos & Pacotes"

        # 3. Escopo Micro (Arquivo de Código)
        file_scope = topo_svc.get_component_scope(proj_id, "file:app/Http/Controllers/OrderController.php")
        assert "levels" in file_scope
        f_levels = file_scope["levels"]
        assert len(f_levels) == 3
        assert f_levels[0]["short_label"] == "Classe/Contratos"
        assert f_levels[1]["short_label"] == "Métodos/Ações"
        assert f_levels[2]["short_label"] == "Variáveis/DTOs"
        assert file_scope["bounding_boxes"][0]["levels"][0]["label"] == "Andar 1: Classe & Contratos"

        # A classe OrderController deve repousar no Andar 1 (level: 0)
        atomic_nodes = [n for n in file_scope["nodes"] if n.get("is_atomic")]
        assert len(atomic_nodes) >= 1
        class_node = next((n for n in atomic_nodes if n["name"] == "OrderController"), None)
        assert class_node is not None
        assert class_node["level"] == 0

        # 4. Escopo Histórico (Commit)
        commit_levels = topo_svc.get_scope_level_definitions("commit")
        assert len(commit_levels) == 3
        assert commit_levels[0]["short_label"] == "Commit"
        assert commit_levels[1]["short_label"] == "Arquivos"
        assert commit_levels[2]["short_label"] == "Micro-Alterações"




