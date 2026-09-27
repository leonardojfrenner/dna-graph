import os
import json
import sqlite3
import hashlib
import logging
import shutil
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple
from app.core.config import settings
from app.services.treesitter_service import TreeSitterService
from app.services.git_analysis_service import GitAnalysisService
from app.services.drift_analysis_service import DriftAnalysisService
from app.services.llm_service import LLMService
from app.services.markdown_service import MarkdownService
from app.schemas.graph import (
    GraphResponse,
    Node,
    Edge,
    GraphStats,
    ComplexityProfile,
    FactorDetail,
    TopologicalChange,
    DocumentationDrift
)

logger = logging.getLogger(__name__)


class IndexerService:
    IGNORE_DIRS = {
        ".git", ".svn", ".hg", "node_modules", "venv", ".venv",
        "dist", "build", "__pycache__", ".cache", ".idea", ".vscode",
        ".next", "target", "vendor", ".dna-graph", ".dart_tool"
    }

    @staticmethod
    def get_db_path(project_path: Path) -> Path:
        """
        Deriva o caminho físico do banco SQLite diretamente da raiz do repositório analisado.
        Caminho final: <project_path>/.dna-graph/index.sqlite
        """
        dna_dir = project_path / ".dna-graph"
        dna_dir.mkdir(parents=True, exist_ok=True)
        return dna_dir / "index.sqlite"

    @staticmethod
    def check_and_migrate_legacy_db(project_path: Path, project_id: str) -> bool:
        """
        Se existir um banco central antigo em .cache/indexes/<project_id>.sqlite e o projeto destino
        ainda não tiver .dna-graph/index.sqlite, migra com cópia segura sem apagar o arquivo original.
        """
        target_db = IndexerService.get_db_path(project_path)
        project_name = project_path.name.replace("-", " ").replace("_", " ").title()

        if target_db.exists():
            IndexerService._ensure_project_config_and_gitignore(project_path, project_id, project_name)
            return True

        legacy_db = settings.CACHE_DIR / "indexes" / f"{project_id}.sqlite"
        if legacy_db.exists():
            try:
                target_db.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(legacy_db, target_db)
                logger.info(f"Migrado banco legado de {legacy_db} para {target_db}")

                backup_legacy = settings.CACHE_DIR / "indexes" / f"{project_id}.sqlite.bak"
                if not backup_legacy.exists():
                    shutil.copy2(legacy_db, backup_legacy)

                IndexerService._ensure_project_config_and_gitignore(project_path, project_id, project_name)
                return True
            except Exception as e:
                logger.error(f"Erro ao migrar banco de dados legado {legacy_db}: {e}")

        return False

    @staticmethod
    def _ensure_project_config_and_gitignore(project_path: Path, project_id: str, project_name: str):
        """
        Cria/atualiza o arquivo .dna-graph/config.json e garante a regra em .gitignore.
        """
        dna_dir = project_path / ".dna-graph"
        dna_dir.mkdir(parents=True, exist_ok=True)

        config_path = dna_dir / "config.json"
        config_data = {
            "project_id": project_id,
            "project_name": project_name,
            "schema_version": "1.0",
            "indexed_at": "2026-09-25T00:00:00Z"
        }

        try:
            if not config_path.exists():
                config_path.write_text(json.dumps(config_data, indent=2, ensure_ascii=False), encoding="utf-8")
        except Exception as e:
            logger.warning(f"Não foi possível salvar config.json em {dna_dir}: {e}")

        # Garantir regra no .gitignore do projeto
        gitignore_path = project_path / ".gitignore"
        rule = ".dna-graph/index.sqlite"
        try:
            if gitignore_path.exists():
                content = gitignore_path.read_text(encoding="utf-8", errors="ignore")
                if rule not in content and ".dna-graph/" not in content:
                    with gitignore_path.open("a", encoding="utf-8") as f:
                        f.write(f"\n# DNA Graph local index\n{rule}\n")
            else:
                gitignore_path.write_text(f"# DNA Graph local index\n{rule}\n", encoding="utf-8")
        except Exception as e:
            logger.warning(f"Não foi possível atualizar .gitignore em {project_path}: {e}")

    @staticmethod
    def _init_db(db_path: Path):
        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()
            cursor.executescript("""
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    path TEXT NOT NULL,
                    last_indexed REAL,
                    file_count INTEGER DEFAULT 0,
                    symbol_count INTEGER DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS files (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    path TEXT UNIQUE NOT NULL,
                    relative_path TEXT NOT NULL,
                    language TEXT NOT NULL,
                    sha256_hash TEXT NOT NULL,
                    mtime REAL NOT NULL,
                    churn_count INTEGER DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS symbols (
                    id TEXT PRIMARY KEY,
                    file_id INTEGER NOT NULL,
                    kind TEXT NOT NULL,
                    name TEXT NOT NULL,
                    signature TEXT,
                    line INTEGER NOT NULL,
                    end_line INTEGER NOT NULL,
                    code_snippet TEXT,
                    complexity INTEGER DEFAULT 10,
                    risk_level TEXT DEFAULT 'Low',
                    business_impact TEXT,
                    description TEXT,
                    status TEXT DEFAULT 'pending',
                    structural_complexity INTEGER DEFAULT 10,
                    volatility_score INTEGER DEFAULT 10,
                    impact_surface_score INTEGER DEFAULT 10,
                    business_context_score INTEGER DEFAULT 10,
                    complexity_reasons_json TEXT,
                    FOREIGN KEY(file_id) REFERENCES files(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS calls (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    caller_symbol_id TEXT NOT NULL,
                    callee_name TEXT NOT NULL,
                    callee_symbol_id TEXT,
                    line INTEGER NOT NULL,
                    source_layer TEXT DEFAULT 'ast',
                    confidence REAL DEFAULT 1.0
                );

                CREATE TABLE IF NOT EXISTS imports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    file_id INTEGER NOT NULL,
                    raw_target TEXT NOT NULL,
                    resolved_file_path TEXT,
                    line INTEGER NOT NULL,
                    FOREIGN KEY(file_id) REFERENCES files(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS relationships (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    from_symbol_id TEXT NOT NULL,
                    kind TEXT NOT NULL,
                    to_name TEXT NOT NULL,
                    to_symbol_id TEXT,
                    line INTEGER NOT NULL,
                    source_layer TEXT DEFAULT 'ast',
                    confidence REAL DEFAULT 1.0
                );

                CREATE TABLE IF NOT EXISTS commits (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    hash TEXT NOT NULL,
                    author TEXT NOT NULL,
                    date TEXT NOT NULL,
                    message TEXT NOT NULL,
                    files_changed_json TEXT
                );

                CREATE TABLE IF NOT EXISTS cognitive_rules (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    file_id INTEGER,
                    symbol_id TEXT,
                    category TEXT NOT NULL,
                    rule_text TEXT NOT NULL,
                    source_file TEXT,
                    doc_type TEXT DEFAULT 'documented',
                    confidence REAL DEFAULT 1.0
                );

                CREATE TABLE IF NOT EXISTS topological_changes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    commit_hash TEXT NOT NULL,
                    change_type TEXT NOT NULL,
                    from_symbol_id TEXT,
                    to_symbol_id TEXT,
                    description TEXT NOT NULL,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE TABLE IF NOT EXISTS cognitive_context (
                    project_id TEXT PRIMARY KEY,
                    system_idea TEXT,
                    purpose TEXT,
                    domain TEXT,
                    architecture_overview TEXT,
                    main_modules_json TEXT,
                    technologies_json TEXT,
                    integrations_json TEXT,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                );

                CREATE INDEX IF NOT EXISTS idx_files_relpath ON files(relative_path);
                CREATE INDEX IF NOT EXISTS idx_symbols_name ON symbols(name);
                CREATE INDEX IF NOT EXISTS idx_symbols_file ON symbols(file_id);
                CREATE INDEX IF NOT EXISTS idx_calls_caller ON calls(caller_symbol_id);
                CREATE INDEX IF NOT EXISTS idx_calls_callee ON calls(callee_name);
            """)

            # Auto column migrations for existing databases
            cursor.execute("PRAGMA table_info(symbols)")
            sym_cols = [col[1] for col in cursor.fetchall()]
            if "description" not in sym_cols:
                cursor.execute("ALTER TABLE symbols ADD COLUMN description TEXT")
            if "structural_complexity" not in sym_cols:
                cursor.execute("ALTER TABLE symbols ADD COLUMN structural_complexity INTEGER DEFAULT 10")
            if "volatility_score" not in sym_cols:
                cursor.execute("ALTER TABLE symbols ADD COLUMN volatility_score INTEGER DEFAULT 10")
            if "impact_surface_score" not in sym_cols:
                cursor.execute("ALTER TABLE symbols ADD COLUMN impact_surface_score INTEGER DEFAULT 10")
            if "business_context_score" not in sym_cols:
                cursor.execute("ALTER TABLE symbols ADD COLUMN business_context_score INTEGER DEFAULT 10")
            if "complexity_reasons_json" not in sym_cols:
                cursor.execute("ALTER TABLE symbols ADD COLUMN complexity_reasons_json TEXT")

            cursor.execute("PRAGMA table_info(calls)")
            call_cols = [col[1] for col in cursor.fetchall()]
            if "source_layer" not in call_cols:
                cursor.execute("ALTER TABLE calls ADD COLUMN source_layer TEXT DEFAULT 'ast'")
            if "confidence" not in call_cols:
                cursor.execute("ALTER TABLE calls ADD COLUMN confidence REAL DEFAULT 1.0")

            cursor.execute("PRAGMA table_info(relationships)")
            rel_cols = [col[1] for col in cursor.fetchall()]
            if "source_layer" not in rel_cols:
                cursor.execute("ALTER TABLE relationships ADD COLUMN source_layer TEXT DEFAULT 'ast'")
            if "confidence" not in rel_cols:
                cursor.execute("ALTER TABLE relationships ADD COLUMN confidence REAL DEFAULT 1.0")

            cursor.execute("PRAGMA table_info(cognitive_rules)")
            cog_cols = [col[1] for col in cursor.fetchall()]
            if "source_file" not in cog_cols:
                cursor.execute("ALTER TABLE cognitive_rules ADD COLUMN source_file TEXT")
            if "doc_type" not in cog_cols:
                cursor.execute("ALTER TABLE cognitive_rules ADD COLUMN doc_type TEXT DEFAULT 'documented'")
            if "confidence" not in cog_cols:
                cursor.execute("ALTER TABLE cognitive_rules ADD COLUMN confidence REAL DEFAULT 1.0")

            conn.commit()

    @staticmethod
    def index_project(project_path: Path, project_id: str, force_reindex: bool = False) -> Dict[str, Any]:
        project_path = project_path.resolve()
        if not project_path.exists():
            raise FileNotFoundError(f"Diretório de projeto não encontrado: {project_path}")

        IndexerService.check_and_migrate_legacy_db(project_path, project_id)
        db_path = IndexerService.get_db_path(project_path)
        IndexerService._init_db(db_path)

        project_name = project_path.name.replace("-", " ").replace("_", " ").title()
        IndexerService._ensure_project_config_and_gitignore(project_path, project_id, project_name)

        # Extract git commits
        commits = GitAnalysisService.get_commit_history(project_path, max_commits=50)

        # Map file churn from commits
        file_churn_map: Dict[str, int] = {}
        for c in commits:
            for fitem in c.get("files_changed", []):
                fname = fitem.get("file", "")
                file_churn_map[fname] = file_churn_map.get(fname, 0) + 1

        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()
            cursor.execute(
                "INSERT OR REPLACE INTO projects (id, name, path, last_indexed) VALUES (?, ?, ?, datetime('now'))",
                (project_id, project_name, str(project_path))
            )

            # Store commits
            cursor.execute("DELETE FROM commits")
            for c in commits:
                cursor.execute(
                    "INSERT INTO commits (hash, author, date, message, files_changed_json) VALUES (?, ?, ?, ?, ?)",
                    (c["hash"], c["author"], c["date"], c["message"], json.dumps(c["files_changed"]))
                )

            # Find all files in project
            existing_files: Dict[str, Tuple[int, str, float]] = {}
            cursor.execute("SELECT id, relative_path, sha256_hash, mtime FROM files")
            for row in cursor.fetchall():
                existing_files[row[1]] = (row[0], row[2], row[3])

            scanned_rel_paths = set()
            files_indexed_count = 0
            symbols_count = 0
            markdown_docs = []

            for root, dirs, files in os.walk(project_path):
                dirs[:] = [d for d in dirs if d not in IndexerService.IGNORE_DIRS]
                for file_name in files:
                    file_p = Path(root) / file_name
                    rel_path = file_p.relative_to(project_path).as_posix()

                    # Ingestão de Markdown: Arquivos .md pertencem exclusivamente à Camada Cognitiva / RAG.
                    # NÃO viram nós de código no grafo visual.
                    if file_name.lower().endswith(".md") or file_name.lower().endswith(".markdown"):
                        try:
                            md_content = file_p.read_text(encoding="utf-8", errors="ignore")
                            markdown_docs.append({"filename": rel_path, "content": md_content})
                            parsed_struct = MarkdownService.parse_structure(md_content)
                            for sec in parsed_struct.get("sections", []):
                                for item in sec.get("items", []):
                                    cursor.execute(
                                        "INSERT INTO cognitive_rules (file_id, symbol_id, category, rule_text, source_file, doc_type, confidence) VALUES (NULL, NULL, ?, ?, ?, 'documented', 1.0)",
                                        (sec.get("header", "Geral"), item, rel_path)
                                    )
                        except Exception as mderr:
                            logger.warning(f"Erro ao processar markdown {rel_path}: {mderr}")
                        continue

                    if not TreeSitterService.is_parsable_code(file_p):
                        continue

                    scanned_rel_paths.add(rel_path)

                    try:
                        mtime = file_p.stat().st_mtime
                        file_bytes = file_p.read_bytes()
                        sha256 = hashlib.sha256(file_bytes).hexdigest()
                    except Exception as err:
                        logger.warning(f"Could not read {file_p}: {err}")
                        continue

                    # Check incremental hash
                    if not force_reindex and rel_path in existing_files:
                        db_file_id, old_sha, old_mtime = existing_files[rel_path]
                        if old_sha == sha256:
                            # HASH UNCHANGED -> SKIP FILE INDEXING
                            continue

                    churn = file_churn_map.get(rel_path, 1)

                    # Delete old records for file
                    if rel_path in existing_files:
                        old_id = existing_files[rel_path][0]
                        cursor.execute("DELETE FROM files WHERE id=?", (old_id,))

                    cursor.execute(
                        "INSERT INTO files (path, relative_path, language, sha256_hash, mtime, churn_count) VALUES (?, ?, ?, ?, ?, ?)",
                        (str(file_p), rel_path, file_p.suffix.lower(), sha256, mtime, churn)
                    )
                    file_id = cursor.lastrowid
                    files_indexed_count += 1

                    # Tree-sitter parse
                    parsed = TreeSitterService.parse_file(file_p, rel_path)

                    for sym in parsed["symbols"]:
                        sym_id = sym["id"]
                        call_cnt = sum(1 for c in parsed["calls"] if c.get("caller_line", 0) >= sym["line"] and c.get("caller_line", 0) <= sym["end_line"])

                        eval_res = GitAnalysisService.calculate_complexity_and_impact(
                            symbol_name=sym["name"],
                            kind=sym["kind"],
                            code_snippet=sym.get("code_snippet", ""),
                            churn_count=churn,
                            call_count=call_cnt,
                            callers_count=0,
                            callees_count=call_cnt,
                            cognitive_rules_count=len(parsed.get("cognitive_rules", []))
                        )

                        desc = f"Símbolo {sym['kind']} '{sym['name']}' em {rel_path}:{sym['line']}. Risk: {eval_res['risk_level']} (Complexidade: {eval_res['complexity']}/100)."

                        reasons_json = json.dumps(eval_res["summary_reasons"], ensure_ascii=False)

                        cursor.execute(
                            """INSERT OR REPLACE INTO symbols
                               (id, file_id, kind, name, signature, line, end_line, code_snippet, complexity, risk_level, business_impact, description, status,
                                structural_complexity, volatility_score, impact_surface_score, business_context_score, complexity_reasons_json)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)""",
                            (
                                sym_id, file_id, sym["kind"], sym["name"], sym["signature"],
                                sym["line"], sym["end_line"], sym.get("code_snippet", ""),
                                eval_res["complexity"], eval_res["risk_level"], eval_res["business_impact"],
                                desc,
                                eval_res["structural_score"], eval_res["volatility_score"],
                                eval_res["impact_surface_score"], eval_res["business_context_score"],
                                reasons_json
                            )
                        )
                        symbols_count += 1

                        for call_item in parsed["calls"]:
                            if sym["line"] <= call_item.get("caller_line", 0) <= sym["end_line"]:
                                cursor.execute(
                                    "INSERT INTO calls (caller_symbol_id, callee_name, line, source_layer, confidence) VALUES (?, ?, ?, 'ast', 1.0)",
                                    (sym_id, call_item["callee_name"], call_item.get("caller_line", 0))
                                )

                    for imp in parsed["imports"]:
                        cursor.execute(
                            "INSERT INTO imports (file_id, raw_target, line) VALUES (?, ?, ?)",
                            (file_id, imp["raw_target"], imp["line"])
                        )

                    for rel in parsed["relationships"]:
                        cursor.execute(
                            "INSERT INTO relationships (from_symbol_id, kind, to_name, line, source_layer, confidence) VALUES (?, ?, ?, ?, 'ast', 1.0)",
                            (rel["from_symbol_id"], rel["kind"], rel["to_name"], rel["line"])
                        )

                    for rule in parsed["cognitive_rules"]:
                        cursor.execute(
                            "INSERT INTO cognitive_rules (file_id, symbol_id, category, rule_text, source_file, doc_type, confidence) VALUES (?, ?, ?, ?, ?, 'documented', 1.0)",
                            (file_id, rule.get("symbol_id"), rule["category"], rule["rule_text"], rel_path)
                        )

            # Cleanup deleted files
            for rel_path, (old_id, _, _) in existing_files.items():
                if rel_path not in scanned_rel_paths:
                    cursor.execute("DELETE FROM files WHERE id=?", (old_id,))

            # Resolve call connections
            cursor.execute("""
                UPDATE calls
                SET callee_symbol_id = (
                    SELECT s.id FROM symbols s WHERE s.name = calls.callee_name LIMIT 1
                )
                WHERE callee_symbol_id IS NULL
            """)

            # Sintetizar representação cognitiva do projeto via LLM ou fallback
            cog_rep = LLMService._build_fallback_cognitive_representation(project_name, markdown_docs)
            try:
                import asyncio
                try:
                    loop = asyncio.get_running_loop()
                    # If event loop is already running, run_coroutine_threadsafe or fallback
                    future = asyncio.run_coroutine_threadsafe(
                        LLMService.generate_cognitive_representation(project_name, markdown_docs),
                        loop
                    )
                    cog_rep = future.result(timeout=10)
                except RuntimeError:
                    cog_rep = asyncio.run(LLMService.generate_cognitive_representation(project_name, markdown_docs))
            except Exception as e:
                logger.warning(f"Sincronização assíncrona do LLM fallbacked para representação local: {e}")

            cursor.execute(
                """INSERT OR REPLACE INTO cognitive_context
                   (project_id, system_idea, purpose, domain, architecture_overview, main_modules_json, technologies_json, integrations_json)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    project_id,
                    cog_rep.get("system_idea", ""),
                    cog_rep.get("purpose", ""),
                    cog_rep.get("domain", ""),
                    cog_rep.get("architecture_overview", ""),
                    json.dumps(cog_rep.get("main_modules", []), ensure_ascii=False),
                    json.dumps(cog_rep.get("technologies", []), ensure_ascii=False),
                    json.dumps(cog_rep.get("integrations", []), ensure_ascii=False)
                )
            )

            # Update stats
            cursor.execute("SELECT COUNT(*) FROM files")
            total_files = cursor.fetchone()[0]
            cursor.execute("SELECT COUNT(*) FROM symbols")
            total_syms = cursor.fetchone()[0]

            cursor.execute("UPDATE projects SET file_count=?, symbol_count=? WHERE id=?", (total_files, total_syms, project_id))
            conn.commit()


        return {
            "project_id": project_id,
            "project_name": project_name,
            "files_indexed": files_indexed_count,
            "total_files": total_files,
            "total_symbols": total_syms
        }

    @staticmethod
    def _extract_module_and_layer(rel_path: str) -> tuple:
        path_obj = Path(rel_path)
        parts = [p.lower() for p in path_obj.parts]

        module_title = "Core System"
        for i, part in enumerate(parts):
            if part in ["features", "feature", "modules", "module", "domains", "domain"] and i + 1 < len(parts):
                mod_raw = path_obj.parts[i + 1]
                module_title = f"Módulo {mod_raw.replace('_', ' ').replace('-', ' ').title()}"
                break
            elif part in ["api", "backend", "server"] and module_title == "Core System":
                module_title = "API & Backend"
            elif part in ["frontend", "web", "ui", "client"] and module_title == "Core System":
                module_title = "Frontend UI"
            elif part in ["mobile", "app"] and i + 1 < len(parts) and module_title == "Core System":
                module_title = f"App {path_obj.parts[i + 1].replace('_', ' ').replace('-', ' ').title()}"

        if module_title == "Core System" and len(path_obj.parts) > 1:
            top_folder = path_obj.parts[0]
            if top_folder.lower() not in ["lib", "src", "app", "root"]:
                module_title = f"Módulo {top_folder.replace('_', ' ').replace('-', ' ').title()}"
            elif len(path_obj.parts) > 2:
                sub_folder = path_obj.parts[1]
                module_title = f"Módulo {sub_folder.replace('_', ' ').replace('-', ' ').title()}"

        mod_slug = module_title.lower().replace(" ", "_").replace("&", "e").replace("á", "a").replace("ã", "a").replace("ç", "c").replace("ó", "o")
        module_id = f"mod_{mod_slug}"

        layer_title = "Componentes Gerais"
        for part in parts:
            if part in ["domain", "entities", "models", "entity", "model"]:
                layer_title = "Domínio & Entidades"
                break
            elif part in ["data", "repositories", "repository", "datasource", "database", "db"]:
                layer_title = "Dados & Persistência"
                break
            elif part in ["presentation", "views", "widgets", "pages", "screens", "components", "ui"]:
                layer_title = "Apresentação & UI"
                break
            elif part in ["services", "usecases", "providers", "controllers", "routes", "api"]:
                layer_title = "Serviços & Negócio"
                break

        layer_slug = layer_title.lower().replace(" ", "_").replace("&", "e").replace("á", "a").replace("ã", "a").replace("ç", "c").replace("ó", "o")
        layer_id = f"{module_id}_layer_{layer_slug}"

        return module_id, module_title, layer_id, layer_title

    @staticmethod
    def load_graph(project_path: Path, project_id: str) -> GraphResponse:
        project_path = project_path.resolve()
        IndexerService.check_and_migrate_legacy_db(project_path, project_id)
        db_path = IndexerService.get_db_path(project_path)

        if not db_path.exists():
            IndexerService.index_project(project_path, project_id)
        else:
            IndexerService._init_db(db_path)

        nodes: List[Node] = []
        node_map: Dict[str, Node] = {}
        edges: List[Edge] = []

        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()

            # Root Project Node (Level 0)
            cursor.execute("SELECT name, path FROM projects WHERE id=?", (project_id,))
            proj_row = cursor.fetchone()
            proj_name = proj_row[0] if proj_row else project_id.title()

            proj_node = Node(
                id=f"proj_{project_id}",
                name=proj_name,
                label=proj_name,
                type="Project",
                status="in_progress",
                description=f"Repositório local de código: {proj_name}",
                level=0,
                metadata={
                    "complexity": 50,
                    "risk_level": "Medium",
                    "business_impact": "Escopo principal da aplicação",
                    "churn_count": 10,
                    "structural_score": 40,
                    "volatility_score": 40,
                    "impact_surface_score": 50,
                    "business_context_score": 60
                }
            )
            nodes.append(proj_node)
            node_map[proj_node.id] = proj_node

            cursor.execute("""
                SELECT f.id, f.relative_path, f.language, f.churn_count,
                       s.id, s.name, s.kind, s.line, s.end_line, s.complexity, s.risk_level, s.business_impact, s.status, s.description,
                       s.structural_complexity, s.volatility_score, s.impact_surface_score, s.business_context_score, s.complexity_reasons_json
                FROM files f
                LEFT JOIN symbols s ON f.id = s.file_id
            """)

            modules_added = set()
            layers_added = set()
            file_nodes_added = set()
            symbol_module_map: Dict[str, str] = {}

            for row in cursor.fetchall():
                f_id, rel_path, lang, churn, s_id, s_name, s_kind, s_line, s_end, complexity, risk, impact, status, desc, struct_c, vol_c, imp_c, bus_c, reasons_json = row

                # O Markdown (.md) pertence à Camada de Conhecimento RAG / Cognitive Context
                if lang == "markdown" or rel_path.lower().endswith(".md"):
                    continue

                module_id, module_title, layer_id, layer_title = IndexerService._extract_module_and_layer(rel_path)

                # Level 1: High-Level Module Node
                if module_id not in modules_added:
                    mod_node = Node(
                        id=module_id,
                        name=module_title,
                        label=module_title,
                        type="Module",
                        status="in_progress",
                        description=f"Domínio / Módulo Arquitetural: {module_title}",
                        level=1,
                        metadata={
                            "kind": "module",
                            "complexity": 45,
                            "risk_level": "Medium",
                            "business_impact": f"Módulo macro da aplicação: {module_title}"
                        }
                    )
                    nodes.append(mod_node)
                    node_map[module_id] = mod_node
                    modules_added.add(module_id)

                    edges.append(Edge(
                        source=proj_node.id,
                        target=module_id,
                        type="contains",
                        label="módulo arquitetural",
                        source_layer="ast",
                        confidence=1.0
                    ))

                # Level 2: Architectural Layer Node
                if layer_id not in layers_added:
                    layer_node = Node(
                        id=layer_id,
                        name=layer_title,
                        label=layer_title,
                        type="Epic",
                        status="in_progress",
                        description=f"Camada Arquitetural: {layer_title} no {module_title}",
                        level=2,
                        metadata={
                            "kind": "layer",
                            "complexity": 30,
                            "risk_level": "Low",
                            "business_impact": f"Camada de arquitetura do módulo {module_title}"
                        }
                    )
                    nodes.append(layer_node)
                    node_map[layer_id] = layer_node
                    layers_added.add(layer_id)

                    edges.append(Edge(
                        source=module_id,
                        target=layer_id,
                        type="contains",
                        label="camada da arquitetura",
                        source_layer="ast",
                        confidence=1.0
                    ))

                # Level 3: Component File Node
                file_node_id = f"file_{rel_path.replace('/', '_').replace('.', '_')}"
                if file_node_id not in file_nodes_added:
                    f_name = Path(rel_path).name
                    f_node = Node(
                        id=file_node_id,
                        name=f_name,
                        label=f_name,
                        type="Entity",
                        status="in_progress",
                        description=f"Arquivo Componente: {rel_path} ({lang})",
                        level=3,
                        metadata={
                            "relative_path": rel_path,
                            "language": lang,
                            "churn_count": churn or 1,
                            "complexity": min(95, (churn or 1) * 10 + 20),
                            "risk_level": "High" if (churn or 1) > 5 else "Medium",
                            "business_impact": f"Arquivo de origem com {churn or 1} edições registradas."
                        }
                    )
                    nodes.append(f_node)
                    node_map[file_node_id] = f_node
                    file_nodes_added.add(file_node_id)

                    edges.append(Edge(
                        source=layer_id,
                        target=file_node_id,
                        type="contains",
                        label="contém componente",
                        source_layer="ast",
                        confidence=1.0
                    ))

                # Level 4: Granular AST Symbol Node
                if s_id and s_name:
                    sym_node_id = f"sym_{s_id}"
                    symbol_module_map[sym_node_id] = module_id

                    stype = "Feature"
                    if s_kind in ["class", "interface"]:
                        stype = "Epic"
                    elif s_kind == "doc_section":
                        stype = "Step"

                    reasons_list = []
                    if reasons_json:
                        try:
                            reasons_list = json.loads(reasons_json)
                        except Exception:
                            reasons_list = []

                    sym_node = Node(
                        id=sym_node_id,
                        name=s_name,
                        label=s_name,
                        type=stype,
                        status=status or "pending",
                        description=desc or f"{s_kind.capitalize()} '{s_name}' em {rel_path}:L{s_line}",
                        level=4,
                        metadata={
                            "symbol_id": s_id,
                            "kind": s_kind,
                            "line": s_line,
                            "relative_path": rel_path,
                            "complexity": complexity or 20,
                            "risk_level": risk or "Low",
                            "business_impact": impact or "Sem impacto de risco registrado.",
                            "churn_count": churn or 1,
                            "structural_score": struct_c or 10,
                            "volatility_score": vol_c or 10,
                            "impact_surface_score": imp_c or 10,
                            "business_context_score": bus_c or 10,
                            "summary_reasons": reasons_list
                        }
                    )
                    nodes.append(sym_node)
                    node_map[sym_node_id] = sym_node

                    edges.append(Edge(
                        source=file_node_id,
                        target=sym_node_id,
                        type="possui",
                        label="declara",
                        source_layer="ast",
                        confidence=1.0
                    ))

            # Call graph edges & Inter-module high-level edges
            added_edge_keys = set()
            cursor.execute("""
                SELECT caller_symbol_id, callee_symbol_id, callee_name, source_layer, confidence
                FROM calls
            """)
            for crow in cursor.fetchall():
                caller_id, callee_id, callee_name, src_layer, conf = crow
                src_node_id = f"sym_{caller_id}"
                tgt_node_id = f"sym_{callee_id}" if callee_id else None

                if src_node_id in node_map and tgt_node_id and tgt_node_id in node_map:
                    edge_key = (src_node_id, tgt_node_id, "depende_de")
                    if edge_key not in added_edge_keys:
                        edges.append(Edge(
                            source=src_node_id,
                            target=tgt_node_id,
                            type="depende_de",
                            label="chama função",
                            source_layer=src_layer or "ast",
                            confidence=conf if conf is not None else 1.0
                        ))
                        added_edge_keys.add(edge_key)

                    mod_caller = symbol_module_map.get(src_node_id)
                    mod_callee = symbol_module_map.get(tgt_node_id)
                    if mod_caller and mod_callee and mod_caller != mod_callee:
                        mod_edge_key = (mod_caller, mod_callee, "depende_de")
                        if mod_edge_key not in added_edge_keys:
                            edges.append(Edge(
                                source=mod_caller,
                                target=mod_callee,
                                type="depende_de",
                                label="integra domínios",
                                source_layer="ast",
                                confidence=1.0
                            ))
                            added_edge_keys.add(mod_edge_key)

        # Calculate statistics
        total = len(nodes)
        completed = sum(1 for n in nodes if n.status == "completed")
        in_progress = sum(1 for n in nodes if n.status == "in_progress")
        pending = sum(1 for n in nodes if n.status == "pending")
        blocked = sum(1 for n in nodes if n.status == "blocked")
        pct = round((completed / total * 100.0), 1) if total > 0 else 0.0

        stats = GraphStats(
            nodes_count=total,
            relationships_count=len(edges),
            completed=completed,
            in_progress=in_progress,
            pending=pending,
            blocked=blocked,
            completion_percentage=pct
        )

        return GraphResponse(
            database_id=project_id,
            nodes=nodes,
            edges=edges,
            stats=stats
        )

    @staticmethod
    def get_subgraph(project_path: Path, project_id: str, node_id: str) -> Dict[str, Any]:
        project_path = project_path.resolve()
        full_graph = IndexerService.load_graph(project_path, project_id)
        node_map = {n.id: n for n in full_graph.nodes}
        target_node = node_map.get(node_id)

        if not target_node:
            return {
                "node": None,
                "subgraph_nodes": [],
                "subgraph_edges": [],
                "git_commits": [],
                "complexity_metrics": {},
                "complexity_profile": None,
                "topological_changes": [],
                "documentation_drift": None,
                "relationship_alterations": {},
                "cognitive_rules": []
            }

        connected_node_ids = {node_id}
        subgraph_edges: List[Edge] = []
        callers: List[str] = []
        callees: List[str] = []

        for edge in full_graph.edges:
            if edge.source == node_id:
                connected_node_ids.add(edge.target)
                subgraph_edges.append(edge)
                if edge.target in node_map:
                    callees.append(node_map[edge.target].name)
            elif edge.target == node_id:
                connected_node_ids.add(edge.source)
                subgraph_edges.append(edge)
                if edge.source in node_map:
                    callers.append(node_map[edge.source].name)

        subgraph_nodes = [node_map[nid] for nid in connected_node_ids if nid in node_map]

        rel_path = target_node.metadata.get("relative_path", "")
        commits = GitAnalysisService.get_commit_history(project_path, max_commits=20)
        alterations = GitAnalysisService.analyze_relationship_alteration(
            symbol_name=target_node.name,
            file_path=rel_path,
            commits=commits,
            callers=callers,
            callees=callees
        )

        cognitive_rules = []
        db_path = IndexerService.get_db_path(project_path)
        if db_path.exists():
            with sqlite3.connect(db_path) as conn:
                cursor = conn.cursor()
                cursor.execute("""
                    SELECT r.category, r.rule_text, r.source_file
                    FROM cognitive_rules r
                    ORDER BY r.id ASC
                """)
                for rrow in cursor.fetchall():
                    cognitive_rules.append({
                        "category": rrow[0],
                        "rule_text": rrow[1],
                        "source_file": rrow[2] or "doc"
                    })

        # Recalcular Perfil de Complexidade em 4 Pilares
        eval_profile = GitAnalysisService.calculate_complexity_and_impact(
            symbol_name=target_node.name,
            kind=target_node.metadata.get("kind", "function"),
            code_snippet=target_node.description,
            churn_count=target_node.metadata.get("churn_count", 1),
            call_count=len(callees),
            callers_count=len(callers),
            callees_count=len(callees),
            cognitive_rules_count=len(cognitive_rules)
        )

        complexity_profile: ComplexityProfile = eval_profile["profile"]

        # Detectar topological changes
        topological_changes: List[TopologicalChange] = GitAnalysisService.detect_topological_changes(
            symbol_name=target_node.name,
            file_path=rel_path,
            commits=commits,
            callers=callers,
            callees=callees
        )

        # Detectar Documentation Drift
        doc_drift: DocumentationDrift = DriftAnalysisService.analyze_drift_for_symbol(
            db_path=db_path,
            symbol_name=target_node.name,
            relative_path=rel_path,
            project_path=project_path
        )

        complexity_metrics = {
            "complexity_score": complexity_profile.overall_score,
            "risk_level": complexity_profile.risk_level,
            "business_impact": eval_profile["business_impact"],
            "churn_count": target_node.metadata.get("churn_count", 1),
            "callers_count": len(callers),
            "callees_count": len(callees),
            "structural_score": complexity_profile.structural.score,
            "volatility_score": complexity_profile.volatility.score,
            "impact_surface_score": complexity_profile.impact_surface.score,
            "business_context_score": complexity_profile.business_context.score,
            "summary_reasons": complexity_profile.summary_reasons
        }

        return {
            "node": target_node.model_dump(),
            "subgraph_nodes": [n.model_dump() for n in subgraph_nodes],
            "subgraph_edges": [e.model_dump() for e in subgraph_edges],
            "git_commits": commits[:10],
            "complexity_metrics": complexity_metrics,
            "complexity_profile": complexity_profile.model_dump(),
            "topological_changes": [tc.model_dump() for tc in topological_changes],
            "documentation_drift": doc_drift.model_dump(),
            "relationship_alterations": alterations,
            "cognitive_rules": cognitive_rules
        }

    @staticmethod
    def update_node_status(project_path: Path, project_id: str, node_id: str, new_status: str) -> Optional[GraphResponse]:
        project_path = project_path.resolve()
        db_path = IndexerService.get_db_path(project_path)
        if not db_path.exists():
            return None

        clean_sym_id = node_id.replace("sym_", "")
        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()
            cursor.execute("UPDATE symbols SET status=? WHERE id=?", (new_status, clean_sym_id))
            conn.commit()

            return IndexerService.load_graph(project_path, project_id)

    @staticmethod
    def get_cognitive_context(project_path: Path, project_id: str) -> Dict[str, Any]:
        project_path = project_path.resolve()
        db_path = IndexerService.get_db_path(project_path)

        if not db_path.exists():
            return {
                "project_id": project_id,
                "system_idea": "Projeto pendente de indexação.",
                "purpose": "Aguardando primeira leitura pelo DNA Graph.",
                "domain": "Engenharia de Software",
                "architecture_overview": "Estrutura não analisada.",
                "main_modules": [],
                "technologies": [],
                "integrations": [],
                "cognitive_rules_count": 0,
                "cognitive_rules": []
            }

        with sqlite3.connect(db_path) as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT system_idea, purpose, domain, architecture_overview, main_modules_json, technologies_json, integrations_json FROM cognitive_context WHERE project_id=?", (project_id,))
            row = cursor.fetchone()

            rules = []
            cursor.execute("SELECT category, rule_text, source_file FROM cognitive_rules ORDER BY id ASC")
            for rrow in cursor.fetchall():
                rules.append({
                    "category": rrow[0],
                    "rule_text": rrow[1],
                    "source_file": rrow[2] or "doc"
                })

            if row:
                sys_idea, purpose, domain, arch, mods_json, techs_json, ints_json = row
                return {
                    "project_id": project_id,
                    "system_idea": sys_idea or f"Sistema de Software '{project_id.title()}'.",
                    "purpose": purpose or "Mapeamento estrutural e exploratório do DNA do software.",
                    "domain": domain or "Engenharia de Software",
                    "architecture_overview": arch or "Arquitetura por camadas mapeada por AST e Git.",
                    "main_modules": json.loads(mods_json) if mods_json else [],
                    "technologies": json.loads(techs_json) if techs_json else [],
                    "integrations": json.loads(ints_json) if ints_json else [],
                    "cognitive_rules_count": len(rules),
                    "cognitive_rules": rules
                }

        # Fallback
        return {
            "project_id": project_id,
            "system_idea": f"Sistema de Software '{project_id.title()}'.",
            "purpose": "Mapeamento estrutural e exploratório do DNA do software.",
            "domain": "Engenharia de Software",
            "architecture_overview": "Arquitetura por camadas mapeada por AST e Git.",
            "main_modules": [],
            "technologies": [],
            "integrations": [],
            "cognitive_rules_count": 0,
            "cognitive_rules": []
        }

    @staticmethod
    async def run_agent_investigation(project_path: Path, project_id: str, node_id: str, question: Optional[str] = None) -> Dict[str, Any]:
        project_path = project_path.resolve()
        sub_data = IndexerService.get_subgraph(project_path, project_id, node_id)
        cog_context = IndexerService.get_cognitive_context(project_path, project_id)

        target_node = sub_data.get("node") or {}
        node_name = target_node.get("name", node_id)
        node_type = target_node.get("type", "Feature")
        file_path = target_node.get("metadata", {}).get("relative_path", "")

        callers = []
        callees = []
        for edge in sub_data.get("subgraph_edges", []):
            src = edge.get("source")
            tgt = edge.get("target")
            if src == node_id:
                callees.append(tgt)
            elif tgt == node_id:
                callers.append(src)

        return await LLMService.investigate_component_with_agent(
            project_id=project_id,
            node_id=node_id,
            node_name=node_name,
            node_type=node_type,
            file_path=file_path,
            callers=callers,
            callees=callees,
            metrics=sub_data.get("complexity_metrics", {}),
            git_commits=sub_data.get("git_commits", []),
            cognitive_rules=sub_data.get("cognitive_rules", []),
            system_cognitive_context=cog_context,
            user_question=question
        )

    @staticmethod
    def clear_project_index(project_path: Path, project_id: str) -> Dict[str, Any]:
        """
        Exclui e limpa todos os dados de código, AST, commits, regras cognitivas e arquivos de índice (.dna-graph).
        Remove o projeto da lista de mapeamento.
        """
        project_path = project_path.resolve()
        db_path = IndexerService.get_db_path(project_path)

        if db_path.exists():
            try:
                db_path.unlink()
            except Exception as e:
                logger.error(f"Erro ao remover banco de dados {db_path}: {e}")

        dna_dir = project_path / ".dna-graph"
        config_p = dna_dir / "config.json"
        if config_p.exists():
            try:
                config_p.unlink()
            except Exception:
                pass

        if dna_dir.exists():
            try:
                shutil.rmtree(dna_dir, ignore_errors=True)
            except Exception:
                pass

        # Limpar cache de JSON e banco de dados em .cache se existirem
        cache_path = settings.CACHE_DIR / f"{project_id}_graph.json"
        if cache_path.exists():
            try:
                cache_path.unlink()
            except Exception:
                pass

        legacy_db = settings.CACHE_DIR / "indexes" / f"{project_id}.sqlite"
        if legacy_db.exists():
            try:
                legacy_db.unlink()
            except Exception:
                pass

        return {
            "status": "success",
            "project_id": project_id,
            "message": f"Todos os dados e o projeto '{project_id}' foram removidos com sucesso."
        }



