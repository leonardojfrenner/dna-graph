import os
import subprocess
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple, Set
from collections import defaultdict, Counter
from datetime import datetime, timezone
from app.services.sqlite_index_service import sqlite_index_service

class GitAnalyzerService:
    def __init__(self, index_service=None):
        self.index_service = index_service or sqlite_index_service

    def get_git_repo_info(self, project_path: Path) -> Tuple[bool, Optional[Path], str]:
        """
        Identifica se project_path é um repositório git ou uma subpasta de um repositório git (monorepo).
        Retorna: (is_git, repo_root, subfolder_prefix)
        """
        try:
            res = subprocess.run(
                ["git", "rev-parse", "--show-toplevel"],
                cwd=str(project_path),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=5
            )
            if res.returncode == 0 and res.stdout.strip():
                toplevel_str = res.stdout.strip().replace("/", "\\")
                toplevel = Path(toplevel_str)
                try:
                    rel_prefix = project_path.resolve().relative_to(toplevel.resolve()).as_posix()
                    if rel_prefix == ".":
                        rel_prefix = ""
                except ValueError:
                    rel_prefix = ""
                return True, toplevel, rel_prefix
        except Exception:
            pass
        return False, None, ""

    def is_git_repo(self, project_path: Path) -> bool:
        is_git, _, _ = self.get_git_repo_info(project_path)
        return is_git

    def extract_raw_git_log(
        self,
        project_path: Path,
        max_commits: int = 500
    ) -> Tuple[List[Dict[str, Any]], Dict[str, List[Dict[str, Any]]], List[Set[str]]]:
        """
        Executa git log com formato delimitado e numstat para extrair commits e arquivos alterados.
        Suporta repositórios raiz e subpastas de monorepos.
        """
        commits: List[Dict[str, Any]] = []
        file_modifications = defaultdict(list)
        commit_file_sets: List[Set[str]] = []

        is_git, repo_root, subfolder_prefix = self.get_git_repo_info(project_path)
        if not is_git:
            return commits, file_modifications, commit_file_sets

        cmd = [
            "git", "log",
            f"-n", str(max_commits),
            "--pretty=format:COMMIT|%H|%an|%ae|%ad|%s",
            "--date=iso",
            "--numstat",
            "--", "."
        ]

        try:
            res = subprocess.run(
                cmd,
                cwd=str(project_path),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=30
            )
            if res.returncode != 0 or not res.stdout.strip():
                return commits, file_modifications, commit_file_sets
        except Exception:
            return commits, file_modifications, commit_file_sets

        current_commit = None
        current_files: Set[str] = set()

        for line in res.stdout.splitlines():
            line_str = line.strip()
            if not line_str:
                continue

            if line_str.startswith("COMMIT|"):
                # Salva commit anterior
                if current_commit:
                    current_commit["files_changed_count"] = len(current_files)
                    commits.append(current_commit)
                    if current_files:
                        commit_file_sets.append(current_files)

                parts = line_str.split("|", 5)
                c_hash = parts[1] if len(parts) > 1 else ""
                c_author = parts[2] if len(parts) > 2 else ""
                c_email = parts[3] if len(parts) > 3 else ""
                c_date_raw = parts[4] if len(parts) > 4 else ""
                c_msg = parts[5] if len(parts) > 5 else ""

                current_commit = {
                    "commit_hash": c_hash,
                    "author_name": c_author,
                    "author_email": c_email,
                    "committed_at": c_date_raw,
                    "message": c_msg
                }
                current_files = set()
            elif current_commit and "\t" in line_str:
                parts = line_str.split("\t")
                if len(parts) >= 3:
                    added_str, deleted_str, raw_path = parts[0], parts[1], parts[2]
                    clean_path = raw_path.replace("\\", "/")
                    if " => " in clean_path:
                        if "{" in clean_path and "}" in clean_path:
                            prefix = clean_path.split("{")[0]
                            suffix = clean_path.split("}")[1]
                            new_mid = clean_path.split("{")[1].split("}")[0].split(" => ")[1]
                            clean_path = f"{prefix}{new_mid}{suffix}"
                        else:
                            clean_path = clean_path.split(" => ")[-1]

                    # Se project_path for uma subpasta do repo, remove o prefixo da subpasta
                    if subfolder_prefix:
                        if clean_path.startswith(f"{subfolder_prefix}/"):
                            clean_path = clean_path[len(subfolder_prefix) + 1:]
                        elif clean_path == subfolder_prefix:
                            continue
                        else:
                            # Arquivo de fora da subpasta
                            continue

                    added = int(added_str) if added_str.isdigit() else 0
                    deleted = int(deleted_str) if deleted_str.isdigit() else 0

                    current_files.add(clean_path)
                    file_modifications[clean_path].append({
                        "commit_hash": current_commit["commit_hash"],
                        "author_name": current_commit["author_name"],
                        "committed_at": current_commit["committed_at"],
                        "added": added,
                        "deleted": deleted
                    })

        # Adiciona último commit
        if current_commit:
            current_commit["files_changed_count"] = len(current_files)
            commits.append(current_commit)
            if current_files:
                commit_file_sets.append(current_files)

        return commits, file_modifications, commit_file_sets

    def calculate_churn_and_hotspots(
        self,
        file_modifications: Dict[str, List[Dict[str, Any]]]
    ) -> List[Dict[str, Any]]:
        """
        Calcula as métricas de churn, recência e score de calor (hotspots) para cada arquivo.
        """
        churn_records = []
        if not file_modifications:
            return churn_records

        now = datetime.now()
        max_commits = max(max((len(mods) for mods in file_modifications.values()), default=1), 1)
        max_lines = max(max((sum(m["added"] + m["deleted"] for m in mods) for mods in file_modifications.values()), default=1), 1)

        for rel_path, mods in file_modifications.items():
            commit_count = len(mods)
            lines_added = sum(m["added"] for m in mods)
            lines_deleted = sum(m["deleted"] for m in mods)
            total_lines = lines_added + lines_deleted

            last_mod = mods[0] if mods else {}
            last_hash = last_mod.get("commit_hash", "")
            last_date_str = last_mod.get("committed_at", "")
            last_author = last_mod.get("author_name", "")

            # Peso de recência
            recency_weight = 0.5
            if last_date_str:
                try:
                    date_part = last_date_str[:19]
                    last_dt = datetime.strptime(date_part, "%Y-%m-%d %H:%M:%S")
                    days_ago = max((now - last_dt).days, 0)
                    if days_ago <= 7:
                        recency_weight = 1.0
                    elif days_ago <= 30:
                        recency_weight = 0.8
                    elif days_ago <= 90:
                        recency_weight = 0.5
                    elif days_ago <= 180:
                        recency_weight = 0.3
                    else:
                        recency_weight = 0.1
                except Exception:
                    recency_weight = 0.5

            freq_score = commit_count / max_commits
            churn_score = total_lines / max_lines

            risk_score = round(
                (0.50 * freq_score + 0.25 * churn_score + 0.25 * recency_weight),
                3
            )
            risk_score = min(max(risk_score, 0.0), 1.0)

            if risk_score >= 0.65 or commit_count >= (max_commits * 0.7):
                risk_level = "critical"
            elif risk_score >= 0.40 or commit_count >= (max_commits * 0.4):
                risk_level = "high"
            elif risk_score >= 0.20:
                risk_level = "medium"
            else:
                risk_level = "low"

            churn_records.append({
                "relative_path": rel_path,
                "commit_count": commit_count,
                "lines_added": lines_added,
                "lines_deleted": lines_deleted,
                "last_commit_hash": last_hash,
                "last_committed_at": last_date_str,
                "last_author": last_author,
                "risk_score": risk_score,
                "risk_level": risk_level
            })

        churn_records.sort(key=lambda x: (x["risk_score"], x["commit_count"]), reverse=True)
        return churn_records

    def calculate_temporal_coupling(
        self,
        commit_file_sets: List[Set[str]],
        min_co_commits: int = 2
    ) -> List[Dict[str, Any]]:
        """
        Calcula acoplamento temporal (arquivos frequentemente comitados juntos).
        """
        co_counts = Counter()

        for file_set in commit_file_sets:
            if 2 <= len(file_set) <= 30:
                sorted_files = sorted(list(file_set))
                for i in range(len(sorted_files)):
                    for j in range(i + 1, len(sorted_files)):
                        pair = (sorted_files[i], sorted_files[j])
                        co_counts[pair] += 1

        co_commit_records = []
        for (f_a, f_b), count in co_counts.most_common(100):
            if count >= min_co_commits:
                co_commit_records.append({
                    "file_a": f_a,
                    "file_b": f_b,
                    "co_commit_count": count
                })

        return co_commit_records

    def get_file_commits(
        self,
        project_path: Path,
        relative_path: str,
        max_commits: int = 15
    ) -> List[Dict[str, Any]]:
        """
        Retorna histórico de commits específicos que alteraram um determinado arquivo.
        """
        is_git, repo_root, subfolder_prefix = self.get_git_repo_info(project_path)
        if not is_git:
            return []

        target_path = relative_path.replace("\\", "/")
        if subfolder_prefix:
            target_path = f"{subfolder_prefix}/{target_path}"

        cmd = [
            "git", "log",
            f"-n", str(max_commits),
            "--pretty=format:COMMIT|%H|%an|%ae|%ad|%s",
            "--date=iso",
            "--", target_path
        ]

        try:
            cwd = str(repo_root) if repo_root else str(project_path)
            res = subprocess.run(
                cmd,
                cwd=cwd,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=10
            )
            if res.returncode != 0:
                return []
        except Exception:
            return []

        commits = []
        for line in res.stdout.splitlines():
            line_str = line.strip()
            if line_str.startswith("COMMIT|"):
                parts = line_str.split("|", 5)
                commits.append({
                    "commit_hash": parts[1] if len(parts) > 1 else "",
                    "author_name": parts[2] if len(parts) > 2 else "",
                    "author_email": parts[3] if len(parts) > 3 else "",
                    "committed_at": parts[4] if len(parts) > 4 else "",
                    "message": parts[5] if len(parts) > 5 else ""
                })

        return commits

    def get_symbol_commits(
        self,
        project_path: Path,
        relative_path: str,
        symbol_name: str,
        max_commits: int = 10
    ) -> List[Dict[str, Any]]:
        """
        Busca commits que alteraram diretamente um determinado símbolo (via pickaxe git log -S).
        Se não encontrar nenhum ou falhar, faz fallback para os commits do arquivo.
        """
        is_git, repo_root, subfolder_prefix = self.get_git_repo_info(project_path)
        if not is_git or not symbol_name:
            return self.get_file_commits(project_path, relative_path, max_commits)

        target_path = relative_path.replace("\\", "/")
        if subfolder_prefix:
            target_path = f"{subfolder_prefix}/{target_path}"

        cmd = [
            "git", "log",
            f"-n", str(max_commits),
            "-S", symbol_name,
            "--pretty=format:COMMIT|%H|%an|%ae|%ad|%s",
            "--date=iso",
            "--", target_path
        ]

        try:
            cwd = str(repo_root) if repo_root else str(project_path)
            res = subprocess.run(
                cmd,
                cwd=cwd,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=10
            )
            if res.returncode == 0 and res.stdout.strip():
                commits = []
                for line in res.stdout.splitlines():
                    line_str = line.strip()
                    if line_str.startswith("COMMIT|"):
                        parts = line_str.split("|", 5)
                        commits.append({
                            "commit_hash": parts[1] if len(parts) > 1 else "",
                            "author_name": parts[2] if len(parts) > 2 else "",
                            "author_email": parts[3] if len(parts) > 3 else "",
                            "committed_at": parts[4] if len(parts) > 4 else "",
                            "message": parts[5] if len(parts) > 5 else ""
                        })
                if commits:
                    return commits
        except Exception:
            pass

        return self.get_file_commits(project_path, relative_path, max_commits)

    def analyze_and_index_git(
        self,
        project_path: Path,
        project_id: Optional[str] = None,
        max_commits: int = 500
    ) -> Dict[str, Any]:
        """
        Pipeline completo: extrai log do git, calcula churn, recência e co-commits,
        e persiste atomicamente no SQLite com isolamento por project_id.
        """
        proj_id = self.index_service.normalize_project_id(project_id or project_path)

        if not self.is_git_repo(project_path):
            return {
                "project_id": proj_id,
                "is_git_repo": False,
                "total_commits": 0,
                "total_authors": 0,
                "hotspots_count": 0,
                "co_commits_count": 0
            }

        commits, file_mods, commit_sets = self.extract_raw_git_log(project_path, max_commits)
        churn_records = self.calculate_churn_and_hotspots(file_mods)
        co_commits = self.calculate_temporal_coupling(commit_sets)

        commit_file_records = []
        for rel_path, mods in file_mods.items():
            for m in mods:
                commit_file_records.append({
                    "commit_hash": m["commit_hash"],
                    "relative_path": rel_path,
                    "lines_added": m.get("added", 0),
                    "lines_deleted": m.get("deleted", 0)
                })

        self.index_service.save_git_analysis(proj_id, commits, churn_records, co_commits, commit_file_records)

        summary = self.index_service.get_git_summary(proj_id)
        summary.update({
            "is_git_repo": True,
            "hotspots_count": len(churn_records),
            "co_commits_count": len(co_commits)
        })
        return summary

    def get_commit_diff(
        self,
        project_path: Path,
        commit_hash: str,
        relative_path: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Retorna o diff unificado de um commit (para o commit inteiro ou para um arquivo específico).
        """
        is_git, repo_root, subfolder_prefix = self.get_git_repo_info(project_path)
        if not is_git:
            return {"commit_hash": commit_hash, "diff": "", "error": "Not a git repo"}

        cmd = ["git", "show", "--patch", commit_hash]
        if relative_path:
            clean_path = relative_path.replace("\\", "/")
            if subfolder_prefix:
                clean_path = f"{subfolder_prefix}/{clean_path}"
            cmd.extend(["--", clean_path])

        try:
            cwd = str(repo_root) if repo_root else str(project_path)
            res = subprocess.run(
                cmd,
                cwd=cwd,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=15
            )
            return {
                "commit_hash": commit_hash,
                "relative_path": relative_path,
                "diff": res.stdout,
                "error": None if res.returncode == 0 else res.stderr
            }
        except Exception as e:
            return {
                "commit_hash": commit_hash,
                "relative_path": relative_path,
                "diff": "",
                "error": str(e)
            }

git_analyzer_service = GitAnalyzerService()
