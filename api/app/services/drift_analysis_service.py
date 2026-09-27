import re
import sqlite3
import logging
from pathlib import Path
from typing import Dict, Any, List, Optional
from app.schemas.graph import DocumentationDrift

logger = logging.getLogger(__name__)


class DriftAnalysisService:
    @staticmethod
    def analyze_drift_for_symbol(
        db_path: Path,
        symbol_name: str,
        relative_path: str,
        project_path: Path
    ) -> DocumentationDrift:
        """
        Compara a documentação em arquivos Markdown (README.md, CLAUDE.md, AGENTS.md, AGENTE.md, docs/**/*.md)
        com o grafo de chamadas AST para detectar divergências (Documentation Drift).
        """
        if not db_path.exists():
            return DocumentationDrift(
                has_drift=False,
                drift_level="none",
                summary="Banco de dados do projeto não encontrado.",
                details=[]
            )

        # 1. Carregar chamadas do símbolo do SQLite
        actual_calls: List[str] = []
        actual_callers: List[str] = []
        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()

            # Chamadas feitas por este símbolo (callees)
            cursor.execute("""
                SELECT c.callee_name, s2.name
                FROM calls c
                JOIN symbols s1 ON c.caller_symbol_id = s1.id
                LEFT JOIN symbols s2 ON c.callee_symbol_id = s2.id
                WHERE s1.name = ?
            """, (symbol_name,))
            for row in cursor.fetchall():
                c_name = row[1] or row[0]
                if c_name and c_name not in actual_calls:
                    actual_calls.append(c_name)

            # Símbolos que chamam este símbolo (callers)
            cursor.execute("""
                SELECT s1.name
                FROM calls c
                JOIN symbols s1 ON c.caller_symbol_id = s1.id
                LEFT JOIN symbols s2 ON c.callee_symbol_id = s2.id
                WHERE s2.name = ? OR c.callee_name = ?
            """, (symbol_name, symbol_name))
            for row in cursor.fetchall():
                if row[0] and row[0] not in actual_callers:
                    actual_callers.append(row[0])

        # 2. Procurar arquivos Markdown no projeto
        doc_files = []
        target_names = {"readme.md", "claude.md", "agents.md", "agente.md"}

        for p in project_path.rglob("*.md"):
            rel = p.relative_to(project_path).as_posix().lower()
            if p.name.lower() in target_names or rel.startswith("docs/"):
                doc_files.append(p)

        details: List[Dict[str, Any]] = []
        has_mismatch = False

        symbol_lower = symbol_name.lower()

        # 3. Analisar cada arquivo Markdown
        for doc_p in doc_files:
            rel_doc = doc_p.relative_to(project_path).as_posix()
            try:
                content = doc_p.read_text(encoding="utf-8", errors="ignore")
            except Exception:
                continue

            lines = content.splitlines()
            for line_idx, line in enumerate(lines, 1):
                line_low = line.lower()
                if symbol_lower not in line_low:
                    continue

                # Checar declaração de fluxo no markdown: Ex "A chama B diretamente" ou "A -> B"
                # Exemplo: Checkout chama PixGateway
                arrow_match = re.findall(r"(\w+)\s*(?:->|-->|chama|invoca|usa)\s*(\w+)", line, re.IGNORECASE)
                for caller_doc, callee_doc in arrow_match:
                    if caller_doc.lower() == symbol_lower:
                        # O doc diz que `symbol_name` chama `callee_doc`
                        # Verificar se existe em actual_calls
                        found_direct = any(ac.lower() == callee_doc.lower() for ac in actual_calls)
                        if not found_direct and callee_doc.lower() != symbol_lower:
                            has_mismatch = True
                            details.append({
                                "source_file": rel_doc,
                                "line": line_idx,
                                "claim": f"Documentação declara que '{symbol_name}' chama '{callee_doc}' diretamente.",
                                "actual": f"No AST atual, '{symbol_name}' não chama '{callee_doc}' diretamente.",
                                "evidence": line.strip()
                            })
                    elif callee_doc.lower() == symbol_lower:
                        # O doc diz que `caller_doc` chama `symbol_name`
                        found_direct = any(ac.lower() == caller_doc.lower() for ac in actual_callers)
                        if not found_direct and caller_doc.lower() != symbol_lower:
                            has_mismatch = True
                            details.append({
                                "source_file": rel_doc,
                                "line": line_idx,
                                "claim": f"Documentação declara que '{caller_doc}' chama '{symbol_name}' diretamente.",
                                "actual": f"No AST atual, '{caller_doc}' não chama '{symbol_name}' diretamente.",
                                "evidence": line.strip()
                            })

        if has_mismatch:
            return DocumentationDrift(
                has_drift=True,
                drift_level="warning" if len(details) < 3 else "high",
                summary=f"Possible mismatch detected ({len(details)} divergência(s) entre documentação e código AST).",
                details=details
            )
        else:
            return DocumentationDrift(
                has_drift=False,
                drift_level="none",
                summary="Sem divergências detectadas entre o código e a documentação.",
                details=[]
            )
