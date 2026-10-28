import os
import ast
import re
import subprocess
from pathlib import Path
from typing import Dict, List, Any, Tuple, Set, Optional
from app.services.sqlite_index_service import sqlite_index_service
from app.services.framework_profile_service import framework_profile_service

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

PARSER_VERSION = "v2.4.0"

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

        active_profiles = framework_profile_service.detect_active_profiles(project_path)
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
                    res = self.parse_code_file(full_path, lang, active_profiles=active_profiles)
                    if len(res) == 4:
                        symbols, relations, data_entities, data_flows = res
                    else:
                        symbols, relations = res[:2]
                        data_entities, data_flows = [], []

                    # Extrai capacidades funcionais a partir dos imports e traits
                    file_caps = set()
                    for r in relations:
                        if r.get("relation_type") in ("import", "uses_trait", "implements", "relates_to"):
                            c = framework_profile_service.match_capability(r.get("target_name", ""))
                            if c:
                                file_caps.add(c)

                    self.index_service.replace_file_analysis(
                        file_id, symbols, relations,
                        analysis_status="parsed",
                        data_entities=data_entities,
                        data_flows=data_flows,
                        capabilities=list(file_caps)
                    )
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

        # Resolução e vinculação dos fluxos tensoriais de dados (Fase 4: Camada Quântica)
        tensor_stats = self.index_service.resolve_and_link_tensor_flows(proj_id)

        summary = self.index_service.get_index_summary(proj_id)
        summary.update({
            "scanned": len(current_files),
            "changed": changed_count,
            "unchanged": unchanged_count,
            "relations_resolved": link_stats.get("resolved", 0),
            "relations_external": link_stats.get("external", 0),
            "relations_unresolved": link_stats.get("unresolved", 0),
            "tensor_flows_resolved": tensor_stats.get("tensor_flows_resolved", 0)
        })
        return summary

    def parse_code_file(
        self,
        file_path: Path,
        language: str,
        active_profiles: Optional[List[Dict[str, Any]]] = None
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
        if language == "py":
            return self._parse_python(file_path, active_profiles=active_profiles)
        elif language == "php":
            return self._parse_php(file_path, active_profiles=active_profiles)
        elif language in ("js", "jsx", "ts", "tsx"):
            return self._parse_javascript(file_path, active_profiles=active_profiles)
        elif language in ("blade", "vue", "svelte", "html", "jinja", "twig"):
            return self._parse_template(file_path, language)
        elif language == "sql":
            return self._parse_sql(file_path)
        else:
            return self._parse_universal(file_path)

    def _parse_python(
        self,
        file_path: Path,
        active_profiles: Optional[List[Dict[str, Any]]] = None
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []
        data_entities: List[Dict[str, Any]] = []
        data_flows: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
            tree = ast.parse(content, filename=str(file_path))
        except Exception:
            return symbols, relations, data_entities, data_flows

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

                # Inferência morfológica de DTO/Schema/Data-Holder (sem acoplamento de framework)
                is_dto = any(getattr(b, "id", "") in ("BaseModel", "TypedDict", "NamedTuple", "Schema") for b in node.bases)
                if not is_dto and ("dto" in node.name.lower() or "schema" in node.name.lower() or "payload" in node.name.lower()):
                    is_dto = True
                if not is_dto:
                    body_methods = [item for item in node.body if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef))]
                    body_fields = [item for item in node.body if isinstance(item, (ast.Assign, ast.AnnAssign))]
                    if len(body_fields) > 0 and len(body_methods) <= 1:
                        if not body_methods or body_methods[0].name in ("__init__", "__repr__", "__str__"):
                            is_dto = True
                if is_dto:
                    data_entities.append({
                        "name": node.name,
                        "entity_kind": "dto",
                        "data_type": node.name,
                        "origin_symbol_name": node.name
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

            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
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

                # Extrai parâmetros da função (Fase 4: Tensor de Dados)
                for arg in node.args.args:
                    if arg.arg in ("self", "cls"):
                        continue
                    arg_type = None
                    if arg.annotation:
                        if isinstance(arg.annotation, ast.Name):
                            arg_type = arg.annotation.id
                        elif isinstance(arg.annotation, ast.Attribute):
                            arg_type = arg.annotation.attr
                        elif hasattr(ast, "unparse"):
                            try:
                                arg_type = ast.unparse(arg.annotation)
                            except Exception:
                                pass

                    data_entities.append({
                        "name": arg.arg,
                        "entity_kind": "parameter",
                        "data_type": arg_type,
                        "origin_symbol_name": node.name
                    })
                    data_flows.append({
                        "entity_name": arg.arg,
                        "action": "receive_param",
                        "source_symbol_name": node.name,
                        "source_line": node.lineno,
                        "data_type": arg_type
                    })

                # Inspeciona instruções internas da função
                for item in node.body:
                    if isinstance(item, ast.Assign):
                        for target in item.targets:
                            if isinstance(target, ast.Name):
                                var_name = target.id
                                if isinstance(item.value, ast.Call):
                                    call_func = getattr(item.value.func, "id", getattr(item.value.func, "attr", None))
                                    if call_func and call_func[0].isupper():
                                        # Instanciação de classe/DTO: var = ClassName(...)
                                        data_entities.append({
                                            "name": var_name,
                                            "entity_kind": "variable",
                                            "data_type": call_func,
                                            "origin_symbol_name": node.name
                                        })
                                        data_flows.append({
                                            "entity_name": var_name,
                                            "action": "instantiate",
                                            "source_symbol_name": node.name,
                                            "source_line": item.lineno,
                                            "data_type": call_func
                                        })

                    elif isinstance(item, ast.Expr) and isinstance(item.value, ast.Call):
                        # Chamada de função/método com passagem de argumentos
                        call_node = item.value
                        target_fn = getattr(call_node.func, "id", getattr(call_node.func, "attr", ""))
                        for p_idx, arg_node in enumerate(call_node.args):
                            if isinstance(arg_node, ast.Name) and arg_node.id not in ("self", "cls"):
                                data_flows.append({
                                    "entity_name": arg_node.id,
                                    "action": "pass_arg",
                                    "source_symbol_name": node.name,
                                    "source_line": item.lineno,
                                    "target_name": target_fn,
                                    "target_param_index": p_idx
                                })

                    elif isinstance(item, ast.Return) and isinstance(item.value, ast.Name):
                        data_flows.append({
                            "entity_name": item.value.id,
                            "action": "return",
                            "source_symbol_name": node.name,
                            "source_line": item.lineno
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

        return symbols, relations, data_entities, data_flows

    def _parse_php(
        self,
        file_path: Path,
        active_profiles: Optional[List[Dict[str, Any]]] = None
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []
        data_entities: List[Dict[str, Any]] = []
        data_flows: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations, data_entities, data_flows

        current_func: Optional[str] = None
        current_class: Optional[str] = None
        class_props: List[str] = []
        class_methods: List[str] = []
        brace_depth: int = 0
        in_class: bool = False

        lines = content.splitlines()
        for idx, line in enumerate(lines, 1):
            line_str = line.strip()
            if not line_str or line_str.startswith("//") or line_str.startswith("#") or line_str.startswith("/*") or line_str.startswith("*"):
                continue

            # Track brace depth for class body scope
            brace_delta = line_str.count("{") - line_str.count("}")

            # 1. Class / Interface / Trait com captura de implements universal
            class_match = re.search(r'\b(class|interface|trait)\s+([A-Za-z0-9_]+)(?:\s+extends\s+([A-Za-z0-9_\\]+))?(?:\s+implements\s+([A-Za-z0-9_,\s\\]+))?', line_str)
            if class_match:
                # Se fechou uma classe anterior sem reset
                if current_class:
                    non_accessor = [m for m in class_methods if not (m.startswith("get") or m.startswith("set") or m in ("__construct", "toArray", "fromArray", "toJson", "jsonSerialize"))]
                    if (len(class_props) > 0 and len(non_accessor) == 0) or ("dto" in current_class.lower() or "dto" in str(file_path).lower()):
                        data_entities.append({
                            "name": current_class,
                            "entity_kind": "dto",
                            "data_type": current_class,
                            "origin_symbol_name": current_class
                        })

                c_type = class_match.group(1)
                c_name = class_match.group(2)
                c_parent = class_match.group(3)
                c_implements = class_match.group(4)

                current_class = c_name
                class_props = []
                class_methods = []
                in_class = True

                symbols.append({
                    "name": c_name,
                    "symbol_type": "class",
                    "signature": f"{c_type} {c_name}",
                    "line_start": idx,
                    "line_end": idx
                })
                if c_parent:
                    relations.append({
                        "target_name": c_parent.split("\\")[-1],
                        "relation_type": "inherits"
                    })
                if c_implements:
                    for iface in [x.strip().split("\\")[-1] for x in c_implements.split(",") if x.strip()]:
                        clean_iface = re.sub(r'[\s{].*$', '', iface)
                        if clean_iface and re.match(r'^[A-Za-z0-9_]+$', clean_iface):
                            relations.append({
                                "target_name": clean_iface,
                                "relation_type": "implements"
                            })

            # Detecta propriedades de classe para inferência morfológica de DTO
            if in_class:
                prop_m = re.search(r'\b(?:public|protected|private|readonly)\s+(?:readonly\s+)?(?:\??[A-Za-z0-9_\\]+\s+)?(\$[A-Za-z0-9_]+)', line_str)
                if prop_m:
                    class_props.append(prop_m.group(1))

            # 2. Function / Method com extração de parâmetros (Fase 4: Tensor de Dados)
            func_match = re.search(r'\b(?:(?:public|protected|private|static|final|abstract)\s+)*function\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)', line_str)
            if func_match:
                f_name = func_match.group(1)
                params_str = func_match.group(2).strip()
                current_func = f_name
                if in_class:
                    class_methods.append(f_name)

                symbols.append({
                    "name": f_name,
                    "symbol_type": "function",
                    "signature": f"function {f_name}()",
                    "line_start": idx,
                    "line_end": idx
                })

                if params_str:
                    raw_params = [p.strip() for p in params_str.split(",") if p.strip()]
                    for p in raw_params:
                        # Checa se é constructor property promotion (public readonly string $foo)
                        if f_name == "__construct" and in_class and re.search(r'\b(?:public|protected|private|readonly)\b', p):
                            prom_m = re.search(r'(\$[A-Za-z0-9_]+)', p)
                            if prom_m:
                                class_props.append(prom_m.group(1))

                        p_var_match = re.search(r'(\$[A-Za-z0-9_]+)', p)
                        if p_var_match:
                            p_var = p_var_match.group(1)
                            p_type_match = re.search(r'([A-Za-z0-9_\\]+)\s+\$[A-Za-z0-9_]+', p)
                            p_type = p_type_match.group(1).split("\\")[-1] if p_type_match else None
                            data_entities.append({
                                "name": p_var,
                                "entity_kind": "parameter",
                                "data_type": p_type,
                                "origin_symbol_name": f_name
                            })
                            data_flows.append({
                                "entity_name": p_var,
                                "action": "receive_param",
                                "source_symbol_name": f_name,
                                "source_line": idx,
                                "data_type": p_type
                            })

            # Atualiza profundidade de chaves e verifica se classe fechou
            brace_depth += brace_delta
            if in_class and brace_depth <= 0 and brace_delta < 0:
                in_class = False
                if current_class:
                    non_accessor = [m for m in class_methods if not (m.startswith("get") or m.startswith("set") or m in ("__construct", "toArray", "fromArray", "toJson", "jsonSerialize"))]
                    if (len(class_props) > 0 and len(non_accessor) == 0) or ("dto" in current_class.lower() or "dto" in str(file_path).lower()):
                        data_entities.append({
                            "name": current_class,
                            "entity_kind": "dto",
                            "data_type": current_class,
                            "origin_symbol_name": current_class
                        })
                    current_class = None

            # 3. HTTP Routes (Desacopladas via FrameworkProfileService com fallback)
            profile_routes = framework_profile_service.extract_routes(line_str, active_profiles or []) if active_profiles else []
            if profile_routes:
                for pr in profile_routes:
                    symbols.append({
                        "name": pr["name"],
                        "symbol_type": "route",
                        "signature": pr["name"],
                        "line_start": idx,
                        "line_end": idx
                    })
                    if pr.get("handler"):
                        relations.append({
                            "target_name": pr["handler"],
                            "relation_type": "handles"
                        })
            else:
                route_match = re.search(r'Route::(get|post|put|patch|delete|any|resource|apiResource)\s*\(\s*[\'"]([^\'"]+)[\'"]', line_str, re.IGNORECASE)
                if route_match:
                    r_verb = route_match.group(1).upper()
                    raw_path = route_match.group(2).strip()
                    if not ("{$" in raw_path or "${" in raw_path or raw_path.count("{") != raw_path.count("}") or (raw_path.startswith("{") and not raw_path.startswith("{id}") and not raw_path.startswith("{uuid}") and "/" not in raw_path)):
                        clean_path = "/" + raw_path.lstrip("/")
                        route_name = f"{r_verb} {clean_path}"
                        symbols.append({
                            "name": route_name,
                            "symbol_type": "route",
                            "signature": route_name,
                            "line_start": idx,
                            "line_end": idx
                        })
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

            # 4. Table creation in Migrations (Desacopladas com fallback)
            profile_migs = framework_profile_service.extract_migrations(line_str, active_profiles or []) if active_profiles else []
            if profile_migs:
                for t_name in profile_migs:
                    symbols.append({
                        "name": t_name,
                        "symbol_type": "table",
                        "signature": f"table {t_name}",
                        "line_start": idx,
                        "line_end": idx
                    })
            else:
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

            # 6. ORM Relationships (Desacopladas com fallback)
            profile_orm = framework_profile_service.extract_orm_relations(line_str, active_profiles or []) if active_profiles else []
            if profile_orm:
                for po in profile_orm:
                    relations.append({
                        "target_name": po["target_name"],
                        "relation_type": po.get("relation_type", "relates_to")
                    })
            else:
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

            # 8. Imports vs Traits (Diferenciação precisa pelo escopo de classe)
            use_match = re.search(r'^\s*use\s+([^;]+);', line_str)
            if use_match:
                use_content = use_match.group(1).strip()
                if in_class:
                    # Trait dentro de corpo de classe (ex: use BelongsToCompany, SoftDeletes;)
                    for trait_raw in use_content.split(","):
                        t_clean = trait_raw.strip().split("\\")[-1]
                        if t_clean and re.match(r'^[A-Za-z0-9_]+$', t_clean):
                            relations.append({
                                "target_name": t_clean,
                                "relation_type": "uses_trait"
                            })
                else:
                    # Top-level import de namespace
                    imported = use_content
                    if " as " in imported:
                        imported = imported.split(" as ")[0].strip()
                    relations.append({
                        "target_name": imported,
                        "relation_type": "import"
                    })

            # 9. Instanciação de objetos: $dto = new DamageReportDTO(...) (Fase 4: Tensor de Dados)
            inst_match = re.search(r'(\$[A-Za-z0-9_]+)\s*=\s*new\s+([A-Za-z0-9_\\]+)', line_str)
            if inst_match and current_func:
                var_name = inst_match.group(1)
                cls_name = inst_match.group(2).split("\\")[-1]
                data_entities.append({
                    "name": var_name,
                    "entity_kind": "variable",
                    "data_type": cls_name,
                    "origin_symbol_name": current_func
                })
                data_flows.append({
                    "entity_name": var_name,
                    "action": "instantiate",
                    "source_symbol_name": current_func,
                    "source_line": idx,
                    "data_type": cls_name
                })

            # 10. Passagem de argumentos em chamadas de método: ->method($payload, ...)
            call_match = re.search(r'->([A-Za-z0-9_]+)\s*\(([^)]+)\)', line_str)
            if call_match and current_func:
                called_method = call_match.group(1)
                args_str = call_match.group(2)
                var_args = re.findall(r'(\$[A-Za-z0-9_]+)', args_str)
                for a_idx, v_arg in enumerate(var_args):
                    if v_arg != "$this":
                        data_flows.append({
                            "entity_name": v_arg,
                            "action": "pass_arg",
                            "source_symbol_name": current_func,
                            "source_line": idx,
                            "target_name": called_method,
                            "target_param_index": a_idx
                        })

            # 11. Persistência ORM: Model::create($record) / Model::update($record)
            orm_persist_match = re.search(r'([A-Za-z0-9_]+)::(create|update|insert|save)\s*\(([^)]*)\)', line_str)
            if orm_persist_match and current_func:
                model_name = orm_persist_match.group(1)
                persist_args = orm_persist_match.group(3)
                var_args = re.findall(r'(\$[A-Za-z0-9_]+)', persist_args)
                for p_var in var_args:
                    data_flows.append({
                        "entity_name": p_var,
                        "action": "persist",
                        "source_symbol_name": current_func,
                        "source_line": idx,
                        "target_name": model_name
                    })

            # 12. Retorno de variável: return $result;
            ret_match = re.search(r'\breturn\s+(\$[A-Za-z0-9_]+)\s*;', line_str)
            if ret_match and current_func:
                ret_var = ret_match.group(1)
                data_flows.append({
                    "entity_name": ret_var,
                    "action": "return",
                    "source_symbol_name": current_func,
                    "source_line": idx
                })

        if current_class:
            non_accessor = [m for m in class_methods if not (m.startswith("get") or m.startswith("set") or m in ("__construct", "toArray", "fromArray", "toJson", "jsonSerialize"))]
            if (len(class_props) > 0 and len(non_accessor) == 0) or ("dto" in current_class.lower() or "dto" in str(file_path).lower()):
                data_entities.append({
                    "name": current_class,
                    "entity_kind": "dto",
                    "data_type": current_class,
                    "origin_symbol_name": current_class
                })

        return symbols, relations, data_entities, data_flows

    def _parse_javascript(
        self,
        file_path: Path,
        active_profiles: Optional[List[Dict[str, Any]]] = None
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []
        data_entities: List[Dict[str, Any]] = []
        data_flows: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations, data_entities, data_flows

        current_func: Optional[str] = None
        lines = content.splitlines()
        for idx, line in enumerate(lines, 1):
            line_str = line.strip()
            if not line_str or line_str.startswith("//") or line_str.startswith("/*") or line_str.startswith("*"):
                continue

            # 1. TypeScript Interface / Type como DTO
            iface_match = re.search(r'\b(?:export\s+)?(?:interface|type)\s+([A-Za-z0-9_$]+)', line_str)
            if iface_match:
                if_name = iface_match.group(1)
                data_entities.append({
                    "name": if_name,
                    "entity_kind": "dto",
                    "data_type": if_name,
                    "origin_symbol_name": if_name
                })

            # 2. Class com suporte a implements
            class_match = re.search(r'\bclass\s+([A-Za-z0-9_$]+)(?:\s+extends\s+([A-Za-z0-9_$]+))?(?:\s+implements\s+([A-Za-z0-9_$,\s]+))?', line_str)
            if class_match:
                c_name = class_match.group(1)
                c_parent = class_match.group(2)
                c_implements = class_match.group(3)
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
                if c_implements:
                    for iface in [x.strip() for x in c_implements.split(",") if x.strip()]:
                        clean_iface = re.sub(r'[\s{].*$', '', iface)
                        if clean_iface and re.match(r'^[A-Za-z0-9_$]+$', clean_iface):
                            relations.append({
                                "target_name": clean_iface,
                                "relation_type": "implements"
                            })

            # 2. Function / Component com extração de parâmetros (Fase 4: Tensor de Dados)
            func_match = re.search(r'\b(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\(([^)]*)\)', line_str) or \
                         re.search(r'\b(?:export\s+)?(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>', line_str)
            if func_match:
                func_name = func_match.group(1)
                params_str = func_match.group(2).strip()
                current_func = func_name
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

                if params_str:
                    raw_params = [p.strip() for p in params_str.split(",") if p.strip()]
                    for p in raw_params:
                        p_clean = p.split("=")[0].strip()
                        p_parts = p_clean.split(":")
                        p_var = p_parts[0].strip()
                        p_type = p_parts[1].strip() if len(p_parts) > 1 else None
                        if re.match(r'^[A-Za-z0-9_$]+$', p_var):
                            data_entities.append({
                                "name": p_var,
                                "entity_kind": "parameter",
                                "data_type": p_type,
                                "origin_symbol_name": func_name
                            })
                            data_flows.append({
                                "entity_name": p_var,
                                "action": "receive_param",
                                "source_symbol_name": func_name,
                                "source_line": idx,
                                "data_type": p_type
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

            # 6. Instanciação: const x = new Class(...) (Fase 4: Tensor de Dados)
            inst_match = re.search(r'\b(?:const|let|var)\s+([A-Za-z0-9_$]+)\s*=\s*new\s+([A-Za-z0-9_$]+)', line_str)
            if inst_match and current_func:
                var_name = inst_match.group(1)
                cls_name = inst_match.group(2)
                data_entities.append({
                    "name": var_name,
                    "entity_kind": "variable",
                    "data_type": cls_name,
                    "origin_symbol_name": current_func
                })
                data_flows.append({
                    "entity_name": var_name,
                    "action": "instantiate",
                    "source_symbol_name": current_func,
                    "source_line": idx,
                    "data_type": cls_name
                })

            # 7. Chamadas com argumentos: fn(arg1, arg2) ou obj.method(arg1)
            if not func_match and not line_str.startswith("import") and not line_str.startswith("export function"):
                call_match = re.search(r'\b([A-Za-z0-9_$]+)\s*\(([^)]+)\)', line_str)
                if call_match and current_func:
                    called_fn = call_match.group(1)
                    if called_fn not in ("function", "if", "for", "while", "catch", "switch", "return", "class"):
                        args_str = call_match.group(2)
                        for a_idx, a_item in enumerate(args_str.split(",")):
                            a_clean = a_item.strip()
                            if re.match(r'^[A-Za-z0-9_$]+$', a_clean):
                                data_flows.append({
                                    "entity_name": a_clean,
                                    "action": "pass_arg",
                                    "source_symbol_name": current_func,
                                    "source_line": idx,
                                    "target_name": called_fn,
                                    "target_param_index": a_idx
                                })

            # 8. Retorno de variável: return payload;
            ret_match = re.search(r'\breturn\s+([A-Za-z0-9_$]+)\s*;', line_str)
            if ret_match and current_func:
                ret_var = ret_match.group(1)
                data_flows.append({
                    "entity_name": ret_var,
                    "action": "return",
                    "source_symbol_name": current_func,
                    "source_line": idx
                })

        return symbols, relations, data_entities, data_flows

    def _parse_template(self, file_path: Path, language: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations, [], []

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

        return symbols, relations, [], []

    def _parse_sql(self, file_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations, [], []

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

        return symbols, relations, [], []

    def _parse_universal(self, file_path: Path) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
        symbols: List[Dict[str, Any]] = []
        relations: List[Dict[str, Any]] = []

        try:
            content = file_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            return symbols, relations, [], []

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

        return symbols, relations, [], []

code_parser_service = CodeParserService()
