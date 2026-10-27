from pathlib import Path
from typing import Dict, Any, Optional, List
from collections import defaultdict
from app.services.base_cognitive_agent import BaseCognitiveAgent
from app.services.sqlite_index_service import sqlite_index_service
from app.services.llm_service import LLMService

class ComponentsAgent(BaseCognitiveAgent):
    """
    Agente Cognitivo de Componentes e Módulos (Camada 4).
    Sintetiza as responsabilidades de cada pacote/diretório, contratos públicos,
    métricas de manutenção do Git (Churn, Hotspots) e acoplamento temporal (Co-commits).
    Gera o documento declarativo .dna-graph/components.md com [[wiki-links]] e rastreabilidade.
    """

    async def generate_components(
        self,
        project_path: Path,
        project_id: Optional[str] = None
    ) -> Dict[str, Any]:
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        files = sqlite_index_service.get_all_files(proj_id)
        symbols = sqlite_index_service.get_all_symbols(proj_id)

        # Agrupa arquivos por componente de primeiro/segundo nível
        comp_groups: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"files": [], "symbols_count": 0, "churn_total": 0})
        for f in files:
            rel = f["relative_path"].replace("\\", "/")
            parts = rel.split("/")
            if len(parts) > 1:
                comp_key = "/".join(parts[:2]) if len(parts) > 2 and parts[0] in ("app", "src", "lib", "packages") else parts[0]
            else:
                comp_key = "root"
            comp_groups[comp_key]["files"].append(f)

        # Associa contagem de símbolos por arquivo
        file_symbol_counts: Dict[int, int] = defaultdict(int)
        for s in symbols:
            file_symbol_counts[s["file_id"]] += 1

        for c_key, data in comp_groups.items():
            data["symbols_count"] = sum(file_symbol_counts.get(f["id"], 0) for f in data["files"])

        # Recupera métricas Git (Hotspots e Churn)
        hotspots = sqlite_index_service.get_all_hotspots(proj_id)
        temporal_couplings = sqlite_index_service.get_temporal_coupling(proj_id)

        # Injeta churn nos grupos
        hotspot_map = {h["relative_path"].replace("\\", "/"): h for h in hotspots}
        for c_key, data in comp_groups.items():
            tot_churn = 0
            for f in data["files"]:
                h = hotspot_map.get(f["relative_path"].replace("\\", "/"))
                if h:
                    tot_churn += (h.get("lines_added", 0) + h.get("lines_deleted", 0))
            data["churn_total"] = tot_churn

        # Top componentes mais representativos
        sorted_comps = sorted(
            comp_groups.items(),
            key=lambda x: (len(x[1]["files"]), x[1]["symbols_count"]),
            reverse=True
        )[:12]

        factual_lines = [
            f"PROJETO: {proj_id}",
            f"TOTAL DE GRUPOS/COMPONENTES ESTRUTURAIS: {len(comp_groups)}",
            "\nPRINCIPAIS COMPONENTES IDENTIFICADOS:"
        ]
        for c_key, d in sorted_comps:
            factual_lines.append(f"- Módulo `{c_key}`: {len(d['files'])} arquivos, {d['symbols_count']} símbolos, Churn Git: {d['churn_total']} linhas alteradas")

        if hotspots:
            factual_lines.append(f"\nTOP HOTSPOTS DE MANUTENÇÃO (MAIOR RISCO TÉRMICO):")
            for h in hotspots[:8]:
                factual_lines.append(f"- {h['relative_path']} (Risco: {h.get('risk_level', 'medium')}, Commits: {h.get('commit_count', 0)}, +{h.get('lines_added', 0)} / -{h.get('lines_deleted', 0)})")

        if temporal_couplings:
            factual_lines.append(f"\nACOPLAMENTO TEMPORAL (ARQUIVOS COMITADOS JUNTOS):")
            for tc in temporal_couplings[:6]:
                factual_lines.append(f"- `{tc['file_a']}` <-> `{tc['file_b']}` ({tc.get('co_commit_count', 0)} commits compartilhados)")

        system_prompt = """Você é o Agente Cognitivo de Componentes e Módulos (Components Agent) do DNA Graph.
Sua missão é produzir o documento Markdown estruturado (.dna-graph/components.md) sintetizando o papel, responsabilidade e risco técnico de cada módulo.

REGRAS DE CONTRATO E RASTREABILIDADE:
1. Use links bidirecionais estilo Obsidian ([[caminho/do/arquivo]]) para referenciar módulos e arquivos.
2. Todas as seções DEVEM conter marcadores explícitos:
   - [Fato observável]: Para métricas de arquivos, churn, commits e acoplamento temporal verificados no SQLite.
   - [Inferência IA]: Para deduções sobre a responsabilidade do módulo e riscos de manutenção.

FORMATO DO DOCUMENTO:
# Catálogo e Responsabilidade de Componentes

## 1. Módulos e Componentes Principais
### Módulo: [[caminho/do/modulo]]
- [Fato observável] Arquivos: X | Símbolos: Y | Churn Git: Z linhas.
- [Inferência IA] Responsabilidade e papel central no sistema.

## 2. Hotspots Críticos e Risco de Manutenção
- [Fato observável] Arquivos com alta taxa de churn e commits frequentes.

## 3. Acoplamento Temporal (Co-Commits)
- [Fato observável] Pares de arquivos frequentemente alterados em conjunto.

## 4. Recomendações Técnicas
- [Inferência IA] Sugestões de teste, isolamento ou refatoração.
"""

        user_prompt = f"""Analise as evidências de componentes e histórico Git abaixo e gere o catálogo completo:

{chr(10).join(factual_lines)}
"""

        llm_output = await LLMService.generate_text(prompt=user_prompt, system_prompt=system_prompt)

        if not llm_output:
            llm_output = self._build_deterministic_components_markdown(sorted_comps, hotspots, temporal_couplings)

        return self.persist_memory(
            project_path=project_path,
            project_id=proj_id,
            layer="components",
            body_content=llm_output,
            metadata={
                "total_components": len(comp_groups),
                "total_hotspots": len(hotspots),
                "temporal_couplings": len(temporal_couplings)
            }
        )

    def _build_deterministic_components_markdown(
        self,
        sorted_comps: List[tuple],
        hotspots: List[Dict[str, Any]],
        temporal_couplings: List[Dict[str, Any]]
    ) -> str:
        """Gera o documento de componentes deterministicamente quando o LLM estiver indisponível."""
        lines = [
            "# Catálogo e Responsabilidade de Componentes",
            "",
            "## 1. Módulos e Componentes Principais",
            ""
        ]

        for c_key, d in sorted_comps:
            sample_files = [f["relative_path"] for f in d["files"][:3]]
            sample_links = [self.format_wiki_link(p) for p in sample_files]

            lines.append(f"### Módulo: `{c_key}`")
            lines.append(f"- [Fato observável] Estrutura: {len(d['files'])} arquivos, {d['symbols_count']} símbolos sintáticos registrados, Churn Git acumulado: {d['churn_total']} linhas.")
            lines.append(f"- [Fato observável] Arquivos de amostra: {', '.join(sample_links)}.")
            lines.append(f"- [Inferência IA] Módulo estrutural responsável por agregar funcionalidades no escopo de `{c_key}`.")
            lines.append("")

        lines.extend([
            "## 2. Hotspots Críticos e Risco de Manutenção",
            ""
        ])

        if hotspots:
            for h in hotspots[:8]:
                link = self.format_wiki_link(h["relative_path"])
                lines.append(f"- [Fato observável] {link} — Risco: **{h.get('risk_level', 'medium').upper()}** | Commits: {h.get('commit_count', 0)} | Churn: +{h.get('lines_added', 0)} / -{h.get('lines_deleted', 0)} linhas.")
        else:
            lines.append("- [Fato observável] Nenhum hotspot crítico detectado no histórico de commits analisado.")

        lines.extend([
            "",
            "## 3. Acoplamento Temporal (Co-Commits)",
            ""
        ])

        if temporal_couplings:
            for tc in temporal_couplings[:6]:
                link_a = self.format_wiki_link(tc["file_a"])
                link_b = self.format_wiki_link(tc["file_b"])
                lines.append(f"- [Fato observável] {link_a} ↔ {link_b} — alterados juntos em **{tc.get('co_commit_count', 0)}** commits.")
        else:
            lines.append("- [Fato observável] Sem registros significativos de co-commits entre arquivos distintos.")

        lines.extend([
            "",
            "## 4. Recomendações Técnicas",
            "- [Inferência IA] Componentes com risco térmico elevado devem ser priorizados em testes automatizados de regressão.",
            "- [Inferência IA] Pares de arquivos com alto acoplamento temporal podem indicar oportunidade para consolidação de responsabilidades."
        ])

        return "\n".join(lines)

components_agent = ComponentsAgent()
