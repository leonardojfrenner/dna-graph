import os
import ast
import re
import subprocess
from pathlib import Path
from typing import Dict, List, Any, Tuple, Set, Optional
from app.services.sqlite_index_service import sqlite_index_service

IGNORE_DIRS = {
    ".git", ".cache", ".dna-graph", "node_modules", "vendor", "storage",
    "venv", ".venv", "env", ".env", "site-packages", "__pycache__",
    "dist", "build", "coverage", "target", ".pytest_cache", ".idea",
    ".vscode", "tmp", "temp", "bin", "obj", ".next", ".nuxt"
}

IGNORE_EXTENSIONS = {
    # Binaries & executables
    ".exe", ".dll", ".so", ".dylib", ".bin", ".o", ".a", ".lib",
    # Images & Media
    ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".webp", ".bmp", ".tiff",
    ".mp3", ".mp4", ".wav", ".ogg", ".avi", ".mov", ".mkv",
    # Fonts
    ".woff", ".woff2", ".ttf", ".eot", ".otf",
    # Archives & Documents
    ".zip", ".tar", ".gz", ".7z", ".rar", ".pdf", ".doc", ".docx", ".xls", ".xlsx",
    # Compilations & Databases
    ".pyc", ".pyo", ".pyd", ".class", ".jar", ".war", ".lock",
    ".sqlite", ".sqlite3", ".db", ".bak", ".swp", ".swo", ".patch"
}

DOC_EXTENSIONS = {".md", ".txt", ".rst", ".adoc"}
CONFIG_EXTENSIONS = {".json", ".yaml", ".yml", ".toml", ".ini", ".xml", ".env.example", ".editorconfig"}
CONFIG_FILENAMES = {
    "dockerfile", "makefile", "package.json", "composer.json",
    "tsconfig.json", "pyproject.toml", "requirements.txt",
    "artisan", "gemfile", "cargo.toml", "pom.xml"
}

CODE_EXT_MAP = {
    ".py": "py",
    ".php": "php",
    ".blade.php": "blade",
    ".js": "js",
    ".jsx": "jsx",
    ".ts": "ts",
    ".tsx": "tsx",
    ".html": "html",
    ".htm": "html",
    ".css": "css",
    ".scss": "scss",
    ".sass": "sass",
    ".less": "less",
    ".vue": "vue",
    ".svelte": "svelte",
    ".jinja": "jinja",
    ".jinja2": "jinja",
    ".j2": "jinja",
    ".twig": "twig",
    ".sql": "sql",
    ".sh": "sh",
    ".bash": "bash",
    ".go": "go",
    ".rs": "rust",
    ".java": "java",
    ".c": "c",
    ".cpp": "cpp",
    ".h": "h",
    ".hpp": "hpp",
    ".cs": "csharp",
    ".rb": "ruby",
    ".kt": "kotlin",
    ".swift": "swift",
    ".dart": "dart"
}

PARSER_VERSION = "v2.2.0"

class CodeParserService:
    def __init__(self, index_service=None):
        self.index_service = index_service or sqlite_index_service
        self.parser_version = PARSER_VERSION

    def classify_file(self, file_path: Path) -> Tuple[str, str]:
        name = file_path.name.lower()

        # Check compound extension first (ex: .blade.php)
        if name.endswith(".blade.php"):
            return "blade", "code"

        ext = file_path.suffix.lower()

        if ext in DOC_EXTENSIONS:
            return "markdown" if ext == ".md" else "text", "doc"
        elif ext in CONFIG_EXTENSIONS or name in CONFIG_FILENAMES:
            return "config", "config"
        elif ext in CODE_EXT_MAP:
            return CODE_EXT_MAP[ext], "code"
        elif ext and ext not in IGNORE_EXTENSIONS:
            # Generic code fallback
            return ext.lstrip("."), "code"
        elif not ext and name in {"artisan", "dockerfile", "makefile"}:
            return "script", "code"
        else:
            return "other", "other"

    def discover_project_files(self, project_path: Path) -> Dict[str, Path]:
        discovered: Dict[str, Path] = {}

        # 1. Try git ls-files if it is a Git repo (fast and respects .gitignore automatically)
        git_dir = project_path / ".git"
        if git_dir.exists():
            try:
                res = subprocess.run(
                    ["git", "ls-files", "--cached", "--others", "--exclude-standard"],
                    cwd=str(project_path),
                    capture_output=True,
                    text=True,
                    timeout=15,
                    encoding="utf-8",
                    errors="ignore"
                )
                if res.returncode == 0 and res.stdout.strip():
                    for line in res.stdout.splitlines():
                        rel_p = line.strip().replace("\\", "/")
                        if not rel_p:
                            continue
                        # Ignore internal caches or git directories
                        if rel_p.startswith(".git/") or rel_p.startswith(".cache/"):
                            continue
                        full_p = project_path / rel_p
                        if not full_p.is_file():
                            continue
                        ext = full_p.suffix.lower()
                        if ext in IGNORE_EXTENSIONS:
                            continue
                        discovered[rel_p] = full_p

                    if discovered:
                        return discovered
            except Exception:
                pass

        # 2. Fallback: Recursive scan with noise filtering
        for root, dirs, files in os.walk(project_path):
            dirs[:] = [
                d for d in dirs
                if (not d.startswith(".") or d == ".dna-graph")
                and d.lower() not in IGNORE_DIRS
            ]
            for file in files:
                full_path = Path(root) / file
                ext = full_path.suffix.lower()
                if ext in IGNORE_EXTENSIONS:
                    continue
                try:
                    rel_path = full_path.relative_to(project_path).as_posix()
                    parts = set(Path(rel_path).parts)
                    if parts.intersection(IGNORE_DIRS):
                        continue
                    discovered[rel_path] = full_path
                except ValueError:
                    continue

        return discovered

    def scan_and_index_project(
        self,
        project_path: Path,
        project_id: Optional[str] = None,
        allow_empty: bool = False
    ) -> Dict[str, Any]:
        if not project_path.exists() or not project_path.is_dir():
            raise ValueError(f"Caminho do projeto inválido: {project_path}")

        proj_id = self.index_service.normalize_project_id(project_id or project_path)
        self.index_service.ensure_project(proj_id, str(project_path))

        try:
            current_files = self.discover_project_files(project_path)
        except Exception as e:
            # Preserva índice se descoberta falhar
            raise RuntimeError(f"Falha ao descobrir arquivos do projeto '{proj_id}': {e}. O índice existente foi preservado.")

        if not current_files:
            try:
                has_files = any(project_path.iterdir())
            except Exception:
                has_files = False

            if has_files and not allow_empty:
                raise RuntimeError(
                    f"A descoberta retornou 0 arquivos para '{proj_id}', mas o diretório contém arquivos. "
                    f"Ação abortada para evitar perda de dados. O índice existente foi preservado."
                )
            elif not has_files and not allow_empty:
                return self.index_service.get_index_summary(proj_id)

        changed_count = 0
        unchanged_count = 0

        for rel_path, full_path in current_files.items():
            file_hash = self.index_service.calculate_file_hash(full_path)
            existing = self.index_service.get_file_record(proj_id, rel_path)

            parser_ver = existing.get("parser_version") if existing else None
            status = existing.get("analysis_status") if existing else None

            # Incremental check: se hash bate, versão do parser bate e status é válido, ignora
            if existing and existing["hash"] == file_hash and parser_ver == self.parser_version and status in ("parsed", "unsupported"):
                unchanged_count += 1
                continue

            changed_count += 1
            lang, file_type = self.classify_file(full_path)
            size_bytes = full_path.stat().st_size

            from app.services.topology_engine_service import TopologyEngineService
            r_info = TopologyEngineService.classify_region(rel_path, file_type=file_type, language=lang)
            reg = r_info["region"]
            lvl = TopologyEngineService.classify_level(rel_path, region=reg, file_type=file_type)

            file_id = self.index_service.upsert_file(
                project_id=proj_id,
                project_path=str(project_path),
                relative_path=rel_path,
                file_hash=file_hash,
                language=lang,
                file_type=file_type,
                size_bytes=size_bytes,
                parser_version=self.parser_version,
                analysis_status="parsed",
                region=reg,
                level=lvl
            )

            if file_type == "code":
                try:
                    symbols, relations = self.parse_code_file(full_path, lang)
                    self.index_service.replace_file_analysis(file_id, symbols, relations, analysis_status="parsed")
                except Exception as e:
                    self.index_service.record_parsing_error(file_id, error_message=str(e))
            else:
                self.index_service.replace_file_analysis(file_id, [], [], analysis_status="unsupported")

        # Exclusão segura apenas dos arquivos deste projeto
        self.index_service.delete_removed_files(proj_id, list(current_files.keys()), allow_empty=allow_empty)

        # Garante que todos os arquivos do banco tenham region e level atualizados
        self.index_service.backfill_regions_and_levels(force=True)

        # Resolução e vinculação determinística de relacionamentos (target_file_id / is_external)
        link_stats = self.index_service.resolve_and_link_relations(proj_id)

        summary = self.index_service.get_index_summary(proj_id)
        summary.update({
            "scanned": len(current_files),
            "changed": changed_count,
            "unchanged": unchanged_count,
            "relations_resolved": link_stats.get("resolved", 0),
            "relations_external": link_stats.get("external", 0),
            "relations_unresolved": link_stats.get("unresolved", 0)
        })
        return summary

    def parse_code_file(self, file_path: Path, language: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        if language == "py":
            return self._parse_python(file_path)
        elif language == "php":
            return self._parse_php(file_path)
        elif language in ("js", "jsx", "ts", "tsx"):
            return self._parse_javascript(file_path)
        elif language in ("blade", "vue", "svelte", "html", "jinja", "twig"):
            return self._parse_template(file_path, language)
        elif language == "sql":
            return self._parse_sql(file_path)
        else:
            return self._parse_universal(file_path)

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
                # Check for table names or ORM relationships in class body
                for item in node.body:
                    if isinstance(item, ast.Assign):
                        for target in item.targets:
                            if isinstance(target, ast.Name) and target.id == "__tablename__":
                                if isinstance(item.value, ast.Constant) and item.value.value:
                                    symbols.append({
                                        "name": str(item.value.value),
                                        "symbol_type": "table",
                                        "signature": f"table {item.value.value}",
                                        "line_start": item.lineno,
                                        "line_end": item.lineno
                                    })
                            if isinstance(item.value, ast.Call):
                                func_name = getattr(item.value.func, "id", getattr(item.value.func, "attr", ""))
                                if func_name in ("relationship", "ForeignKey", "ManyToManyField", "OneToOneField") and item.value.args:
                                    arg0 = item.value.args[0]
                                    target_ref = getattr(arg0, "value", getattr(arg0, "id", ""))
                                    if target_ref:
                                        rel_kind = "references" if func_name == "ForeignKey" else "relates_to"
                                        clean_target = str(target_ref).split(".")[0]
                                        relations.append({
                                            "target_name": clean_target,
                                            "relation_type": rel_kind
                                        })

            elif isinstance(node, ast.FunctionDef):
                is_route = False
                route_verb = ""
                route_path = ""
                for dec in node.decorator_list:
                    if isinstance(dec, ast.Call) and isinstance(dec.func, ast.Attribute):
                        dec_name = dec.func.attr.lower()
                        if dec_name in ("get", "post", "put", "delete", "patch", "route"):
                            is_route = True
                            route_verb = dec.func.attr.upper()
                            if dec.args and isinstance(dec.args[0], ast.Constant):
                                route_path = str(dec.args[0].value).strip()

                symbols.append({
                    "name": node.name,
                    "symbol_type": "function",
                    "signature": f"def {node.name}()",
                    "line_start": node.lineno,
                    "line_end": getattr(node, "end_lineno", node.lineno)
                })

                if is_route and route_path:
                    # Route Quality Gate: reject unmatched braces
                    if not (route_path.count("{") != route_path.count("}")):
                        clean_route = f"{route_verb} /{route_path.lstrip('/')}"
                        symbols.append({
                            "name": clean_route,
                            "symbol_type": "route",
                            "signature": clean_route,
                            "line_start": node.lineno,
                            "line_end": node.lineno
                        })
                        relations.append({
                            "target_name": node.name,
                            "relation_type": "handles"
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
                # Alembic op.create_table('users', ...)
                if isinstance(node.func, ast.Attribute) and node.func.attr == "create_table":
                    if node.args and isinstance(node.args[0], ast.Constant):
                        tbl_name = str(node.args[0].value)
                        symbols.append({
                            "name": tbl_name,
                            "symbol_type": "table",
                            "signature": f"table {tbl_name}",
                            "line_start": node.lineno,
                            "line_end": node.lineno
                        })
                elif isinstance(node.func, ast.Name):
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

    def _parse_php(self, file_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations

        lines = content.splitlines()
        for idx, line in enumerate(lines, 1):
            line_str = line.strip()
            if not line_str or line_str.startswith("//") or line_str.startswith("#") or line_str.startswith("/*") or line_str.startswith("*"):
                continue

            # 1. Class / Interface / Trait
            class_match = re.search(r'\b(class|interface|trait)\s+([A-Za-z0-9_]+)(?:\s+extends\s+([A-Za-z0-9_]+))?', line_str)
            if class_match:
                c_type = class_match.group(1)
                c_name = class_match.group(2)
                c_parent = class_match.group(3)
                symbols.append({
                    "name": c_name,
                    "symbol_type": "class",
                    "signature": f"{c_type} {c_name}",
                    "line_start": idx,
                    "line_end": idx
                })
                if c_parent:
                    relations.append({
                        "target_name": c_parent,
                        "relation_type": "inherits"
                    })

            # 2. Function / Method
            func_match = re.search(r'\b(?:(?:public|protected|private|static|final|abstract)\s+)*function\s+([A-Za-z0-9_]+)\s*\(', line_str)
            if func_match:
                f_name = func_match.group(1)
                symbols.append({
                    "name": f_name,
                    "symbol_type": "function",
                    "signature": f"function {f_name}()",
                    "line_start": idx,
                    "line_end": idx
                })

            # 3. HTTP Routes (Laravel / Symfony) with Route Quality Gate & Handler Resolution
            route_match = re.search(r'Route::(get|post|put|patch|delete|any|resource|apiResource)\s*\(\s*[\'"]([^\'"]+)[\'"]', line_str, re.IGNORECASE)
            if route_match:
                r_verb = route_match.group(1).upper()
                raw_path = route_match.group(2).strip()
                # Quality gate: filter dynamic interpolation ruins like "{$name}/" or unclosed braces
                is_valid = True
                if "{$" in raw_path or "${" in raw_path:
                    is_valid = False
                elif raw_path.count("{") != raw_path.count("}"):
                    is_valid = False
                elif raw_path.startswith("{") and not raw_path.startswith("{id}") and not raw_path.startswith("{uuid}") and "/" not in raw_path:
                    is_valid = False

                if is_valid:
                    clean_path = "/" + raw_path.lstrip("/")
                    route_name = f"{r_verb} {clean_path}"
                    symbols.append({
                        "name": route_name,
                        "symbol_type": "route",
                        "signature": route_name,
                        "line_start": idx,
                        "line_end": idx
                    })

                    # Handler extraction: [Controller::class, 'method'] or Controller::class or 'Controller@method'
                    handler_match = re.search(r'\[\s*([A-Za-z0-9_]+)::class\s*(?:,\s*[\'"]([A-Za-z0-9_]+)[\'"])?\s*\]', line_str) or \
                                    re.search(r',\s*([A-Za-z0-9_]+)::class', line_str) or \
                                    re.search(r'[\'"]([A-Za-z0-9_]+)@([A-Za-z0-9_]+)[\'"]', line_str)
                    if handler_match:
                        h_class = handler_match.group(1)
                        h_method = handler_match.group(2) if len(handler_match.groups()) >= 2 and handler_match.group(2) else ""
                        target_handler = f"{h_class}@{h_method}" if h_method else h_class
                        relations.append({
                            "target_name": target_handler,
                            "relation_type": "handles"
                        })

            # 4. Table creation in Migrations
            schema_match = re.search(r'Schema::create\s*\(\s*[\'"]([^\'"]+)[\'"]', line_str)
            if schema_match:
                table_name = schema_match.group(1).strip()
                symbols.append({
                    "name": table_name,
                    "symbol_type": "table",
                    "signature": f"table {table_name}",
                    "line_start": idx,
                    "line_end": idx
                })

            # 5. Model table property: protected $table = 'tablename';
            model_tbl_match = re.search(r'protected\s+\$table\s*=\s*[\'"]([^\'"]+)[\'"]', line_str)
            if model_tbl_match:
                table_name = model_tbl_match.group(1).strip()
                symbols.append({
                    "name": table_name,
                    "symbol_type": "table",
                    "signature": f"table {table_name}",
                    "line_start": idx,
                    "line_end": idx
                })

            # 6. ORM Relationships: belongsTo, hasMany, hasOne, belongsToMany, morphTo, morphMany
            orm_match = re.search(r'\$this->(belongsTo|hasMany|hasOne|belongsToMany|morphTo|morphMany)\s*\(\s*([A-Za-z0-9_]+)::class', line_str)
            if orm_match:
                target_model = orm_match.group(2)
                relations.append({
                    "target_name": target_model,
                    "relation_type": "relates_to"
                })

            # 7. Migration foreign keys / references
            fk_match = re.search(r'->constrained\s*\(\s*[\'"]([^\'"]+)[\'"]', line_str) or \
                       re.search(r'->references\s*\(\s*[\'"][^\'"]+[\'"]\s*\)\s*->on\s*\(\s*[\'"]([^\'"]+)[\'"]', line_str)
            if fk_match:
                target_table = fk_match.group(1)
                relations.append({
                    "target_name": target_table,
                    "relation_type": "references"
                })

            # 8. Imports / Uses
            use_match = re.search(r'^\s*use\s+([^;]+);', line_str)
            if use_match:
                imported = use_match.group(1).strip()
                if " as " in imported:
                    imported = imported.split(" as ")[0].strip()
                relations.append({
                    "target_name": imported,
                    "relation_type": "import"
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
            if not line_str or line_str.startswith("//") or line_str.startswith("/*") or line_str.startswith("*"):
                continue

            # 1. Class
            class_match = re.search(r'\bclass\s+([A-Za-z0-9_$]+)(?:\s+extends\s+([A-Za-z0-9_$]+))?', line_str)
            if class_match:
                c_name = class_match.group(1)
                c_parent = class_match.group(2)
                symbols.append({
                    "name": c_name,
                    "symbol_type": "class",
                    "signature": f"class {c_name}",
                    "line_start": idx,
                    "line_end": idx
                })
                if c_parent:
                    relations.append({
                        "target_name": c_parent,
                        "relation_type": "inherits"
                    })

            # 2. Function / Component (PascalCase functions are recognized as UI Components)
            func_match = re.search(r'\b(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)', line_str) or \
                         re.search(r'\b(?:export\s+)?(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>', line_str)
            if func_match:
                func_name = func_match.group(1)
                is_component = func_name[0].isupper() if func_name else False
                sym_type = "component" if is_component else "function"
                sig = f"component {func_name}" if is_component else f"function {func_name}()"
                symbols.append({
                    "name": func_name,
                    "symbol_type": sym_type,
                    "signature": sig,
                    "line_start": idx,
                    "line_end": idx
                })

            # 3. Express / API Route with Route Quality Gate & Handler Extraction
            route_match = re.search(r'\b(?:app|router|fastify)\.(get|post|put|patch|delete)\s*\(\s*[\'"]([^\'"]+)[\'"](?:\s*,\s*(.*?))?\)', line_str)
            if route_match:
                r_method = route_match.group(1).upper()
                raw_path = route_match.group(2).strip()
                handlers_raw = route_match.group(3) or ""
                # Quality gate: reject unexpanded template variables or unclosed braces
                if not ("${" in raw_path or "{$" in raw_path or raw_path.count("{") != raw_path.count("}")):
                    route_name = f"{r_method} /{raw_path.lstrip('/')}"
                    symbols.append({
                        "name": route_name,
                        "symbol_type": "route",
                        "signature": route_name,
                        "line_start": idx,
                        "line_end": idx
                    })
                    # Link handlers
                    candidates = [h.strip() for h in handlers_raw.split(",") if h.strip()]
                    if candidates:
                        target_handler = candidates[-1].replace("(", "").replace(")", "").strip()
                        if target_handler and re.match(r'^[A-Za-z0-9_.]+$', target_handler):
                            relations.append({
                                "target_name": target_handler,
                                "relation_type": "handles"
                            })

            # 4. Rendered JSX / React Components: <Header /> or <Sidebar ...>
            for comp in re.findall(r'<([A-Z][A-Za-z0-9_]+)\b', line_str):
                relations.append({
                    "target_name": comp,
                    "relation_type": "renders"
                })

            # 5. Imports
            import_match = re.search(r'import\s+.*?\s+from\s+[\'"](.*?)[\'"]', line_str)
            if import_match:
                relations.append({
                    "target_name": import_match.group(1),
                    "relation_type": "import"
                })

        return symbols, relations

    def _parse_template(self, file_path: Path, language: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations

        # Register template view/component symbol
        stem_name = file_path.name
        for ext in (".blade.php", ".html", ".htm", ".vue", ".svelte", ".jinja", ".jinja2", ".j2", ".twig"):
            if stem_name.endswith(ext):
                stem_name = stem_name[:-len(ext)]
                break

        symbols.append({
            "name": stem_name,
            "symbol_type": "component",
            "signature": f"component {stem_name}",
            "line_start": 1,
            "line_end": 1
        })

        lines = content.splitlines()
        for idx, line in enumerate(lines, 1):
            # @extends('layouts.app') or {% extends 'base.html' %}
            ext_match = re.search(r'(?:@extends|{%\s*extends)\s*\(?\s*[\'"]([^\'"]+)[\'"]', line)
            if ext_match:
                relations.append({
                    "target_name": ext_match.group(1),
                    "relation_type": "renders"
                })

            # @include('partials.nav') or {% include 'nav.html' %}
            inc_match = re.search(r'(?:@include|{%\s*include)\s*\(?\s*[\'"]([^\'"]+)[\'"]', line)
            if inc_match:
                relations.append({
                    "target_name": inc_match.group(1),
                    "relation_type": "renders"
                })

            # Blade component tags: <x-alert or <x-forms.input
            for xc in re.findall(r'<x-([a-z0-9.\-_]+)', line):
                relations.append({
                    "target_name": xc,
                    "relation_type": "renders"
                })

            # Vue / Web component tags
            for vc in re.findall(r'<([A-Z][A-Za-z0-9_]+)\b', line):
                relations.append({
                    "target_name": vc,
                    "relation_type": "renders"
                })

        return symbols, relations

    def _parse_sql(self, file_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations

        lines = content.splitlines()
        for idx, line in enumerate(lines, 1):
            line_str = line.strip()
            if not line_str or line_str.startswith("--") or line_str.startswith("/*"):
                continue

            # CREATE TABLE [IF NOT EXISTS] tablename
            tbl_match = re.search(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"\[]?([A-Za-z0-9_]+)[`"\]]?\.)?[`"\[]?([A-Za-z0-9_]+)[`"\]]?', line_str, re.IGNORECASE)
            if tbl_match:
                tbl_name = tbl_match.group(2) or tbl_match.group(1)
                symbols.append({
                    "name": tbl_name,
                    "symbol_type": "table",
                    "signature": f"table {tbl_name}",
                    "line_start": idx,
                    "line_end": idx
                })

            # FOREIGN KEY ... REFERENCES other_table
            ref_match = re.search(r'REFERENCES\s+[`"\[]?([A-Za-z0-9_]+)[`"\]]?', line_str, re.IGNORECASE)
            if ref_match:
                target_tbl = ref_match.group(1)
                relations.append({
                    "target_name": target_tbl,
                    "relation_type": "references"
                })

        return symbols, relations

    def _parse_universal(self, file_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations

        lines = content.splitlines()
        for idx, line in enumerate(lines, 1):
            line_str = line.strip()
            if not line_str or line_str.startswith("//") or line_str.startswith("#"):
                continue

            # Class / Struct / Interface / Type
            class_match = re.search(r'\b(?:public|private|internal|export)?\s*(class|struct|interface|type)\s+([A-Za-z0-9_]+)', line_str)
            if class_match:
                c_type = class_match.group(1)
                c_name = class_match.group(2)
                symbols.append({
                    "name": c_name,
                    "symbol_type": "class",
                    "signature": f"{c_type} {c_name}",
                    "line_start": idx,
                    "line_end": idx
                })

            # Function / Method
            func_match = re.search(r'\b(?:def|fn|func)\s+([A-Za-z0-9_]+)\s*[\(<]', line_str) or \
                         re.search(r'\b(?:public|protected|private|static)\s+(?:async\s+)?[A-Za-z0-9_<>[\]]+\s+([A-Za-z0-9_]+)\s*\(', line_str)
            if func_match:
                f_name = func_match.group(1)
                symbols.append({
                    "name": f_name,
                    "symbol_type": "function",
                    "signature": f"function {f_name}()",
                    "line_start": idx,
                    "line_end": idx
                })

            # Import / Include / Require
            imp_match = re.search(r'\b(?:import|include|require|using)\s+[\'"]?([A-Za-z0-9_./\-]+)[\'"]?', line_str)
            if imp_match:
                relations.append({
                    "target_name": imp_match.group(1),
                    "relation_type": "import"
                })

            # CREATE TABLE fallback in universal scripts
            tbl_match = re.search(r'CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"\[]?([A-Za-z0-9_]+)[`"\]]?\.)?[`"\[]?([A-Za-z0-9_]+)[`"\]]?', line_str, re.IGNORECASE)
            if tbl_match:
                tbl_name = tbl_match.group(2) or tbl_match.group(1)
                symbols.append({
                    "name": tbl_name,
                    "symbol_type": "table",
                    "signature": f"table {tbl_name}",
                    "line_start": idx,
                    "line_end": idx
                })

        return symbols, relations

code_parser_service = CodeParserService()
