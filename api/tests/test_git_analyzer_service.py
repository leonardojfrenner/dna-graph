import unittest
import tempfile
import shutil
from pathlib import Path
from datetime import datetime, timedelta
from app.services.git_analyzer_service import GitAnalyzerService, git_analyzer_service
from app.services.sqlite_index_service import SQLiteIndexService
from fastapi.testclient import TestClient
from app.main import app

class TestGitAnalyzerService(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.mkdtemp()
        self.db_path = Path(self.temp_dir) / "test_git_index.db"
        self.index_service = SQLiteIndexService(db_path=self.db_path)
        self.git_service = GitAnalyzerService(index_service=self.index_service)

    def tearDown(self):
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_01_is_git_repo_detection(self):
        """1. Detecta repositório Git real vs pasta comum."""
        # Pasta temporária não é um repositório git
        self.assertFalse(self.git_service.is_git_repo(Path(self.temp_dir)))

        # Raiz do projeto atual é um repositório git
        repo_root = Path(__file__).resolve().parent.parent.parent
        self.assertTrue(self.git_service.is_git_repo(repo_root))

    def test_02_calculate_churn_and_hotspots_logic(self):
        """2. Cálculo determinístico de métricas de churn, recência e score de calor."""
        now = datetime.now()
        recent_date = (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S")
        old_date = (now - timedelta(days=200)).strftime("%Y-%m-%d %H:%M:%S")

        mods = {
            "critical_file.py": [
                {"commit_hash": "c1", "author_name": "Dev A", "committed_at": recent_date, "added": 100, "deleted": 50},
                {"commit_hash": "c2", "author_name": "Dev B", "committed_at": recent_date, "added": 80, "deleted": 20},
                {"commit_hash": "c3", "author_name": "Dev A", "committed_at": recent_date, "added": 50, "deleted": 10},
            ],
            "stable_file.py": [
                {"commit_hash": "c4", "author_name": "Dev C", "committed_at": old_date, "added": 10, "deleted": 5}
            ]
        }

        hotspots = self.git_service.calculate_churn_and_hotspots(mods)
        self.assertEqual(len(hotspots), 2)

        # O arquivo mais alterado e recente deve estar em 1º lugar
        first = hotspots[0]
        self.assertEqual(first["relative_path"], "critical_file.py")
        self.assertEqual(first["commit_count"], 3)
        self.assertEqual(first["lines_added"], 230)
        self.assertEqual(first["lines_deleted"], 80)
        self.assertIn(first["risk_level"], ["critical", "high"])
        self.assertGreater(first["risk_score"], 0.6)

        second = hotspots[1]
        self.assertEqual(second["relative_path"], "stable_file.py")
        self.assertEqual(second["commit_count"], 1)
        self.assertIn(second["risk_level"], ["low", "medium"])
        self.assertLess(second["risk_score"], first["risk_score"])

    def test_03_calculate_temporal_coupling(self):
        """3. Cálculo de acoplamento temporal (co-commits)."""
        commit_sets = [
            {"app/auth.py", "app/user.py", "tests/test_auth.py"},
            {"app/auth.py", "app/user.py"},
            {"app/auth.py", "app/user.py", "config/settings.py"},
            {"README.md"} # Apenas 1 arquivo, deve ser ignorado
        ]

        coupling = self.git_service.calculate_temporal_coupling(commit_sets, min_co_commits=2)
        self.assertGreaterEqual(len(coupling), 1)

        # auth.py e user.py foram comitados juntos 3 vezes
        auth_user_pair = next(
            (c for c in coupling if (c["file_a"] == "app/auth.py" and c["file_b"] == "app/user.py") or
                                   (c["file_a"] == "app/user.py" and c["file_b"] == "app/auth.py")),
            None
        )
        self.assertIsNotNone(auth_user_pair)
        self.assertEqual(auth_user_pair["co_commit_count"], 3)

    def test_04_save_and_retrieve_git_analysis_in_sqlite(self):
        """4. Persistência atômica e consultas no SQLite com isolamento de projetos."""
        proj_a = "projeto_alpha"
        proj_b = "projeto_beta"

        commits_a = [
            {
                "commit_hash": "hash_a1",
                "author_name": "Alice",
                "author_email": "alice@corp.com",
                "committed_at": "2026-10-10 10:00:00",
                "message": "feat: auth module",
                "files_changed_count": 2
            },
            {
                "commit_hash": "hash_a2",
                "author_name": "Bob",
                "author_email": "bob@corp.com",
                "committed_at": "2026-10-11 12:00:00",
                "message": "fix: token validation",
                "files_changed_count": 1
            }
        ]

        file_churns_a = [
            {
                "relative_path": "src/auth.py",
                "commit_count": 5,
                "lines_added": 200,
                "lines_deleted": 50,
                "last_commit_hash": "hash_a2",
                "last_committed_at": "2026-10-11 12:00:00",
                "last_author": "Bob",
                "risk_score": 0.85,
                "risk_level": "critical"
            }
        ]

        co_commits_a = [
            {
                "file_a": "src/auth.py",
                "file_b": "src/user.py",
                "co_commit_count": 4
            }
        ]

        # Salva dados do Projeto Alpha
        self.index_service.save_git_analysis(proj_a, commits_a, file_churns_a, co_commits_a)

        # Salva dados do Projeto Beta
        commits_b = [
            {
                "commit_hash": "hash_b1",
                "author_name": "Carlos",
                "author_email": "carlos@corp.com",
                "committed_at": "2026-10-12 09:00:00",
                "message": "initial commit",
                "files_changed_count": 10
            }
        ]
        self.index_service.save_git_analysis(proj_b, commits_b, [], [])

        # Verificações de Isolamento e Integridade
        summary_a = self.index_service.get_git_summary(proj_a)
        self.assertEqual(summary_a["total_commits"], 2)
        self.assertEqual(summary_a["total_authors"], 2)
        self.assertEqual(len(summary_a["top_hotspots"]), 1)
        self.assertEqual(summary_a["top_hotspots"][0]["relative_path"], "src/auth.py")

        summary_b = self.index_service.get_git_summary(proj_b)
        self.assertEqual(summary_b["total_commits"], 1)
        self.assertEqual(summary_b["total_authors"], 1)
        self.assertEqual(len(summary_b["top_hotspots"]), 0)

        # Hotspots e Acoplamento
        hotspots = self.index_service.get_all_hotspots(proj_a)
        self.assertEqual(len(hotspots), 1)
        self.assertEqual(hotspots[0]["risk_level"], "critical")

        churn = self.index_service.get_file_churn(proj_a, "src/auth.py")
        self.assertIsNotNone(churn)
        self.assertEqual(churn["commit_count"], 5)

        coupling = self.index_service.get_temporal_coupling(proj_a, "src/auth.py")
        self.assertEqual(len(coupling), 1)
        self.assertEqual(coupling[0]["co_commit_count"], 4)

        commits_list = self.index_service.get_project_commits(proj_a)
        self.assertEqual(len(commits_list), 2)
        self.assertEqual(commits_list[0]["commit_hash"], "hash_a2")

    def test_05_get_file_and_symbol_commits_on_real_repo(self):
        """5. Extração de commits específicos de arquivo e símbolo no repositório real."""
        repo_root = Path(__file__).resolve().parent.parent.parent
        file_path = "api/app/services/sqlite_index_service.py"

        commits = git_analyzer_service.get_file_commits(repo_root, file_path, max_commits=5)
        self.assertIsInstance(commits, list)
        if commits:
            first = commits[0]
            self.assertIn("commit_hash", first)
            self.assertIn("author_name", first)
            self.assertIn("message", first)
            self.assertIn("committed_at", first)

        sym_commits = git_analyzer_service.get_symbol_commits(repo_root, file_path, "SQLiteIndexService", max_commits=5)
        self.assertIsInstance(sym_commits, list)
        self.assertGreaterEqual(len(sym_commits), 1)

    def test_06_git_api_endpoints(self):
        """6. Endpoints REST da API FastAPI para resumo Git, hotspots e commits."""
        client = TestClient(app)

        res_sum = client.get("/databases/git-summary")
        self.assertEqual(res_sum.status_code, 200)
        data_sum = res_sum.json()
        self.assertIn("total_commits", data_sum)
        self.assertIn("total_authors", data_sum)

        res_hot = client.get("/databases/hotspots?limit=10")
        self.assertEqual(res_hot.status_code, 200)
        self.assertIsInstance(res_hot.json(), list)

        res_tc = client.get("/databases/temporal-coupling?limit=10")
        self.assertEqual(res_tc.status_code, 200)
        self.assertIsInstance(res_tc.json(), list)

        res_com = client.get("/databases/commits?limit=10")
        self.assertEqual(res_com.status_code, 200)
        self.assertIsInstance(res_com.json(), list)

    def test_07_git_commit_files_and_subgraph_queries(self):
        """7. Valida persistência de git_commit_files e consulta de subgrafo com reuso de nós."""
        proj_id = "test_subgraph_proj"
        commits = [
            {
                "commit_hash": "hash_123",
                "author_name": "Dev Alice",
                "author_email": "alice@example.com",
                "committed_at": "2026-10-14 10:00:00",
                "message": "feat: damage analysis and views",
                "files_changed_count": 2
            },
            {
                "commit_hash": "hash_456",
                "author_name": "Dev Bob",
                "author_email": "bob@example.com",
                "committed_at": "2026-10-13 09:00:00",
                "message": "fix: only service update",
                "files_changed_count": 1
            }
        ]
        churn = [
            {"relative_path": "app/Services/DamageService.php", "commit_count": 2, "lines_added": 30, "lines_deleted": 5},
            {"relative_path": "app/Http/Controllers/DamageController.php", "commit_count": 1, "lines_added": 20, "lines_deleted": 0}
        ]
        co_commits = [
            {"file_a": "app/Services/DamageService.php", "file_b": "app/Http/Controllers/DamageController.php", "co_commit_count": 1}
        ]
        commit_files = [
            {"commit_hash": "hash_123", "relative_path": "app/Services/DamageService.php", "lines_added": 15, "lines_deleted": 2},
            {"commit_hash": "hash_123", "relative_path": "app/Http/Controllers/DamageController.php", "lines_added": 20, "lines_deleted": 0},
            {"commit_hash": "hash_456", "relative_path": "app/Services/DamageService.php", "lines_added": 15, "lines_deleted": 3}
        ]

        self.index_service.save_git_analysis(proj_id, commits, churn, co_commits, commit_files)

        # 1. Consulta subgrafo histórico para os 2 arquivos visíveis
        visible_files = ["app/Services/DamageService.php", "app/Http/Controllers/DamageController.php"]
        subgraph = self.index_service.get_commits_for_files(proj_id, visible_files)

        commits_res = subgraph["commits"]
        edges_res = subgraph["edges"]

        # Invariante 2 do plano: commit que alterou 2 arquivos visíveis deve aparecer uma única vez (sem duplicação de nó)
        commit_ids = [c["id"] for c in commits_res]
        self.assertEqual(len(commit_ids), len(set(commit_ids)), "Nós de commit não podem ser duplicados")
        self.assertIn("commit:hash_123", commit_ids)
        self.assertIn("commit:hash_456", commit_ids)

        # Deve haver 3 arestas (hash_123 -> Service, hash_123 -> Controller, hash_456 -> Service)
        self.assertEqual(len(edges_res), 3)
        edge_pairs = [(e["source"], e["target"]) for e in edges_res]
        self.assertIn(("commit:hash_123", "file:app/Services/DamageService.php"), edge_pairs)
        self.assertIn(("commit:hash_123", "file:app/Http/Controllers/DamageController.php"), edge_pairs)
        self.assertIn(("commit:hash_456", "file:app/Services/DamageService.php"), edge_pairs)

        # 2. Arquivos de um commit
        files_for_123 = self.index_service.get_files_for_commit(proj_id, "hash_123")
        self.assertEqual(len(files_for_123), 2)
        paths_123 = [f["relative_path"] for f in files_for_123]
        self.assertIn("app/Services/DamageService.php", paths_123)
        self.assertIn("app/Http/Controllers/DamageController.php", paths_123)

        # 3. Histórico de um arquivo
        hist_service = self.index_service.get_file_commit_history(proj_id, "app/Services/DamageService.php")
        self.assertEqual(len(hist_service), 2)
        self.assertEqual(hist_service[0]["commit_hash"], "hash_123")

    def test_08_git_subgraph_and_diff_endpoints(self):
        """8. Valida endpoints REST /databases/{id}/git/subgraph e /databases/{id}/git/commit-diff."""
        from app.services.sqlite_index_service import sqlite_index_service
        client = TestClient(app)
        proj_id = "test_subgraph_proj"

        commits = [
            {
                "commit_hash": "hash_123",
                "author_name": "Dev Alice",
                "author_email": "alice@example.com",
                "committed_at": "2026-10-14 10:00:00",
                "message": "feat: damage analysis and views",
                "files_changed_count": 2
            },
            {
                "commit_hash": "hash_456",
                "author_name": "Dev Bob",
                "author_email": "bob@example.com",
                "committed_at": "2026-10-13 09:00:00",
                "message": "fix: only service update",
                "files_changed_count": 1
            }
        ]
        churn = [
            {"relative_path": "app/Services/DamageService.php", "commit_count": 2, "lines_added": 30, "lines_deleted": 5},
            {"relative_path": "app/Http/Controllers/DamageController.php", "commit_count": 1, "lines_added": 20, "lines_deleted": 0}
        ]
        co_commits = [
            {"file_a": "app/Services/DamageService.php", "file_b": "app/Http/Controllers/DamageController.php", "co_commit_count": 1}
        ]
        commit_files = [
            {"commit_hash": "hash_123", "relative_path": "app/Services/DamageService.php", "lines_added": 15, "lines_deleted": 2},
            {"commit_hash": "hash_123", "relative_path": "app/Http/Controllers/DamageController.php", "lines_added": 20, "lines_deleted": 0},
            {"commit_hash": "hash_456", "relative_path": "app/Services/DamageService.php", "lines_added": 15, "lines_deleted": 3}
        ]
        sqlite_index_service.save_git_analysis(proj_id, commits, churn, co_commits, commit_files)

        # 1. Teste POST /databases/{id}/git/subgraph
        payload = {
            "visible_file_paths": [
                "file:app/Services/DamageService.php",
                "file:app/Http/Controllers/DamageController.php"
            ],
            "limit_per_file": 3,
            "max_total_commits": 10
        }
        res_sub = client.post(f"/databases/{proj_id}/git/subgraph", json=payload)
        self.assertEqual(res_sub.status_code, 200)
        data = res_sub.json()
        self.assertIn("commits", data)
        self.assertIn("edges", data)
        self.assertIn("co_commit_edges", data)
        self.assertEqual(len(data["commits"]), 2)
        self.assertEqual(len(data["edges"]), 3)
        self.assertEqual(len(data["co_commit_edges"]), 1)

        # 2. Teste GET /databases/{id}/git/commit-diff
        res_diff = client.get(f"/databases/{proj_id}/git/commit-diff?commit_hash=hash_123")
        self.assertEqual(res_diff.status_code, 200)
        diff_data = res_diff.json()
        self.assertEqual(diff_data["commit_hash"], "hash_123")
        self.assertIn("diff", diff_data)

        # 3. Teste GET /databases/node-evidence/commit:hash_123
        res_ev = client.get(f"/databases/node-evidence/commit:hash_123?database_id={proj_id}")
        self.assertEqual(res_ev.status_code, 200)
        ev_data = res_ev.json()
        self.assertEqual(ev_data["category"], "commit")
        self.assertEqual(ev_data["commit_hash"], "hash_123")
        self.assertEqual(len(ev_data["files_modified"]), 2)

    def test_09_fix_ratio_recency_trend_and_first_commit(self):
        """9. Valida fix_ratio, decaimento exponencial de recência, trend (30d vs 31-120d) e first_commit_at."""
        import math
        now = datetime(2026, 10, 31, 12, 0, 0)
        d_10d = (now - timedelta(days=10)).strftime("%Y-%m-%d %H:%M:%S")
        d_20d = (now - timedelta(days=20)).strftime("%Y-%m-%d %H:%M:%S")
        d_60d = (now - timedelta(days=60)).strftime("%Y-%m-%d %H:%M:%S")
        d_90d = (now - timedelta(days=90)).strftime("%Y-%m-%d %H:%M:%S")

        mods = {
            "heating_buggy.py": [
                # 2 commits recentes (últimos 30d): 90 linhas (churn_30d = 90 -> 90/30 = 3.0)
                {"commit_hash": "h1", "author_name": "Dev", "committed_at": d_10d, "message": "fix: null pointer", "added": 40, "deleted": 10},
                {"commit_hash": "h2", "author_name": "Dev", "committed_at": d_20d, "message": "hotfix: corrige calculo", "added": 30, "deleted": 10},
                # 1 commit antigo (31-120d): 45 linhas (churn_90d = 45 -> 45/90 = 0.5)
                {"commit_hash": "h3", "author_name": "Dev", "committed_at": d_60d, "message": "feat: initial logic", "added": 45, "deleted": 0},
            ],
            "cooling_stable.py": [
                # 0 linhas nos últimos 30d, 180 linhas entre 31-120d -> trend = 0 - (180/90) = -2.0
                {"commit_hash": "c1", "author_name": "Dev", "committed_at": d_60d, "message": "refactor: clean code", "added": 80, "deleted": 10},
                {"commit_hash": "c2", "author_name": "Dev", "committed_at": d_90d, "message": "feat: base module", "added": 90, "deleted": 0},
            ]
        }

        records = self.git_service.calculate_churn_and_hotspots(mods, reference_now=now)
        by_path = {r["relative_path"]: r for r in records}

        hb = by_path["heating_buggy.py"]
        self.assertEqual(hb["fix_commits_count"], 2)
        self.assertAlmostEqual(hb["fix_ratio"], 2 / 3, places=3)
        self.assertAlmostEqual(hb["recency"], math.exp(-10.0 / 45.0), places=3)
        self.assertAlmostEqual(hb["trend"], (90.0 / 30.0) - (45.0 / 90.0), places=3)
        self.assertGreater(hb["trend"], 0.0)
        self.assertEqual(hb["first_commit_at"], d_60d)
        self.assertEqual(hb["last_committed_at"], d_10d)

        cs = by_path["cooling_stable.py"]
        self.assertEqual(cs["fix_commits_count"], 0)
        self.assertEqual(cs["fix_ratio"], 0.0)
        self.assertAlmostEqual(cs["recency"], math.exp(-60.0 / 45.0), places=3)
        self.assertAlmostEqual(cs["trend"], -2.0, places=3)
        self.assertEqual(cs["first_commit_at"], d_90d)
        self.assertEqual(cs["last_committed_at"], d_60d)
        self.assertGreater(hb["risk_score"], cs["risk_score"])

    def test_10_percentile_normalization_prevents_outlier_flattening(self):
        """10. Garante que um arquivo outlier com churn massivo não achate os demais."""
        now = datetime(2026, 10, 31, 12, 0, 0)
        recent = (now - timedelta(days=5)).strftime("%Y-%m-%d %H:%M:%S")

        mods = {
            "outlier_dump.sql": [
                {"commit_hash": "o1", "author_name": "Bot", "committed_at": recent, "message": "chore: dump", "added": 50000, "deleted": 10000}
            ]
        }
        # Adiciona 8 arquivos normais com atividade moderada e correções
        for i in range(1, 9):
            mods[f"service_{i}.py"] = [
                {"commit_hash": f"s{i}_1", "author_name": "Dev", "committed_at": recent, "message": "fix: erro de validacao", "added": 20 * i, "deleted": 5 * i},
                {"commit_hash": f"s{i}_2", "author_name": "Dev", "committed_at": recent, "message": "feat: endpoint", "added": 15 * i, "deleted": 5 * i},
            ]

        records = self.git_service.calculate_churn_and_hotspots(mods, reference_now=now)
        by_path = {r["relative_path"]: r for r in records}

        # O arquivo service_8.py (com apenas 280 linhas vs 60.000 do outlier) não pode ser achatado para perto de zero
        self.assertGreater(by_path["service_8.py"]["risk_score"], 0.65)
        # E deve superar o outlier que teve apenas 1 commit sem fix
        self.assertGreater(by_path["service_8.py"]["risk_score"], by_path["outlier_dump.sql"]["risk_score"])

    def test_11_strength_and_has_structural_edge_crossing(self):
        """11. Valida strength = co_count / min(commits_a, commits_b) e cruzamento estrutural em qualquer direção."""
        proj_id = "proj_struct_cross"
        # Registra 3 arquivos no índice SQLite
        f_a = self.index_service.upsert_file(proj_id, self.temp_dir, "src/controller.py", "h1", "python", "code", 100)
        f_b = self.index_service.upsert_file(proj_id, self.temp_dir, "src/service.py", "h2", "python", "code", 100)
        f_c = self.index_service.upsert_file(proj_id, self.temp_dir, "src/legacy_helper.py", "h3", "python", "code", 100)

        # Cria relação estrutural apenas entre controller.py -> service.py (B <- A)
        with self.index_service.get_connection() as conn:
            conn.execute("""
                INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type, project_id, confidence, is_external)
                VALUES (?, ?, 'Service', 'import', ?, 'resolved', 0)
            """, (f_a, f_b, proj_id))
            conn.commit()

        commit_sets = [
            {"src/controller.py", "src/service.py", "src/legacy_helper.py"},
            {"src/controller.py", "src/service.py", "src/legacy_helper.py"},
            {"src/controller.py", "src/service.py"},
            {"src/controller.py"},  # 4º commit só do controller
        ]
        # commits: controller=4, service=3, legacy_helper=2
        # co_commits(controller, service) = 3 -> strength = 3 / min(4, 3) = 1.0 (has_structural_edge = True)
        # co_commits(controller, legacy_helper) = 2 -> strength = 2 / min(4, 2) = 1.0 (has_structural_edge = False)
        structural_pairs = self.index_service.get_structural_file_pairs(proj_id)
        co_commits = self.git_service.calculate_temporal_coupling(
            commit_sets,
            min_co_commits=2,
            structural_pairs=structural_pairs
        )

        self.index_service.save_git_analysis(proj_id, [], [], co_commits)
        persisted = self.index_service.get_temporal_coupling(proj_id, limit=10)
        pair_map = {(c["file_a"], c["file_b"]): c for c in persisted}

        pair_ab = pair_map.get(("src/controller.py", "src/service.py"))
        self.assertIsNotNone(pair_ab)
        self.assertEqual(pair_ab["co_count"], 3)
        self.assertAlmostEqual(pair_ab["strength"], 1.0, places=4)
        self.assertTrue(pair_ab["has_structural_edge"])

        pair_ac = pair_map.get(("src/controller.py", "src/legacy_helper.py"))
        self.assertIsNotNone(pair_ac)
        self.assertEqual(pair_ac["co_count"], 2)
        self.assertAlmostEqual(pair_ac["strength"], 1.0, places=4)
        self.assertFalse(pair_ac["has_structural_edge"])

    def test_12_synthetic_git_repo_full_pipeline_and_risk_field(self):
        """12. Executa pipeline Git completo em repositório Git sintético real e valida integração no risk-field."""
        import subprocess
        from app.services.risk_engine_service import risk_engine_service
        from app.services.sqlite_index_service import sqlite_index_service

        synth_dir = Path(self.temp_dir) / "synthetic_repo"
        synth_dir.mkdir(parents=True, exist_ok=True)

        def run_git(*args, env_date=None):
            env = dict(os.environ)
            if env_date:
                env["GIT_AUTHOR_DATE"] = env_date
                env["GIT_COMMITTER_DATE"] = env_date
            subprocess.run(["git", *args], cwd=str(synth_dir), check=True, capture_output=True, env=env)

        import os
        run_git("init")
        run_git("config", "user.name", "Test Architect")
        run_git("config", "user.email", "arch@dnagraph.local")

        file_a = synth_dir / "order_service.py"
        file_b = synth_dir / "invoice_worker.py"

        # Commit 1 (antigo: 65 dias atrás)
        d1 = (datetime.now() - timedelta(days=65)).strftime("%Y-%m-%dT10:00:00")
        file_a.write_text("def process():\n    return 1\n", encoding="utf-8")
        file_b.write_text("def sync():\n    return 1\n", encoding="utf-8")
        run_git("add", ".")
        run_git("commit", "-m", "feat: initial order and invoice", env_date=d1)

        # Commit 2 (recente: 5 dias atrás, com mensagem de fix)
        d2 = (datetime.now() - timedelta(days=5)).strftime("%Y-%m-%dT14:00:00")
        file_a.write_text("def process():\n    # fix bug\n    return 2\n" + ("# line\n" * 20), encoding="utf-8")
        file_b.write_text("def sync():\n    return 2\n" + ("# line\n" * 10), encoding="utf-8")
        run_git("add", ".")
        run_git("commit", "-m", "fix: corrige erro no calculo de pedido", env_date=d2)

        # Commit 3 (recente: 2 dias atrás, outro fix)
        d3 = (datetime.now() - timedelta(days=2)).strftime("%Y-%m-%dT16:00:00")
        file_a.write_text("def process():\n    return 3\n" + ("# line\n" * 40), encoding="utf-8")
        file_b.write_text("def sync():\n    return 3\n" + ("# line\n" * 20), encoding="utf-8")
        run_git("add", ".")
        run_git("commit", "-m", "hotfix: bug critico de sincronizacao", env_date=d3)

        proj_id = "synth_repo_test"
        sqlite_index_service.upsert_file(proj_id, str(synth_dir), "order_service.py", "h1", "python", "code", 200)
        sqlite_index_service.upsert_file(proj_id, str(synth_dir), "invoice_worker.py", "h2", "python", "code", 150)

        global_git_service = GitAnalyzerService(index_service=sqlite_index_service)
        summary = global_git_service.analyze_and_index_git(synth_dir, proj_id)
        self.assertTrue(summary["is_git_repo"])
        self.assertEqual(summary["total_commits"], 3)

        churn_a = sqlite_index_service.get_file_churn(proj_id, "order_service.py")
        self.assertIsNotNone(churn_a)
        self.assertEqual(churn_a["commit_count"], 3)
        self.assertEqual(churn_a["fix_commits_count"], 2)
        self.assertAlmostEqual(churn_a["fix_ratio"], 2 / 3, places=3)
        self.assertGreater(churn_a["trend"], 0.0)
        self.assertIsNotNone(churn_a["first_commit_at"])
        self.assertIsNotNone(churn_a["last_committed_at"])

        # Verifica campo de risco cognitivo (H_git integrado + co_commits)
        rf = risk_engine_service.compute_risk_field(proj_id, synth_dir, lens="git")
        node_a = rf["nodes"].get("file:order_service.py")
        self.assertIsNotNone(node_a)
        self.assertAlmostEqual(node_a["fix_ratio"], 2 / 3, places=3)
        self.assertGreater(node_a["trend"], 0.0)
        self.assertGreater(node_a["git_risk"], 40.0)
        self.assertEqual(len(rf["co_commits"]), 1)
        self.assertAlmostEqual(rf["co_commits"][0]["strength"], 1.0, places=3)
        self.assertFalse(rf["co_commits"][0]["has_structural_edge"])

if __name__ == "__main__":
    unittest.main()
