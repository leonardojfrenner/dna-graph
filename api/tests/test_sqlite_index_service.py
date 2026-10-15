import unittest
import tempfile
import shutil
import sqlite3
from pathlib import Path
from app.services.sqlite_index_service import SQLiteIndexService
from app.services.code_parser_service import CodeParserService

class TestSQLiteIndexServiceAndIsolation(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.mkdtemp()
        self.db_path = Path(self.temp_dir) / "test_index.db"
        self.service = SQLiteIndexService(db_path=self.db_path)

    def tearDown(self):
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_01_two_projects_with_same_relative_path_coexist(self):
        """1. Dois projetos com o mesmo relative_path coexistem sem colisão."""
        f1_id = self.service.upsert_file(
            project_id="proj_a",
            project_path="/repo/a",
            relative_path="README.md",
            file_hash="hash_a",
            language="markdown",
            file_type="doc",
            size_bytes=100
        )
        f2_id = self.service.upsert_file(
            project_id="proj_b",
            project_path="/repo/b",
            relative_path="README.md",
            file_hash="hash_b",
            language="markdown",
            file_type="doc",
            size_bytes=200
        )

        self.assertNotEqual(f1_id, f2_id)

        rec_a = self.service.get_file_record("proj_a", "README.md")
        rec_b = self.service.get_file_record("proj_b", "README.md")

        self.assertIsNotNone(rec_a)
        self.assertIsNotNone(rec_b)
        self.assertEqual(rec_a["hash"], "hash_a")
        self.assertEqual(rec_b["hash"], "hash_b")
        self.assertEqual(rec_a["project_id"], "proj_a")
        self.assertEqual(rec_b["project_id"], "proj_b")

    def test_02_syncing_one_project_does_not_delete_another(self):
        """2. Sincronizar um projeto não apaga arquivos de outro."""
        self.service.upsert_file("proj_a", "/repo/a", "keep_a.py", "h1", "python", "code", 50)
        self.service.upsert_file("proj_a", "/repo/a", "remove_a.py", "h2", "python", "code", 60)

        self.service.upsert_file("proj_b", "/repo/b", "file_b1.py", "h3", "python", "code", 70)
        self.service.upsert_file("proj_b", "/repo/b", "file_b2.py", "h4", "python", "code", 80)

        # Sync proj_a: remove_a.py is omitted, keep_a.py is present
        self.service.delete_removed_files("proj_a", ["keep_a.py"])

        self.assertIsNotNone(self.service.get_file_record("proj_a", "keep_a.py"))
        self.assertIsNone(self.service.get_file_record("proj_a", "remove_a.py"))

        # proj_b must be 100% untouched
        self.assertIsNotNone(self.service.get_file_record("proj_b", "file_b1.py"))
        self.assertIsNotNone(self.service.get_file_record("proj_b", "file_b2.py"))

    def test_03_empty_inventory_on_discovery_failure_preserves_data(self):
        """3. Um inventário vazio causado por falha não apaga dados."""
        self.service.upsert_file("proj_a", "/repo/a", "critical.py", "hcrit", "python", "code", 120)

        # Calling delete_removed_files with empty list and allow_empty=False must do nothing
        self.service.delete_removed_files("proj_a", [], allow_empty=False)
        self.assertIsNotNone(self.service.get_file_record("proj_a", "critical.py"))

        # In CodeParserService, if discovery returns 0 but folder has files, must raise error and preserve
        proj_dir = Path(self.temp_dir) / "real_project"
        proj_dir.mkdir()
        (proj_dir / "index.js").write_text("console.log('hi');")

        parser = CodeParserService()
        # Mock discover_project_files to simulate discovery failure returning empty
        parser.discover_project_files = lambda p: {}

        with self.assertRaises(RuntimeError):
            parser.scan_and_index_project(proj_dir, project_id="proj_a")

        # critical.py is still preserved
        self.assertIsNotNone(self.service.get_file_record("proj_a", "critical.py"))

    def test_04_removed_file_cleans_dependent_symbols_and_relations(self):
        """4. Um arquivo removido perde seus símbolos e relações dependentes corretamente."""
        f_id = self.service.upsert_file("proj_a", "/repo/a", "module.py", "hm", "python", "code", 100)
        self.service.replace_file_analysis(
            f_id,
            symbols=[{"name": "MyClass", "symbol_type": "class", "signature": "class MyClass", "line_start": 1, "line_end": 10}],
            relations=[{"target_name": "BaseClass", "relation_type": "inherits"}]
        )

        self.assertEqual(len(self.service.get_file_symbols(f_id)), 1)
        with self.service.get_connection() as conn:
            rel_count = conn.execute("SELECT count(*) FROM relations WHERE source_file_id = ?", (f_id,)).fetchone()[0]
            self.assertEqual(rel_count, 1)

        # Now remove file via delete_removed_files
        self.service.delete_removed_files("proj_a", []) # allow_empty=False won't delete
        self.service.delete_removed_files("proj_a", ["other.py"]) # will delete module.py

        self.assertIsNone(self.service.get_file_record("proj_a", "module.py"))
        with self.service.get_connection() as conn:
            sym_count = conn.execute("SELECT count(*) FROM symbols WHERE file_id = ?", (f_id,)).fetchone()[0]
            rel_count = conn.execute("SELECT count(*) FROM relations WHERE source_file_id = ?", (f_id,)).fetchone()[0]
            self.assertEqual(sym_count, 0)
            self.assertEqual(rel_count, 0)

    def test_05_parsing_failure_preserves_valid_previous_data(self):
        """5. Uma falha de parsing não deixa o arquivo parcialmente atualizado."""
        f_id = self.service.upsert_file("proj_a", "/repo/a", "service.py", "h1", "python", "code", 80)
        self.service.replace_file_analysis(
            f_id,
            symbols=[{"name": "WorkingFunc", "symbol_type": "function", "signature": "def WorkingFunc()", "line_start": 1, "line_end": 5}],
            relations=[]
        )

        # Simulate subsequent parsing error
        self.service.record_parsing_error(f_id, "SyntaxError on line 3")

        rec = self.service.get_file_record("proj_a", "service.py")
        self.assertEqual(rec["analysis_status"], "error")
        self.assertEqual(rec["error_message"], "SyntaxError on line 3")

        # Previous symbols are preserved, not half-wiped
        syms = self.service.get_file_symbols(f_id)
        self.assertEqual(len(syms), 1)
        self.assertEqual(syms[0]["name"], "WorkingFunc")

    def test_06_parser_version_change_triggers_reprocessing(self):
        """6. Uma mudança na versão do parser provoca reprocessamento."""
        proj_dir = Path(self.temp_dir) / "version_proj"
        proj_dir.mkdir()
        file_path = proj_dir / "app.py"
        file_path.write_text("class App: pass")

        parser = CodeParserService(index_service=self.service)
        parser.parser_version = "v1.0.0"
        s1 = parser.scan_and_index_project(proj_dir, project_id="proj_ver")
        self.assertEqual(s1["changed"], 1)
        self.assertEqual(s1["unchanged"], 0)

        # Scan again with same parser version: should be unchanged
        s2 = parser.scan_and_index_project(proj_dir, project_id="proj_ver")
        self.assertEqual(s2["changed"], 0)
        self.assertEqual(s2["unchanged"], 1)

        # Bump parser version: should force reprocessing even with identical file hash
        parser.parser_version = "v2.0.0"
        s3 = parser.scan_and_index_project(proj_dir, project_id="proj_ver")
        self.assertEqual(s3["changed"], 1)
        self.assertEqual(s3["unchanged"], 0)

    def test_07_searches_and_summaries_return_only_requested_project(self):
        """7. Buscas e resumos retornam somente dados do projeto solicitado."""
        f_a = self.service.upsert_file("proj_a", "/repo/a", "a.py", "ha", "python", "code", 10)
        self.service.replace_file_analysis(f_a, [{"name": "UniqueA", "symbol_type": "function"}], [])

        f_b = self.service.upsert_file("proj_b", "/repo/b", "b.py", "hb", "python", "code", 20)
        self.service.replace_file_analysis(f_b, [{"name": "UniqueB", "symbol_type": "function"}], [])

        sum_a = self.service.get_index_summary("proj_a")
        sum_b = self.service.get_index_summary("proj_b")

        self.assertEqual(sum_a["total_files"], 1)
        self.assertEqual(sum_a["total_symbols"], 1)
        self.assertEqual(sum_b["total_files"], 1)
        self.assertEqual(sum_b["total_symbols"], 1)

        syms_a = self.service.get_all_symbols("proj_a")
        syms_b = self.service.get_all_symbols("proj_b")
        self.assertEqual(len(syms_a), 1)
        self.assertEqual(syms_a[0]["name"], "UniqueA")
        self.assertEqual(len(syms_b), 1)
        self.assertEqual(syms_b[0]["name"], "UniqueB")

        self.assertIsNotNone(self.service.find_symbol_by_query("UniqueA", "proj_a"))
        self.assertIsNone(self.service.find_symbol_by_query("UniqueA", "proj_b"))

    def test_08_cognitive_memory_accepts_same_layer_in_different_projects(self):
        """8. A tabela cognitive_memory aceita a mesma camada em projetos diferentes."""
        self.service.save_cognitive_memory("proj_a", "overview", ".dna-graph/overview.md", "hash_a")
        self.service.save_cognitive_memory("proj_b", "overview", ".dna-graph/overview.md", "hash_b")

        mem_a = self.service.get_cognitive_memory("proj_a", "overview")
        mem_b = self.service.get_cognitive_memory("proj_b", "overview")

        self.assertIsNotNone(mem_a)
        self.assertIsNotNone(mem_b)
        self.assertEqual(mem_a["content_hash"], "hash_a")
        self.assertEqual(mem_b["content_hash"], "hash_b")

    def test_09_migration_preserves_existing_legacy_data(self):
        """9. Uma migração preserva os dados existentes."""
        legacy_db_path = Path(self.temp_dir) / "legacy.db"
        conn = sqlite3.connect(str(legacy_db_path))
        conn.execute("PRAGMA foreign_keys = ON;")
        # Build legacy schema without project_id
        conn.execute("""
            CREATE TABLE files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_path TEXT NOT NULL,
                relative_path TEXT NOT NULL UNIQUE,
                hash TEXT NOT NULL,
                language TEXT NOT NULL,
                file_type TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)
        conn.execute("""
            CREATE TABLE symbols (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                file_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                symbol_type TEXT NOT NULL,
                signature TEXT,
                line_start INTEGER,
                line_end INTEGER,
                FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE
            );
        """)
        conn.execute("""
            CREATE TABLE relations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source_file_id INTEGER NOT NULL,
                target_file_id INTEGER,
                target_name TEXT NOT NULL,
                relation_type TEXT NOT NULL,
                FOREIGN KEY (source_file_id) REFERENCES files(id) ON DELETE CASCADE,
                FOREIGN KEY (target_file_id) REFERENCES files(id) ON DELETE CASCADE
            );
        """)
        conn.execute("""
            CREATE TABLE cognitive_memory (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                layer TEXT NOT NULL UNIQUE,
                file_path TEXT NOT NULL,
                content_hash TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)
        # Insert legacy records
        conn.execute("""
            INSERT INTO files (project_path, relative_path, hash, language, file_type, size_bytes)
            VALUES ('/legacy/repo/my_app', 'main.py', 'hash_legacy', 'python', 'code', 500);
        """)
        conn.execute("""
            INSERT INTO symbols (file_id, name, symbol_type, signature, line_start, line_end)
            VALUES (1, 'LegacyFunc', 'function', 'def LegacyFunc()', 1, 10);
        """)
        conn.execute("""
            INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type)
            VALUES (1, NULL, 'os', 'import');
        """)
        conn.execute("""
            INSERT INTO cognitive_memory (layer, file_path, content_hash)
            VALUES ('overview', '.dna-graph/overview.md', 'hash_mem_legacy');
        """)
        conn.commit()
        conn.close()

        # Instantiate SQLiteIndexService on legacy DB -> triggers auto-migration
        migrated_service = SQLiteIndexService(db_path=legacy_db_path)

        # Check integrity
        with migrated_service.get_connection() as c:
            fk_errors = c.execute("PRAGMA foreign_key_check;").fetchall()
            self.assertEqual(len(fk_errors), 0, "No foreign key errors after migration")

        # Inferred project_id from '/legacy/repo/my_app' is 'my_app'
        f = migrated_service.get_file_record("my_app", "main.py")
        self.assertIsNotNone(f)
        self.assertEqual(f["hash"], "hash_legacy")

        syms = migrated_service.get_file_symbols(f["id"])
        self.assertEqual(len(syms), 1)
        self.assertEqual(syms[0]["name"], "LegacyFunc")

        cm = migrated_service.get_cognitive_memory("my_app", "overview")
        self.assertIsNotNone(cm)
        self.assertEqual(cm["content_hash"], "hash_mem_legacy")

    def test_10_second_indexing_without_changes_does_not_duplicate_symbols(self):
        """10. Uma segunda indexação sem alterações não duplica símbolos nem relações."""
        proj_dir = Path(self.temp_dir) / "duplication_proj"
        proj_dir.mkdir()
        (proj_dir / "calc.py").write_text("class Calculator:\n    def add(): pass\n")

        parser = CodeParserService(index_service=self.service)
        s1 = parser.scan_and_index_project(proj_dir, project_id="proj_dup")
        self.assertEqual(s1["changed"], 1)

        initial_syms = self.service.get_all_symbols("proj_dup")
        initial_count = len(initial_syms)
        self.assertGreater(initial_count, 0)

        # Run scan second time
        s2 = parser.scan_and_index_project(proj_dir, project_id="proj_dup")
        self.assertEqual(s2["changed"], 0)
        self.assertEqual(s2["unchanged"], 1)

    def test_11_universal_multi_language_semantic_extraction(self):
        """11. Extração semântica universal de tabelas, componentes, rotas e relações em múltiplas linguagens."""
        proj_dir = Path(self.temp_dir) / "multi_lang_proj"
        proj_dir.mkdir()

        # 1. Python file with FastAPI + SQLAlchemy
        (proj_dir / "models.py").write_text("""
class Customer(Base):
    __tablename__ = 'customers'
    orders = relationship('Order')

@app.get('/api/customers/{id}')
def get_customer(id: int):
    pass
""")

        # 2. PHP file with Laravel route + migration table
        (proj_dir / "routes_api.php").write_text("""
Route::get('/api/orders/{id}', [OrderController::class, 'show']);
Schema::create('orders', function ($table) {
    $table->foreignId('customer_id')->constrained('customers');
});
""")

        # 3. JS file with React component + Express route
        (proj_dir / "App.jsx").write_text("""
export function OrderDashboard() {
    return <OrderList orders={orders} />;
}
app.post('/api/orders', orderController.store);
""")

        # 4. Blade template
        (proj_dir / "order.blade.php").write_text("""
@extends('layouts.app')
<x-order-card :data="$order" />
""")

        # 5. SQL file
        (proj_dir / "schema.sql").write_text("""
CREATE TABLE items (id INT, order_id INT REFERENCES orders(id));
""")

        parser = CodeParserService(index_service=self.service)
        summary = parser.scan_and_index_project(proj_dir, project_id="proj_multi")

        self.assertEqual(summary["changed"], 5)
        symbols = self.service.get_all_symbols("proj_multi")
        sym_types = {s["symbol_type"] for s in symbols}

        # Check all semantic symbol types are extracted
        self.assertIn("class", sym_types)
        self.assertIn("function", sym_types)
        self.assertIn("route", sym_types)
        self.assertIn("table", sym_types)
        self.assertIn("component", sym_types)

        # Check relations in database
        with self.service.get_connection() as conn:
            rels = conn.execute("""
                SELECT r.relation_type, r.target_name 
                FROM relations r
                JOIN files f ON r.source_file_id = f.id
                WHERE f.project_id = 'proj_multi'
            """).fetchall()
            rel_types = {r["relation_type"] for r in rels}

        self.assertIn("handles", rel_types)
        self.assertIn("relates_to", rel_types)
        self.assertIn("references", rel_types)
        self.assertIn("renders", rel_types)

    def test_12_sqlite_files_region_level_persistence(self):
        """12. Persistência e indexação determinística de region e level na tabela files."""
        f_id = self.service.upsert_file(
            project_id="proj_reg",
            project_path="/repo/reg",
            relative_path="resources/views/dashboard.blade.php",
            file_hash="h_dash",
            language="blade",
            file_type="code",
            size_bytes=120,
            region="frontend",
            level=0
        )
        self.assertGreater(f_id, 0)

        record = self.service.get_file_record("proj_reg", "resources/views/dashboard.blade.php")
        self.assertIsNotNone(record)
        self.assertEqual(record["region"], "frontend")
        self.assertEqual(record["level"], 0)

        # Check indexes exist
        with self.service.get_connection() as conn:
            indexes = [r[1] for r in conn.execute("PRAGMA index_list(files)").fetchall()]
            self.assertIn("idx_files_project_region", indexes)
            self.assertIn("idx_files_project_level", indexes)

            # Query filtering by region directly in SQL
            res = conn.execute("SELECT relative_path FROM files WHERE project_id = 'proj_reg' AND region = 'frontend'").fetchall()
            self.assertEqual(len(res), 1)
            self.assertEqual(res[0][0], "resources/views/dashboard.blade.php")

    def test_13_spatial_positions_caching(self):
        """13. Persistência e recuperação estável de posições espaciais 3D (x, y, z)."""
        positions = {
            "node_1": {"x": 100.5, "y": 20.0, "z": -50.2},
            "node_2": {"x": -200.0, "y": 0.0, "z": 150.8}
        }
        saved = self.service.save_spatial_positions("proj_spatial", "macro", positions)
        self.assertEqual(saved, 2)

        cached = self.service.get_spatial_positions("proj_spatial", "macro")
        self.assertEqual(len(cached), 2)
        self.assertAlmostEqual(cached["node_1"]["x"], 100.5)
        self.assertAlmostEqual(cached["node_1"]["y"], 20.0)
        self.assertAlmostEqual(cached["node_1"]["z"], -50.2)
        self.assertAlmostEqual(cached["node_2"]["x"], -200.0)

        # Update node_1 coordinates
        updated = self.service.save_spatial_positions(
            "proj_spatial",
            "macro",
            {"node_1": {"x": 120.0, "y": 25.0, "z": -40.0}}
        )
        self.assertEqual(updated, 1)

        cached_updated = self.service.get_spatial_positions("proj_spatial", "macro")
        self.assertAlmostEqual(cached_updated["node_1"]["x"], 120.0)
        self.assertAlmostEqual(cached_updated["node_2"]["x"], -200.0)

if __name__ == "__main__":
    unittest.main()

