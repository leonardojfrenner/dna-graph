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

if __name__ == "__main__":
    unittest.main()
