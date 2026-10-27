import re
from pathlib import Path
from typing import Dict, Any, Optional, List
from app.services.sqlite_index_service import sqlite_index_service
from app.services.overview_agent import overview_agent
from app.services.domains_agent import domains_agent
from app.services.architecture_agent import architecture_agent
from app.services.components_agent import components_agent

class CognitiveOrchestratorService:
    """
    Orquestrador Mestre da Mente Cognitiva do DNA Graph.
    Coordena a execução unificada e seletiva dos agentes cognitivos:
    - overview (Visão de Produto)
    - domains (Domínios de Negócio & Bounded Contexts)
    - architecture (Padrões Arquiteturais & Fronteiras)
    - components (Catálogo de Módulos & Churn Git)
    """

    AVAILABLE_LAYERS = ["overview", "domains", "architecture", "components"]

    def __init__(self):
        self.agents = {
            "overview": overview_agent,
            "domains": domains_agent,
            "architecture": architecture_agent,
            "components": components_agent,
        }

    async def synthesize_layer(
        self,
        project_path: Path,
        layer: str,
        project_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Sintetiza uma única camada cognitiva especificada."""
        if layer not in self.agents:
            raise ValueError(f"Camada cognitiva inválida: '{layer}'. Disponíveis: {self.AVAILABLE_LAYERS}")

        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)

        if layer == "overview":
            return await overview_agent.generate_overview(project_path, proj_id)
        elif layer == "domains":
            return await domains_agent.generate_domains(project_path, proj_id)
        elif layer == "architecture":
            return await architecture_agent.generate_architecture(project_path, proj_id)
        elif layer == "components":
            return await components_agent.generate_components(project_path, proj_id)
        else:
            raise ValueError(f"Agente não configurado para camada '{layer}'")

    async def synthesize_all(
        self,
        project_path: Path,
        project_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Executa a síntese completa das 4 camadas cognitivas em ordem estruturada:
        1. overview
        2. domains
        3. architecture
        4. components
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        results = {}

        for layer in self.AVAILABLE_LAYERS:
            try:
                res = await self.synthesize_layer(project_path, layer, proj_id)
                results[layer] = {
                    "status": "success",
                    "file_path": res.get("file_path"),
                    "relative_path": res.get("relative_path", f".dna-graph/{layer}.md"),
                    "size_bytes": res.get("size_bytes", len(res.get("content", "").encode("utf-8"))),
                    "generated_at": res.get("generated_at")
                }
            except Exception as e:
                results[layer] = {
                    "status": "error",
                    "error": str(e)
                }

        return {
            "project_id": proj_id,
            "layers": results,
            "total_layers": len(self.AVAILABLE_LAYERS),
            "successful_layers": len([r for r in results.values() if r.get("status") == "success"])
        }

    def get_memory_status(
        self,
        project_path: Path,
        project_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Retorna o status atual dos documentos de memória declarativa em .dna-graph/.
        Cruza com o registro do SQLite para verificar integridade e hashes.
        """
        proj_id = sqlite_index_service.normalize_project_id(project_id or project_path)
        db_records = {r["layer"]: r for r in sqlite_index_service.get_all_cognitive_memories(proj_id)}

        status_list = []
        dna_dir = project_path / ".dna-graph"

        for layer in self.AVAILABLE_LAYERS:
            doc_file = dna_dir / f"{layer}.md"
            db_record = db_records.get(layer)

            if doc_file.exists() and doc_file.is_file():
                try:
                    content = doc_file.read_text(encoding="utf-8", errors="ignore")
                    lines_count = len(content.splitlines())
                    size_bytes = len(content.encode("utf-8"))
                    # Extrai links bidirecionais
                    wiki_links = list(set(re.findall(r"\[\[(.*?)\]\]", content)))
                    
                    status_list.append({
                        "layer": layer,
                        "file_path": str(doc_file),
                        "relative_path": f".dna-graph/{layer}.md",
                        "exists": True,
                        "lines_count": lines_count,
                        "size_bytes": size_bytes,
                        "wiki_links_count": len(wiki_links),
                        "content_hash": db_record.get("content_hash") if db_record else None,
                        "last_updated": db_record.get("updated_at") if db_record else None
                    })
                except Exception:
                    status_list.append({
                        "layer": layer,
                        "relative_path": f".dna-graph/{layer}.md",
                        "exists": True,
                        "lines_count": 0,
                        "size_bytes": 0,
                        "error": "Erro ao ler arquivo"
                    })
            else:
                status_list.append({
                    "layer": layer,
                    "relative_path": f".dna-graph/{layer}.md",
                    "exists": False,
                    "lines_count": 0,
                    "size_bytes": 0,
                    "content_hash": db_record.get("content_hash") if db_record else None,
                    "last_updated": db_record.get("updated_at") if db_record else None
                })

        return status_list

    def get_layer_content(
        self,
        project_path: Path,
        layer: str,
        project_id: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        """
        Retorna o conteúdo completo de um documento cognitivo, separando frontmatter e corpo.
        """
        if layer not in self.AVAILABLE_LAYERS:
            return None

        doc_file = project_path / ".dna-graph" / f"{layer}.md"
        if not doc_file.exists() or not doc_file.is_file():
            return None

        try:
            raw_text = doc_file.read_text(encoding="utf-8", errors="ignore")
            
            # Separa frontmatter YAML se houver
            frontmatter_data = {}
            body_text = raw_text
            if raw_text.startswith("---"):
                parts = raw_text.split("---", 2)
                if len(parts) >= 3:
                    yaml_text = parts[1]
                    body_text = parts[2].strip()
                    for line in yaml_text.strip().splitlines():
                        if ":" in line:
                            k, v = line.split(":", 1)
                            frontmatter_data[k.strip()] = v.strip().strip('"')

            # Extrai links bidirecionais
            wiki_links = list(set(re.findall(r"\[\[(.*?)\]\]", raw_text)))

            return {
                "layer": layer,
                "relative_path": f".dna-graph/{layer}.md",
                "frontmatter": frontmatter_data,
                "body": body_text,
                "full_content": raw_text,
                "wiki_links": wiki_links
            }
        except Exception:
            return None

cognitive_orchestrator = CognitiveOrchestratorService()
