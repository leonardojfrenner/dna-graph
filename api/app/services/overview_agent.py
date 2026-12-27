from pathlib import Path
from typing import Dict, Any, Optional
from app.services.base_cognitive_agent import BaseCognitiveAgent
from app.services.sqlite_index_service import sqlite_index_service
from app.services.llm_service import LLMService

class OverviewAgent(BaseCognitiveAgent):
    """
    Agente Cognitivo de Visão Geral (Camada 1).
    Sintetiza o propósito do produto, problemas resolvidos, inventário de alto nível e navegação
    para as camadas cognitivas complementares ([[domains]], [[architecture]], [[components]]).
    Gera o documento declarativo .dna-graph/overview.md com [[wiki-links]] e rastreabilidade.
    """

    async def generate_overview(self, project_path: Path, project_id: Optional[str] = None) -> Dict[str, Any]:
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        summary = sqlite_index_service.get_index_summary(proj_id)
        symbols = sqlite_index_service.get_all_symbols(proj_id)
        files = sqlite_index_service.get_all_files(proj_id)
        file_map = {f["id"]: f for f in files}
        entry_docs = self.read_entry_context(project_path)

        # Categorizar símbolos
        routes = [s for s in symbols if s["symbol_type"] == "route"]
        clean_routes = [
            r for r in routes
            if not ("{$" in r["name"] or "${" in r["name"] or r["name"].count("{") != r["name"].count("}"))
        ]
        classes = [s for s in symbols if s["symbol_type"] == "class"]
        functions = [s for s in symbols if s["symbol_type"] == "function"]
        tables = [s for s in symbols if s["symbol_type"] == "table"]
        components = [s for s in symbols if s["symbol_type"] == "component"]

        # Extrair propósito do produto do README se disponível (ignorando HTML, badges, imagens e boilerplate padrão)
        readme_text = entry_docs.get("README.md") or entry_docs.get("readme.md") or ""
        readme_purpose = ""
        if readme_text:
            cleaned_lines = []
            for raw_line in readme_text.splitlines():
                s = raw_line.strip()
                sl = s.lower()
                if not s or len(s) < 20:
                    continue
                if s.startswith(("#", "<", "![", "[!", "[<", "---", "|", "```", ">")):
                    continue
                if any(tag in sl for tag in ("<img", "<a ", "</p>", "</div>", "</span>", "shields.io", "badge.svg")):
                    continue
                if "laravel is a web application framework" in sl:
                    continue
                cleaned_lines.append(s)
            if cleaned_lines:
                readme_purpose = cleaned_lines[0]

        region_counts = {}
        for f in files:
            reg = f.get("region") or "backend"
            region_counts[reg] = region_counts.get(reg, 0) + 1

        capabilities = sqlite_index_service.get_project_capabilities(proj_id)
        multi_tenant = sqlite_index_service.get_multi_tenant_pattern(proj_id)

        # Categorização profunda e genérica de símbolos de domínio
        core_services = []
        contracts_interfaces = []
        dtos_data_objects = []
        for c in classes:
            f = file_map.get(c["file_id"])
            fpath = (f["relative_path"] if f else "").lower()
            cname = c["name"].lower()
            if any(k in fpath or k in cname for k in ("service", "handler", "provider", "manager", "engine", "calculator", "client", "agent")):
                core_services.append(c)
            elif any(k in fpath or k in cname for k in ("contract", "interface")):
                contracts_interfaces.append(c)
            elif any(k in fpath or k in cname for k in ("dto", "valueobject", "result", "response", "request")):
                dtos_data_objects.append(c)

        # Bibliotecas e integrações externas principais
        with sqlite_index_service.get_connection() as conn:
            ext_rows = conn.execute("""
                SELECT target_name, COUNT(*) as refs_count
                FROM relations
                WHERE project_id = ? AND is_external = 1
                GROUP BY target_name
                ORDER BY refs_count DESC LIMIT 20;
            """, (proj_id,)).fetchall()
            external_integrations = [dict(r) for r in ext_rows]

        # Compor evidências factuais
        facts_summary = f"""
TOTAL DE ARQUIVOS: {summary['total_files']} (Código: {summary['code_files']}, Docs: {summary['doc_files']}, Configs: {summary['config_files']})
DISTRIBUIÇÃO REGIONAL (TERRITÓRIOS TOPOLÓGICOS):
- Frontend: {region_counts.get('frontend', 0)} arquivos
- Backend: {region_counts.get('backend', 0)} arquivos
- Database: {region_counts.get('database', 0)} arquivos
- Infra: {region_counts.get('infra', 0)} arquivos
- QA: {region_counts.get('qa', 0)} arquivos

CAPACIDADES FUNCIONAIS DETECTADAS VIA CATÁLOGO:
{", ".join(capabilities) if capabilities else "Nenhuma biblioteca especializada de catálogo externo observada."}

INTEGRAÇÕES EXTERNAS E ECOSSISTEMA:
{", ".join([e['target_name'] for e in external_integrations[:15]]) if external_integrations else "Sem integrações externas detectadas."}

PADRÕES DE ARQUITETURA DETECTADOS:
{f"- [Fato observável] Isolamento Multi-Tenant por '{multi_tenant['tenant_entity']}' ({multi_tenant['coverage_pct']}% das tabelas)" if multi_tenant.get("tenant_entity") else "- [Fato observável] Sem padrão multi-tenant hegemônico detectado."}
{f"- [Fato observável] Traits/Mixins compartilhadas: {', '.join(multi_tenant['shared_traits'])}" if multi_tenant.get("shared_traits") else ""}

SÍMBOLOS EXTRAÍDOS: {summary['total_symbols']} (Classes: {len(classes)}, Funções: {len(functions)}, Rotas: {len(clean_routes)}, Tabelas: {len(tables)}, Componentes: {len(components)})
RELAÇÕES DETECTADAS: {summary['total_relations']}

SERVIÇOS DE NEGÓCIO CENTRAIS (CORE SERVICES):
{", ".join([s['name'] for s in core_services[:25]]) if core_services else "Nenhum service específico identificado."}

CONTRATOS E INTERFACES:
{", ".join([ci['name'] for ci in contracts_interfaces[:15]]) if contracts_interfaces else "Sem interfaces dedicadas."}

DTOs E OBJETOS DE TRANSFERÊNCIA DE DADOS:
{", ".join([dto['name'] for dto in dtos_data_objects[:15]]) if dtos_data_objects else "Sem DTOs identificados."}

ROTAS DE API DETECTADAS:
{", ".join([r['signature'] or r['name'] for r in clean_routes[:15]]) if clean_routes else "Nenhuma rota explícita detectada."}

TABELAS DE BANCO IDENTIFICADAS:
{", ".join([t['name'] for t in tables[:20]]) if tables else "Nenhuma tabela explícita."}

COMPONENTES / VIEWS DE UI:
{", ".join([cp['name'] for cp in components[:15]]) if components else "Nenhum componente explícito."}

DOCUMENTAÇÃO ENCONTRADA:
{list(entry_docs.keys())}
"""

        system_prompt = """Você é o Agente Cognitivo de Visão Geral (Overview Agent) do DNA Graph.
Sua missão é produzir um documento Markdown estruturado (.dna-graph/overview.md) sintetizando a Visão do Produto.

CRITÉRIO OBRIGATÓRIO DE RASTREABILIDADE E LINKS:
1. Todas as seções importantes DEVEM usar marcadores explícitos:
   - [Fato observável]: Para dados extraídos diretamente do código, AST, contagem de arquivos e linguagens.
   - [Documentado]: Para informações lidas explicitamente de arquivos README, package.json, pyproject.toml ou configs.
   - [Inferência IA]: Para conclusões sintetizadas sobre o propósito do produto, arquitetura ou fluxos.
2. Inclua links bidirecionais estilo Obsidian ([[domains]], [[architecture]], [[components]]) e links para arquivos reais relevantes ([[caminho/do/arquivo]]).

FORMATO DO DOCUMENTO OBRIGATÓRIO (BEM COMPLETO E DETALHADO):
# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
- [Documentado / Inferência IA] Explicação detalhada do que este software realiza, público-alvo e problema real resolvido.

## 2. Diferenciais & Tecnologias Centrais (O Que Tem de Inovador / Especial)
- [Fato observável / Inferência IA] Explicar o core inovador do produto (ex: IA generativa, processamento de dados/visão, mensageria, pagamentos, multi-tenancy, automações e pipelines).

## 3. Mapa Cognitivo do Sistema
- [[domains|Domínios de Negócio]]: Contextos delimitados, entidades de domínio e persistência relacional.
- [[architecture|Arquitetura de Software]]: Padrões arquiteturais, territórios e fronteiras de camadas.
- [[components|Catálogo de Componentes]]: Módulos estruturais, hotspots de churn e acoplamento temporal.

## 4. Evidências da Estrutura do Repositório
- [Fato observável] Contagem de arquivos, territórios, classes, funções, rotas, tabelas e capacidades detectadas.

## 5. Principais Serviços, Contratos e Entidades Identificados
- [Fato observável] Lista detalhada com links [[caminho/do/arquivo|Nome]] para Core Services, Contratos, DTOs e Integrações Externas.

## 6. Riscos, Pontos de Atenção e Governança
- [Inferência IA] Avaliação arquitetural de acoplamento, dependências críticas e conformidade.
"""

        user_prompt = f"""Analise as evidências determinísticas do repositório abaixo e gere a Visão Geral do Produto completa e detalhada.

{facts_summary}

CONTEÚDO DOS ARQUIVOS DE DOCUMENTAÇÃO/CONFIG:
{entry_docs}
"""

        llm_output = await LLMService.generate_text(prompt=user_prompt, system_prompt=system_prompt)

        if not llm_output:
            purpose_item = (
                f"- [Documentado] {readme_purpose}"
                if readme_purpose
                else f"- [Inferência IA] Repositório de software sob análise contendo {summary['total_files']} arquivos e {summary['total_symbols']} símbolos sintáticos."
            )

            core_service_links = [
                self.format_wiki_link(file_map[s["file_id"]]["relative_path"], s["name"])
                for s in core_services[:12] if s.get("file_id") in file_map
            ]
            contract_links = [
                self.format_wiki_link(file_map[c["file_id"]]["relative_path"], c["name"])
                for c in contracts_interfaces[:8] if c.get("file_id") in file_map
            ]
            dto_links = [
                self.format_wiki_link(file_map[d["file_id"]]["relative_path"], d["name"])
                for d in dtos_data_objects[:8] if d.get("file_id") in file_map
            ]

            table_names = ", ".join([f"`{t['name']}`" for t in tables[:12]]) if tables else "Nenhuma identificada"
            route_signatures = ", ".join([f"`{r['signature'] or r['name']}`" for r in clean_routes[:10]]) if clean_routes else "Nenhuma"
            ext_names = ", ".join([f"`{e['target_name']}`" for e in external_integrations[:10]]) if external_integrations else "Nenhuma externa observada"

            moc_file = Path(project_path) / ".dna-graph" / "regions" / "README.md"
            moc_link = "- [[regions/README|Regiões Cognitivas (MOC)]]: Conhecimento granular, fluxo de dados e regras de negócio investigadas iterativamente.\n" if moc_file.exists() else ""

            caps_desc = ", ".join(capabilities) if capabilities else "regras de negócio convencionais e persistência transacional"

            llm_output = f"""# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
{purpose_item}

## 2. Diferenciais & Tecnologias Centrais
- [Fato observável] O projeto implementa capacidades especializadas de: **{caps_desc}**.
{f"- [Fato observável] Isolamento Multi-Tenant ativo estruturado pela entidade `{multi_tenant['tenant_entity']}` cobrindo {multi_tenant['coverage_pct']}% das tabelas." if multi_tenant.get("tenant_entity") else ""}
- [Fato observável] Integrações e ecossistema externo detectado: {ext_names}.

## 3. Mapa Cognitivo do Sistema
- [[domains|Domínios de Negócio]]: Contextos delimitados, entidades de domínio e persistência relacional.
- [[architecture|Arquitetura de Software]]: Padrões arquiteturais, territórios e fronteiras de camadas.
- [[components|Catálogo de Componentes]]: Módulos estruturais, hotspots de churn e acoplamento temporal.
{moc_link}
## 4. Evidências da Estrutura do Repositório
- [Fato observável] Repositório possui {summary['code_files']} arquivos de código, {summary['doc_files']} de documentação e {summary['config_files']} de configuração.
- [Fato observável] Territórios Topológicos: Frontend ({region_counts.get('frontend', 0)} arquivos), Backend ({region_counts.get('backend', 0)} arquivos), Database ({region_counts.get('database', 0)} arquivos), Infra ({region_counts.get('infra', 0)} arquivos), QA ({region_counts.get('qa', 0)} arquivos).
- [Fato observável] Foram extraídas {len(classes)} classes, {len(functions)} funções, {len(clean_routes)} rotas de API, {len(tables)} tabelas de banco e {len(components)} componentes de UI.

## 5. Principais Serviços, Contratos e Entidades Identificados
- [Fato observável] **Serviços Centrais (Core Services):** {', '.join(core_service_links) if core_service_links else 'Identificados via classes gerais'}.
- [Fato observável] **Contratos e Interfaces:** {', '.join(contract_links) if contract_links else 'Implementação direta sem interfaces segregadas'}.
- [Fato observável] **DTOs & Contratos de Dados:** {', '.join(dto_links) if dto_links else 'Estruturas de dicionário/model'}.
- [Fato observável] **Tabelas de Banco:** {table_names}.
- [Fato observável] **Rotas de API:** {route_signatures}.

## 6. Riscos e Observações Técnicas
- [Inferência IA] Recomenda-se manter os testes de integração e o monitoramento das fronteiras entre serviços atualizados.
"""

        return self.persist_memory(
            project_path=project_path,
            project_id=proj_id,
            layer="overview",
            body_content=llm_output,
            metadata={
                "total_files": summary["total_files"],
                "total_symbols": summary["total_symbols"],
                "total_routes": len(clean_routes)
            }
        )

overview_agent = OverviewAgent()
