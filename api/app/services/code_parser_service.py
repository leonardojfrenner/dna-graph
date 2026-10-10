import os
import ast
import re
from pathlib import Path
from typing import Dict, List, Any, Tuple, Set
from app.services.sqlite_index_service import sqlite_index_service

IGNORE_DIRS = {
    ".git", ".cache", ".dna-graph", "node_modules", "venv", "__pycache__",
    "dist", "build", ".venv", ".pytest_cache", ".idea", ".vscode"
}

CODE_EXTENSIONS = {".py", ".js", ".jsx", ".ts", ".tsx", ".html", ".css"}
DOC_EXTENSIONS = {".md", ".txt", ".rst"}
CONFIG_EXTENSIONS = {".json", ".yaml", ".yml", ".toml", ".ini", ".env.example"}
CONFIG_FILENAMES = {"dockerfile", "makefile", "package.json", "tsconfig.json", "pyproject.toml", "requirements.txt"}

class CodeParserService:
    def classify_file(self, file_path: Path) -> Tuple[str, str]:
        ext = file_path.suffix.lower()
        name = file_path.name.lower()
        
        if ext in CODE_EXTENSIONS:
            lang = ext.lstrip(".")
            return lang, "code"
        elif ext in DOC_EXTENSIONS:
            return "markdown" if ext == ".md" else "text", "doc"
        elif ext in CONFIG_EXTENSIONS or name in CONFIG_FILENAMES:
            return "config", "config"
        else:
            return "other", "other"

    def scan_and_index_project(self, project_path: Path) -> Dict[str, Any]:
        if not project_path.exists() or not project_path.is_dir():
            raise ValueError(f"Caminho do projeto inválido: {project_path}")

        current_files: Dict[str, Path] = {}
        for root, dirs, files in os.walk(project_path):
            dirs[:] = [
                d for d in dirs
                if (not d.startswith(".") or d == ".dna-graph")
                and d.lower() not in {
                    "node_modules", "venv", ".venv", "env", ".env", "site-packages",
                    "__pycache__", "dist", "build", "coverage", "vendor", "target",
                    "storage", ".cache", ".git", ".pytest_cache", ".idea", ".vscode"
                }
            ]
            for file in files:
                ext = Path(file).suffix.lower()
                name = file.lower()
                if ext not in CODE_EXTENSIONS and ext not in DOC_EXTENSIONS and ext not in CONFIG_EXTENSIONS and name not in CONFIG_FILENAMES:
                    continue
                full_path = Path(root) / file
                try:
                    rel_path = full_path.relative_to(project_path).as_posix()
                    current_files[rel_path] = full_path
                except ValueError:
                    continue

        changed_count = 0
        unchanged_count = 0

        for rel_path, full_path in current_files.items():
            file_hash = sqlite_index_service.calculate_file_hash(full_path)
            existing = sqlite_index_service.get_file_record(rel_path)

            if existing and existing["hash"] == file_hash:
                unchanged_count += 1
                continue

            changed_count += 1
            lang, file_type = self.classify_file(full_path)
            size_bytes = full_path.stat().st_size

            file_id = sqlite_index_service.upsert_file(
                project_path=str(project_path),
                relative_path=rel_path,
                file_hash=file_hash,
                language=lang,
                file_type=file_type,
                size_bytes=size_bytes
            )

            if file_type == "code":
                symbols, relations = self.parse_code_file(full_path, lang)
                sqlite_index_service.save_symbols(file_id, symbols)
                sqlite_index_service.save_relations(file_id, relations)

        # Clean removed files
        sqlite_index_service.delete_removed_files(list(current_files.keys()))

        summary = sqlite_index_service.get_index_summary()
        summary.update({
            "scanned": len(current_files),
            "changed": changed_count,
            "unchanged": unchanged_count
        })
        return summary

    def parse_code_file(self, file_path: Path, language: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        if language == "py":
            return self._parse_python(file_path)
        elif language in ("js", "jsx", "ts", "tsx"):
            return self._parse_javascript(file_path)
        return [], []

    def _parse_python(self, file_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []
        
        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
            tree = ast.parse(content, filename=str(file_path))
        except Exception:
            return symbols, relations

        for node in ast.walk(tree):
            if isinstance(node, ast.ClassDef):
                symbols.append({
                    "name": node.name,
                    "symbol_type": "class",
                    "signature": f"class {node.name}",
                    "line_start": node.lineno,
                    "line_end": getattr(node, "end_lineno", node.lineno)
                })
                for base in node.bases:
                    if isinstance(base, ast.Name):
                        relations.append({
                            "target_name": base.id,
                            "relation_type": "inherits"
                        })
            elif isinstance(node, ast.FunctionDef):
                # Check if route decorator
                is_route = False
                route_path = ""
                for dec in node.decorator_list:
                    if isinstance(dec, ast.Call) and isinstance(dec.func, ast.Attribute):
                        if dec.func.attr.lower() in ("get", "post", "put", "delete", "patch", "route"):
                            is_route = True
                            if dec.args and isinstance(dec.args[0], ast.Constant):
                                route_path = f"{dec.func.attr.upper()} {dec.args[0].value}"
                
                sym_type = "route" if is_route else "function"
                sig = route_path if is_route else f"def {node.name}()"

                symbols.append({
                    "name": node.name,
                    "symbol_type": sym_type,
                    "signature": sig,
                    "line_start": node.lineno,
                    "line_end": getattr(node, "end_lineno", node.lineno)
                })
            elif isinstance(node, ast.Import):
                for alias in node.names:
                    relations.append({
                        "target_name": alias.name,
                        "relation_type": "import"
                    })
            elif isinstance(node, ast.ImportFrom):
                module = node.module or ""
                for alias in node.names:
                    relations.append({
                        "target_name": f"{module}.{alias.name}" if module else alias.name,
                        "relation_type": "import"
                    })
            elif isinstance(node, ast.Call):
                if isinstance(node.func, ast.Name):
                    relations.append({
                        "target_name": node.func.id,
                        "relation_type": "call"
                    })
                elif isinstance(node.func, ast.Attribute):
                    relations.append({
                        "target_name": node.func.attr,
                        "relation_type": "call"
                    })

        return symbols, relations

    def _parse_javascript(self, file_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations

        lines = content.splitlines()
        for idx, line in enumerate(lines, 1):
            line_str = line.strip()

            # Class regex
            class_match = re.search(r'\bclass\s+([A-Za-z0-9_$]+)', line_str)
            if class_match:
                symbols.append({
                    "name": class_match.group(1),
                    "symbol_type": "class",
                    "signature": f"class {class_match.group(1)}",
                    "line_start": idx,
                    "line_end": idx
                })

            # Function / Arrow function regex
            func_match = re.search(r'\b(function|const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(async\s*)?\([^)]*\)\s*=>', line_str) or \
                         re.search(r'\bfunction\s+([A-Za-z0-9_$]+)\s*\(', line_str)
            if func_match:
                func_name = func_match.group(2) if func_match.lastindex >= 2 else func_match.group(1)
                symbols.append({
                    "name": func_name,
                    "symbol_type": "function",
                    "signature": f"function {func_name}()",
                    "line_start": idx,
                    "line_end": idx
                })

            # Import regex
            import_match = re.search(r'import\s+.*?\s+from\s+[\'"](.*?)[\'"]', line_str)
            if import_match:
                relations.append({
                    "target_name": import_match.group(1),
                    "relation_type": "import"
                })

        return symbols, relations

code_parser_service = CodeParserService()
