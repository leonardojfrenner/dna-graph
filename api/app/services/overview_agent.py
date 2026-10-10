import datetime
import hashlib
from pathlib import Path
from typing import Dict, Any, Optional
from app.services.sqlite_index_service import sqlite_index_service
from app.services.llm_service import LLMService

class OverviewAgent:
    def read_entry_context(self, project_path: Path) -> Dict[str, str]:
        context_files = {}
        for name in ["README.md", "readme.md", "package.json", "pyproject.toml", "requirements.txt", "Dockerfile"]:
            p = project_path / name
            if p.exists() and p.is_file():
                try:
                    text = p.read_text(encoding="utf-8")
                    context_files[name] = text[:2000] # Cap first 2000 chars per file
                except Exception:
                    pass
        return context_files

    async def generate_overview(self, project_path: Path) -> Dict[str, Any]:
        summary = sqlite_index_service.get_index_summary()
        symbols = sqlite_index_service.get_all_symbols()
        files = sqlite_index_service.get_all_files()
        entry_docs = self.read_entry_context(project_path)

        # Categorize symbols
        routes = [s for s in symbols if s["symbol_type"] == "route"]
        classes = [s for s in symbols if s["symbol_type"] == "class"]
        functions = [s for s in symbols if s["symbol_type"] == "function"]

        # Compose factual summary for prompt
        facts_summary = f"""
TOTAL DE ARQUIVOS: {summary['total_files']} (Código: {summary['code_files']}, Docs: {summary['doc_files']}, Configs: {summary['config_files']})
SÍMBOLOS EXTRAÍDOS: {summary['total_symbols']} (Classes: {len(classes)}, Funções: {len(functions)}, Rotas: {len(routes)})
RELAÇÕES DETECTADAS: {summary['total_relations']}

ROTAS DE API DETECTADAS:
{", ".join([r['signature'] or r['name'] for r in routes[:10]]) if routes else "Nenhuma rota explícita detectada."}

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
- [Inferência IA] ...

## 2. Evidências da Estrutura do Repositório
- [Fato observável] Total de arquivos, símbolos e rotas...
- [Documentado] Dependências e frameworks indicados...

## 3. Principais Módulos e Componentes Identificados
- [Fato observável] Lista de módulos...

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
            llm_output = f"""# Visão Geral do Produto

## 1. Propósito e Problema Resolvido
- [Inferência IA] Repositório de software sob análise contendo {summary['total_files']} arquivos e {summary['total_symbols']} símbolos sintáticos.

## 2. Evidências da Estrutura do Repositório
- [Fato observável] Repositório possui {summary['code_files']} arquivos de código, {summary['doc_files']} de documentação e {summary['config_files']} de configuração.
- [Fato observável] Foram extraídas {len(classes)} classes, {len(functions)} funções e {len(routes)} rotas de API.
- [Documentado] Arquivos de contexto presentes: {', '.join(entry_docs.keys()) if entry_docs else 'Nenhum README/config padrão encontrado'}.

## 3. Principais Módulos e Componentes Identificados
- [Fato observável] Principais classes: {', '.join([c['name'] for c in classes[:10]]) if classes else 'Não identificadas'}.
- [Fato observável] Rotas de API: {', '.join([r['signature'] for r in routes[:5]]) if routes else 'Nenhuma'}.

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

        # Hash and log to cognitive_memory table
        content_hash = hashlib.sha256(full_content.encode("utf-8")).hexdigest()
        with sqlite_index_service.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_memory (layer, file_path, content_hash, updated_at)
                VALUES ('overview', '.dna-graph/overview.md', ?, CURRENT_TIMESTAMP)
                ON CONFLICT(layer) DO UPDATE SET
                    file_path = excluded.file_path,
                    content_hash = excluded.content_hash,
                    updated_at = CURRENT_TIMESTAMP
            """, (content_hash,))
            conn.commit()

        return {
            "file_path": str(overview_file),
            "content": full_content,
            "layer": "overview",
            "generated_at": now_str
        }

overview_agent = OverviewAgent()
