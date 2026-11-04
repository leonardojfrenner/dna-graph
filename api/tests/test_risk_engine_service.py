import pytest
from pathlib import Path
from app.services.sqlite_index_service import sqlite_index_service
from app.services.risk_engine_service import risk_engine_service

@pytest.fixture
def mock_risk_project(tmp_path: Path):
    proj_dir = tmp_path / "mock_risk_proj"
    proj_dir.mkdir(parents=True, exist_ok=True)
    proj_id = "test_risk_engine_proj"

    # Cria pasta .dna-graph/regions/ com arquivos markdown mock
    regions_dir = proj_dir / ".dna-graph" / "regions"
    regions_dir.mkdir(parents=True, exist_ok=True)

    services_md = """---
type: region
status: active
---
# Conhecimento Consolidado: app/Services
## 📌 Fatos Observados
- [Fato observável] AuthService gerencia autenticação e tokens sem rollback de transação.
- [Fato observável] Chamada síncrona para serviço externo de API sem timeout explícito em PaymentService.
## 💡 Regras Deduzidas
- [Inferência IA] O sistema realiza escrita em banco sem DB::beginTransaction em operações multi-tabela.
## ❓ Desconhecido & Lacunas Identificadas
- [Desconhecido] Como PaymentService trata timeout de rede?
- [Desconhecido] Qual a política de retry em falhas de API externa?
- [Desconhecido] Nenhuma garantia transacional encontrada.
## 🔗 Entidades Relacionadas
- [[app/Services/AuthService.php|AuthService]]
- [[app/Services/PaymentService.php|PaymentService]]
"""
    (regions_dir / "appservices.md").write_text(services_md, encoding="utf-8")

    http_md = """---
type: cognitive_region
region: app/Http
---
# Conhecimento Consolidado: app/Http
## 📌 Fatos Observados
- [Fato observável] OrderController delega processamento para PaymentService.
## ❓ Desconhecido & Lacunas Identificadas
- [Desconhecido] Como OrderController trata validação e erros síncronos?
- [Desconhecido] Falta de idempotência nas rotas de checkout.
## 🔗 Entidades Relacionadas
- [[app/Http/Controllers/OrderController.php|OrderController]]
"""
    (regions_dir / "apphttp.md").write_text(http_md, encoding="utf-8")

    # Prepara arquivos mock no SQLite
    with sqlite_index_service.get_connection() as conn:
        conn.execute("DELETE FROM files WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM relations WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM git_file_churn WHERE project_id = ?;", (proj_id,))

        # Insere arquivos
        conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Http/Controllers/OrderController.php', 'h1', 'php', 'code', 200, 'backend');
        """, (proj_id, str(proj_dir)))
        f_ctrl = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Services/PaymentService.php', 'h2', 'php', 'code', 350, 'backend');
        """, (proj_id, str(proj_dir)))
        f_srv = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Models/Order.php', 'h3', 'php', 'code', 150, 'database');
        """, (proj_id, str(proj_dir)))
        f_model = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        # Relações: OrderController -> PaymentService -> Order
        conn.execute("""
            INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type, project_id)
            VALUES (?, ?, 'PaymentService', 'calls', ?);
        """, (f_ctrl, f_srv, proj_id))

        conn.execute("""
            INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type, project_id)
            VALUES (?, ?, 'Order', 'relates_to', ?);
        """, (f_srv, f_model, proj_id))

        # Git Churn em OrderController e PaymentService
        conn.execute("""
            INSERT INTO git_file_churn (project_id, relative_path, commit_count, lines_added, lines_deleted, risk_score, risk_level)
            VALUES (?, 'app/Services/PaymentService.php', 12, 320, 150, 82.5, 'critical');
        """, (proj_id,))
        conn.execute("""
            INSERT INTO git_file_churn (project_id, relative_path, commit_count, lines_added, lines_deleted, risk_score, risk_level)
            VALUES (?, 'app/Http/Controllers/OrderController.php', 8, 180, 80, 75.0, 'high');
        """, (proj_id,))

        conn.commit()

    return proj_dir, proj_id

def test_risk_field_calculation(mock_risk_project):
    proj_dir, proj_id = mock_risk_project

    result = risk_engine_service.compute_risk_field(
        project_id=proj_id,
        project_path=proj_dir,
        lens="all"
    )

    assert result["project_id"] == proj_id
    # Possui os 3 nós de arquivos e também os componentes estruturais agregados
    assert len(result["nodes"]) >= 3
    assert any(k.startswith("comp:") for k in result["nodes"].keys())

    payment_node = result["nodes"].get("file:app/Services/PaymentService.php")
    assert payment_node is not None
    # Como PaymentService tem churn crítico e 3 lacunas abertas com anti-patterns, seu risco deve ser alto/crítico
    assert payment_node["total_risk"] >= 45.0
    assert payment_node["unknown_count"] >= 3
    assert payment_node["risk_level"] in ["high", "critical"]

    # Verifica se OrderController tem risco relevante
    ctrl_node = result["nodes"].get("file:app/Http/Controllers/OrderController.php")
    assert ctrl_node is not None
    assert ctrl_node["total_risk"] >= 25.0

    # Verifica arestas de tensão:
    # Aresta OrderController <-> PaymentService é quente (ambos os extremos quentes)
    # Aresta PaymentService <-> Order NÃO é quente (Order é frio)
    assert len(result["edges"]) >= 2
    hot_edges = [e for e in result["edges"] if e["is_hot"]]
    cold_edges = [e for e in result["edges"] if not e["is_hot"]]
    assert len(hot_edges) >= 1
    assert len(cold_edges) >= 1

def test_risk_lenses(mock_risk_project):
    proj_dir, proj_id = mock_risk_project

    # Lente de Resiliência
    res_field = risk_engine_service.compute_risk_field(proj_id, proj_dir, lens="resilience")
    payment_res = res_field["nodes"].get("file:app/Services/PaymentService.php")
    assert payment_res is not None
    assert payment_res["cognitive_risk"] > 0

    # Lente de Opacidade
    opacity_field = risk_engine_service.compute_risk_field(proj_id, proj_dir, lens="opacity")
    payment_opacity = opacity_field["nodes"].get("file:app/Services/PaymentService.php")
    assert payment_opacity is not None
    assert payment_opacity["unknown_risk"] > 0
