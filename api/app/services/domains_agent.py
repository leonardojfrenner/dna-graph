import re
from pathlib import Path
from typing import Dict, Any, Optional, List, Set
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

        # Extrai padrões multi-tenant estruturais no SQLite
        multi_tenant = sqlite_index_service.get_multi_tenant_pattern(proj_id)

        # Agrupamento não-supervisionado por modularidade de grafos (Community Detection) e Batismo Tardio
        clusters = self._cluster_domain_entities(proj_id, tables, model_classes, dtos, file_map)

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

        if multi_tenant.get("detected"):
            factual_lines.append("\nPADRÕES DE ARQUITETURA DETECTADOS NO GRAFO SQLITE:")
            if multi_tenant.get("tenant_entity"):
                factual_lines.append(f"- [Fato observável] Isolamento Multi-Tenant: entidade '{multi_tenant['tenant_entity']}' referenciada por {multi_tenant['coverage_pct']}% das tabelas.")
            if multi_tenant.get("shared_traits"):
                factual_lines.append(f"- [Fato observável] Traits/Mixins compartilhadas: {', '.join(multi_tenant['shared_traits'])}.")

        factual_lines.append(f"\nBOUNDED CONTEXTS PRELIMINARES VIA COMUNIDADES DE GRAFO ({len(clusters)}):")
        for cname, cdata in clusters.items():
            syms = [m["name"] for m in cdata.get("models", [])[:4]] + cdata.get("tables", [])[:4]
            factual_lines.append(f"- {cname}: {', '.join(syms)}")

        system_prompt = """Você é o Agente Cognitivo de Domínios de Negócio (Domains Agent) do DNA Graph.
Sua missão é produzir o documento Markdown estruturado (.dna-graph/domains.md) identificando os Bounded Contexts (Contextos Delimitados) e regras de negócio centrais do projeto.

REGRAS DE CONTRATO E RASTREABILIDADE:
1. Use links bidirecionais estilo Obsidian ([[caminho/do/arquivo]]) para referenciar arquivos reais do código.
2. Identifique de 3 a 7 Bounded Contexts principais baseados nas comunidades de grafo descobertas.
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
- [Fato observável / Inferência IA] Regras essenciais, isolamento multi-tenant (se detectado) e integridade relacional.
"""

        user_prompt = f"""Analise as evidências estruturais abaixo e gere a especificação completa de Domínios de Negócio:

{chr(10).join(factual_lines)}

MANIFESTOS E DOCS ENCONTRADOS:
{list(entry_docs.keys())}
"""

        llm_output = await LLMService.generate_text(prompt=user_prompt, system_prompt=system_prompt)

        if not llm_output:
            # Fallback determinístico completo baseado nos clusters de comunidades de grafos
            llm_output = self._build_deterministic_domains_markdown(clusters, tables, model_classes, dtos, file_map, multi_tenant=multi_tenant)

        return self.persist_memory(
            project_path=project_path,
            project_id=proj_id,
            layer="domains",
            body_content=llm_output,
            metadata={
                "total_tables": len(tables),
                "total_models": len(model_classes),
                "total_dtos": len(dtos),
                "total_domains": len(clusters),
                "multi_tenant_detected": multi_tenant.get("detected", False)
            }
        )

    def _split_identifiers_into_words(self, name: str) -> List[str]:
        """Quebra identificadores camelCase, PascalCase e snake_case em palavras normatizadas."""
        s1 = re.sub(r'(.)([A-Z][a-z]+)', r'\1_\2', name)
        s2 = re.sub(r'([a-z0-9])([A-Z])', r'\1_\2', s1).lower()
        parts = re.split(r'[-_]', s2)
        stopwords = {
            "id", "created", "updated", "at", "to", "from", "model", "table",
            "dto", "base", "app", "item", "items", "data", "get", "set", "is",
            "has", "by", "for", "in", "on", "the", "a", "an", "null", "type"
        }
        return [p for p in parts if p and len(p) > 2 and p not in stopwords]

    def _cluster_domain_entities(
        self,
        project_id: str,
        tables: List[Dict[str, Any]],
        models: List[Dict[str, Any]],
        dtos: List[Dict[str, Any]],
        file_map: Dict[int, Dict[str, Any]]
    ) -> Dict[str, Dict[str, List[Any]]]:
        """
        Agrupa entidades utilizando detecção não-supervisionada de comunidades no grafo
        relacional do SQLite (Greedy Modularity) com batismo tardio.
        Totalmente agnóstico a linguagens e domínios específicos.
        """
        import networkx as nx
        import networkx.algorithms.community as nx_comm

        G = nx.Graph()
        node_meta: Dict[str, Dict[str, Any]] = {}

        for t in tables:
            n_id = f"table:{t['name']}"
            G.add_node(n_id)
            node_meta[n_id] = {"name": t["name"], "kind": "table", "obj": t}

        for m in models:
            n_id = f"model:{m['name']}"
            f = file_map.get(m.get("file_id"))
            rpath = f["relative_path"] if f else ""
            G.add_node(n_id)
            node_meta[n_id] = {"name": m["name"], "kind": "model", "path": rpath, "file_id": m.get("file_id"), "obj": m}

        for d in dtos:
            n_id = f"dto:{d['name']}"
            G.add_node(n_id)
            node_meta[n_id] = {"name": d["name"], "kind": "dto", "path": d.get("origin_file_path", ""), "file_id": d.get("origin_file_id"), "obj": d}

        # Conexões do grafo do SQLite
        with sqlite_index_service.get_connection() as conn:
            rel_rows = conn.execute("""
                SELECT r.source_file_id, r.target_name, r.relation_type, sf.relative_path as source_path
                FROM relations r
                JOIN files sf ON r.source_file_id = sf.id
                WHERE r.project_id = ? AND r.relation_type IN ('references', 'relates_to', 'uses_trait', 'implements');
            """, (project_id,)).fetchall()

        file_to_nodes: Dict[int, List[str]] = defaultdict(list)
        name_to_nodes: Dict[str, List[str]] = defaultdict(list)
        for n_id, m_dict in node_meta.items():
            name_to_nodes[m_dict["name"].lower()].append(n_id)
            if m_dict.get("file_id"):
                file_to_nodes[m_dict["file_id"]].append(n_id)

        # Adiciona arestas relacionais ponderadas
        for r in rel_rows:
            src_file_id = r["source_file_id"]
            tgt_name = r["target_name"].lower()
            rel_type = r["relation_type"]
            weight = 3.0 if rel_type in ("references", "relates_to") else 1.5

            src_nodes = file_to_nodes.get(src_file_id, [])
            tgt_nodes = name_to_nodes.get(tgt_name, [])
            for sn in src_nodes:
                for tn in tgt_nodes:
                    if sn != tn:
                        w = G.get_edge_data(sn, tn, {}).get("weight", 0.0)
                        G.add_edge(sn, tn, weight=w + weight)

        # Conecta models e tables de mesmo radical léxico (ex: Variety <-> varieties)
        for t in tables:
            t_name = t["name"].lower()
            t_singular = t_name.rstrip("s")
            for m in models:
                m_name = m["name"].lower()
                if m_name == t_name or m_name == t_singular or t_name.startswith(m_name) or m_name.startswith(t_singular):
                    t_id = f"table:{t['name']}"
                    m_id = f"model:{m['name']}"
                    w = G.get_edge_data(t_id, m_id, {}).get("weight", 0.0)
                    G.add_edge(t_id, m_id, weight=w + 4.0)

        # Coesão espacial: modelos na mesma subpasta
        path_to_models: Dict[str, List[str]] = defaultdict(list)
        for m in models:
            f = file_map.get(m.get("file_id"))
            if f and f.get("relative_path"):
                parent_dir = str(Path(f["relative_path"]).parent)
                path_to_models[parent_dir].append(f"model:{m['name']}")
        for pdir, pmodels in path_to_models.items():
            if len(pmodels) > 1 and len(pmodels) <= 15:
                for i in range(len(pmodels)):
                    for j in range(i + 1, len(pmodels)):
                        w = G.get_edge_data(pmodels[i], pmodels[j], {}).get("weight", 0.0)
                        G.add_edge(pmodels[i], pmodels[j], weight=w + 1.0)

        # Algoritmo de Modularidade de Grafos (Greedy Modularity)
        communities: List[Set[str]] = []
        if len(G.nodes) > 1 and len(G.edges) > 0:
            try:
                communities = [set(c) for c in nx_comm.greedy_modularity_communities(G, weight="weight")]
            except Exception:
                communities = [set(G.nodes)]
        else:
            communities = [set(G.nodes)] if G.nodes else []

        # Tratamento de nós isolados (conecta ao cluster com maior afinidade léxica)
        all_clustered = set().union(*communities) if communities else set()
        unclustered = set(G.nodes) - all_clustered
        if unclustered and communities:
            for un in unclustered:
                un_words = set(self._split_identifiers_into_words(node_meta[un]["name"]))
                best_comm = communities[0]
                best_overlap = 0
                for c in communities:
                    c_words = set()
                    for cn in c:
                        c_words.update(self._split_identifiers_into_words(node_meta[cn]["name"]))
                    overlap = len(un_words.intersection(c_words))
                    if overlap > best_overlap:
                        best_overlap = overlap
                        best_comm = c
                best_comm.add(un)

        # Limitação inteligente a no máximo 7 Bounded Contexts
        while len(communities) > 7:
            communities.sort(key=lambda c: len(c))
            smallest_a = communities.pop(0)
            communities[0].update(smallest_a)

        # Batismo Tardio (Late Naming) para cada comunidade
        clusters: Dict[str, Dict[str, List[Any]]] = {}
        for idx, comm in enumerate(communities, 1):
            if not comm:
                continue

            word_counts: Dict[str, int] = defaultdict(int)
            comm_tables: List[str] = []
            comm_models: List[Dict[str, Any]] = []
            comm_dtos: List[Dict[str, Any]] = []

            for nid in comm:
                meta = node_meta.get(nid, {})
                name = meta.get("name", "")
                kind = meta.get("kind")
                if kind == "table":
                    comm_tables.append(name)
                elif kind == "model":
                    comm_models.append({"name": name, "path": meta.get("path", "")})
                elif kind == "dto":
                    comm_dtos.append({"name": name, "path": meta.get("path", "")})

                for w in self._split_identifiers_into_words(name):
                    word_counts[w] += 1

            # Termo mais saliente
            salient_terms = sorted(word_counts.items(), key=lambda x: x[1], reverse=True)
            top_words = [t[0].capitalize() for t in salient_terms[:2]]

            if top_words:
                cluster_title = " & ".join(top_words)
            else:
                cluster_title = f"Contexto {idx}"

            # Garante chave única
            final_title = cluster_title
            dup_idx = 2
            while final_title in clusters:
                final_title = f"{cluster_title} {dup_idx}"
                dup_idx += 1

            clusters[final_title] = {
                "tables": sorted(list(set(comm_tables))),
                "models": comm_models,
                "dtos": comm_dtos
            }

        return clusters

    def _build_deterministic_domains_markdown(
        self,
        clusters: Dict[str, Dict[str, List[Any]]],
        tables: List[Dict[str, Any]],
        models: List[Dict[str, Any]],
        dtos: List[Dict[str, Any]],
        file_map: Dict[int, Dict[str, Any]],
        multi_tenant: Optional[Dict[str, Any]] = None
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
                lines.append(f"- [Inferência IA] Bounded context responsável pelas operações e persistência associadas a `{dname}`.")
                lines.append("")

        lines.extend([
            "## 2. Relações e Dependências Entre Domínios",
            "- [Fato observável] Os domínios compartilham o modelo relacional e trocam DTOs através de serviços e controllers.",
            "- [Inferência IA] Os domínios operam com fronteiras bem delimitadas através de chaves estrangeiras e contratos de dados.",
            "",
            "## 3. Invariantes e Regras de Negócio Críticas"
        ])

        if multi_tenant and multi_tenant.get("detected"):
            if multi_tenant.get("tenant_entity"):
                lines.append(f"- [Fato observável] Isolamento Multi-Tenant por `{multi_tenant['tenant_entity']}` cobrindo {multi_tenant['coverage_pct']}% das tabelas do banco de dados.")
            if multi_tenant.get("shared_traits"):
                lines.append(f"- [Fato observável] Traits de isolamento compartilhadas: {', '.join(multi_tenant['shared_traits'])}.")

        lines.extend([
            "- [Inferência IA] Integridade referencial garantida no banco de dados através das chaves estrangeiras.",
            "- [Inferência IA] Validações de entrada executadas antes da persistência de dados em cada entidade."
        ])

        return "\n".join(lines)

domains_agent = DomainsAgent()

