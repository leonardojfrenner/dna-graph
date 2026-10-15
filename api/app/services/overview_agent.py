import datetime
import hashlib
from pathlib import Path
from typing import Dict, Any, Optional
from app.services.sqlite_index_service import sqlite_index_service
from app.services.llm_service import LLMService

class OverviewAgent:
    def read_entry_context(self, project_path: Path) -> Dict[str, str]:
        context_files = {}
        target_names = [
            "README.md", "readme.md", "package.json", "composer.json",
            "routes_list.txt", "database_esquema_tabelas.txt",
            "pyproject.toml", "requirements.txt", "Dockerfile"
        ]
        for name in target_names:
            p = project_path / name
            if p.exists() and p.is_file():
                try:
                    text = p.read_text(encoding="utf-8", errors="ignore")
                    context_files[name] = text[:3000] # Cap first 3000 chars per file
                except Exception:
                    pass
        return context_files

    async def generate_overview(self, project_path: Path, project_id: Optional[str] = None) -> Dict[str, Any]:
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        summary = sqlite_index_service.get_index_summary(proj_id)
        symbols = sqlite_index_service.get_all_symbols(proj_id)
        files = sqlite_index_service.get_all_files(proj_id)
        entry_docs = self.read_entry_context(project_path)

        # Categorize symbols
        routes = [s for s in symbols if s["symbol_type"] == "route"]
        clean_routes = [
            r for r in routes
            if not ("{$" in r["name"] or "${" in r["name"] or r["name"].count("{") != r["name"].count("}"))
        ]
        classes = [s for s in symbols if s["symbol_type"] == "class"]
        functions = [s for s in symbols if s["symbol_type"] == "function"]
        tables = [s for s in symbols if s["symbol_type"] == "table"]
        components = [s for s in symbols if s["symbol_type"] == "component"]

        # Extract product purpose from README if available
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

        # Compose factual summary for prompt
        facts_summary = f"""
TOTAL DE ARQUIVOS: {summary['total_files']} (Código: {summary['code_files']}, Docs: {summary['doc_files']}, Configs: {summary['config_files']})
DISTRIBUIÇÃO REGIONAL (TERRITÓRIOS TOPOLÓGICOS):
- Frontend: {region_counts.get('frontend', 0)} arquivos
- Backend: {region_counts.get('backend', 0)} arquivos
- Database: {region_counts.get('database', 0)} arquivos
- Infra: {region_counts.get('infra', 0)} arquivos
- QA: {region_counts.get('qa', 0)} arquivos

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

        system_prompt = """Você é um Agente Cognitivo de Visão Geral (Overview Agent) do DNA Graph.
Sua missão é produzir um documento Markdown estruturado (.dna-graph/overview.md) sintetizando a Visão do Produto.

CRITÉRIO OBRIGATÓRIO DE RASTREABILIDADE:
Todas as seções importantes DEVEM usar marcadores explícitos de procedência:
- [Fato observável]: Para dados extraídos diretamente do código, AST, contagem de arquivos e linguagens.
- [Documentado]: Para informações lidas explicitamente de arquivos README, package.json, pyproject.toml ou configs.
- [Inferência IA]: Para conclusões sintetizadas sobre o propósito do produto, arquitetura ou fluxos.

FORMATO DO DOCUMENTO:
# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
- [Documentado / Inferência IA] ...

## 2. Evidências da Estrutura do Repositório
- [Fato observável] Total de arquivos, símbolos, rotas, tabelas e componentes...
- [Documentado] Dependências e frameworks indicados...

## 3. Principais Módulos e Componentes Identificados
- [Fato observável] Lista de módulos, tabelas e rotas...

## 4. Riscos e Observações Técnicas
- [Inferência IA] ...
"""

        user_prompt = f"""Analise as evidências determinísticas do repositório abaixo e gere a Visão Geral do Produto.

{facts_summary}

CONTEÚDO DOS ARQUIVOS DE DOCUMENTAÇÃO/CONFIG:
{entry_docs}
"""

        llm_output = await LLMService.generate_text(prompt=user_prompt, system_prompt=system_prompt)

        if not llm_output:
            # Deterministic fallback when LLM is unavailable/unconfigured
            purpose_item = (
                f"- [Documentado] {readme_purpose}"
                if readme_purpose
                else f"- [Inferência IA] Repositório de software sob análise contendo {summary['total_files']} arquivos e {summary['total_symbols']} símbolos sintáticos."
            )

            llm_output = f"""# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
{purpose_item}

## 2. Evidências da Estrutura do Repositório
- [Fato observável] Repositório possui {summary['code_files']} arquivos de código, {summary['doc_files']} de documentação e {summary['config_files']} de configuração.
- [Fato observável] Territórios Topológicos: Frontend ({region_counts.get('frontend', 0)} arquivos), Backend ({region_counts.get('backend', 0)} arquivos), Database ({region_counts.get('database', 0)} arquivos), Infra ({region_counts.get('infra', 0)} arquivos), QA ({region_counts.get('qa', 0)} arquivos).
- [Fato observável] Foram extraídas {len(classes)} classes, {len(functions)} funções, {len(clean_routes)} rotas de API, {len(tables)} tabelas de banco e {len(components)} componentes de UI.
- [Documentado] Arquivos de contexto presentes: {', '.join(entry_docs.keys()) if entry_docs else 'Nenhum README/config padrão encontrado'}.

## 3. Principais Módulos e Componentes Identificados
- [Fato observável] Principais classes: {', '.join([c['name'] for c in classes[:10]]) if classes else 'Não identificadas'}.
- [Fato observável] Tabelas de banco: {', '.join([t['name'] for t in tables[:8]]) if tables else 'Nenhuma identificada'}.
- [Fato observável] Componentes de UI: {', '.join([cp['name'] for cp in components[:8]]) if components else 'Nenhum identificado'}.
- [Fato observável] Rotas de API: {', '.join([r['signature'] for r in clean_routes[:8]]) if clean_routes else 'Nenhuma'}.

## 4. Riscos e Observações Técnicas
- [Inferência IA] Recomenda-se manter os testes de integração e o monitoramento sintático atualizados.
"""

        dna_dir = project_path / ".dna-graph"
        dna_dir.mkdir(parents=True, exist_ok=True)
        overview_file = dna_dir / "overview.md"

        now_str = datetime.datetime.now().isoformat()
        frontmatter = f"""---
layer: overview
generated_at: "{now_str}"
total_files: {summary['total_files']}
total_symbols: {summary['total_symbols']}
---

"""
        full_content = frontmatter + llm_output
        overview_file.write_text(full_content, encoding="utf-8")

        # Hash and log to cognitive_memory table with project isolation
        content_hash = hashlib.sha256(full_content.encode("utf-8")).hexdigest()
        sqlite_index_service.save_cognitive_memory(
            project_id=proj_id,
            layer="overview",
            file_path=".dna-graph/overview.md",
            content_hash=content_hash
        )

        return {
            "file_path": str(overview_file),
            "content": full_content,
            "layer": "overview",
            "generated_at": now_str
        }

overview_agent = OverviewAgent()
