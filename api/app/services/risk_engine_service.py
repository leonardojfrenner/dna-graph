import re
import math
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple, Set
from app.services.sqlite_index_service import sqlite_index_service
from app.services.topology_engine_service import topology_engine_service

class RiskEngineService:
    """
    Motor Tensorial de Criticidade Cognitiva (Cognitive Risk Heat Field).
    Calcula a gravidade composta por nó e difusão de calor no grafo
    unificando AST, Git Churn e a Mente Declarativa (.dna-graph/regions/).
    100% dinâmico e agnóstico de domínios.
    """

    # Palavras-chave agnósticas de anti-patterns / vulnerabilidades arquiteturais
    GOVERNANCE_TERMS = {
        "tenant", "multi-tenant", "permission", "authorization", "bypass",
        "rbac", "acl", "access", "company_id", "scope", "role"
    }

    RESILIENCE_TERMS = {
        "transaction", "begintransaction", "rollback", "commit", "sync",
        "timeout", "circuit", "retry", "fallback", "queue", "blocking",
        "external", "provider", "client", "http", "api", "remote"
    }

    def compute_risk_field(
        self,
        project_id: str,
        project_path: Path,
        lens: str = "all"
    ) -> Dict[str, Any]:
        """
        Gera o campo de gravidade cognitiva térmica para todos os nós e arestas.
        Lentes suportadas: 'all', 'governance', 'resilience', 'opacity'.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)

        # 1. Carrega arquivos e conexões do SQLite
        all_files = sqlite_index_service.get_project_files(proj_id)
        if not all_files:
            return {
                "project_id": proj_id,
                "lens": lens,
                "nodes": {},
                "edges": [],
                "co_commits": [],
                "macro_regions": {},
                "top_hotspots": [],
                "max_risk_score": 0.0,
                "average_project_risk": 0.0
            }

        file_id_map = {f["id"]: f for f in all_files}
        path_to_file = {f["relative_path"]: f for f in all_files}

        # 2. Carrega métricas de Git Churn (todos os arquivos indexados do projeto)
        churn_data = {c["relative_path"]: c for c in sqlite_index_service.get_all_hotspots(proj_id, limit=10000)}

        # 3. Carrega topologia e relações (graus de entrada / saída)
        with sqlite_index_service.get_connection() as conn:
            rel_rows = conn.execute("""
                SELECT source_file_id, target_file_id, relation_type
                FROM relations
                WHERE project_id = ? AND target_file_id IS NOT NULL;
            """, (proj_id,)).fetchall()

        fan_in: Dict[int, int] = {}
        fan_out: Dict[int, int] = {}
        adjacency: Dict[int, List[int]] = {}

        for src_id, tgt_id, _ in rel_rows:
            fan_out[src_id] = fan_out.get(src_id, 0) + 1
            fan_in[tgt_id] = fan_in.get(tgt_id, 0) + 1
            if src_id not in adjacency:
                adjacency[src_id] = []
            adjacency[src_id].append(tgt_id)

        # 4. Inspeciona e extrai evidências de .dna-graph/regions/*.md
        cognitive_data = self._extract_cognitive_regions_knowledge(project_path, proj_id)

        # 5. Calcula pontuação de risco bruto para cada nó de arquivo
        nodes_risk: Dict[str, Dict[str, Any]] = {}
        raw_scores: Dict[int, float] = {}

        for f in all_files:
            fid = f["id"]
            rel_path = f["relative_path"]
            node_id = f"file:{rel_path}"

            # AST Score: Centralidade e impacto estrutural
            in_deg = fan_in.get(fid, 0)
            out_deg = fan_out.get(fid, 0)
            ast_raw = min(100.0, (in_deg * 8.0) + (out_deg * 3.0))

            # Git Score (H_git): Combina risk_score (percentil), fix_ratio e tendência (trend) em escala 0-100
            churn_info = churn_data.get(rel_path, {})
            git_raw = 0.0
            fix_ratio_val: Optional[float] = None
            trend_val: Optional[float] = None
            first_commit_val: Optional[str] = None
            last_commit_val: Optional[str] = None
            commit_count_val: int = 0
            recency_val: Optional[float] = None
            git_reasons: List[str] = []

            if churn_info:
                commit_count_val = int(churn_info.get("commit_count") or 0)
                fix_ratio_val = churn_info.get("fix_ratio")
                trend_val = churn_info.get("trend")
                first_commit_val = churn_info.get("first_commit_at")
                last_commit_val = churn_info.get("last_committed_at")
                recency_val = churn_info.get("recency")

                level = churn_info.get("risk_level", "low")
                level_mult = {"critical": 100.0, "high": 75.0, "medium": 45.0, "low": 15.0}.get(level, 15.0)
                churn_lines = min(500, (churn_info.get("lines_added") or 0) + (churn_info.get("lines_deleted") or 0))
                legacy_base = min(100.0, (level_mult * 0.7) + ((churn_lines / 500.0) * 30.0))

                r_score_norm = churn_info.get("risk_score")
                git_risk_100_col = churn_info.get("git_risk_100")
                if git_risk_100_col is not None and float(git_risk_100_col) > 0:
                    base_git = max(min(100.0, float(git_risk_100_col)), legacy_base * 0.65)
                elif r_score_norm is not None and float(r_score_norm) > 0:
                    r_val = float(r_score_norm)
                    r_100 = r_val * 100.0 if r_val <= 1.0 else min(100.0, r_val)
                    base_git = max(r_100, legacy_base * 0.65)
                else:
                    base_git = legacy_base

                if fix_ratio_val is not None or trend_val is not None:
                    fix_score_100 = float(fix_ratio_val or 0.0) * 100.0
                    t_num = float(trend_val or 0.0)
                    if t_num > 0:
                        # Aumento de atividade recente aquece H_git
                        trend_boost_100 = min(100.0, math.tanh(t_num / 2.5) * 100.0)
                        trend_Penalty = 0.0
                    elif t_num < 0:
                        trend_boost_100 = 0.0
                        trend_Penalty = min(12.0, abs(t_num) * 4.0)
                    else:
                        trend_boost_100 = 0.0
                        trend_Penalty = 0.0

                    combined_git = (base_git * 0.55) + (fix_score_100 * 0.30) + (trend_boost_100 * 0.15) - trend_Penalty
                    # Preserva piso proporcional ao base_git quando há intensa atividade recente mesmo sem fixes
                    git_raw = min(100.0, max(0.0, combined_git, base_git * 0.75))
                else:
                    git_raw = base_git

                if fix_ratio_val is not None and float(fix_ratio_val) >= 0.30 and commit_count_val >= 2:
                    git_reasons.append(f"Histórico de correções elevado ({int(round(float(fix_ratio_val) * 100))}% fixes)")
                if trend_val is not None and float(trend_val) > 0.3:
                    git_reasons.append(f"Atividade Git aquecendo (+{float(trend_val):.2f}/dia)")

            # Cognitive Score: Fatos observados e lacunas
            cog_info = self._evaluate_file_cognitive_profile(rel_path, cognitive_data, lens)
            cog_raw = cog_info["score"]
            unknown_raw = min(100.0, cog_info["unknown_count"] * 25.0)
            combined_reasons = (cog_info["reasons"] + git_reasons)[:5]

            # Ponderação por Lente
            if lens == "governance":
                total = (cog_info["gov_score"] * 0.70) + (ast_raw * 0.20) + (git_raw * 0.10)
            elif lens == "resilience":
                total = (cog_info["res_score"] * 0.65) + (git_raw * 0.20) + (ast_raw * 0.15)
            elif lens == "opacity":
                total = (unknown_raw * 0.65) + (git_raw * 0.20) + (ast_raw * 0.15)
            elif lens == "git":
                total = (git_raw * 0.75) + (ast_raw * 0.15) + (cog_raw * 0.10)
            else:  # "all"
                total = (ast_raw * 0.25) + (git_raw * 0.30) + (cog_raw * 0.30) + (unknown_raw * 0.15)

            total = max(0.0, min(100.0, round(total, 1)))
            raw_scores[fid] = total

            nodes_risk[node_id] = {
                "node_id": node_id,
                "relative_path": rel_path,
                "total_risk": total,
                "ast_risk": round(ast_raw, 1),
                "git_risk": round(git_raw, 1),
                "cognitive_risk": round(cog_raw, 1),
                "unknown_risk": round(unknown_raw, 1),
                "unknown_count": cog_info["unknown_count"],
                "risk_reasons": combined_reasons,
                "region": f.get("region") or "backend",
                "file_id": fid,
                "fix_ratio": round(float(fix_ratio_val), 4) if fix_ratio_val is not None else None,
                "trend": round(float(trend_val), 4) if trend_val is not None else None,
                "first_commit_at": first_commit_val,
                "last_committed_at": last_commit_val,
                "commit_count": commit_count_val,
                "recency": round(float(recency_val), 4) if recency_val is not None else None
            }

        # 6. Difusão Térmica no Grafo (Heat Conduction)
        diffused_scores = self._apply_heat_diffusion(raw_scores, adjacency)

        # Atualiza métricas térmicas pós-difusão
        for fid, final_temp in diffused_scores.items():
            f = file_id_map.get(fid)
            if not f:
                continue
            node_id = f"file:{f['relative_path']}"
            if node_id in nodes_risk:
                score = round(final_temp, 1)
                nodes_risk[node_id]["total_risk"] = score
                level, color, core_temp, blur_radius = self._score_to_visual_attributes(score)
                nodes_risk[node_id]["risk_level"] = level
                nodes_risk[node_id]["heat_color"] = color
                nodes_risk[node_id]["core_temp"] = core_temp
                nodes_risk[node_id]["blur_radius"] = blur_radius

        # 6.1 Agregação de Risco por Componente Estrutural (Macro Nodes: comp:...)
        comp_files_map: Dict[str, List[Dict[str, Any]]] = {}
        for node_id, n_data in list(nodes_risk.items()):
            rel_p = n_data.get("relative_path")
            if not rel_p:
                continue
            c_id = topology_engine_service.get_structural_component_for_path(rel_p)
            if c_id not in comp_files_map:
                comp_files_map[c_id] = []
            comp_files_map[c_id].append(n_data)

        for c_id, c_files in comp_files_map.items():
            if not c_files:
                continue
            max_r = max(cf["total_risk"] for cf in c_files)
            avg_r = sum(cf["total_risk"] for cf in c_files) / len(c_files)
            # Component total risk dá peso alto ao pico de risco dentro dele (70%) e à média (30%)
            c_total = round((max_r * 0.70) + (avg_r * 0.30), 1)
            c_level, c_color, c_temp, c_blur = self._score_to_visual_attributes(c_total)

            top_cf = sorted(c_files, key=lambda x: x["total_risk"], reverse=True)[:3]
            reasons = []
            for cf in top_cf:
                if cf["total_risk"] >= 30.0:
                    file_basename = Path(cf["relative_path"]).name
                    first_reason = cf["risk_reasons"][0] if cf.get("risk_reasons") else "Alta criticidade"
                    reasons.append(f"{file_basename} (risco {cf['total_risk']:.0f}): {first_reason}")

            if not reasons and top_cf:
                reasons = top_cf[0].get("risk_reasons", [])

            c_ast = round(sum(cf["ast_risk"] for cf in c_files) / len(c_files), 1)
            c_git = round(sum(cf["git_risk"] for cf in c_files) / len(c_files), 1)
            c_cog = round(sum(cf["cognitive_risk"] for cf in c_files) / len(c_files), 1)
            c_unk = round(sum(cf["unknown_risk"] for cf in c_files) / len(c_files), 1)
            c_unk_count = sum(cf.get("unknown_count", 0) for cf in c_files)
            c_reg = c_files[0].get("region", "backend")

            # Agrega métricas Git do componente a partir dos arquivos com histórico
            files_with_fix = [cf["fix_ratio"] for cf in c_files if cf.get("fix_ratio") is not None]
            c_fix_ratio = round(max(files_with_fix) * 0.6 + (sum(files_with_fix) / len(files_with_fix)) * 0.4, 4) if files_with_fix else None

            files_with_trend = [cf["trend"] for cf in c_files if cf.get("trend") is not None]
            c_trend = round(sum(files_with_trend) / len(files_with_trend), 4) if files_with_trend else None

            first_dates = [cf["first_commit_at"] for cf in c_files if cf.get("first_commit_at")]
            last_dates = [cf["last_committed_at"] for cf in c_files if cf.get("last_committed_at")]
            c_first_commit = min(first_dates) if first_dates else None
            c_last_commit = max(last_dates) if last_dates else None
            c_commits_sum = sum(int(cf.get("commit_count") or 0) for cf in c_files)
            recencies = [cf["recency"] for cf in c_files if cf.get("recency") is not None]
            c_recency = round(max(recencies), 4) if recencies else None

            c_data = {
                "node_id": c_id,
                "relative_path": c_id.replace("comp:", ""),
                "total_risk": c_total,
                "ast_risk": c_ast,
                "git_risk": c_git,
                "cognitive_risk": c_cog,
                "unknown_risk": c_unk,
                "unknown_count": c_unk_count,
                "risk_reasons": reasons,
                "region": c_reg,
                "risk_level": c_level,
                "heat_color": c_color,
                "core_temp": c_temp,
                "blur_radius": c_blur,
                "is_component": True,
                "files_count": len(c_files),
                "max_file_risk": max_r,
                "fix_ratio": c_fix_ratio,
                "trend": c_trend,
                "first_commit_at": c_first_commit,
                "last_committed_at": c_last_commit,
                "commit_count": c_commits_sum,
                "recency": c_recency
            }

            nodes_risk[c_id] = c_data
            nodes_risk[c_id.replace("comp:", "")] = c_data

        # 7. Mapeamento de Tensão das Arestas (Edge Stress)
        edge_stress_list: List[Dict[str, Any]] = []
        comp_edges_seen: Set[str] = set()

        for src_id, tgt_id, rel_type in rel_rows:
            src_f = file_id_map.get(src_id)
            tgt_f = file_id_map.get(tgt_id)
            if not src_f or not tgt_f:
                continue

            src_node = f"file:{src_f['relative_path']}"
            tgt_node = f"file:{tgt_f['relative_path']}"

            src_risk = nodes_risk.get(src_node, {}).get("total_risk", 0.0)
            tgt_risk = nodes_risk.get(tgt_node, {}).get("total_risk", 0.0)

            # Só destaca arestas em que os DOIS extremos estão quentes (>= 25.0)
            both_hot = (src_risk >= 25.0 and tgt_risk >= 25.0)
            min_temp = min(src_risk, tgt_risk)
            avg_temp = (src_risk + tgt_risk) / 2.0
            stress = avg_temp / 100.0

            if both_hot and min_temp >= 65.0:
                particle_speed = 0.04
                edge_color = "#f43f5e"  # Magenta/Rose de alta intensidade
                is_hot = True
            elif both_hot and min_temp >= 25.0:
                particle_speed = 0.025
                edge_color = "#ea580c"  # Laranja quente
                is_hot = True
            else:
                particle_speed = 0.0
                edge_color = "#334155"  # Faint blue-grey discreto
                is_hot = False

            edge_stress_list.append({
                "source": src_node,
                "target": tgt_node,
                "stress_level": round(stress, 2),
                "particle_speed": particle_speed,
                "color": edge_color,
                "is_hot": is_hot
            })

            # Também projeta estresse entre os componentes correspondentes
            c_src = topology_engine_service.get_structural_component_for_path(src_f['relative_path'])
            c_tgt = topology_engine_service.get_structural_component_for_path(tgt_f['relative_path'])
            if c_src != c_tgt:
                comp_key = f"{c_src}->{c_tgt}"
                if comp_key not in comp_edges_seen:
                    comp_edges_seen.add(comp_key)
                    c_src_risk = nodes_risk.get(c_src, {}).get("total_risk", 0.0)
                    c_tgt_risk = nodes_risk.get(c_tgt, {}).get("total_risk", 0.0)
                    comp_both_hot = (c_src_risk >= 25.0 and c_tgt_risk >= 25.0)
                    c_min = min(c_src_risk, c_tgt_risk)
                    c_avg = (c_src_risk + c_tgt_risk) / 2.0
                    c_stress = c_avg / 100.0
                    c_hot = comp_both_hot and c_min >= 25.0
                    c_col = "#f43f5e" if (comp_both_hot and c_min >= 65.0) else "#ea580c" if c_hot else "#334155"
                    c_spd = 0.04 if (comp_both_hot and c_min >= 65.0) else 0.025 if c_hot else 0.0

                    edge_stress_list.append({
                        "source": c_src,
                        "target": c_tgt,
                        "stress_level": round(c_stress, 2),
                        "particle_speed": c_spd,
                        "color": c_col,
                        "is_hot": c_hot
                    })
                    # Sem prefixo comp: para compatibilidade
                    edge_stress_list.append({
                        "source": c_src.replace("comp:", ""),
                        "target": c_tgt.replace("comp:", ""),
                        "stress_level": round(c_stress, 2),
                        "particle_speed": c_spd,
                        "color": c_col,
                        "is_hot": c_hot
                    })

        # 8. Agregação por Macro-Regiões
        macro_risks: Dict[str, Dict[str, Any]] = {}
        region_scores: Dict[str, List[float]] = {}
        for n in nodes_risk.values():
            reg = n.get("region", "backend")
            if reg not in region_scores:
                region_scores[reg] = []
            region_scores[reg].append(n["total_risk"])

        for reg, scores in region_scores.items():
            avg_score = round(sum(scores) / len(scores), 1) if scores else 0.0
            hot_count = sum(1 for s in scores if s >= 50.0)
            level, color, _, _ = self._score_to_visual_attributes(avg_score)
            macro_risks[reg] = {
                "region_id": reg,
                "region_label": reg.upper(),
                "average_risk": avg_score,
                "risk_level": level,
                "heat_color": color,
                "hotspots_count": hot_count
            }

        # 9. Top Hotspots do Projeto & Co-Commits enriquecidos
        sorted_nodes = sorted(nodes_risk.values(), key=lambda x: x["total_risk"], reverse=True)
        top_hotspots = sorted_nodes[:8]
        max_score = sorted_nodes[0]["total_risk"] if sorted_nodes else 0.0
        all_scores = [n["total_risk"] for n in sorted_nodes]
        avg_project = round(sum(all_scores) / len(all_scores), 1) if all_scores else 0.0

        raw_co_commits = sqlite_index_service.get_temporal_coupling(proj_id, limit=150)
        co_commits_list = [
            {
                "file_a": cc["file_a"],
                "file_b": cc["file_b"],
                "source": f"file:{cc['file_a']}",
                "target": f"file:{cc['file_b']}",
                "co_commit_count": cc["co_commit_count"],
                "co_count": cc.get("co_count", cc["co_commit_count"]),
                "strength": cc.get("strength"),
                "has_structural_edge": bool(cc.get("has_structural_edge", False))
            }
            for cc in raw_co_commits
        ]

        return {
            "project_id": proj_id,
            "lens": lens,
            "nodes": nodes_risk,
            "edges": edge_stress_list,
            "co_commits": co_commits_list,
            "macro_regions": macro_risks,
            "top_hotspots": top_hotspots,
            "max_risk_score": max_score,
            "average_project_risk": avg_project
        }

    def _extract_cognitive_regions_knowledge(self, project_path: Path, project_id: str) -> List[Dict[str, Any]]:
        """
        Lê e extrai dados de todos os arquivos .dna-graph/regions/*.md
        combinando com SQLite.
        """
        regions_dir = project_path / ".dna-graph" / "regions"
        results = []

        if regions_dir.exists() and regions_dir.is_dir():
            for md_file in regions_dir.glob("*.md"):
                if md_file.name.upper() == "README.MD":
                    continue
                try:
                    text = md_file.read_text(encoding="utf-8", errors="ignore")
                    facts = re.findall(r"-\s*\[(?:Fato observável|Documentado|Documentado:\s*Input do Arquiteto)\]\s*(.*)", text)
                    inferences = re.findall(r"-\s*\[Inferência IA\]\s*(.*)", text)
                    unknowns = re.findall(r"-\s*\[Desconhecido\]\s*(.*)", text)
                    wikilinks = re.findall(r"\[\[(.*?)\]\]", text)

                    # Status do frontmatter
                    status_match = re.search(r"status:\s*(\w+)", text)
                    status = status_match.group(1) if status_match else "active"

                    results.append({
                        "file_name": md_file.name,
                        "facts": facts,
                        "inferences": inferences,
                        "unknowns": unknowns,
                        "wikilinks": [w.split("|")[0].strip() for w in wikilinks],
                        "status": status,
                        "full_text": text
                    })
                except Exception:
                    pass

        return results

    def _evaluate_file_cognitive_profile(
        self,
        rel_path: str,
        cognitive_data: List[Dict[str, Any]],
        lens: str
    ) -> Dict[str, Any]:
        """
        Calcula o perfil de risco cognitivo de um arquivo específico
        cruzando seu caminho com os links e menções nos documentos regionais.
        """
        score = 0.0
        gov_score = 0.0
        res_score = 0.0
        unknown_count = 0
        reasons: List[str] = []

        file_basename = Path(rel_path).name
        file_stem = Path(rel_path).stem.lower()

        for region in cognitive_data:
            # Verifica se o arquivo é membro ou citado nesta região
            is_linked = any(
                rel_path in link or file_basename in link
                for link in region["wikilinks"]
            )

            text_lower = region["full_text"].lower()
            is_mentioned = file_stem in text_lower or file_basename.lower() in text_lower

            if is_linked or is_mentioned:
                # 1. Avalia Lacunas e Desconhecido
                region_unknowns = len(region["unknowns"])
                if region_unknowns > 0:
                    unknown_count += region_unknowns
                    if region_unknowns >= 3:
                        reasons.append(f"Região possui {region_unknowns} lacunas abertas de regras de negócio")

                # 2. Avalia Fatos e Inferências para Governança e Resiliência
                all_items = region["facts"] + region["inferences"]
                for item in all_items:
                    item_low = item.lower()
                    if file_stem in item_low or file_basename.lower() in item_low:
                        # Governança
                        gov_hits = [t for t in self.GOVERNANCE_TERMS if t in item_low]
                        if gov_hits:
                            gov_score += 25.0
                            reasons.append(f"Regras de governança/autorização ({', '.join(gov_hits[:2])})")

                        # Resiliência
                        res_hits = [t for t in self.RESILIENCE_TERMS if t in item_low]
                        if res_hits:
                            res_score += 25.0
                            reasons.append(f"Fluxo transacional ou dependência de rede ({', '.join(res_hits[:2])})")

                # Status de maturidade
                if region["status"] == "evergreen":
                    score = max(0.0, score - 15.0)
                elif region["status"] == "budget_exhausted":
                    score += 15.0

        # Limites
        gov_score = min(100.0, gov_score)
        res_score = min(100.0, res_score)
        total_cog = min(100.0, (gov_score * 0.5) + (res_score * 0.5))

        return {
            "score": total_cog,
            "gov_score": gov_score,
            "res_score": res_score,
            "unknown_count": unknown_count,
            "reasons": list(set(reasons))[:4]
        }

    def _apply_heat_diffusion(
        self,
        raw_scores: Dict[int, float],
        adjacency: Dict[int, List[int]],
        alpha: float = 0.25
    ) -> Dict[int, float]:
        """
        Executa difusão de calor (Heat Percolation) pelas arestas de dependência.
        Garante que o calor de um Service crítico superaqueça os Controllers que o consomem.
        """
        diffused = raw_scores.copy()

        for src_id, targets in adjacency.items():
            src_heat = raw_scores.get(src_id, 0.0)
            if src_heat > 30.0 and targets:
                share = (src_heat * alpha) / len(targets)
                for tgt_id in targets:
                    if tgt_id in diffused:
                        diffused[tgt_id] = min(100.0, diffused[tgt_id] + share)

        return diffused

    def _score_to_visual_attributes(self, score: float) -> Tuple[str, str, float, float]:
        """
        Mapeia pontuação [0, 100] para nível de risco, cor hex, core temp e raio de dispersão.
        """
        if score >= 70.0:
            return "critical", "#ef4444", 1.0, 3.5
        elif score >= 45.0:
            return "high", "#f97316", 0.75, 2.5
        elif score >= 25.0:
            return "medium", "#eab308", 0.45, 1.8
        else:
            return "low", "#38bdf8", 0.1, 1.0

risk_engine_service = RiskEngineService()
