import shutil
import pytest
from pathlib import Path
from unittest.mock import patch, AsyncMock
from app.services.sqlite_index_service import sqlite_index_service
from app.services.iterative_cognitive_service import iterative_cognitive_service

@pytest.fixture
def mock_project(tmp_path: Path):
    proj_dir = tmp_path / "mock_cognitive_proj"
    proj_dir.mkdir(parents=True, exist_ok=True)
    proj_id = "test_iterative_cog_proj"

    # Prepara arquivos mock no SQLite
    with sqlite_index_service.get_connection() as conn:
        conn.execute("DELETE FROM cognitive_cycles WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM cognitive_regions_knowledge WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM files WHERE project_id = ?;", (proj_id,))

        # Insere arquivos
        conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Http/Controllers/AuthController.php', 'h1', 'php', 'code', 150, 'backend');
        """, (proj_id, str(proj_dir)))
        f_ctrl_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Services/AuthService.php', 'h2', 'php', 'code', 200, 'backend');
        """, (proj_id, str(proj_dir)))
        f_srv_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Models/User.php', 'h3', 'php', 'code', 120, 'database');
        """, (proj_id, str(proj_dir)))
        f_user_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        # Símbolos
        conn.execute("INSERT INTO symbols (file_id, name, symbol_type, signature) VALUES (?, 'AuthController', 'class', 'class AuthController');", (f_ctrl_id,))
        conn.execute("INSERT INTO symbols (file_id, name, symbol_type, signature) VALUES (?, 'login', 'function', 'public function login(Request $request)');", (f_ctrl_id,))
        conn.execute("INSERT INTO symbols (file_id, name, symbol_type, signature) VALUES (?, 'AuthService', 'class', 'class AuthService');", (f_srv_id,))
        conn.execute("INSERT INTO symbols (file_id, name, symbol_type, signature) VALUES (?, 'attemptLogin', 'function', 'public function attemptLogin($user, $pwd)');", (f_srv_id,))
        conn.execute("INSERT INTO symbols (file_id, name, symbol_type, signature) VALUES (?, 'users', 'table', 'TABLE users');", (f_user_id,))

        # Relações
        conn.execute("""
            INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type, project_id)
            VALUES (?, ?, 'AuthService', 'calls', ?);
        """, (f_ctrl_id, f_srv_id, proj_id))

        conn.execute("""
            INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type, project_id)
            VALUES (?, ?, 'User', 'relates_to', ?);
        """, (f_srv_id, f_user_id, proj_id))

        conn.commit()

    return proj_dir, proj_id


def test_start_cycle_and_questions(mock_project):
    proj_dir, proj_id = mock_project
    region_id = "comp:app/Http/Controllers"

    cycle = iterative_cognitive_service.start_cycle(
        project_id=proj_id,
        region_id=region_id,
        region_name="Controllers de Entrada",
        objective="Compreender o fluxo de requisições e controllers",
        max_rounds=3
    )

    assert cycle["id"].startswith("cycle_")
    assert cycle["status"] == "in_progress"
    assert cycle["current_round"] == 0
    assert cycle["max_rounds"] == 3

    # Verifica se pergunta inicial foi gerada
    questions = sqlite_index_service.get_cycle_questions(cycle["id"])
    assert len(questions) == 1
    assert questions[0]["status"] == "pending"


def test_gather_region_evidences(mock_project):
    proj_dir, proj_id = mock_project
    region_id = "comp:app/Http/Controllers"

    evidences = iterative_cognitive_service.gather_region_evidences(proj_id, region_id)
    assert evidences["files_count"] == 1
    assert any(s["name"] == "AuthController" for s in evidences["symbols"])
    assert any(r["target_name"] == "AuthService" for r in evidences["relations"])


@pytest.mark.anyio
async def test_iterative_cycle_step_execution(mock_project):
    proj_dir, proj_id = mock_project
    region_id = "backend"

    cycle = iterative_cognitive_service.start_cycle(
        project_id=proj_id,
        region_id=region_id,
        region_name="Backend Core",
        objective="Compreender a camada de backend e serviços",
        max_rounds=2
    )

    # Executa a Rodada 1
    step_1 = await iterative_cognitive_service.execute_step(cycle["id"], proj_dir)
    assert "round" in step_1
    assert step_1["round"]["round_number"] == 1
    assert "understanding" in step_1["round"]
    assert len(step_1["round"]["understanding"]["facts"]) > 0

    # Verifica se a decisão foi tomada de forma explícita
    assert step_1["round"]["decision"] in ["continue", "consolidate", "stop_limit", "stop_blocked"]

    # Se a decisão foi continuar, executa a Rodada 2 até o limite
    if not step_1.get("is_finished"):
        step_2 = await iterative_cognitive_service.execute_step(cycle["id"], proj_dir)
        assert step_2["round"]["round_number"] == 2
        # Como max_rounds = 2, a rodada 2 DEVE finalizar por limite ou consolidação
        assert step_2.get("is_finished") is True


@pytest.mark.anyio
async def test_run_to_completion_and_markdown_consolidation(mock_project):
    proj_dir, proj_id = mock_project
    region_id = "comp:app/Services"

    cycle = iterative_cognitive_service.start_cycle(
        project_id=proj_id,
        region_id=region_id,
        region_name="Serviços de Negócio",
        objective="Investigar regras de autenticação e comunicação com modelos",
        max_rounds=2
    )

    result = await iterative_cognitive_service.run_to_completion(cycle["id"], proj_dir)
    assert result["rounds_executed"] >= 1
    assert result["cycle"]["status"] in ["completed", "budget_exhausted", "blocked"]

    # Verifica documento Markdown gerado em .dna-graph/regions/
    dna_dir = proj_dir / ".dna-graph" / "regions"
    assert dna_dir.exists()
    
    doc_file = next(dna_dir.glob("*.md"), None)
    assert doc_file is not None
    content = doc_file.read_text(encoding="utf-8")
    assert "Conhecimento Consolidado:" in content
    assert "[Fato observável]" in content
    assert "Histórico de Auditoria das Rodadas" in content

    # Verifica registro de conhecimento consolidado no SQLite
    knowledge = sqlite_index_service.get_region_knowledge(proj_id, region_id)
    assert knowledge is not None
    assert knowledge["region_id"] == region_id
    assert len(knowledge["facts"]) > 0


def test_cognitive_endpoints_api(mock_project):
    from fastapi.testclient import TestClient
    from app.main import app
    from app.core.config import settings

    proj_dir, proj_id = mock_project
    prev_path = settings.get_target_project_path()
    try:
        settings.set_target_project_path(str(proj_dir), persist=False)
        client = TestClient(app)

        # 1. Iniciar ciclo via REST API
        res_start = client.post(f"/databases/{proj_id}/cognitive/cycle/start", json={
            "region_id": "comp:app/Http/Controllers",
            "region_name": "Auth Controllers",
            "objective": "Compreender controllers via API REST",
            "max_rounds": 2
        })
        assert res_start.status_code == 200
        cycle_data = res_start.json()
        assert "id" in cycle_data
        cycle_id = cycle_data["id"]

        # 2. Executar uma rodada via REST API
        res_step = client.post(f"/databases/{proj_id}/cognitive/cycle/{cycle_id}/step")
        assert res_step.status_code == 200
        step_data = res_step.json()
        assert "round" in step_data
        assert step_data["round"]["round_number"] == 1

        # 3. Obter detalhes do ciclo via REST API
        res_detail = client.get(f"/databases/{proj_id}/cognitive/cycle/{cycle_id}")
        assert res_detail.status_code == 200
        detail_data = res_detail.json()
        assert detail_data["cycle"]["id"] == cycle_id
        assert len(detail_data["rounds"]) >= 1

        # 4. Listar regiões cognitivas do projeto
        res_regions = client.get(f"/databases/{proj_id}/cognitive/regions")
        assert res_regions.status_code == 200
        assert isinstance(res_regions.json(), list)
    finally:
        try:
            settings.set_target_project_path(str(prev_path), persist=True)
        except Exception:
            pass

