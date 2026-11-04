import os
import re
import math
import subprocess
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple, Set, Pattern
from collections import defaultdict, Counter
from datetime import datetime, timezone
from app.services.sqlite_index_service import sqlite_index_service


class GitAnalyzerService:
    """
    Motor de Evolução Git & Inteligência Histórica do DNA Graph.
    Responsável por extrair histórico de commits, identificar correções (fix_ratio),
    calcular recência contínua, tendência de atividade (trend), normalização por percentil
    e acoplamento temporal cruzado com relações estruturais.
    """

    FIX_RE: Pattern = re.compile(
        r"\b(fix|bug|hotfix|corrig\w*|erro)\b",
        re.I
    )

    # Pesos documentados para o cálculo do indicador de risco Git.
    # fix_ratio possui peso superior ao volume bruto de linhas alteradas (churn),
    # sem dominar isoladamente o resultado.
    DEFAULT_RISK_WEIGHTS: Dict[str, float] = {
        "fix_ratio": 0.28,
        "frequency": 0.25,
        "recency": 0.20,
        "churn": 0.15,
        "trend": 0.12
    }

    def __init__(
        self,
        index_service=None,
        fix_pattern: Optional[Pattern] = None,
        recency_decay_days: float = 45.0,
        risk_weights: Optional[Dict[str, float]] = None
    ):
        self.index_service = index_service or sqlite_index_service
        self.fix_pattern: Pattern = fix_pattern or self.FIX_RE
        self.recency_decay_days: float = float(recency_decay_days) if recency_decay_days > 0 else 45.0
        self.risk_weights: Dict[str, float] = dict(self.DEFAULT_RISK_WEIGHTS)
        if risk_weights:
            self.risk_weights.update(risk_weights)

    def is_fix_message(self, message: Optional[str]) -> bool:
        """
        Avalia se a mensagem de commit indica uma potencial correção de defeito.
        Trata-se de um sinal heurístico baseado na mensagem de commit.
        """
        if not message:
            return False
        return bool(self.fix_pattern.search(message))

    def is_fix_commit(self, message: Optional[str]) -> bool:
        """Alias compatível para avaliação de commit de correção."""
        return self.is_fix_message(message)

    def _is_fix_commit(self, message: Optional[str]) -> bool:
        """Alias interno compatível para avaliação de commit de correção."""
        return self.is_fix_message(message)

    @staticmethod
    def _parse_commit_datetime(date_str: Optional[str]) -> Optional[datetime]:
        """
        Converte strings de data do Git (ISO 8601 ou YYYY-MM-DD HH:MM:SS)
        para datetime ingênuo (naive) em horário local/relativo para cálculos de janela.
        """
        if not date_str or not isinstance(date_str, str):
            return None
        s = date_str.strip()
        if not s:
            return None
        try:
            date_part = s[:19].replace("T", " ")
            return datetime.strptime(date_part, "%Y-%m-%d %H:%M:%S")
        except Exception:
            try:
                dt = datetime.fromisoformat(s)
                return dt.replace(tzinfo=None)
            except Exception:
                return None

    @staticmethod
    def _normalize_by_percentile(values: List[float]) -> List[float]:
        """
        Normaliza uma série de valores não-negativos para [0.0, 1.0] combinando
        ranking empírico de percentil (70%) com razão truncada no percentil 90 (30%).
        Isso evita que um único arquivo outlier achate a escala dos demais arquivos,
        mantendo sensibilidade tanto em repositórios pequenos quanto grandes.
        """
        n = len(values)
        if n == 0:
            return []
        max_v = max(values)
        if max_v <= 0:
            return [0.0] * n
        if n == 1:
            return [1.0 if values[0] > 0 else 0.0]

        sorted_vals = sorted(values)
        p90_idx = min(n - 1, int(math.ceil(0.90 * n)) - 1)
        p90_val = sorted_vals[p90_idx]
        if p90_val <= 0:
            p90_val = max_v

        # Calcula posição média (midpoint rank) para lidar com empates de forma justa
        result: List[float] = []
        for v in values:
            if v <= 0:
                result.append(0.0)
                continue
            less_count = sum(1 for sv in sorted_vals if sv < v)
            equal_count = sum(1 for sv in sorted_vals if sv == v)
            # Percentil empírico em [0.0, 1.0]
            rank_pos = less_count + (equal_count - 1) / 2.0
            pct_rank = rank_pos / float(n - 1)
            capped_ratio = min(1.0, v / float(p90_val))
            blended = (0.70 * pct_rank) + (0.30 * capped_ratio)
            result.append(min(max(blended, 0.0), 1.0))

        return result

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

    def get_branches(self, project_path: Path) -> Dict[str, Any]:
        """
        Lista todas as branches locais e remotas do repositório Git, identificando a branch atual (HEAD).
        """
        is_git, _, _ = self.get_git_repo_info(project_path)
        if not is_git:
            return {"current_branch": None, "branches": []}

        current_branch = None
        try:
            head_res = subprocess.run(
                ["git", "rev-parse", "--abbrev-ref", "HEAD"],
                cwd=str(project_path),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=5
            )
            if head_res.returncode == 0 and head_res.stdout.strip():
                current_branch = head_res.stdout.strip()
        except Exception:
            pass

        branches: List[Dict[str, Any]] = []
        seen_names: Set[str] = set()
        try:
            ref_res = subprocess.run(
                [
                    "git", "for-each-ref",
                    "--sort=-committerdate",
                    "--format=%(refname:short)|%(objectname:short)|%(committerdate:iso8601)|%(authorname)|%(subject)",
                    "refs/heads",
                    "refs/remotes"
                ],
                cwd=str(project_path),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=8
            )
            if ref_res.returncode == 0 and ref_res.stdout.strip():
                for line in ref_res.stdout.splitlines():
                    line_s = line.strip()
                    if not line_s:
                        continue
                    parts = line_s.split("|", 4)
                    b_name = parts[0].strip() if len(parts) > 0 else ""
                    if not b_name or b_name.endswith("/HEAD") or b_name == "origin":
                        continue
                    # Deduplica origin/<branch> se a branch local já foi listada
                    short_local = b_name.removeprefix("origin/")
                    if b_name.startswith("origin/") and short_local in seen_names:
                        continue
                    if b_name in seen_names:
                        continue
                    seen_names.add(b_name)
                    seen_names.add(short_local)
                    branches.append({
                        "name": b_name,
                        "commit_hash": parts[1] if len(parts) > 1 else "",
                        "committed_at": parts[2] if len(parts) > 2 else "",
                        "author_name": parts[3] if len(parts) > 3 else "",
                        "subject": parts[4] if len(parts) > 4 else "",
                        "is_current": (b_name == current_branch or short_local == current_branch),
                        "is_remote": b_name.startswith("origin/")
                    })
        except Exception:
            pass

        # Garante que a branch atual esteja no topo
        branches.sort(key=lambda b: (0 if b.get("is_current") else 1))
        return {
            "current_branch": current_branch or (branches[0]["name"] if branches else "main"),
            "branches": branches
        }

    def extract_raw_git_log(
        self,
        project_path: Path,
        max_commits: int = 500,
        branch: Optional[str] = None
    ) -> Tuple[List[Dict[str, Any]], Dict[str, List[Dict[str, Any]]], List[Set[str]]]:
        """
        Executa git log com formato delimitado e numstat para extrair commits e arquivos alterados.
        Marca cada commit e cada modificação de arquivo com is_fix.
        Suporta repositórios raiz, subpastas de monorepos e seleção explícita de branch.
        """
        commits: List[Dict[str, Any]] = []
        file_modifications = defaultdict(list)
        commit_file_sets: List[Set[str]] = []

        is_git, repo_root, subfolder_prefix = self.get_git_repo_info(project_path)
        if not is_git:
            return commits, file_modifications, commit_file_sets

        cmd = ["git", "log"]
        if branch and branch.strip():
            cmd.append(branch.strip())
        cmd.extend([
            "-n", str(max_commits),
            "--pretty=format:COMMIT|%H|%an|%ae|%ad|%s",
            "--date=iso",
            "--numstat",
            "--", "."
        ])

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
                c_is_fix = self.is_fix_message(c_msg)

                current_commit = {
                    "commit_hash": c_hash,
                    "author_name": c_author,
                    "author_email": c_email,
                    "committed_at": c_date_raw,
                    "message": c_msg,
                    "is_fix": c_is_fix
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
                        "message": current_commit["message"],
                        "is_fix": current_commit["is_fix"],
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
        file_modifications: Dict[str, List[Dict[str, Any]]],
        reference_now: Optional[datetime] = None,
        recency_decay_days: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """
        Calcula as métricas por arquivo:
        - fix_ratio = commits_fix / commit_count
        - recency = exp(-days_ago / decay_days) (padrão 45 dias)
        - trend = (churn_last_30d / 30) - (churn_previous_90d / 90)
        - first_commit_at e last_committed_at
        - risk_score normalizado por percentil (0..1) e git_risk_100 (0..100)
        """
        churn_records: List[Dict[str, Any]] = []
        if not file_modifications:
            return churn_records

        now = reference_now or datetime.now()
        decay_days = float(recency_decay_days) if (recency_decay_days and recency_decay_days > 0) else self.recency_decay_days

        intermediate: List[Dict[str, Any]] = []

        for rel_path, mods in file_modifications.items():
            if not mods:
                continue

            commit_count = len(mods)
            lines_added = sum(int(m.get("added", 0) or 0) for m in mods)
            lines_deleted = sum(int(m.get("deleted", 0) or 0) for m in mods)
            total_lines = lines_added + lines_deleted

            # Contabiliza commits de correção (via flag is_fix ou mensagem)
            commits_fix = 0
            for m in mods:
                if "is_fix" in m and m["is_fix"] is not None:
                    is_f = bool(m["is_fix"])
                else:
                    is_f = self.is_fix_message(m.get("message"))
                if is_f:
                    commits_fix += 1

            fix_ratio = round(commits_fix / float(commit_count), 4) if commit_count > 0 else 0.0

            # Identifica datas de primeiro e último commit e calcula janelas de tendência (30d vs 31-120d)
            dated_mods: List[Tuple[datetime, Dict[str, Any]]] = []
            churn_last_30d = 0
            churn_previous_90d = 0

            for m in mods:
                dt = self._parse_commit_datetime(m.get("committed_at"))
                if dt is not None:
                    dated_mods.append((dt, m))
                    days_ago_mod = max((now - dt).total_seconds() / 86400.0, 0.0)
                    mod_churn = int(m.get("added", 0) or 0) + int(m.get("deleted", 0) or 0)
                    if days_ago_mod <= 30.0:
                        churn_last_30d += mod_churn
                    elif days_ago_mod <= 120.0:
                        churn_previous_90d += mod_churn

            if dated_mods:
                # Ordena por data decrescente para garantir que last seja o mais recente e first o mais antigo
                dated_mods.sort(key=lambda pair: pair[0], reverse=True)
                last_dt, last_mod = dated_mods[0]
                first_dt, first_mod = dated_mods[-1]
                last_date_str = last_mod.get("committed_at", "")
                first_date_str = first_mod.get("committed_at", "")
                days_ago = max((now - last_dt).total_seconds() / 86400.0, 0.0)
                recency = round(math.exp(-days_ago / decay_days), 4)
                trend = round((churn_last_30d / 30.0) - (churn_previous_90d / 90.0), 4)
            else:
                last_mod = mods[0]
                first_mod = mods[-1]
                last_date_str = last_mod.get("committed_at", "") or None
                first_date_str = first_mod.get("committed_at", "") or None
                recency = 0.5
                trend = 0.0

            last_hash = last_mod.get("commit_hash", "")
            last_author = last_mod.get("author_name", "")

            intermediate.append({
                "relative_path": rel_path.replace("\\", "/"),
                "commit_count": commit_count,
                "lines_added": lines_added,
                "lines_deleted": lines_deleted,
                "total_lines": total_lines,
                "last_commit_hash": last_hash,
                "last_committed_at": last_date_str,
                "first_commit_at": first_date_str,
                "last_author": last_author,
                "fix_commits_count": commits_fix,
                "fix_ratio": fix_ratio,
                "recency": recency,
                "trend": trend
            })

        if not intermediate:
            return churn_records

        # Normalização por percentil para evitar achatamento por outliers
        freq_scores = self._normalize_by_percentile([ float(item["commit_count"]) for item in intermediate ])
        churn_scores = self._normalize_by_percentile([ float(item["total_lines"]) for item in intermediate ])
        pos_trends = [ max(0.0, float(item["trend"] or 0.0)) for item in intermediate ]
        trend_scores = self._normalize_by_percentile(pos_trends)

        w_fix = self.risk_weights.get("fix_ratio", 0.28)
        w_freq = self.risk_weights.get("frequency", 0.25)
        w_rec = self.risk_weights.get("recency", 0.20)
        w_churn = self.risk_weights.get("churn", 0.15)
        w_trend = self.risk_weights.get("trend", 0.12)

        for idx, item in enumerate(intermediate):
            f_score = freq_scores[idx]
            c_score = churn_scores[idx]
            t_score = trend_scores[idx]
            r_weight = float(item["recency"])
            fix_r = float(item["fix_ratio"])

            raw_combined = (
                (w_fix * fix_r)
                + (w_freq * f_score)
                + (w_rec * r_weight)
                + (w_churn * c_score)
                + (w_trend * t_score)
            )
            risk_score = round(min(max(raw_combined, 0.0), 1.0), 3)
            git_risk_100 = round(risk_score * 100.0, 1)

            if risk_score >= 0.65 or (f_score >= 0.85 and r_weight >= 0.6):
                risk_level = "critical"
            elif risk_score >= 0.40 or (f_score >= 0.55 and r_weight >= 0.4):
                risk_level = "high"
            elif risk_score >= 0.20:
                risk_level = "medium"
            else:
                risk_level = "low"

            churn_records.append({
                "relative_path": item["relative_path"],
                "commit_count": item["commit_count"],
                "lines_added": item["lines_added"],
                "lines_deleted": item["lines_deleted"],
                "last_commit_hash": item["last_commit_hash"],
                "last_committed_at": item["last_committed_at"],
                "first_commit_at": item["first_commit_at"],
                "last_author": item["last_author"],
                "fix_commits_count": item["fix_commits_count"],
                "fix_ratio": item["fix_ratio"],
                "recency": item["recency"],
                "trend": item["trend"],
                "risk_score": risk_score,
                "git_risk_100": git_risk_100,
                "risk_level": risk_level
            })

        churn_records.sort(key=lambda x: (x["risk_score"], x["commit_count"]), reverse=True)
        return churn_records

    def calculate_temporal_coupling(
        self,
        commit_file_sets: List[Set[str]],
        min_co_commits: int = 2,
        file_commit_counts: Optional[Dict[str, int]] = None,
        structural_pairs: Optional[Set[Tuple[str, str]]] = None
    ) -> List[Dict[str, Any]]:
        """
        Calcula acoplamento temporal (arquivos frequentemente comitados juntos).
        Calcula strength = co_count / min(commits_a, commits_b) em [0, 1] e
        identifica se existe aresta estrutural conhecida (has_structural_edge).
        """
        co_counts = Counter()
        set_file_counts = Counter()

        for file_set in commit_file_sets:
            normalized_set = {f.replace("\\", "/") for f in file_set if f}
            for f in normalized_set:
                set_file_counts[f] += 1

            if 2 <= len(normalized_set) <= 30:
                sorted_files = sorted(list(normalized_set))
                for i in range(len(sorted_files)):
                    for j in range(i + 1, len(sorted_files)):
                        pair = (sorted_files[i], sorted_files[j])
                        co_counts[pair] += 1

        co_commit_records = []
        for (f_a, f_b), count in co_counts.most_common(100):
            if count >= min_co_commits:
                commits_a = max(
                    (file_commit_counts or {}).get(f_a, 0),
                    set_file_counts.get(f_a, 0),
                    count
                )
                commits_b = max(
                    (file_commit_counts or {}).get(f_b, 0),
                    set_file_counts.get(f_b, 0),
                    count
                )
                denom = max(min(commits_a, commits_b), count, 1)
                strength = round(min(max(count / float(denom), 0.0), 1.0), 4)
                has_struct = bool(structural_pairs and ((f_a, f_b) in structural_pairs or (f_b, f_a) in structural_pairs))

                co_commit_records.append({
                    "file_a": f_a,
                    "file_b": f_b,
                    "co_commit_count": count,
                    "co_count": count,
                    "strength": strength,
                    "has_structural_edge": has_struct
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
            "-n", str(max_commits),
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
                msg = parts[5] if len(parts) > 5 else ""
                commits.append({
                    "commit_hash": parts[1] if len(parts) > 1 else "",
                    "author_name": parts[2] if len(parts) > 2 else "",
                    "author_email": parts[3] if len(parts) > 3 else "",
                    "committed_at": parts[4] if len(parts) > 4 else "",
                    "message": msg,
                    "is_fix": self.is_fix_message(msg)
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
            "-n", str(max_commits),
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
                        msg = parts[5] if len(parts) > 5 else ""
                        commits.append({
                            "commit_hash": parts[1] if len(parts) > 1 else "",
                            "author_name": parts[2] if len(parts) > 2 else "",
                            "author_email": parts[3] if len(parts) > 3 else "",
                            "committed_at": parts[4] if len(parts) > 4 else "",
                            "message": msg,
                            "is_fix": self.is_fix_message(msg)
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
        Pipeline completo: extrai log do git, calcula churn, recência contínua,
        fix_ratio, trend e co-commits com cruzamento estrutural,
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

        file_commit_counts = {c["relative_path"]: c["commit_count"] for c in churn_records}
        structural_pairs = self.index_service.get_structural_file_pairs(proj_id)
        co_commits = self.calculate_temporal_coupling(
            commit_sets,
            file_commit_counts=file_commit_counts,
            structural_pairs=structural_pairs
        )

        commit_file_records = []
        for rel_path, mods in file_mods.items():
            for m in mods:
                commit_file_records.append({
                    "commit_hash": m["commit_hash"],
                    "relative_path": rel_path,
                    "lines_added": m.get("added", 0),
                    "lines_deleted": m.get("deleted", 0),
                    "is_fix": bool(m.get("is_fix"))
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

    def get_commits_for_branch(
        self,
        project_path: Path,
        branch: Optional[str],
        file_paths: List[str],
        limit_per_file: int = 4,
        max_total_commits: int = 18
    ) -> Dict[str, Any]:
        """
        Extrai commits e arestas de modificação diretamente de uma branch específica via Git,
        retornando a mesma estrutura deduplicada de get_commits_for_files.
        """
        raw_commits, file_mods, _ = self.extract_raw_git_log(
            project_path=project_path,
            max_commits=max(80, max_total_commits * 5),
            branch=branch
        )
        if not raw_commits:
            return {"commits": [], "edges": []}

        clean_filter = set(file_paths) if file_paths else None
        commit_lookup = {c["commit_hash"]: c for c in raw_commits}
        commit_files_lookup: Dict[str, List[Tuple[str, Dict[str, Any]]]] = defaultdict(list)

        for rel_p, mods in file_mods.items():
            if clean_filter and rel_p not in clean_filter:
                continue
            for m in mods:
                commit_files_lookup[m["commit_hash"]].append((rel_p, m))

        commit_map: Dict[str, Dict[str, Any]] = {}
        edges: List[Dict[str, Any]] = []
        commits_per_file: Dict[str, int] = defaultdict(int)

        # Percorre os commits na ordem cronológica reversa da branch
        for c in raw_commits:
            c_hash = c["commit_hash"]
            touched_in_commit = commit_files_lookup.get(c_hash, [])
            if not touched_in_commit:
                continue

            for rel_path, m in touched_in_commit:
                if commits_per_file[rel_path] >= limit_per_file:
                    continue
                if c_hash not in commit_map and len(commit_map) >= max_total_commits:
                    continue

                commits_per_file[rel_path] += 1
                is_fix_flag = bool(c.get("is_fix"))
                added = int(m.get("added", 0) or 0)
                deleted = int(m.get("deleted", 0) or 0)

                if c_hash not in commit_map:
                    commit_map[c_hash] = {
                        "id": f"commit:{c_hash}",
                        "commit_hash": c_hash,
                        "short_hash": c_hash[:8],
                        "name": f"commit {c_hash[:8]}",
                        "label": c_hash[:8],
                        "type": "commit",
                        "branch": branch,
                        "is_fix": is_fix_flag,
                        "author_name": c.get("author_name", ""),
                        "author_email": c.get("author_email", ""),
                        "committed_at": c.get("committed_at", ""),
                        "message": c.get("message", ""),
                        "files_changed_count": c.get("files_changed_count", len(touched_in_commit)),
                        "total_lines_added": 0,
                        "total_lines_deleted": 0
                    }

                commit_map[c_hash]["total_lines_added"] += added
                commit_map[c_hash]["total_lines_deleted"] += deleted

                edges.append({
                    "id": f"rel:commit:{c_hash}->file:{rel_path}",
                    "source": f"commit:{c_hash}",
                    "target": f"file:{rel_path}",
                    "relative_path": rel_path,
                    "type": "modifica",
                    "is_fix": is_fix_flag,
                    "label": f"+{added}/-{deleted}",
                    "lines_added": added,
                    "lines_deleted": deleted
                })

        return {
            "commits": list(commit_map.values()),
            "edges": edges
        }


git_analyzer_service = GitAnalyzerService()
