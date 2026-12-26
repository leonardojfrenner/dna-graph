from app.services.cognitive_dialogue_service import CognitiveDialogueService, cognitive_dialogue_service


def test_classify_artifact_layer_agnostic():
    assert CognitiveDialogueService._classify_artifact_layer("database/migrations/2026_01_01_create_users.php") == "migration_schema"
    assert CognitiveDialogueService._classify_artifact_layer("alembic/versions/001_init.py") == "migration_schema"
    assert CognitiveDialogueService._classify_artifact_layer("prisma/migrations/20260101_init/migration.sql") == "migration_schema"
    assert CognitiveDialogueService._classify_artifact_layer("database/seeders/UserSeeder.php") == "migration_schema"
    assert CognitiveDialogueService._classify_artifact_layer("tests/Feature/OrderTest.php") == "test_suite"
    assert CognitiveDialogueService._classify_artifact_layer("src/__tests__/App.test.jsx") == "test_suite"
    assert CognitiveDialogueService._classify_artifact_layer("app/Http/Controllers/ServiceController.php") == "runtime"
    assert CognitiveDialogueService._classify_artifact_layer("api/app/services/topology_engine_service.py") == "runtime"


def test_is_migration_schema_symbol():
    assert CognitiveDialogueService._is_migration_schema_symbol("Schema") is True
    assert CognitiveDialogueService._is_migration_schema_symbol("Blueprint") is True
    assert CognitiveDialogueService._is_migration_schema_symbol("Illuminate\\Support\\Facades\\Schema") is True
    assert CognitiveDialogueService._is_migration_schema_symbol("alembic.op") is True
    assert CognitiveDialogueService._is_migration_schema_symbol("LlmProviderInterface") is False
    assert CognitiveDialogueService._is_migration_schema_symbol("ServiceStepController") is False


def test_build_global_git_telemetry_block_formats_real_data(monkeypatch):
    from app.services import cognitive_dialogue_service as mod

    monkeypatch.setattr(
        mod.sqlite_index_service,
        "get_all_hotspots",
        lambda proj_id, limit=10: [
            {
                "relative_path": "app/Http/Controllers/ServiceStepController.php",
                "commit_count": 31,
                "lines_added": 640,
                "lines_deleted": 210,
                "fix_ratio": 0.42,
                "trend": "aquecendo",
            },
            {
                "relative_path": "database/migrations/2026_01_create_steps.php",
                "commit_count": 12,
                "lines_added": 180,
                "lines_deleted": 10,
                "fix_ratio": 0.1,
                "trend": "estável",
            },
        ],
    )
    monkeypatch.setattr(
        mod.sqlite_index_service,
        "get_temporal_coupling",
        lambda proj_id, limit=8: [
            {
                "file_a": "app/Http/Controllers/ServiceStepController.php",
                "file_b": "public/js/step-renderers.js",
                "co_commit_count": 14,
                "strength": 0.78,
                "has_structural_edge": False,
            }
        ],
    )
    monkeypatch.setattr(
        mod.sqlite_index_service,
        "get_project_commits",
        lambda proj_id, limit=10: [
            {
                "committed_at": "2026-12-20T15:00:00",
                "author_name": "Dev",
                "message": "fix: ajusta validacao de upload",
                "files_changed_count": 3,
                "is_fix": True,
            }
        ],
    )

    block = cognitive_dialogue_service._build_global_git_telemetry_block("demo_proj")
    assert "TOP HOTSPOTS REAIS" in block
    assert "ServiceStepController.php" in block
    assert "31 commits" in block
    assert "[MIGRATION/SCHEMA]" in block
    assert "TOP CO-COMMITS" in block
    assert "step-renderers.js" in block
    assert "14 co-commits" in block
    assert "COMMITS MAIS RECENTES" in block
    assert "[FIX]" in block
