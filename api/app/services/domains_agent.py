import re
from pathlib import Path
from typing import Dict, Any, Optional, List
from collections import defaultdict
from app.services.base_cognitive_agent import BaseCognitiveAgent
from app.services.sqlite_index_service import sqlite_index_service
from app.services.llm_service import LLMService

class DomainsAgent(BaseCognitiveAgent):
    """
    Agente Cognitivo de Domínios de Negócio (Camada 2).
    Sintetiza os Bounded Contexts, conceitos centrais, regras de negócio e persistência
    a partir das evidências de tabelas, models, DTOs e fluxos tensoriais do SQLite.
    Gera o documento declarativo .dna-graph/domains.md com [[wiki-links]] e rastreabilidade.
    """

    async def generate_domains(
        self,
        project_path: Path,
        project_id: Optional[str] = None
    ) -> Dict[str, Any]:
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        symbols = sqlite_index_service.get_all_symbols(proj_id)
        files = sqlite_index_service.get_all_files(proj_id)
        file_map = {f["id"]: f for f in files}

        # Extrai tabelas
        tables = [s for s in symbols if s["symbol_type"] == "table"]
        
        # Extrai classes de modelo/entidade (classes em pastas models/entities ou associadas a tabelas)
        model_classes = []
        for s in symbols:
            if s["symbol_type"] == "class":
                f = file_map.get(s["file_id"])
                fpath = f["relative_path"].lower() if f else ""
                if "model" in fpath or "entit" in fpath or "domain" in fpath or "schema" in fpath:
                    model_classes.append(s)

        # Extrai entidades de dados (DTOs, Models) registradas no tensor
        data_entities = sqlite_index_service.get_tensor_entities(proj_id)
        dtos = [e for e in data_entities if e.get("entity_kind") == "dto"]
        tensor_models = [e for e in data_entities if e.get("entity_kind") == "model"]

        # Agrupamento determinístico preliminar por afinidade de nome/prefixo
        clusters = self._cluster_domain_entities(tables, model_classes, dtos, file_map)

        # Contexto de manifestos/docs
        entry_docs = self.read_entry_context(project_path)

        # Compor evidências factuais para o prompt
        factual_lines = [
            f"PROJETO: {proj_id}",
            f"TABELAS DE BANCO IDENTIFICADAS ({len(tables)}):",
            ", ".join([t["name"] for t in tables[:40]]) if tables else "Nenhuma tabela explícita.",
            f"\nCLASSES DE DOMÍNIO / MODELS ({len(model_classes)}):"
        ]
        for m in model_classes[:30]:
            f = file_map.get(m["file_id"])
            factual_lines.append(f"- {m['name']} em {f['relative_path'] if f else 'unknown'}")

        if dtos:
            factual_lines.append(f"\nDTOs E CONTRATOS DE DADOS ({len(dtos)}):")
            factual_lines.append(", ".join([d["name"] for d in dtos[:25]]))

        system_prompt = """Você é o Agente Cognitivo de Domínios de Negócio (Domains Agent) do DNA Graph.
Sua missão é produzir o documento Markdown estruturado (.dna-graph/domains.md) identificando os Bounded Contexts (Contextos Delimitados) e regras de negócio centrais do projeto.

REGRAS DE CONTRATO E RASTREABILIDADE:
1. Use links bidirecionais estilo Obsidian ([[caminho/do/arquivo]]) para referenciar arquivos reais do código.
2. Identifique de 3 a 7 Bounded Contexts principais (ex: Gestão de Usuários/Auth, Inspeções/Operação, Faturamento, Cadastros Base).
3. Todas as seções DEVEM conter marcadores explícitos:
   - [Fato observável]: Para tabelas, classes de models e DTOs reais confirmados nas evidências.
   - [Documentado]: Para regras encontradas em documentação existente.
   - [Inferência IA]: Para deduções sobre o propósito de cada domínio e suas invariantes.

FORMATO DO DOCUMENTO:
# Domínios de Negócio do Sistema

## 1. Contextos Delimitados (Bounded Contexts)
### Domínio: [Nome do Domínio]
- [Fato observável] Entidades e Models: [[caminho/do/arquivo]]
- [Fato observável] Tabelas de banco: `nome_tabela`
- [Inferência IA] Propósito do domínio e responsabilidade central de negócio.

## 2. Relações e Dependências Entre Domínios
- [Fato observável / Inferência IA] Como os domínios se comunicam e compartilham dados.

## 3. Invariantes e Regras de Negócio Críticas
- [Inferência IA] Regras essenciais observadas no fluxo de dados e entidades.
"""

        user_prompt = f"""Analise as evidências estruturais abaixo e gere a especificação completa de Domínios de Negócio:

{chr(10).join(factual_lines)}

MANIFESTOS E DOCS ENCONTRADOS:
{list(entry_docs.keys())}
"""

        llm_output = await LLMService.generate_text(prompt=user_prompt, system_prompt=system_prompt)

        if not llm_output:
            # Fallback determinístico completo baseado nos clusters
            llm_output = self._build_deterministic_domains_markdown(clusters, tables, model_classes, dtos, file_map)

        return self.persist_memory(
            project_path=project_path,
            project_id=proj_id,
            layer="domains",
            body_content=llm_output,
            metadata={
                "total_tables": len(tables),
                "total_models": len(model_classes),
                "total_dtos": len(dtos),
                "total_domains": len(clusters)
            }
        )

    def _cluster_domain_entities(
        self,
        tables: List[Dict[str, Any]],
        models: List[Dict[str, Any]],
        dtos: List[Dict[str, Any]],
        file_map: Dict[int, Dict[str, Any]]
    ) -> Dict[str, Dict[str, List[Any]]]:
        """
        Agrupa entidades por similaridade léxica de prefixos de tabelas ou nomes de models.
        Totalmente agnóstico a linguagens.
        """
        clusters: Dict[str, Dict[str, List[Any]]] = defaultdict(lambda: {"tables": [], "models": [], "dtos": []})

        for t in tables:
            tname = t["name"].lower()
            # Identifica prefixo comum (ex: inspec_*, user_*, bill_*, oauth_*)
            parts = re.split(r"[-_]", tname)
            domain_key = parts[0].capitalize() if parts else "Geral"
            clusters[domain_key]["tables"].append(t["name"])

        for m in models:
            mname = m["name"]
            f = file_map.get(m["file_id"])
            rel_path = f["relative_path"] if f else ""
            # Procura qual cluster possui prefixo afim
            assigned = False
            for d_key in list(clusters.keys()):
                if d_key.lower() in mname.lower() or d_key.lower() in rel_path.lower():
                    clusters[d_key]["models"].append({"name": mname, "path": rel_path})
                    assigned = True
                    break
            if not assigned:
                clusters["Core"]["models"].append({"name": mname, "path": rel_path})

        for d in dtos:
            dname = d["name"]
            rel_path = d.get("origin_file_path") or ""
            assigned = False
            for d_key in list(clusters.keys()):
                if d_key.lower() in dname.lower():
                    clusters[d_key]["dtos"].append({"name": dname, "path": rel_path})
                    assigned = True
                    break
            if not assigned:
                clusters["Contratos"]["dtos"].append({"name": dname, "path": rel_path})

        # Remove clusters vazios
        return {k: v for k, v in clusters.items() if v["tables"] or v["models"] or v["dtos"]}

    def _build_deterministic_domains_markdown(
        self,
        clusters: Dict[str, Dict[str, List[Any]]],
        tables: List[Dict[str, Any]],
        models: List[Dict[str, Any]],
        dtos: List[Dict[str, Any]],
        file_map: Dict[int, Dict[str, Any]]
    ) -> str:
        """Gera o documento de domínios deterministicamente quando o LLM estiver indisponível."""
        lines = [
            "# Domínios de Negócio do Sistema",
            "",
            "## 1. Contextos Delimitados (Bounded Contexts)",
            ""
        ]

        if not clusters:
            lines.append("### Domínio: Sistema Central (Core)")
            lines.append(f"- [Fato observável] Tabelas registradas: {', '.join([t['name'] for t in tables[:15]]) if tables else 'Nenhuma tabela formal'}.")
            lines.append("- [Inferência IA] O sistema concentra suas operações em um domínio central unificado.")
            lines.append("")
        else:
            for dname, data in list(clusters.items())[:8]:
                lines.append(f"### Domínio: {dname}")
                if data["models"]:
                    model_links = [
                        self.format_wiki_link(m["path"], m["name"]) if m.get("path") else f"`{m['name']}`"
                        for m in data["models"][:6]
                    ]
                    lines.append(f"- [Fato observável] Entidades e Models: {', '.join(model_links)}")
                if data["tables"]:
                    lines.append(f"- [Fato observável] Tabelas de banco: {', '.join([f'`{t}`' for t in data['tables'][:8]])}")
                if data["dtos"]:
                    lines.append(f"- [Fato observável] Contratos DTO: {', '.join([d['name'] for d in data['dtos'][:5]])}")
                lines.append(f"- [Inferência IA] Bounded context responsável pelas operações e persistência associadas ao módulo de `{dname}`.")
                lines.append("")

        lines.extend([
            "## 2. Relações e Dependências Entre Domínios",
            "- [Fato observável] Os domínios compartilham o modelo relacional e trocam DTOs através de serviços e controllers.",
            "- [Inferência IA] O domínio central (Core/Cadastros) atua como base para os fluxos operacionais e transacionais.",
            "",
            "## 3. Invariantes e Regras de Negócio Críticas",
            "- [Inferência IA] Integridade referencial garantida no banco de dados através das chaves estrangeiras.",
            "- [Inferência IA] Validações de entrada executadas antes da persistência de dados em cada entidade."
        ])

        return "\n".join(lines)

domains_agent = DomainsAgent()
