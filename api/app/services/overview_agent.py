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

        # Extrair propósito do produto do README se disponível
        readme_text = entry_docs.get("README.md") or entry_docs.get("readme.md") or ""
        readme_purpose = ""
        if readme_text:
            cleaned_lines = [
                line.strip() for line in readme_text.splitlines()
                if line.strip() and not line.strip().startswith("#") and not line.strip().startswith("[!") and not line.strip().startswith("[<")
            ]
            if cleaned_lines:
                readme_purpose = cleaned_lines[0]

        region_counts = {}
        for f in files:
            reg = f.get("region") or "backend"
            region_counts[reg] = region_counts.get(reg, 0) + 1

        capabilities = sqlite_index_service.get_project_capabilities(proj_id)
        multi_tenant = sqlite_index_service.get_multi_tenant_pattern(proj_id)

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

PADRÕES DE ARQUITETURA DETECTADOS:
{f"- [Fato observável] Isolamento Multi-Tenant por '{multi_tenant['tenant_entity']}' ({multi_tenant['coverage_pct']}% das tabelas)" if multi_tenant.get("tenant_entity") else "- [Fato observável] Sem padrão multi-tenant hegemônico detectado."}
{f"- [Fato observável] Traits/Mixins compartilhadas: {', '.join(multi_tenant['shared_traits'])}" if multi_tenant.get("shared_traits") else ""}

SÍMBOLOS EXTRAÍDOS: {summary['total_symbols']} (Classes: {len(classes)}, Funções: {len(functions)}, Rotas: {len(clean_routes)}, Tabelas: {len(tables)}, Componentes: {len(components)})
RELAÇÕES DETECTADAS: {summary['total_relations']}

ROTAS DE API DETECTADAS:
{", ".join([r['signature'] or r['name'] for r in clean_routes[:10]]) if clean_routes else "Nenhuma rota explícita detectada."}

TABELAS DE BANCO IDENTIFICADAS:
{", ".join([t['name'] for t in tables[:15]]) if tables else "Nenhuma tabela explícita."}

COMPONENTES / VIEWS DE UI:
{", ".join([cp['name'] for cp in components[:15]]) if components else "Nenhum componente explícito."}

CLASSES PRINCIPAIS:
{", ".join([c['name'] for c in classes[:15]]) if classes else "Nenhuma classe."}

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

FORMATO DO DOCUMENTO:
# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
- [Documentado / Inferência IA] ...

## 2. Mapa Cognitivo do Sistema
- [[domains|Domínios de Negócio]]: Contextos delimitados e regras centrais.
- [[architecture|Arquitetura]]: Padrões e estratificação de camadas.
- [[components|Componentes]]: Catálogo de módulos, hotspots e acoplamento.

## 3. Evidências da Estrutura do Repositório
- [Fato observável] Total de arquivos, símbolos, rotas, tabelas e componentes...
- [Documentado] Dependências e frameworks indicados...

## 4. Principais Módulos Identificados
- [Fato observável] Lista de módulos e classes principais...

## 5. Riscos e Observações Técnicas
- [Inferência IA] ...
"""

        user_prompt = f"""Analise as evidências determinísticas do repositório abaixo e gere a Visão Geral do Produto.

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

            class_links = []
            for c in classes[:8]:
                f = file_map.get(c["file_id"])
                if f:
                    class_links.append(self.format_wiki_link(f["relative_path"], c["name"]))
                else:
                    class_links.append(f"`{c['name']}`")

            table_names = ", ".join([f"`{t['name']}`" for t in tables[:8]]) if tables else "Nenhuma identificada"
            comp_names = ", ".join([f"`{cp['name']}`" for cp in components[:8]]) if components else "Nenhum identificado"
            route_signatures = ", ".join([f"`{r['signature']}`" for r in clean_routes[:8]]) if clean_routes else "Nenhuma"

            llm_output = f"""# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
{purpose_item}

## 2. Mapa Cognitivo do Sistema
- [[domains|Domínios de Negócio]]: Contextos delimitados, entidades de domínio e persistência relacional.
- [[architecture|Arquitetura de Software]]: Padrões arquiteturais, territórios e fronteiras de camadas.
- [[components|Catálogo de Componentes]]: Módulos estruturais, hotspots de churn e acoplamento temporal.

## 3. Evidências da Estrutura do Repositório
- [Fato observável] Repositório possui {summary['code_files']} arquivos de código, {summary['doc_files']} de documentação e {summary['config_files']} de configuração.
- [Fato observável] Territórios Topológicos: Frontend ({region_counts.get('frontend', 0)} arquivos), Backend ({region_counts.get('backend', 0)} arquivos), Database ({region_counts.get('database', 0)} arquivos), Infra ({region_counts.get('infra', 0)} arquivos), QA ({region_counts.get('qa', 0)} arquivos).
- [Fato observável] Foram extraídas {len(classes)} classes, {len(functions)} funções, {len(clean_routes)} rotas de API, {len(tables)} tabelas de banco e {len(components)} componentes de UI.
{f"- [Fato observável] Capacidades funcionais detectadas via bibliotecas externas: {', '.join(capabilities)}." if capabilities else ""}
{f"- [Fato observável] Isolamento Multi-Tenant por `{multi_tenant['tenant_entity']}` cobrindo {multi_tenant['coverage_pct']}% das tabelas do banco." if multi_tenant.get("tenant_entity") else ""}
- [Documentado] Arquivos de contexto presentes: {', '.join(entry_docs.keys()) if entry_docs else 'Nenhum README/config padrão encontrado'}.

## 4. Principais Módulos Identificados
- [Fato observável] Principais classes: {', '.join(class_links) if class_links else 'Não identificadas'}.
- [Fato observável] Tabelas de banco: {table_names}.
- [Fato observável] Componentes de UI: {comp_names}.
- [Fato observável] Rotas de API: {route_signatures}.

## 5. Riscos e Observações Técnicas
- [Inferência IA] Recomenda-se manter os testes de integração e o monitoramento sintático atualizados.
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
