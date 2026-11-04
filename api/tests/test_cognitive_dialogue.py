import pytest
from pathlib import Path
from fastapi.testclient import TestClient
from app.services.sqlite_index_service import sqlite_index_service
from app.services.cognitive_dialogue_service import cognitive_dialogue_service
from app.main import app
from app.core.config import settings

@pytest.fixture
def mock_dialogue_project(tmp_path: Path):
    proj_dir = tmp_path / "mock_dialogue_proj"
    proj_dir.mkdir(parents=True, exist_ok=True)
    proj_id = "test_dialogue_proj"

    # Cria arquivo real no disco
    svc_file = proj_dir / "app" / "Services" / "DamageDetectionService.php"
    svc_file.parent.mkdir(parents=True, exist_ok=True)
    svc_file.write_text("""<?php
namespace App\\Services;
use DB;

class DamageDetectionService {
    public function analyzeDamages($data) {
        return DB::transaction(function () use ($data) {
            return ['status' => 'success', 'data' => $data];
        });
    }
}
""", encoding="utf-8")

    # Cria documento de região .dna-graph/regions/appservices.md com lacunas
    regions_dir = proj_dir / ".dna-graph" / "regions"
    regions_dir.mkdir(parents=True, exist_ok=True)
    reg_md = regions_dir / "appservices.md"
    reg_md.write_text("""---
type: region
status: active
project: "[[../overview|test_dialogue_proj]]"
region_id: "comp:app/Services"
region_name: "app/Services"
---

# Conhecimento Consolidado: app/Services

## 📌 Fatos Observados
- [Fato observável] Injeta FruitDetectionService via construtor

## 💡 Regras Deduzidas
- [Inferência IA] Executa processamento de imagens síncrono

## 🔗 Entidades Relacionadas
- [[app/Services/DamageDetectionService.php]]

## ❓ Desconhecido & Lacunas Identificadas
- [Desconhecido] Falta de tratamento de timeout em caso de queda da API Python
- [Desconhecido] Não foi confirmado se usa transação de banco de dados DB::transaction

## 🧭 Próximos Passos
- Investigar fallback
""", encoding="utf-8")

    # Popula SQLite
    with sqlite_index_service.get_connection() as conn:
        conn.execute("DELETE FROM files WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM symbols WHERE file_id IN (SELECT id FROM files WHERE project_id = ?);", (proj_id,))
        conn.execute("DELETE FROM relations WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM git_file_churn WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM cognitive_regions_knowledge WHERE project_id = ?;", (proj_id,))

        cur = conn.execute("""
            INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
            VALUES (?, ?, 'app/Services/DamageDetectionService.php', 'h1', 'php', 'code', 400, 'backend');
        """, (proj_id, str(proj_dir)))
        f_id = cur.lastrowid

        conn.execute("""
            INSERT INTO symbols (file_id, name, symbol_type, signature, line_start, line_end)
            VALUES (?, 'DamageDetectionService', 'class', 'class DamageDetectionService', 5, 12);
        """, (f_id,))

        conn.execute("""
            INSERT INTO git_file_churn (project_id, relative_path, commit_count, lines_added, lines_deleted, risk_level, risk_score)
            VALUES (?, 'app/Services/DamageDetectionService.php', 12, 350, 80, 'high', 85.0);
        """, (proj_id,))

        conn.commit()

    # Registra no SQLite a memória da região
    sqlite_index_service.save_or_update_region_knowledge(
        project_id=proj_id,
        region_id="comp:app/Services",
        region_name="app/Services",
        summary="Serviços centrais de IA",
        consolidated_markdown=reg_md.read_text(encoding="utf-8"),
        facts=["Injeta FruitDetectionService via construtor"],
        inferences=["Executa processamento de imagens síncrono"],
        unknown=[
            "Falta de tratamento de timeout em caso de queda da API Python",
            "Não foi confirmado se usa transação de banco de dados DB::transaction"
        ],
        open_questions=["Investigar fallback"],
        last_cycle_id="cycle_test",
        rounds_count=1,
        maturity_level="partial"
    )

    return proj_dir, proj_id

def test_resolve_gap_updates_markdown_and_reduces_heat(mock_dialogue_project):
    proj_dir, proj_id = mock_dialogue_project

    # 1. Resolver a lacuna de timeout com resposta do Arquiteto
    res = cognitive_dialogue_service.resolve_gap(
        project_id=proj_id,
        project_path=proj_dir,
        region_id="comp:app/Services",
        gap_text="Falta de tratamento de timeout em caso de queda da API Python",
        resolution_text="O Nginx possui timeout de 60s configurado e o controller retorna fallback automático 202 com polling.",
        resolution_type="architect_input",
        node_id="file:app/Services/DamageDetectionService.php"
    )

    assert res["status"] == "resolved"
    assert res["remaining_gaps_count"] == 1
    assert "dissipou" in res["message"] or "sanada" in res["message"]

    # 2. Verifica se a nota em disco foi atualizada
    md_content = (proj_dir / ".dna-graph" / "regions" / "appservices.md").read_text(encoding="utf-8")
    assert "[Documentado: Input do Arquiteto]" in md_content
    assert "timeout de 60s" in md_content
    # A lacuna de timeout foi removida da lista de desconhecidos
    assert "- [Desconhecido] Falta de tratamento de timeout" not in md_content
    # A outra lacuna ainda persiste
    assert "- [Desconhecido] Não foi confirmado se usa transação" in md_content

    # 3. Verifica se o SQLite foi atualizado
    know = sqlite_index_service.get_region_knowledge(proj_id, "comp:app/Services")
    assert know is not None
    assert len(know["unknown"]) == 1
    assert any("timeout de 60s" in f for f in know["facts"])

def test_chat_with_node_deterministic_fallback(mock_dialogue_project):
    proj_dir, proj_id = mock_dialogue_project

    import asyncio
    res = asyncio.run(cognitive_dialogue_service.chat_with_node(
        project_id=proj_id,
        project_path=proj_dir,
        node_id="file:app/Services/DamageDetectionService.php",
        message="Por que sua temperatura está alta?",
        lens="resilience"
    ))

    assert "DamageDetectionService" in res["reply"]
    assert res["node_id"] == "file:app/Services/DamageDetectionService.php"
    assert isinstance(res["highlight_nodes"], list)
    assert isinstance(res["suggested_actions"], list)
    assert len(res["suggested_actions"]) > 0

def test_surgical_investigate(mock_dialogue_project):
    proj_dir, proj_id = mock_dialogue_project

    import asyncio
    res = asyncio.run(cognitive_dialogue_service.surgical_investigate(
        project_id=proj_id,
        project_path=proj_dir,
        node_id="file:app/Services/DamageDetectionService.php",
        gap_text="Não foi confirmado se usa transação de banco de dados DB::transaction",
        target_method="analyzeDamages"
    ))

    assert res["verdict"] == "fact_proven"
    assert "transação de banco de dados" in res["evidence_text"] or "linha" in res["evidence_text"]
    assert res["code_snippet"] is not None
    assert "DB::transaction" in res["code_snippet"]

def test_fastapi_dialogue_endpoints(mock_dialogue_project):
    proj_dir, proj_id = mock_dialogue_project
    settings.set_target_project_path(str(proj_dir), persist=False)

    client = TestClient(app)

    # 1. Endpoint resolve-gap
    resp = client.post(
        f"/databases/{proj_id}/cognitive/regions/comp:app/Services/resolve-gap",
        json={
            "gap_text": "Não foi confirmado se usa transação de banco de dados DB::transaction",
            "resolution_text": "Comprovado via inspeção cirúrgica: método analyzeDamages encapsulado em DB::transaction.",
            "resolution_type": "architect_input",
            "node_id": "file:app/Services/DamageDetectionService.php"
        }
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "resolved"
    assert data["remaining_gaps_count"] == 1

    # 2. Endpoint chat
    chat_resp = client.post(
        f"/databases/{proj_id}/cognitive/nodes/file:app/Services/DamageDetectionService.php/chat",
        json={
            "message": "Qual é a sua função?",
            "lens": "all"
        }
    )
    assert chat_resp.status_code == 200
    chat_data = chat_resp.json()
    assert "reply" in chat_data
    assert chat_data["node_id"] == "file:app/Services/DamageDetectionService.php"

    # 3. Endpoint surgical-investigate
    surg_resp = client.post(
        f"/databases/{proj_id}/cognitive/nodes/file:app/Services/DamageDetectionService.php/surgical-investigate",
        json={
            "gap_text": "Verificar se usa transação",
            "target_method": "analyzeDamages"
        }
    )
    assert surg_resp.status_code == 200
    surg_data = surg_resp.json()
    assert surg_data["verdict"] == "fact_proven"
