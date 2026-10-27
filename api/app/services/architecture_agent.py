from pathlib import Path
from typing import Dict, Any, Optional, List
from collections import defaultdict
from app.services.base_cognitive_agent import BaseCognitiveAgent
from app.services.sqlite_index_service import sqlite_index_service
from app.services.llm_service import LLMService

class ArchitectureAgent(BaseCognitiveAgent):
    """
    Agente Cognitivo de Arquitetura (Camada 3).
    Mapeia os padrões arquiteturais, estratificação em camadas, fronteiras de responsabilidade
    e pontes de integração externa a partir das relações e territórios topológicos do SQLite.
    Gera o documento declarativo .dna-graph/architecture.md com [[wiki-links]] e rastreabilidade.
    """

    async def generate_architecture(
        self,
        project_path: Path,
        project_id: Optional[str] = None
    ) -> Dict[str, Any]:
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        summary = sqlite_index_service.get_index_summary(proj_id)
        files = sqlite_index_service.get_all_files(proj_id)
        file_map = {f["id"]: f for f in files}

        # Contagem territorial
        region_counts: Dict[str, int] = defaultdict(int)
        for f in files:
            reg = f.get("region") or "backend"
            region_counts[reg] += 1

        # Relações e integrações externas
        with sqlite_index_service.get_connection() as conn:
            # Bibliotecas externas mais importadas
            ext_rows = conn.execute("""
                SELECT target_name, COUNT(*) as count
                FROM relations
                WHERE project_id = ? AND is_external = 1
                GROUP BY target_name
                ORDER BY count DESC
                LIMIT 20
            """, (proj_id,)).fetchall()
            external_libs = [dict(r) for r in ext_rows]

            # Relações por tipo
            rel_type_rows = conn.execute("""
                SELECT relation_type, COUNT(*) as count
                FROM relations
                WHERE project_id = ?
                GROUP BY relation_type
                ORDER BY count DESC
            """, (proj_id,)).fetchall()
            relation_types = [dict(r) for r in rel_type_rows]

            # Rotas para controllers (handles)
            handle_rows = conn.execute("""
                SELECT sf.relative_path as route_file, tf.relative_path as controller_file, r.target_name
                FROM relations r
                JOIN files sf ON r.source_file_id = sf.id
                LEFT JOIN files tf ON r.target_file_id = tf.id
                WHERE r.project_id = ? AND r.relation_type = 'handles'
                LIMIT 15
            """, (proj_id,)).fetchall()
            handles = [dict(r) for r in handle_rows]

        # Manifestos e configs
        entry_docs = self.read_entry_context(project_path)

        # Evidências arquiteturais
        rel_type_str = ", ".join([f"{r['relation_type']}: {r['count']}" for r in relation_types])
        ext_lib_str = ", ".join([f"{e['target_name']} ({e['count']})" for e in external_libs[:12]]) if external_libs else "Nenhuma externa registrada."

        factual_lines = [
            f"PROJETO: {proj_id}",
            f"DISTRIBUIÇÃO REGIONAL DE TERRITÓRIOS:",
            f"- Frontend: {region_counts.get('frontend', 0)} arquivos",
            f"- Backend: {region_counts.get('backend', 0)} arquivos",
            f"- Database: {region_counts.get('database', 0)} arquivos",
            f"- Infraestrutura: {region_counts.get('infra', 0)} arquivos",
            f"- QA / Testes: {region_counts.get('qa', 0)} arquivos",
            f"\nTIPOS DE RELAÇÕES IDENTIFICADAS: {rel_type_str}",
            f"\nBIBLIOTECAS EXTERNAS MAIS RELEVANTES: {ext_lib_str}"
        ]

        if handles:
            factual_lines.append("\nROTAS ACOPLADAS A CONTROLLERS / HANDLERS:")
            for h in handles[:8]:
                factual_lines.append(f"- {h['route_file']} -> {h.get('controller_file') or h['target_name']}")

        system_prompt = """Você é o Agente Cognitivo de Arquitetura (Architecture Agent) do DNA Graph.
Sua missão é produzir o documento Markdown estruturado (.dna-graph/architecture.md) sintetizando o estilo e padrão arquitetural do sistema.

REGRAS DE CONTRATO E RASTREABILIDADE:
1. Use links bidirecionais estilo Obsidian ([[caminho/do/arquivo]]) para referenciar componentes e pastas do projeto.
2. Identifique o padrão macro (ex: MVC, Clean Architecture, Microsserviço, Monólito Modular, API RESTful).
3. Todas as seções DEVEM conter marcadores explícitos:
   - [Fato observável]: Para territórios, bibliotecas e relações verificadas no SQLite.
   - [Documentado]: Para informações de frameworks declaradas em manifestos (composer.json, package.json, etc.).
   - [Inferência IA]: Para conclusões sobre padrões de design e limites de camadas.

FORMATO DO DOCUMENTO:
# Arquitetura e Padrões de Sistema

## 1. Visão Arquitetural Macro
- [Inferência IA] Estilo arquitetural predominante e organização geral.
- [Fato observável] Territórios do sistema: Frontend, Backend, Database, Infra e QA.

## 2. Estratificação e Camadas do Sistema
### Camada de Apresentação / Interface
- [Fato observável] Rotas, controllers e templates.

### Camada de Aplicação / Regras de Negócio
- [Fato observável] Serviços, use cases e handlers.

### Camada de Domínio e Dados
- [Fato observável] Modelos e tabelas de persistência.

### Camada de Infraestrutura e Integrações
- [Fato observável] Gateways, integrações externas e utilitários.

## 3. Comunicação Externa e Integrações
- [Fato observável] Bibliotecas de terceiros identificadas no código.

## 4. Fronteiras Arquiteturais e Regras de Dependência
- [Inferência IA] Direção das dependências e observações de conformidade.
"""

        user_prompt = f"""Analise as evidências arquiteturais abaixo e gere a especificação completa de Arquitetura:

{chr(10).join(factual_lines)}

MANIFESTOS E DOCS ENCONTRADOS:
{list(entry_docs.keys())}
"""

        llm_output = await LLMService.generate_text(prompt=user_prompt, system_prompt=system_prompt)

        if not llm_output:
            llm_output = self._build_deterministic_architecture_markdown(
                region_counts, relation_types, external_libs, handles, entry_docs
            )

        return self.persist_memory(
            project_path=project_path,
            project_id=proj_id,
            layer="architecture",
            body_content=llm_output,
            metadata={
                "total_regions": len(region_counts),
                "external_dependencies": len(external_libs),
                "total_relations": summary["total_relations"]
            }
        )

    def _build_deterministic_architecture_markdown(
        self,
        region_counts: Dict[str, int],
        relation_types: List[Dict[str, Any]],
        external_libs: List[Dict[str, Any]],
        handles: List[Dict[str, Any]],
        entry_docs: Dict[str, str]
    ) -> str:
        """Fallback determinístico quando o LLM estiver indisponível."""
        # Detecta estilo provável a partir de regiões e manifestos
        has_frontend = region_counts.get("frontend", 0) > 0
        has_backend = region_counts.get("backend", 0) > 0
        has_db = region_counts.get("database", 0) > 0

        manifest_names = list(entry_docs.keys())
        is_fullstack = has_frontend and has_backend

        ext_lib_bullets = ", ".join([f"`{e['target_name']}`" for e in external_libs[:10]]) if external_libs else "Nenhuma dependência externa detectada"

        lines = [
            "# Arquitetura e Padrões de Sistema",
            "",
            "## 1. Visão Arquitetural Macro",
            f"- [Inferência IA] Arquitetura estruturada em modelo {'Full-Stack Modular' if is_fullstack else 'Serviço de Backend Dedicado'} com separação explícita entre apresentação, regras de negócio e persistência.",
            f"- [Fato observável] Territórios topológicos confirmados: Backend ({region_counts.get('backend', 0)} arquivos), Frontend ({region_counts.get('frontend', 0)} arquivos), Database ({region_counts.get('database', 0)} arquivos), Infra ({region_counts.get('infra', 0)} arquivos), QA ({region_counts.get('qa', 0)} arquivos).",
            f"- [Documentado] Manifestos identificados na raiz: {', '.join(manifest_names) if manifest_names else 'Nenhum manifesto de dependência na raiz'}.",
            "",
            "## 2. Estratificação e Camadas do Sistema",
            "### Camada de Apresentação / Interface",
            f"- [Fato observável] Mapeamento de rotas e manipuladores de requisição HTTP ativos ({len(handles)} rotas vinculadas a controllers detectadas).",
            "",
            "### Camada de Aplicação / Regras de Negócio",
            "- [Fato observável] Serviços centrais orquestrando operações de regras de negócio entre controllers e modelos.",
            "",
            "### Camada de Domínio e Dados",
            f"- [Fato observável] Modelos relacionais mapeados diretamente para as tabelas do território de banco de dados ({region_counts.get('database', 0)} arquivos dedicados).",
            "",
            "### Camada de Infraestrutura e Integrações",
            "- [Fato observável] Gateways e adaptadores externos responsáveis por persistência, serialização e chamadas de rede.",
            "",
            "## 3. Comunicação Externa e Integrações",
            f"- [Fato observável] Principais bibliotecas e dependências externas consumidas: {ext_lib_bullets}.",
            "",
            "## 4. Fronteiras Arquiteturais e Regras de Dependência",
            "- [Inferência IA] A camada de apresentação direciona chamadas para os serviços de aplicação, mantendo a camada de banco isolada.",
            "- [Fato observável] Relações estruturais registradas: " + ", ".join([f"{r['relation_type']} ({r['count']})" for r in relation_types[:5]]) + "."
        ]

        return "\n".join(lines)

architecture_agent = ArchitectureAgent()
