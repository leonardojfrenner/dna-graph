import pytest
from pathlib import Path
from fastapi.testclient import TestClient
from app.services.sqlite_index_service import sqlite_index_service
from app.services.iterative_cognitive_service import iterative_cognitive_service
from app.services.topology_engine_service import topology_engine_service
from app.main import app
from app.core.config import settings

@pytest.fixture
def mock_enrichment_project(tmp_path: Path):
    proj_dir = tmp_path / "mock_enrichment_proj"
    proj_dir.mkdir(parents=True, exist_ok=True)
    proj_id = "test_cognitive_enrichment_proj"

    # Prepara arquivos mock no SQLite
    with sqlite_index_service.get_connection() as conn:
        conn.execute("DELETE FROM files WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM symbols WHERE file_id IN (SELECT id FROM files WHERE project_id = ?);", (proj_id,))
        conn.execute("DELETE FROM relations WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM cognitive_relations WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM cognitive_nodes WHERE project_id = ?;", (proj_id,))

        # Insere arquivos válidos
        cur = conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Http/Controllers/InspectionController.php', 'h1', 'php', 'code', 200, 'backend');
        """, (proj_id, str(proj_dir)))
        f1_id = cur.lastrowid

        cur = conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Services/InspectionService.php', 'h2', 'php', 'code', 300, 'backend');
        """, (proj_id, str(proj_dir)))
        f2_id = cur.lastrowid

        cur = conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Models/Inspection.php', 'h3', 'php', 'code', 150, 'database');
        """, (proj_id, str(proj_dir)))
        f3_id = cur.lastrowid

        # Relação determinística comprovada por AST (Controller chama Service)
        conn.execute("""
            INSERT INTO relations (project_id, source_file_id, target_file_id, target_name, relation_type, is_external)
            VALUES (?, ?, ?, 'InspectionService', 'calls', 0);
        """, (proj_id, f1_id, f2_id))
        conn.commit()

    return proj_dir, proj_id

def test_sqlite_cognitive_relations_and_nodes_crud(mock_enrichment_project):
    _, proj_id = mock_enrichment_project

    # 1. Inserir nó conceitual
    node = sqlite_index_service.replace_cognitive_node(
        project_id=proj_id,
        node_id="concept:inspection_pipeline",
        name="Pipeline de Inspeção",
        node_category="architectural_concept",
        description="Orquestração de vistorias com fotos e laudos",
        region="backend",
        epistemic_state="inferred",
        evidence_reference="Padrão arquitetural identificado"
    )
    assert node["id"] == "concept:inspection_pipeline"
    assert node["name"] == "Pipeline de Inspeção"
    assert node["epistemic_state"] == "inferred"

    # 2. Inserir relação cognitiva inferida
    rel = sqlite_index_service.replace_cognitive_relation(
        project_id=proj_id,
        source_id="file:app/Services/InspectionService.php",
        target_id="file:app/Models/Inspection.php",
        relation_type="persists",
        epistemic_state="inferred",
        confidence_score=0.72,
        justification="Service manipula o Model de persistência",
        evidence_reference="app/Services/InspectionService.php:L45"
    )
    assert rel["relation_type"] == "persists"
    assert rel["epistemic_state"] == "inferred"

    # 3. Consulta de relações
    rels = sqlite_index_service.get_cognitive_relations(proj_id)
    assert len(rels) == 1
    assert rels[0]["relation_type"] == "persists"

    # 4. Corroboração com nova evidência técnica
    corroborated = sqlite_index_service.corroborate_cognitive_relation(
        project_id=proj_id,
        source_id="file:app/Services/InspectionService.php",
        target_id="file:app/Models/Inspection.php",
        relation_type="persists",
        evidence_reference="app/Services/InspectionService.php:L52-L60 Inspection::create()",
        confidence_score=0.95
    )
    assert corroborated is True

    rels_after = sqlite_index_service.get_cognitive_relations(proj_id)
    assert rels_after[0]["epistemic_state"] == "corroborated"
    assert rels_after[0]["confidence_score"] == 0.95

    # 5. Summary
    summary = sqlite_index_service.get_cognitive_summary(proj_id)
    assert summary["total_cognitive_relations"] == 1
    assert summary["corroborated"] == 1
    assert summary["total_cognitive_nodes"] == 1
    assert summary["concepts_count"] == 1

def test_anti_hallucination_and_validation(mock_enrichment_project):
    _, proj_id = mock_enrichment_project

    # Caso 1: Nó com arquivo fantasma (deve ser rejeitado por anti-alucinação)
    proposed_nodes = [
        {
            "name": "GhostController",
            "node_category": "code_entity",
            "file_path": "app/Http/Controllers/NonExistentController.php",
            "justification": "Arquivo inventado pela IA"
        },
        {
            "id": "concept:valid_concept",
            "name": "Conceito Válido",
            "node_category": "architectural_concept",
            "description": "Conceito estrutural válido"
        }
    ]

    # Caso 2: Relação apontando para arquivo inexistente
    proposed_rels = [
        {
            "source": "file:app/Services/InspectionService.php",
            "target": "file:app/Repositories/FakeRepo.php",
            "relation_type": "uses",
            "epistemic_state": "inferred",
            "justification": "Suposição sem repositório real"
        },
        {
            "source": "file:app/Services/InspectionService.php",
            "target": "file:app/Models/Inspection.php",
            "relation_type": "persists",
            "epistemic_state": "inferred",
            "justification": "Relação válida entre arquivos existentes"
        }
    ]

    result = iterative_cognitive_service.validate_and_persist_enrichment(
        project_id=proj_id,
        cycle_id="cycle_test_1",
        region_id="comp:app/Services",
        proposed_relations=proposed_rels,
        proposed_nodes=proposed_nodes
    )

    # Verifica que o arquivo fantasma foi rejeitado
    assert len(result["rejected_nodes"]) == 1
    assert "não existe no projeto" in result["rejected_nodes"][0]["reason"]
    assert len(result["persisted_nodes"]) == 1
    assert result["persisted_nodes"][0]["name"] == "Conceito Válido"

    # Verifica que a relação com alvo fantasma foi rejeitada
    assert len(result["rejected_relations"]) == 1
    assert "Extremidade inexistente" in result["rejected_relations"][0]["reason"]
    assert len(result["persisted_relations"]) == 1
    assert result["persisted_relations"][0]["relation_type"] == "persists"

def test_topology_engine_injects_cognitive_enrichment(mock_enrichment_project):
    _, proj_id = mock_enrichment_project

    # Cadastra nó conceitual e relação cognitiva
    sqlite_index_service.replace_cognitive_node(
        project_id=proj_id,
        node_id="concept:audit_flow",
        name="Fluxo de Auditoria",
        node_category="architectural_concept",
        description="Auditoria transversal de inspeções",
        region="backend",
        epistemic_state="corroborated"
    )

    sqlite_index_service.replace_cognitive_relation(
        project_id=proj_id,
        source_id="file:app/Services/InspectionService.php",
        target_id="file:app/Models/Inspection.php",
        relation_type="persists",
        epistemic_state="corroborated",
        confidence_score=0.92,
        justification="Persistência comprovada",
        evidence_reference="app/Services/InspectionService.php:L40"
    )

    # 1. Macro Topologia
    macro = topology_engine_service.get_macro_topology(proj_id)
    assert "stats" in macro
    stats = macro["stats"]
    assert stats["cognitive_relations_count"] >= 1
    assert stats["corroborated_relations_count"] >= 1

    # Nó conceitual deve estar presente na topologia
    concept_node = next((n for n in macro["nodes"] if n["id"] == "concept:audit_flow"), None)
    assert concept_node is not None
    assert concept_node["is_cognitive"] is True
    assert concept_node["epistemic_state"] == "corroborated"

    # 2. Escopo de Componente
    scope = topology_engine_service.get_component_scope(proj_id, "comp:app/Services")
    assert scope["stats"]["cognitive_relations_count"] >= 1

def test_cognitive_enrichment_api_endpoints(mock_enrichment_project):
    proj_dir, proj_id = mock_enrichment_project
    prev_path = settings.get_target_project_path()
    try:
        settings.set_target_project_path(str(proj_dir), persist=False)
        client = TestClient(app)

        # 1. Inserir relação para teste de endpoint
        rel = sqlite_index_service.replace_cognitive_relation(
            project_id=proj_id,
            source_id="file:app/Http/Controllers/InspectionController.php",
            target_id="file:app/Services/InspectionService.php",
            relation_type="dispatches",
            epistemic_state="inferred",
            confidence_score=0.70,
            justification="Controller despacha tarefas para o Service"
        )
        rel_id = rel["id"]

        # 2. GET /databases/{id}/cognitive/enrichment
        res_get = client.get(f"/databases/{proj_id}/cognitive/enrichment")
        assert res_get.status_code == 200
        data = res_get.json()
        assert data["project_id"] == proj_id
        assert len(data["relations"]) >= 1
        assert data["summary"]["total_cognitive_relations"] >= 1

        # 3. PUT /databases/{id}/cognitive/relations/{rel_id}/status (promover para corroborated)
        res_put = client.put(f"/databases/{proj_id}/cognitive/relations/{rel_id}/status", json={
            "status": "corroborated",
            "evidence_reference": "InspectionController.php:L80"
        })
        assert res_put.status_code == 200
        put_data = res_put.json()
        assert put_data["new_state"] == "corroborated"

        # 4. Verifica persistência da corroboração
        rels = sqlite_index_service.get_cognitive_relations(proj_id)
        assert rels[0]["epistemic_state"] == "corroborated"
        assert rels[0]["evidence_reference"] == "InspectionController.php:L80"

        # 5. Invalidação
        res_inv = client.put(f"/databases/{proj_id}/cognitive/relations/{rel_id}/status", json={
            "status": "invalidated",
            "reason": "Refatoração removeu essa dependência"
        })
        assert res_inv.status_code == 200
        summary_after = sqlite_index_service.get_cognitive_summary(proj_id)
        assert summary_after["invalidated"] == 1
    finally:
        settings.set_target_project_path(str(prev_path), persist=False)
