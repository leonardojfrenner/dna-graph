import datetime
import hashlib
from pathlib import Path
from typing import Dict, Any, Optional, List
from app.services.sqlite_index_service import sqlite_index_service

class BaseCognitiveAgent:
    """
    Classe base para todos os agentes cognitivos do DNA Graph.
    Provê utilitários agnósticos de leitura de contexto, gestão de memória declarativa em .dna-graph/,
    persistência atômica no SQLite e validação de rastreabilidade (Fatos, Documentado, Inferência IA).
    """

    ENTRY_MANIFEST_PATTERNS = [
        "README.md", "readme.md", "README", "readme.txt",
        "package.json", "composer.json", "Cargo.toml", "go.mod",
        "pyproject.toml", "requirements.txt", "Pipfile",
        "pom.xml", "build.gradle", "build.gradle.kts",
        "Makefile", "Dockerfile", "docker-compose.yml", "docker-compose.yaml",
        "routes_list.txt", "database_esquema_tabelas.txt"
    ]

    def read_entry_context(self, project_path: Path) -> Dict[str, str]:
        """
        Lê dinamicamente manifestos e documentações existentes na raiz do projeto.
        Agnóstico a qualquer stack tecnológica.
        """
        context_files: Dict[str, str] = {}
        for name in self.ENTRY_MANIFEST_PATTERNS:
            p = project_path / name
            if p.exists() and p.is_file():
                try:
                    text = p.read_text(encoding="utf-8", errors="ignore")
                    # Limita a 4.000 caracteres por arquivo para balancear contexto e tokens
                    context_files[name] = text[:4000]
                except Exception:
                    pass
        return context_files

    def read_existing_memory(self, project_path: Path, layer: str) -> Optional[str]:
        """
        Lê o documento anterior da camada se já existir, permitindo comparação/diff incremental.
        """
        doc_path = project_path / ".dna-graph" / f"{layer}.md"
        if doc_path.exists() and doc_path.is_file():
            try:
                return doc_path.read_text(encoding="utf-8", errors="ignore")
            except Exception:
                return None
        return None

    def persist_memory(
        self,
        project_path: Path,
        project_id: str,
        layer: str,
        body_content: str,
        metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Grava o documento em .dna-graph/{layer}.md com frontmatter estruturado
        e registra o hash atômico na tabela cognitive_memory do SQLite.
        """
        dna_dir = project_path / ".dna-graph"
        dna_dir.mkdir(parents=True, exist_ok=True)
        target_file = dna_dir / f"{layer}.md"

        now_str = datetime.datetime.now().isoformat()
        meta = metadata or {}
        
        # Constrói frontmatter YAML
        frontmatter_lines = [
            "---",
            f"layer: {layer}",
            f"generated_at: \"{now_str}\"",
        ]
        for k, v in meta.items():
            if isinstance(v, (str, int, float, bool)):
                frontmatter_lines.append(f"{k}: {v}")
            elif isinstance(v, list):
                frontmatter_lines.append(f"{k}: [{', '.join(str(item) for item in v[:10])}]")
        frontmatter_lines.append("---\n\n")

        full_content = "\n".join(frontmatter_lines) + body_content.strip() + "\n"
        target_file.write_text(full_content, encoding="utf-8")

        # Hash e registro no SQLite
        content_hash = hashlib.sha256(full_content.encode("utf-8")).hexdigest()
        sqlite_index_service.save_cognitive_memory(
            project_id=project_id,
            layer=layer,
            file_path=f".dna-graph/{layer}.md",
            content_hash=content_hash,
            content=full_content
        )

        return {
            "file_path": str(target_file),
            "relative_path": f".dna-graph/{layer}.md",
            "layer": layer,
            "content": full_content,
            "content_hash": content_hash,
            "generated_at": now_str,
            "size_bytes": len(full_content.encode("utf-8"))
        }

    @staticmethod
    def format_wiki_link(target: str, alias: Optional[str] = None) -> str:
        """Formata link Obsidian/Markdown bidirecional."""
        if alias:
            return f"[[{target}|{alias}]]"
        return f"[[{target}]]"
