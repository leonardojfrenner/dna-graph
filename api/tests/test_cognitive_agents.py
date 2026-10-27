import shutil
import asyncio
from unittest.mock import patch, AsyncMock
from pathlib import Path
from app.services.sqlite_index_service import SQLiteIndexService, sqlite_index_service
from app.services.llm_service import LLMService
from app.services.overview_agent import overview_agent
from app.services.domains_agent import domains_agent
from app.services.architecture_agent import architecture_agent
from app.services.components_agent import components_agent
from app.services.cognitive_orchestrator_service import cognitive_orchestrator

def test_cognitive_suite_synthesis(tmp_path: Path):
    proj_dir = tmp_path / "mock_project"
    proj_dir.mkdir(parents=True, exist_ok=True)

    # Cria README e manifesto
    (proj_dir / "README.md").write_text("# Mock Project\nSistema de gestão de inspeções e faturamento.", encoding="utf-8")
    (proj_dir / "composer.json").write_text('{"name": "mock/project", "require": {"php": "^8.1"}}', encoding="utf-8")

    # Arquivos de código
    app_models = proj_dir / "app" / "Models"
    app_models.mkdir(parents=True, exist_ok=True)
    (app_models / "Inspection.php").write_text("class Inspection { public function save() {} }", encoding="utf-8")
    (app_models / "User.php").write_text("class User { public function auth() {} }", encoding="utf-8")

    app_services = proj_dir / "app" / "Services"
    app_services.mkdir(parents=True, exist_ok=True)
    (app_services / "BillingService.php").write_text("class BillingService { public function charge() {} }", encoding="utf-8")

    async def _run():
        proj_id = "test_cognitive_proj"

        # Prepara mock index no sqlite
        with sqlite_index_service.get_connection() as conn:
            conn.execute("DELETE FROM cognitive_memory WHERE project_id = ?", (proj_id,))
            conn.execute("DELETE FROM files WHERE project_id = ?", (proj_id,))
            
            # Insere arquivos
            conn.execute("""
                INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
                VALUES (?, ?, 'app/Models/Inspection.php', 'h1', 'php', 'code', 100, 'backend')
            """, (proj_id, str(proj_dir)))
            f_insp_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            conn.execute("""
                INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
                VALUES (?, ?, 'app/Models/User.php', 'h2', 'php', 'code', 100, 'backend')
            """, (proj_id, str(proj_dir)))
            f_user_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            conn.execute("""
                INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, region)
                VALUES (?, ?, 'app/Services/BillingService.php', 'h3', 'php', 'code', 100, 'backend')
            """, (proj_id, str(proj_dir)))
            f_bill_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

            # Insere símbolos (classes e tabelas)
            conn.execute("INSERT INTO symbols (file_id, name, symbol_type) VALUES (?, 'Inspection', 'class')", (f_insp_id,))
            conn.execute("INSERT INTO symbols (file_id, name, symbol_type) VALUES (?, 'inspections', 'table')", (f_insp_id,))
            conn.execute("INSERT INTO symbols (file_id, name, symbol_type) VALUES (?, 'User', 'class')", (f_user_id,))
            conn.execute("INSERT INTO symbols (file_id, name, symbol_type) VALUES (?, 'users', 'table')", (f_user_id,))
            conn.execute("INSERT INTO symbols (file_id, name, symbol_type) VALUES (?, 'BillingService', 'class')", (f_bill_id,))

            # Insere relações
            conn.execute("""
                INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type, project_id, is_external)
                VALUES (?, ?, 'User', 'relates_to', ?, 0)
            """, (f_insp_id, f_user_id, proj_id))
            conn.execute("""
                INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type, project_id, is_external)
                VALUES (?, NULL, 'Stripe\\Client', 'import', ?, 1)
            """, (f_bill_id, proj_id))

            conn.commit()

        # Insere churn e hotspots via helper do serviço
        sqlite_index_service.save_git_analysis(
            project_id=proj_id,
            commits=[],
            file_churns=[
                {
                    "relative_path": "app/Models/Inspection.php",
                    "commit_count": 12,
                    "lines_added": 150,
                    "lines_deleted": 45,
                    "risk_score": 0.95,
                    "risk_level": "critical",
                    "last_commit_hash": "c1",
                    "last_committed_at": "2026-10-20 12:00:00",
                    "last_author": "Dev"
                }
            ],
            co_commits=[
                {
                    "file_a": "app/Models/Inspection.php",
                    "file_b": "app/Services/BillingService.php",
                    "co_commit_count": 5
                }
            ]
        )

        with patch.object(LLMService, "generate_text", new_callable=AsyncMock, return_value=None):
            # 1. Executa OverviewAgent
            res_ov = await overview_agent.generate_overview(proj_dir, proj_id)
            assert res_ov["layer"] == "overview"
            assert (proj_dir / ".dna-graph" / "overview.md").exists()
            assert "[[domains" in res_ov["content"] or "[[architecture" in res_ov["content"]
            assert "[Fato observável]" in res_ov["content"]

            # 2. Executa DomainsAgent
            res_dom = await domains_agent.generate_domains(proj_dir, proj_id)
            assert res_dom["layer"] == "domains"
            assert (proj_dir / ".dna-graph" / "domains.md").exists()
            assert "[[app/Models/Inspection.php" in res_dom["content"] or "Inspection" in res_dom["content"]
            assert "Bounded Contexts" in res_dom["content"]

            # 3. Executa ArchitectureAgent
            res_arc = await architecture_agent.generate_architecture(proj_dir, proj_id)
            assert res_arc["layer"] == "architecture"
            assert (proj_dir / ".dna-graph" / "architecture.md").exists()
            assert "Stripe\\Client" in res_arc["content"] or "backend" in res_arc["content"].lower()

            # 4. Executa ComponentsAgent
            res_cmp = await components_agent.generate_components(proj_dir, proj_id)
            assert res_cmp["layer"] == "components"
            assert (proj_dir / ".dna-graph" / "components.md").exists()
            assert "CRITICAL" in res_cmp["content"] or "Inspection.php" in res_cmp["content"]
            assert "Co-Commits" in res_cmp["content"]

            # 5. Testa o CognitiveOrchestrator
            status = cognitive_orchestrator.get_memory_status(proj_dir, proj_id)
            assert len(status) == 4
            for item in status:
                assert item["exists"] is True
                assert item["lines_count"] > 0
                assert item["content_hash"] is not None

            # 6. Testa leitura de camada e frontmatter
            layer_data = cognitive_orchestrator.get_layer_content(proj_dir, "domains", proj_id)
            assert layer_data is not None
            assert layer_data["layer"] == "domains"
            assert "frontmatter" in layer_data
            assert "body" in layer_data
            assert len(layer_data["wiki_links"]) >= 1

        # Limpeza
        with sqlite_index_service.get_connection() as conn:
            conn.execute("DELETE FROM cognitive_memory WHERE project_id = ?", (proj_id,))
            conn.execute("DELETE FROM files WHERE project_id = ?", (proj_id,))
            conn.commit()

    asyncio.run(_run())
