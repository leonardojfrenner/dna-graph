import pytest
from pathlib import Path
from app.services.framework_profile_service import framework_profile_service
from app.services.code_parser_service import code_parser_service
from app.services.sqlite_index_service import sqlite_index_service
from app.services.domains_agent import domains_agent

def test_01_framework_profiles_and_capabilities_catalog(tmp_path: Path):
    # 1. Perfis carregados
    profiles = framework_profile_service.profiles
    assert "laravel" in profiles
    assert "fastapi" in profiles
    assert "express" in profiles

    # 2. Catálogo de capacidades
    assert framework_profile_service.match_capability("openai/client") == "ia_generative"
    assert framework_profile_service.match_capability("google/generative-ai") == "ia_generative"
    assert framework_profile_service.match_capability("gemini") == "ia_generative"
    assert framework_profile_service.match_capability("openai/whisper") == "audio_speech"
    assert framework_profile_service.match_capability("barryvdh/laravel-dompdf") == "document_generation"
    assert framework_profile_service.match_capability("stripe/stripe-php") == "payment_billing"

    # 3. Auto-detecção por manifesto
    proj_dir = tmp_path / "mock_laravel_app"
    proj_dir.mkdir()
    composer = proj_dir / "composer.json"
    composer.write_text('{"require": {"laravel/framework": "^10.0"}}', encoding="utf-8")

    active = framework_profile_service.detect_active_profiles(proj_dir)
    assert any(p["id"] == "laravel" for p in active)

def test_02_php_implements_and_traits_extraction(tmp_path: Path):
    php_file = tmp_path / "OrderService.php"
    php_file.write_text("""<?php
namespace App\\Services;

use App\\Contracts\\OrderInterface;
use App\\Contracts\\Auditable;
use App\\Traits\\TenantScoped;
use App\\Traits\\SoftDeletes;

class OrderService extends BaseService implements OrderInterface, Auditable
{
    use TenantScoped, SoftDeletes;

    public function process(OrderPayload $payload)
    {
        return true;
    }
}
""", encoding="utf-8")

    symbols, relations, entities, flows = code_parser_service.parse_code_file(php_file, "php")

    # Verifica símbolos
    class_syms = [s for s in symbols if s["symbol_type"] == "class"]
    assert any(s["name"] == "OrderService" for s in class_syms)

    # Verifica implements
    implements_targets = [r["target_name"] for r in relations if r["relation_type"] == "implements"]
    assert "OrderInterface" in implements_targets
    assert "Auditable" in implements_targets

    # Verifica uses_trait
    traits_targets = [r["target_name"] for r in relations if r["relation_type"] == "uses_trait"]
    assert "TenantScoped" in traits_targets
    assert "SoftDeletes" in traits_targets

    # Verifica inherits
    inherits_targets = [r["target_name"] for r in relations if r["relation_type"] == "inherits"]
    assert "BaseService" in inherits_targets

def test_03_dto_morphology_inference(tmp_path: Path):
    # 1. PHP DTO com Constructor Promotion
    php_dto = tmp_path / "ShippingData.php"
    php_dto.write_text("""<?php
class ShippingData {
    public function __construct(
        public readonly string $address,
        public readonly float $weight
    ) {}
}
""", encoding="utf-8")
    _, _, entities_php, _ = code_parser_service.parse_code_file(php_dto, "php")
    assert any(e["name"] == "ShippingData" and e["entity_kind"] == "dto" for e in entities_php)

    # 2. Python BaseModel / DTO
    py_dto = tmp_path / "order_schema.py"
    py_dto.write_text("""
class OrderSchema(BaseModel):
    order_id: str
    amount: float
""", encoding="utf-8")
    _, _, entities_py, _ = code_parser_service.parse_code_file(py_dto, "py")
    assert any(e["name"] == "OrderSchema" and e["entity_kind"] == "dto" for e in entities_py)

    # 3. TypeScript Interface
    ts_dto = tmp_path / "types.ts"
    ts_dto.write_text("""
export interface UserPayload {
    name: string;
    email: string;
}
""", encoding="utf-8")
    _, _, entities_ts, _ = code_parser_service.parse_code_file(ts_dto, "ts")
    assert any(e["name"] == "UserPayload" and e["entity_kind"] == "dto" for e in entities_ts)

def test_04_sqlite_capabilities_and_multi_tenant_pattern(tmp_path: Path):
    proj_id = "test_multi_tenant_proj"
    
    with sqlite_index_service.get_connection() as conn:
        conn.execute("DELETE FROM files WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM symbols WHERE file_id IN (SELECT id FROM files WHERE project_id = ?);", (proj_id,))
        conn.execute("DELETE FROM relations WHERE project_id = ?;", (proj_id,))

        # Insere 5 arquivos com tabelas
        file_ids = []
        for i in range(5):
            conn.execute("""
                INSERT INTO files (project_id, project_path, relative_path, hash, language, file_type, size_bytes, capabilities)
                VALUES (?, ?, ?, 'h', 'php', 'code', 100, ?);
            """, (proj_id, str(tmp_path), f"app/Models/Model{i}.php", "ia_generative" if i == 0 else None))
            file_ids.append(conn.execute("SELECT last_insert_rowid()").fetchone()[0])
            conn.execute("INSERT INTO symbols (file_id, name, symbol_type) VALUES (?, ?, 'table');", (file_ids[-1], f"table_{i}"))

        # 4 das 5 tabelas referenciam 'accounts'
        for i in range(4):
            conn.execute("""
                INSERT INTO relations (source_file_id, target_name, relation_type, project_id)
                VALUES (?, 'accounts', 'references', ?);
            """, (file_ids[i], proj_id))

        # 3 arquivos usam a trait 'BelongsToTenant'
        for i in range(3):
            conn.execute("""
                INSERT INTO relations (source_file_id, target_name, relation_type, project_id)
                VALUES (?, 'BelongsToTenant', 'uses_trait', ?);
            """, (file_ids[i], proj_id))

        conn.commit()

    # Verifica detecção de capacidades
    caps = sqlite_index_service.get_project_capabilities(proj_id)
    assert "ia_generative" in caps

    # Verifica detecção multi-tenant
    mt = sqlite_index_service.get_multi_tenant_pattern(proj_id)
    assert mt["detected"] is True
    assert mt["tenant_entity"] == "accounts"
    assert mt["coverage_pct"] >= 80.0
    assert any("BelongsToTenant" in t for t in mt["shared_traits"])

def test_05_graph_community_detection_and_late_naming(tmp_path: Path):
    proj_id = "test_community_proj"
    tables = [
        {"name": "inspections"},
        {"name": "inspection_items"},
        {"name": "users"},
        {"name": "roles"}
    ]
    models = [
        {"name": "Inspection", "file_id": 101},
        {"name": "InspectionItem", "file_id": 102},
        {"name": "User", "file_id": 103},
        {"name": "Role", "file_id": 104}
    ]
    file_map = {
        101: {"relative_path": "app/Models/Inspection.php"},
        102: {"relative_path": "app/Models/InspectionItem.php"},
        103: {"relative_path": "app/Models/User.php"},
        104: {"relative_path": "app/Models/Role.php"}
    }

    with sqlite_index_service.get_connection() as conn:
        conn.execute("DELETE FROM files WHERE project_id = ?;", (proj_id,))
        conn.execute("DELETE FROM relations WHERE project_id = ?;", (proj_id,))

        for fid, fmeta in file_map.items():
            conn.execute("""
                INSERT INTO files (id, project_id, project_path, relative_path, hash, language, file_type, size_bytes)
                VALUES (?, ?, ?, ?, 'h', 'php', 'code', 100);
            """, (fid, proj_id, str(tmp_path), fmeta["relative_path"]))

        # Conexões inspections
        conn.execute("INSERT INTO relations (source_file_id, target_name, relation_type, project_id) VALUES (102, 'Inspection', 'relates_to', ?);", (proj_id,))
        # Conexões users
        conn.execute("INSERT INTO relations (source_file_id, target_name, relation_type, project_id) VALUES (104, 'User', 'relates_to', ?);", (proj_id,))
        conn.commit()

    clusters = domains_agent._cluster_domain_entities(proj_id, tables, models, [], file_map)

    # O algoritmo deve particionar as entidades em 2 Bounded Contexts distintos
    assert len(clusters) == 2
    # Verifica que títulos tardios foram atribuídos
    assert any("Inspection" in title for title in clusters.keys())
    assert any("User" in title or "Role" in title for title in clusters.keys())
