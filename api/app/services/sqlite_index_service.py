import sqlite3
import hashlib
import shutil
import re
import json
import uuid
from collections import defaultdict
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Optional, Tuple, Any, Union
from app.core.config import settings

DB_PATH = settings.CACHE_DIR / "index.db"

class SQLiteIndexService:
    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = db_path
        if str(self.db_path) != ":memory:":
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def get_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    @staticmethod
    def slugify(text: str) -> str:
        text = text.lower().strip()
        text = re.sub(r"[^\w\s-]", "", text)
        return re.sub(r"[\s_-]+", "_", text)

    @staticmethod
    def normalize_project_id(project: Union[str, Path, None], root_path: Optional[Union[str, Path]] = None) -> str:
        """
        Retorna uma identidade única e estável para o projeto.
        Se for informado um Path ou caminho de diretório, utiliza o nome da pasta slugificado.
        """
        if not project:
            if root_path:
                return SQLiteIndexService.slugify(Path(root_path).resolve().name)
            return "default"

        p_str = str(project).strip()
        if isinstance(project, Path) or "/" in p_str or "\\" in p_str or ":" in p_str or p_str in (".", ".."):
            p_name = Path(project).resolve().name
            slug = SQLiteIndexService.slugify(p_name)
            if slug:
                return slug
        slug = SQLiteIndexService.slugify(p_str)
        return slug or "default"

    def _init_db(self):
        with self.get_connection() as conn:
            self._ensure_migrated(conn)

            conn.execute("""
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    root_path TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)

            conn.execute("""
                CREATE TABLE IF NOT EXISTS files (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    project_path TEXT NOT NULL,
                    relative_path TEXT NOT NULL,
                    hash TEXT NOT NULL,
                    language TEXT NOT NULL,
                    file_type TEXT NOT NULL, -- 'code', 'doc', 'config', 'other'
                    size_bytes INTEGER NOT NULL,
                    parser_version TEXT NOT NULL DEFAULT 'v1',
                    analysis_status TEXT NOT NULL DEFAULT 'parsed', -- 'parsed', 'partial', 'unsupported', 'error'
                    error_message TEXT,
                    region TEXT DEFAULT 'backend',
                    level INTEGER DEFAULT 0,
                    capabilities TEXT,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, relative_path)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_files_project_id ON files(project_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_files_project_rel_path ON files(project_id, relative_path);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_files_project_region ON files(project_id, region);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_files_project_level ON files(project_id, level);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS symbols (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    file_id INTEGER NOT NULL,
                    name TEXT NOT NULL,
                    symbol_type TEXT NOT NULL, -- 'class', 'function', 'method', 'route', 'export'
                    signature TEXT,
                    line_start INTEGER,
                    line_end INTEGER,
                    FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_symbols_file_id ON symbols(file_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_symbols_name ON symbols(name);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS relations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    source_file_id INTEGER NOT NULL,
                    target_file_id INTEGER,
                    target_name TEXT NOT NULL,
                    relation_type TEXT NOT NULL,
                    project_id TEXT NOT NULL DEFAULT 'default',
                    source_symbol_id INTEGER,
                    target_symbol_id INTEGER,
                    confidence TEXT NOT NULL DEFAULT 'confirmed',
                    is_external INTEGER NOT NULL DEFAULT 0,
                    FOREIGN KEY (source_file_id) REFERENCES files(id) ON DELETE CASCADE,
                    FOREIGN KEY (target_file_id) REFERENCES files(id) ON DELETE SET NULL
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_relations_source ON relations(source_file_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_relations_target ON relations(target_file_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_relations_project ON relations(project_id);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_memory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    layer TEXT NOT NULL, -- 'overview', 'domains', etc.
                    file_path TEXT NOT NULL,
                    content_hash TEXT NOT NULL,
                    content TEXT,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, layer)
                );
            """)
            try:
                conn.execute("ALTER TABLE cognitive_memory ADD COLUMN content TEXT;")
            except Exception:
                pass
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cognitive_memory_project_layer ON cognitive_memory(project_id, layer);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS git_commits (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    commit_hash TEXT NOT NULL,
                    author_name TEXT NOT NULL,
                    author_email TEXT,
                    committed_at TIMESTAMP NOT NULL,
                    message TEXT NOT NULL,
                    files_changed_count INTEGER DEFAULT 0,
                    is_fix INTEGER NOT NULL DEFAULT 0,
                    UNIQUE(project_id, commit_hash)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_git_commits_project ON git_commits(project_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_git_commits_date ON git_commits(project_id, committed_at);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS git_file_churn (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    relative_path TEXT NOT NULL,
                    commit_count INTEGER NOT NULL DEFAULT 0,
                    lines_added INTEGER NOT NULL DEFAULT 0,
                    lines_deleted INTEGER NOT NULL DEFAULT 0,
                    last_commit_hash TEXT,
                    last_committed_at TIMESTAMP,
                    first_commit_at TIMESTAMP,
                    last_author TEXT,
                    fix_commits_count INTEGER DEFAULT 0,
                    fix_ratio REAL DEFAULT NULL,
                    recency REAL DEFAULT NULL,
                    trend REAL DEFAULT NULL,
                    risk_score REAL DEFAULT 0.0,
                    git_risk_100 REAL DEFAULT NULL,
                    risk_level TEXT DEFAULT 'low',
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, relative_path)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_git_churn_project ON git_file_churn(project_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_git_churn_risk ON git_file_churn(project_id, risk_score DESC);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS git_co_commits (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    file_a TEXT NOT NULL,
                    file_b TEXT NOT NULL,
                    co_commit_count INTEGER NOT NULL DEFAULT 1,
                    strength REAL DEFAULT NULL,
                    has_structural_edge INTEGER NOT NULL DEFAULT 0,
                    UNIQUE(project_id, file_a, file_b)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_git_co_commits_project ON git_co_commits(project_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_git_co_commits_count ON git_co_commits(project_id, co_commit_count DESC);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS git_commit_files (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    commit_hash TEXT NOT NULL,
                    relative_path TEXT NOT NULL,
                    lines_added INTEGER DEFAULT 0,
                    lines_deleted INTEGER DEFAULT 0,
                    is_fix INTEGER NOT NULL DEFAULT 0,
                    UNIQUE(project_id, commit_hash, relative_path)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_git_cf_project_commit ON git_commit_files(project_id, commit_hash);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_git_cf_project_file ON git_commit_files(project_id, relative_path);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS spatial_positions (
                    project_id TEXT NOT NULL,
                    scope_id TEXT NOT NULL,
                    node_id TEXT NOT NULL,
                    x REAL NOT NULL,
                    y REAL NOT NULL,
                    z REAL NOT NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY(project_id, scope_id, node_id)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_spatial_positions_scope ON spatial_positions(project_id, scope_id);")

            # Tabelas do Motor Tensorial de Dados (Fase 4)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS data_entities (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    entity_kind TEXT NOT NULL, -- 'variable', 'dto', 'model', 'parameter', 'struct'
                    data_type TEXT,
                    origin_file_id INTEGER,
                    origin_symbol_id INTEGER,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, name, origin_symbol_id),
                    FOREIGN KEY (origin_file_id) REFERENCES files(id) ON DELETE CASCADE,
                    FOREIGN KEY (origin_symbol_id) REFERENCES symbols(id) ON DELETE SET NULL
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_entities_project ON data_entities(project_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_entities_project_name ON data_entities(project_id, name);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_entities_origin_file ON data_entities(origin_file_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_entities_origin_symbol ON data_entities(origin_symbol_id);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS data_flow_tensor (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    entity_id INTEGER NOT NULL,
                    action TEXT NOT NULL, -- 'declare', 'instantiate', 'pass_arg', 'receive_param', 'mutate', 'persist', 'return'
                    depth_level INTEGER DEFAULT 5,
                    sequence_order INTEGER DEFAULT 0,
                    source_file_id INTEGER NOT NULL,
                    source_symbol_id INTEGER,
                    source_line INTEGER,
                    target_file_id INTEGER,
                    target_symbol_id INTEGER,
                    target_param_index INTEGER,
                    target_name TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(entity_id) REFERENCES data_entities(id) ON DELETE CASCADE,
                    FOREIGN KEY(source_file_id) REFERENCES files(id) ON DELETE CASCADE,
                    FOREIGN KEY(target_file_id) REFERENCES files(id) ON DELETE SET NULL,
                    FOREIGN KEY(source_symbol_id) REFERENCES symbols(id) ON DELETE SET NULL,
                    FOREIGN KEY(target_symbol_id) REFERENCES symbols(id) ON DELETE SET NULL
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_tensor_project_entity ON data_flow_tensor(project_id, entity_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_tensor_source ON data_flow_tensor(project_id, source_symbol_id, action);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_tensor_target ON data_flow_tensor(project_id, target_symbol_id, action);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_tensor_action ON data_flow_tensor(project_id, action);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_tensor_source_file ON data_flow_tensor(source_file_id);")

            # Tabelas do Ciclo Cognitivo Iterativo (Fase 5 - Mente Cognitiva Universal)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_cycles (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    region_id TEXT NOT NULL,
                    region_name TEXT NOT NULL,
                    objective TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'in_progress', -- 'in_progress', 'completed', 'partial', 'blocked', 'budget_exhausted'
                    current_round INTEGER NOT NULL DEFAULT 0,
                    max_rounds INTEGER NOT NULL DEFAULT 3,
                    budget_tokens INTEGER NOT NULL DEFAULT 16000,
                    tokens_used INTEGER NOT NULL DEFAULT 0,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_cycles_proj_reg ON cognitive_cycles(project_id, region_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_cycles_status ON cognitive_cycles(project_id, status);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_rounds (
                    id TEXT PRIMARY KEY,
                    cycle_id TEXT NOT NULL,
                    round_number INTEGER NOT NULL,
                    objective TEXT NOT NULL,
                    questions_json TEXT NOT NULL DEFAULT '[]',
                    evidences_json TEXT NOT NULL DEFAULT '[]',
                    understanding_json TEXT NOT NULL DEFAULT '{}',
                    evaluation_json TEXT NOT NULL DEFAULT '{}',
                    new_questions_json TEXT NOT NULL DEFAULT '[]',
                    decision TEXT NOT NULL, -- 'continue', 'consolidate', 'stop_limit', 'stop_blocked'
                    decision_reason TEXT NOT NULL,
                    tokens_used INTEGER DEFAULT 0,
                    duration_ms INTEGER DEFAULT 0,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (cycle_id) REFERENCES cognitive_cycles(id) ON DELETE CASCADE
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_rounds_cycle ON cognitive_rounds(cycle_id, round_number);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_questions (
                    id TEXT PRIMARY KEY,
                    cycle_id TEXT NOT NULL,
                    project_id TEXT NOT NULL,
                    region_id TEXT NOT NULL,
                    question_text TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'in_progress', 'answered', 'blocked', 'discarded'
                    source_round INTEGER NOT NULL DEFAULT 1,
                    answered_round INTEGER,
                    answer_summary TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (cycle_id) REFERENCES cognitive_cycles(id) ON DELETE CASCADE
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_questions_cycle ON cognitive_questions(cycle_id, status);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_questions_proj_reg ON cognitive_questions(project_id, region_id);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_regions_knowledge (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    region_id TEXT NOT NULL,
                    region_name TEXT NOT NULL,
                    summary TEXT NOT NULL DEFAULT '',
                    consolidated_markdown TEXT NOT NULL DEFAULT '',
                    facts_json TEXT NOT NULL DEFAULT '[]',
                    inferences_json TEXT NOT NULL DEFAULT '[]',
                    unknown_json TEXT NOT NULL DEFAULT '[]',
                    open_questions_json TEXT NOT NULL DEFAULT '[]',
                    last_cycle_id TEXT,
                    rounds_count INTEGER DEFAULT 0,
                    maturity_level TEXT NOT NULL DEFAULT 'initial', -- 'initial', 'investigating', 'consolidated', 'mature'
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, region_id)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_reg_proj_reg ON cognitive_regions_knowledge(project_id, region_id);")

            # Tabelas do Enriquecimento Cognitivo da Topologia (Relações e Nós Propostos com Rastreabilidade Epistêmica)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_relations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    source_id TEXT NOT NULL,
                    target_id TEXT NOT NULL,
                    relation_type TEXT NOT NULL,
                    epistemic_state TEXT NOT NULL DEFAULT 'inferred', -- 'observed', 'inferred', 'corroborated', 'contradicted', 'invalidated', 'unknown'
                    confidence_score REAL NOT NULL DEFAULT 0.5,
                    justification TEXT NOT NULL,
                    evidence_reference TEXT,
                    cycle_id TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, source_id, target_id, relation_type)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_rel_proj_state ON cognitive_relations(project_id, epistemic_state);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_rel_source ON cognitive_relations(project_id, source_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_rel_target ON cognitive_relations(project_id, target_id);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_nodes (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    node_category TEXT NOT NULL, -- 'code_entity', 'architectural_concept', 'business_knowledge'
                    description TEXT NOT NULL,
                    region TEXT NOT NULL DEFAULT 'backend',
                    file_path TEXT,
                    epistemic_state TEXT NOT NULL DEFAULT 'inferred', -- 'observed', 'inferred', 'corroborated'
                    evidence_reference TEXT,
                    cycle_id TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_nodes_proj_reg ON cognitive_nodes(project_id, region);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_nodes_cat ON cognitive_nodes(project_id, node_category);")

            conn.commit()

    def _ensure_migrated(self, conn: sqlite3.Connection):
        """
        Verifica esquemas anteriores (sem project_id ou com unicidade global em relative_path)
        e migra com segurança absoluta preservando dados e chaves estrangeiras.
        """
        table_names = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
        if "files" not in table_names:
            return

        if "relations" in table_names:
            rel_cols = [r[1] for r in conn.execute("PRAGMA table_info(relations)").fetchall()]
            if "project_id" not in rel_cols:
                conn.execute("ALTER TABLE relations ADD COLUMN project_id TEXT NOT NULL DEFAULT 'default';")
            if "source_symbol_id" not in rel_cols:
                conn.execute("ALTER TABLE relations ADD COLUMN source_symbol_id INTEGER;")
            if "target_symbol_id" not in rel_cols:
                conn.execute("ALTER TABLE relations ADD COLUMN target_symbol_id INTEGER;")
            if "confidence" not in rel_cols:
                conn.execute("ALTER TABLE relations ADD COLUMN confidence TEXT NOT NULL DEFAULT 'confirmed';")
            if "is_external" not in rel_cols:
                conn.execute("ALTER TABLE relations ADD COLUMN is_external INTEGER NOT NULL DEFAULT 0;")

        file_cols = [r[1] for r in conn.execute("PRAGMA table_info(files)").fetchall()]
        cm_cols = [r[1] for r in conn.execute("PRAGMA table_info(cognitive_memory)").fetchall()] if "cognitive_memory" in table_names else []

        if "files" in table_names and "project_id" in file_cols:
            if "region" not in file_cols:
                conn.execute("ALTER TABLE files ADD COLUMN region TEXT DEFAULT 'backend';")
            if "level" not in file_cols:
                conn.execute("ALTER TABLE files ADD COLUMN level INTEGER DEFAULT 0;")
            if "capabilities" not in file_cols:
                conn.execute("ALTER TABLE files ADD COLUMN capabilities TEXT;")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_files_project_region ON files(project_id, region);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_files_project_level ON files(project_id, level);")

        # Migrations idempotentes das tabelas Git (Fase 1 - Métricas Inteligentes Git)
        if "git_commits" in table_names:
            gc_cols = [r[1] for r in conn.execute("PRAGMA table_info(git_commits)").fetchall()]
            if "is_fix" not in gc_cols:
                conn.execute("ALTER TABLE git_commits ADD COLUMN is_fix INTEGER NOT NULL DEFAULT 0;")

        if "git_file_churn" in table_names:
            gfc_cols = [r[1] for r in conn.execute("PRAGMA table_info(git_file_churn)").fetchall()]
            if "first_commit_at" not in gfc_cols:
                conn.execute("ALTER TABLE git_file_churn ADD COLUMN first_commit_at TIMESTAMP;")
            if "fix_commits_count" not in gfc_cols:
                conn.execute("ALTER TABLE git_file_churn ADD COLUMN fix_commits_count INTEGER DEFAULT 0;")
            if "fix_ratio" not in gfc_cols:
                conn.execute("ALTER TABLE git_file_churn ADD COLUMN fix_ratio REAL DEFAULT NULL;")
            if "recency" not in gfc_cols:
                conn.execute("ALTER TABLE git_file_churn ADD COLUMN recency REAL DEFAULT NULL;")
            if "trend" not in gfc_cols:
                conn.execute("ALTER TABLE git_file_churn ADD COLUMN trend REAL DEFAULT NULL;")
            if "git_risk_100" not in gfc_cols:
                conn.execute("ALTER TABLE git_file_churn ADD COLUMN git_risk_100 REAL DEFAULT NULL;")

        if "git_co_commits" in table_names:
            gcc_cols = [r[1] for r in conn.execute("PRAGMA table_info(git_co_commits)").fetchall()]
            if "strength" not in gcc_cols:
                conn.execute("ALTER TABLE git_co_commits ADD COLUMN strength REAL DEFAULT NULL;")
            if "has_structural_edge" not in gcc_cols:
                conn.execute("ALTER TABLE git_co_commits ADD COLUMN has_structural_edge INTEGER NOT NULL DEFAULT 0;")

        if "git_commit_files" in table_names:
            gcf_cols = [r[1] for r in conn.execute("PRAGMA table_info(git_commit_files)").fetchall()]
            if "is_fix" not in gcf_cols:
                conn.execute("ALTER TABLE git_commit_files ADD COLUMN is_fix INTEGER NOT NULL DEFAULT 0;")

        if "cognitive_relations" not in table_names:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_relations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    source_id TEXT NOT NULL,
                    target_id TEXT NOT NULL,
                    relation_type TEXT NOT NULL,
                    epistemic_state TEXT NOT NULL DEFAULT 'inferred',
                    confidence_score REAL NOT NULL DEFAULT 0.5,
                    justification TEXT NOT NULL,
                    evidence_reference TEXT,
                    cycle_id TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, source_id, target_id, relation_type)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_rel_proj_state ON cognitive_relations(project_id, epistemic_state);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_rel_source ON cognitive_relations(project_id, source_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_rel_target ON cognitive_relations(project_id, target_id);")

        if "cognitive_nodes" not in table_names:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_nodes (
                    id TEXT PRIMARY KEY,
                    project_id TEXT NOT NULL,
                    name TEXT NOT NULL,
                    node_category TEXT NOT NULL,
                    description TEXT NOT NULL,
                    region TEXT NOT NULL DEFAULT 'backend',
                    file_path TEXT,
                    epistemic_state TEXT NOT NULL DEFAULT 'inferred',
                    evidence_reference TEXT,
                    cycle_id TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_nodes_proj_reg ON cognitive_nodes(project_id, region);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cog_nodes_cat ON cognitive_nodes(project_id, node_category);")

        needs_files_migration = "project_id" not in file_cols
        needs_cm_migration = "project_id" not in cm_cols if "cognitive_memory" in table_names else False

        if not needs_files_migration and not needs_cm_migration:
            return

        # Backup de segurança para banco em disco
        if str(self.db_path) != ":memory:" and self.db_path.exists():
            backup_name = f"{self.db_path.stem}.bak_migration_{datetime.now().strftime('%Y%m%d_%H%M%S')}.db"
            backup_path = self.db_path.with_name(backup_name)
            try:
                shutil.copy2(self.db_path, backup_path)
            except Exception:
                pass

        conn.execute("PRAGMA foreign_keys = OFF;")

        # 1. Tabela projects
        conn.execute("""
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                root_path TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        """)

        existing_paths = conn.execute("SELECT DISTINCT project_path FROM files").fetchall()
        for row in existing_paths:
            p_path = row[0]
            p_id = self.normalize_project_id(p_path)
            p_name = Path(p_path).name or p_id
            conn.execute("INSERT OR IGNORE INTO projects (id, name, root_path) VALUES (?, ?, ?)", (p_id, p_name, p_path))

        # 2. Migração de files
        if needs_files_migration:
            conn.execute("""
                CREATE TABLE files_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    project_path TEXT NOT NULL,
                    relative_path TEXT NOT NULL,
                    hash TEXT NOT NULL,
                    language TEXT NOT NULL,
                    file_type TEXT NOT NULL,
                    size_bytes INTEGER NOT NULL,
                    parser_version TEXT NOT NULL DEFAULT 'v1',
                    analysis_status TEXT NOT NULL DEFAULT 'parsed',
                    error_message TEXT,
                    region TEXT DEFAULT 'backend',
                    level INTEGER DEFAULT 0,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, relative_path)
                );
            """)

            old_files = conn.execute("SELECT * FROM files").fetchall()
            for f in old_files:
                p_id = self.normalize_project_id(f["project_path"])
                conn.execute("""
                    INSERT INTO files_new (
                        id, project_id, project_path, relative_path, hash, language,
                        file_type, size_bytes, parser_version, analysis_status, error_message,
                        region, level, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'v1', 'parsed', NULL, 'backend', 0, ?)
                """, (
                    f["id"], p_id, f["project_path"], f["relative_path"], f["hash"],
                    f["language"], f["file_type"], f["size_bytes"], f["updated_at"]
                ))

            conn.execute("DROP TABLE files;")
            conn.execute("ALTER TABLE files_new RENAME TO files;")
            conn.execute("CREATE INDEX idx_files_project_id ON files(project_id);")
            conn.execute("CREATE INDEX idx_files_project_rel_path ON files(project_id, relative_path);")
            conn.execute("CREATE INDEX idx_files_project_region ON files(project_id, region);")
            conn.execute("CREATE INDEX idx_files_project_level ON files(project_id, level);")

        # 3. Migração de cognitive_memory
        if needs_cm_migration:
            conn.execute("""
                CREATE TABLE cognitive_memory_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    layer TEXT NOT NULL,
                    file_path TEXT NOT NULL,
                    content_hash TEXT NOT NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, layer)
                );
            """)
            default_proj = "default"
            if existing_paths:
                default_proj = self.normalize_project_id(existing_paths[0][0])
            old_cm = conn.execute("SELECT * FROM cognitive_memory").fetchall()
            for cm in old_cm:
                conn.execute("""
                    INSERT INTO cognitive_memory_new (id, project_id, layer, file_path, content_hash, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (cm["id"], default_proj, cm["layer"], cm["file_path"], cm["content_hash"], cm["updated_at"]))
            conn.execute("DROP TABLE cognitive_memory;")
            conn.execute("ALTER TABLE cognitive_memory_new RENAME TO cognitive_memory;")
            conn.execute("CREATE INDEX idx_cognitive_memory_project_layer ON cognitive_memory(project_id, layer);")

        conn.execute("PRAGMA foreign_keys = ON;")

    def ensure_project(self, project_id: str, root_path: str, name: Optional[str] = None) -> str:
        name = name or Path(root_path).name or project_id
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO projects (id, name, root_path, updated_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    root_path = excluded.root_path,
                    updated_at = CURRENT_TIMESTAMP
            """, (project_id, name, str(root_path)))
            conn.commit()
        return project_id

    def get_project(self, project_id: str) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
            return dict(row) if row else None

    def calculate_file_hash(self, file_path: Path) -> str:
        hasher = hashlib.sha256()
        with open(file_path, "rb") as f:
            while chunk := f.read(8192):
                hasher.update(chunk)
        return hasher.hexdigest()

    def get_file_record(self, project_id: str, relative_path: str) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            row = conn.execute(
                "SELECT * FROM files WHERE project_id = ? AND relative_path = ?",
                (project_id, relative_path)
            ).fetchone()
            if row:
                return dict(row)
            return None

    def upsert_file(
        self,
        project_id: str,
        project_path: str,
        relative_path: str,
        file_hash: str,
        language: str,
        file_type: str,
        size_bytes: int,
        parser_version: str = "v1",
        analysis_status: str = "parsed",
        error_message: Optional[str] = None,
        region: Optional[str] = None,
        level: int = 0
    ) -> int:
        reg_val = region or "backend"
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO files (
                    project_id, project_path, relative_path, hash, language,
                    file_type, size_bytes, parser_version, analysis_status, error_message,
                    region, level, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(project_id, relative_path) DO UPDATE SET
                    project_path = excluded.project_path,
                    hash = excluded.hash,
                    language = excluded.language,
                    file_type = excluded.file_type,
                    size_bytes = excluded.size_bytes,
                    parser_version = excluded.parser_version,
                    analysis_status = excluded.analysis_status,
                    error_message = excluded.error_message,
                    region = COALESCE(excluded.region, files.region, 'backend'),
                    level = excluded.level,
                    updated_at = CURRENT_TIMESTAMP;
            """, (
                project_id, str(project_path), relative_path, file_hash, language,
                file_type, size_bytes, parser_version, analysis_status, error_message,
                reg_val, level
            ))
            
            # Recupera o ID exato persistido
            row = cursor.execute(
                "SELECT id FROM files WHERE project_id = ? AND relative_path = ?",
                (project_id, relative_path)
            ).fetchone()
            conn.commit()
            return row["id"]

    def get_project_files(self, project_id: str) -> List[Dict[str, Any]]:
        """Retorna todos os arquivos registrados de um projeto."""
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT id, project_id, relative_path, language, file_type, region, level
                FROM files
                WHERE project_id = ?
                ORDER BY relative_path ASC;
            """, (project_id,)).fetchall()
            return [dict(r) for r in rows]

    def backfill_regions_and_levels(self, force: bool = False) -> int:
        """Preenche deterministicamente region e level para arquivos existentes."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            query = "SELECT id, relative_path, file_type, language FROM files"
            if not force:
                query += " WHERE region IS NULL OR region = '' OR level IS NULL"
            rows = cursor.execute(query).fetchall()
            if not rows:
                return 0
            
            from app.services.topology_engine_service import TopologyEngineService
            count = 0
            for r in rows:
                rp = r["relative_path"]
                ft = r["file_type"]
                lg = r["language"]
                r_info = TopologyEngineService.classify_region(rp, file_type=ft, language=lg)
                reg = r_info["region"]
                lvl = TopologyEngineService.classify_level(rp, region=reg, file_type=ft)
                cursor.execute("UPDATE files SET region = ?, level = ? WHERE id = ?", (reg, lvl, r["id"]))
                count += 1
            conn.commit()
            return count

    def replace_file_analysis(
        self,
        file_id: int,
        symbols: List[Dict[str, Any]],
        relations: List[Dict[str, Any]],
        analysis_status: str = "parsed",
        error_message: Optional[str] = None,
        data_entities: Optional[List[Dict[str, Any]]] = None,
        data_flows: Optional[List[Dict[str, Any]]] = None,
        capabilities: Optional[List[str]] = None
    ):
        """
        Atualização atômica dos símbolos, relações e registros tensoriais extraídos de um arquivo.
        Se qualquer inserção falhar, toda a operação faz rollback mantendo o estado válido anterior.
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()

            # Obtém project_id do arquivo
            file_row = cursor.execute("SELECT project_id FROM files WHERE id = ?;", (file_id,)).fetchone()
            project_id = file_row["project_id"] if file_row else "default"

            # Limpeza prévia atômica do arquivo
            cursor.execute("DELETE FROM data_flow_tensor WHERE source_file_id = ?;", (file_id,))
            cursor.execute("DELETE FROM data_entities WHERE origin_file_id = ?;", (file_id,))
            cursor.execute("DELETE FROM symbols WHERE file_id = ?;", (file_id,))
            cursor.execute("DELETE FROM relations WHERE source_file_id = ?;", (file_id,))

            symbol_id_map: Dict[str, int] = {}
            for s in symbols:
                cursor.execute("""
                    INSERT INTO symbols (file_id, name, symbol_type, signature, line_start, line_end)
                    VALUES (?, ?, ?, ?, ?, ?);
                """, (
                    file_id,
                    s["name"],
                    s["symbol_type"],
                    s.get("signature"),
                    s.get("line_start"),
                    s.get("line_end")
                ))
                symbol_id_map[s["name"]] = cursor.lastrowid

            for r in relations:
                cursor.execute("""
                    INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type)
                    VALUES (?, ?, ?, ?);
                """, (
                    file_id,
                    r.get("target_file_id"),
                    r["target_name"],
                    r["relation_type"]
                ))

            # Inserção de entidades de dados (Fase 4: Camada Quântica)
            entity_id_map: Dict[str, int] = {}
            if data_entities:
                for e in data_entities:
                    e_name = e["name"]
                    e_kind = e.get("entity_kind", "variable")
                    e_type = e.get("data_type")
                    orig_sym_name = e.get("origin_symbol_name")
                    orig_sym_id = symbol_id_map.get(orig_sym_name) if orig_sym_name else e.get("origin_symbol_id")

                    cursor.execute("""
                        INSERT INTO data_entities (project_id, name, entity_kind, data_type, origin_file_id, origin_symbol_id)
                        VALUES (?, ?, ?, ?, ?, ?)
                        ON CONFLICT(project_id, name, origin_symbol_id) DO UPDATE SET
                            data_type = excluded.data_type,
                            entity_kind = excluded.entity_kind;
                    """, (project_id, e_name, e_kind, e_type, file_id, orig_sym_id))
                    entity_id_map[e_name] = cursor.lastrowid

            # Inserção de registros do tensor de fluxo de dados
            if data_flows:
                for order, df in enumerate(data_flows):
                    e_name = df["entity_name"]
                    e_id = entity_id_map.get(e_name)
                    if not e_id:
                        existing_e = cursor.execute(
                            "SELECT id FROM data_entities WHERE project_id = ? AND name = ? LIMIT 1;",
                            (project_id, e_name)
                        ).fetchone()
                        if existing_e:
                            e_id = existing_e["id"]
                        else:
                            cursor.execute("""
                                INSERT INTO data_entities (project_id, name, entity_kind, data_type, origin_file_id)
                                VALUES (?, ?, 'variable', ?, ?);
                            """, (project_id, e_name, df.get("data_type"), file_id))
                            e_id = cursor.lastrowid
                        entity_id_map[e_name] = e_id

                    src_sym_name = df.get("source_symbol_name")
                    src_sym_id = symbol_id_map.get(src_sym_name) if src_sym_name else df.get("source_symbol_id")

                    cursor.execute("""
                        INSERT INTO data_flow_tensor (
                            project_id, entity_id, action, depth_level, sequence_order,
                            source_file_id, source_symbol_id, source_line,
                            target_file_id, target_symbol_id, target_param_index, target_name
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                    """, (
                        project_id,
                        e_id,
                        df.get("action", "declare"),
                        df.get("depth_level", 5),
                        df.get("sequence_order", order),
                        file_id,
                        src_sym_id,
                        df.get("source_line"),
                        df.get("target_file_id"),
                        df.get("target_symbol_id"),
                        df.get("target_param_index"),
                        df.get("target_name")
                    ))

            cursor.execute("""
                UPDATE files SET analysis_status = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?;
            """, (analysis_status, error_message, file_id))

            if capabilities is not None:
                cap_str = ",".join(sorted(set(capabilities))) if capabilities else None
                cursor.execute("UPDATE files SET capabilities = ? WHERE id = ?;", (cap_str, file_id))

            conn.commit()

    def record_parsing_error(self, file_id: int, error_message: str):
        """
        Registra falha de extração em um arquivo preservando dados anteriores se existirem.
        """
        with self.get_connection() as conn:
            conn.execute("""
                UPDATE files SET analysis_status = 'error', error_message = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?;
            """, (error_message, file_id))
            conn.commit()

    def save_symbols(self, file_id: int, symbols: List[Dict[str, Any]]):
        """Método de compatibilidade: salva símbolos garantindo substituição atômica sem duplicação."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM symbols WHERE file_id = ?;", (file_id,))
            for s in symbols:
                cursor.execute("""
                    INSERT INTO symbols (file_id, name, symbol_type, signature, line_start, line_end)
                    VALUES (?, ?, ?, ?, ?, ?);
                """, (
                    file_id,
                    s["name"],
                    s["symbol_type"],
                    s.get("signature"),
                    s.get("line_start"),
                    s.get("line_end")
                ))
            conn.commit()

    def save_relations(self, source_file_id: int, relations: List[Dict[str, Any]]):
        """Método de compatibilidade: salva relações garantindo substituição atômica sem duplicação."""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM relations WHERE source_file_id = ?;", (source_file_id,))
            for r in relations:
                cursor.execute("""
                    INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type)
                    VALUES (?, ?, ?, ?);
                """, (
                    source_file_id,
                    r.get("target_file_id"),
                    r["target_name"],
                    r["relation_type"]
                ))
            conn.commit()

    def delete_removed_files(self, project_id: str, current_relative_paths: List[str], allow_empty: bool = False):
        """
        Exclui com segurança APENAS os arquivos pertencentes a 'project_id' que não constam em current_relative_paths.
        Se current_relative_paths for vazia e allow_empty for False, recusa exclusão para evitar apagar dados por falha de discovery.
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            if not current_relative_paths:
                if allow_empty:
                    cursor.execute("DELETE FROM files WHERE project_id = ?;", (project_id,))
                else:
                    # Proteção: inventário vazio sem confirmação explícita não apaga nada
                    return
            else:
                cursor.execute("CREATE TEMP TABLE IF NOT EXISTS temp_active_paths (rel_path TEXT PRIMARY KEY);")
                cursor.execute("DELETE FROM temp_active_paths;")
                cursor.executemany("INSERT OR IGNORE INTO temp_active_paths (rel_path) VALUES (?);", [(p,) for p in current_relative_paths])
                cursor.execute("""
                    DELETE FROM files
                    WHERE project_id = ? AND relative_path NOT IN (SELECT rel_path FROM temp_active_paths);
                """, (project_id,))
                cursor.execute("DROP TABLE temp_active_paths;")
            conn.commit()

    def save_cognitive_memory(self, project_id: str, layer: str, file_path: str, content_hash: str, content: Optional[str] = None):
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_memory (project_id, layer, file_path, content_hash, content, updated_at)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(project_id, layer) DO UPDATE SET
                    file_path = excluded.file_path,
                    content_hash = excluded.content_hash,
                    content = COALESCE(excluded.content, cognitive_memory.content),
                    updated_at = CURRENT_TIMESTAMP;
            """, (project_id, layer, file_path, content_hash, content))
            conn.commit()

    def get_cognitive_memory(self, project_id: str, layer: str, project_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            row = conn.execute(
                "SELECT * FROM cognitive_memory WHERE project_id = ? AND layer = ?",
                (project_id, layer)
            ).fetchone()
            if not row:
                # Se não está registrado na tabela mas o arquivo existe no disco, auto-registra
                if project_path:
                    p_path = Path(project_path)
                    cand = p_path / ".dna-graph" / f"{layer}.md"
                    if cand.exists():
                        try:
                            txt = cand.read_text(encoding="utf-8", errors="ignore")
                            chash = hashlib.sha256(txt.encode("utf-8")).hexdigest()
                            self.save_cognitive_memory(project_id, layer, f".dna-graph/{layer}.md", chash, content=txt)
                            return {
                                "project_id": project_id,
                                "layer": layer,
                                "file_path": f".dna-graph/{layer}.md",
                                "content_hash": chash,
                                "content": txt
                            }
                        except Exception:
                            pass
                return None

            d = dict(row)
            # Se a coluna content estiver vazia mas tivermos o caminho em disco, carrega e atualiza
            if not d.get("content") and project_path:
                cand = project_path / d.get("file_path", f".dna-graph/{layer}.md")
                if cand.exists():
                    try:
                        txt = cand.read_text(encoding="utf-8", errors="ignore")
                        d["content"] = txt
                        conn.execute("UPDATE cognitive_memory SET content = ? WHERE project_id = ? AND layer = ?", (txt, project_id, layer))
                        conn.commit()
                    except Exception:
                        pass
            return d

    def get_all_cognitive_memories(self, project_id: str) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            rows = conn.execute(
                "SELECT * FROM cognitive_memory WHERE project_id = ? ORDER BY id ASC",
                (project_id,)
            ).fetchall()
            return [dict(r) for r in rows]

    def get_full_cognitive_context(self, project_id: str, project_path: Optional[Path] = None) -> Dict[str, Any]:
        """
        Retorna a síntese unificada das camadas cognitivas e territórios.
        Lê tanto do SQLite quanto dos arquivos em .dna-graph/ garantindo robustez universal.
        """
        proj_id = self.normalize_project_id(project_id or (project_path.name if project_path else "default"))

        layers: Dict[str, str] = {}
        for layer_name in ("overview", "domains", "architecture", "components"):
            mem = self.get_cognitive_memory(proj_id, layer_name, project_path=project_path)
            layers[layer_name] = (mem.get("content") or "").strip() if mem else ""

        regions_knowledge = self.get_all_regions_knowledge(proj_id)
        capabilities = self.get_project_capabilities(proj_id)
        multi_tenant = self.get_multi_tenant_pattern(proj_id)

        with self.get_connection() as conn:
            # Classes de negócio centrais (Services, Handlers, Providers, Managers, Engines, UseCases)
            services_rows = conn.execute("""
                SELECT s.name, s.symbol_type, f.relative_path
                FROM symbols s
                JOIN files f ON s.file_id = f.id
                WHERE f.project_id = ?
                  AND s.symbol_type IN ('class', 'interface', 'trait')
                  AND (
                      LOWER(f.relative_path) LIKE '%service%'
                      OR LOWER(f.relative_path) LIKE '%domain%'
                      OR LOWER(f.relative_path) LIKE '%provider%'
                      OR LOWER(f.relative_path) LIKE '%usecase%'
                      OR LOWER(f.relative_path) LIKE '%handler%'
                      OR LOWER(f.relative_path) LIKE '%manager%'
                      OR LOWER(f.relative_path) LIKE '%engine%'
                      OR LOWER(f.relative_path) LIKE '%client%'
                  )
                ORDER BY s.id ASC LIMIT 30;
            """, (proj_id,)).fetchall()
            core_services = [dict(r) for r in services_rows]

            # Bibliotecas e integrações externas principais
            ext_rows = conn.execute("""
                SELECT target_name, COUNT(*) as refs_count
                FROM relations
                WHERE project_id = ? AND is_external = 1
                GROUP BY target_name
                ORDER BY refs_count DESC LIMIT 20;
            """, (proj_id,)).fetchall()
            external_integrations = [dict(r) for r in ext_rows]

        return {
            "layers": layers,
            "regions_knowledge": regions_knowledge,
            "capabilities": capabilities,
            "multi_tenant": multi_tenant,
            "core_services": core_services,
            "external_integrations": external_integrations
        }

    def search_relevant_symbols(self, project_id: str, query: str, limit: int = 25) -> List[Dict[str, Any]]:
        """
        Busca deterministicamente símbolos e contratos relevantes no SQLite a partir de termos de uma pergunta.
        Totalmente genérico, agnóstico a linguagem, framework e domínio.
        """
        import re
        if not query or not query.strip():
            return []

        stopwords = {
            "como", "funciona", "qual", "quais", "esse", "essa", "este", "esta", "projeto",
            "para", "tem", "mais", "sobre", "onde", "quem", "porque", "por", "que", "pra",
            "com", "sem", "uma", "uns", "umas", "dos", "das", "pelo", "pela", "pelos", "pelas",
            "what", "how", "does", "this", "project", "work", "where", "which", "why", "who", "the",
            "and", "with", "from", "into", "that", "have", "has", "can", "about", "uau", "algo"
        }
        tokens = [
            t.lower() for t in re.findall(r"[a-zA-Z0-9_\u00C0-\u00FF]{2,}", query)
            if t.lower() not in stopwords
        ]
        if not tokens:
            return []

        proj_id = self.normalize_project_id(project_id)
        with self.get_connection() as conn:
            conditions = []
            params: List[Any] = [proj_id]
            for tok in tokens[:6]:
                conditions.append("(LOWER(s.name) LIKE ? OR LOWER(f.relative_path) LIKE ? OR LOWER(COALESCE(s.signature, '')) LIKE ?)")
                p = f"%{tok}%"
                params.extend([p, p, p])

            sql = f"""
                SELECT s.name, s.symbol_type, s.signature, s.line_start, s.line_end, f.relative_path, f.language
                FROM symbols s
                JOIN files f ON s.file_id = f.id
                WHERE f.project_id = ? AND ({" OR ".join(conditions)})
                ORDER BY 
                    CASE 
                        WHEN s.symbol_type IN ('class', 'interface', 'trait') THEN 1
                        WHEN s.symbol_type IN ('function', 'route') THEN 2
                        WHEN s.symbol_type = 'table' THEN 3
                        ELSE 4
                    END ASC,
                    s.id ASC
                LIMIT {limit};
            """
            rows = conn.execute(sql, tuple(params)).fetchall()
            return [dict(r) for r in rows]

    def get_index_summary(self, project_id: Optional[str] = None) -> Dict[str, Any]:
        with self.get_connection() as conn:
            if project_id:
                total_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE project_id = ?", (project_id,)).fetchone()["count"]
                code_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE project_id = ? AND file_type = 'code'", (project_id,)).fetchone()["count"]
                doc_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE project_id = ? AND file_type = 'doc'", (project_id,)).fetchone()["count"]
                config_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE project_id = ? AND file_type = 'config'", (project_id,)).fetchone()["count"]
                total_symbols = conn.execute("""
                    SELECT COUNT(*) as count FROM symbols s
                    JOIN files f ON s.file_id = f.id
                    WHERE f.project_id = ?
                """, (project_id,)).fetchone()["count"]
                total_relations = conn.execute("""
                    SELECT COUNT(*) as count FROM relations r
                    JOIN files f ON r.source_file_id = f.id
                    WHERE f.project_id = ?
                """, (project_id,)).fetchone()["count"]
            else:
                total_files = conn.execute("SELECT COUNT(*) as count FROM files").fetchone()["count"]
                code_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE file_type = 'code'").fetchone()["count"]
                doc_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE file_type = 'doc'").fetchone()["count"]
                config_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE file_type = 'config'").fetchone()["count"]
                total_symbols = conn.execute("SELECT COUNT(*) as count FROM symbols").fetchone()["count"]
                total_relations = conn.execute("SELECT COUNT(*) as count FROM relations").fetchone()["count"]

            return {
                "project_id": project_id,
                "total_files": total_files,
                "code_files": code_files,
                "doc_files": doc_files,
                "config_files": config_files,
                "total_symbols": total_symbols,
                "total_relations": total_relations
            }

    def get_summary_stats(self, project_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Retorna contadores consolidados de arquivos e tipos de símbolos (classes, funções, rotas, tabelas, componentes).
        """
        base = self.get_index_summary(project_id)
        norm_proj = self.normalize_project_id(project_id) if project_id else None
        with self.get_connection() as conn:
            if norm_proj:
                sym_rows = conn.execute("""
                    SELECT s.symbol_type, COUNT(*) as cnt
                    FROM symbols s
                    JOIN files f ON s.file_id = f.id
                    WHERE f.project_id = ?
                    GROUP BY s.symbol_type
                """, (norm_proj,)).fetchall()
            else:
                sym_rows = conn.execute("""
                    SELECT symbol_type, COUNT(*) as cnt
                    FROM symbols
                    GROUP BY symbol_type
                """).fetchall()

            type_counts = {r["symbol_type"]: r["cnt"] for r in sym_rows}
            return {
                **base,
                "total_classes": type_counts.get("class", 0),
                "total_functions": type_counts.get("function", 0),
                "total_routes": type_counts.get("route", 0),
                "total_tables": type_counts.get("table", 0),
                "total_components": type_counts.get("component", 0),
            }

    def get_all_symbols(self, project_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            if project_id:
                rows = conn.execute("""
                    SELECT s.*, f.relative_path, f.project_id
                    FROM symbols s 
                    JOIN files f ON s.file_id = f.id
                    WHERE f.project_id = ?
                """, (project_id,)).fetchall()
            else:
                rows = conn.execute("""
                    SELECT s.*, f.relative_path, f.project_id
                    FROM symbols s 
                    JOIN files f ON s.file_id = f.id
                """).fetchall()
            return [dict(r) for r in rows]

    def get_all_files(self, project_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            if project_id:
                rows = conn.execute("SELECT * FROM files WHERE project_id = ? ORDER BY relative_path", (project_id,)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM files ORDER BY relative_path").fetchall()
            return [dict(r) for r in rows]

    def get_files_by_type(self, file_type: str, project_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            if project_id:
                rows = conn.execute(
                    "SELECT * FROM files WHERE file_type = ? AND project_id = ? ORDER BY relative_path",
                    (file_type, project_id)
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM files WHERE file_type = ? ORDER BY relative_path",
                    (file_type,)
                ).fetchall()
            return [dict(r) for r in rows]

    def get_file_symbols(self, file_id: int) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            rows = conn.execute("SELECT * FROM symbols WHERE file_id = ? ORDER BY line_start", (file_id,)).fetchall()
            return [dict(r) for r in rows]

    def get_file_by_path(self, project_id: str, relative_path: str) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            row = conn.execute(
                "SELECT * FROM files WHERE project_id = ? AND relative_path = ?",
                (project_id, relative_path)
            ).fetchone()
            return dict(row) if row else None

    def find_symbol_by_query(
        self,
        query: str,
        project_id: Optional[str] = None,
        symbol_type: Optional[str] = None
    ) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            type_filter = "AND s.symbol_type = ?" if symbol_type else ""
            type_params = [symbol_type] if symbol_type else []

            if project_id:
                sql = f"""
                    SELECT s.*, f.relative_path, f.language, f.file_type, f.size_bytes, f.project_id
                    FROM symbols s
                    JOIN files f ON s.file_id = f.id
                    WHERE f.project_id = ? {type_filter} AND (s.name LIKE ? OR s.signature LIKE ?)
                    ORDER BY CASE WHEN s.name = ? THEN 0 WHEN s.name LIKE ? THEN 1 ELSE 2 END, s.id
                    LIMIT 1
                """
                params = [project_id] + type_params + [f"%{query}%", f"%{query}%", query, f"{query}%"]
                row = conn.execute(sql, params).fetchone()
            else:
                sql = f"""
                    SELECT s.*, f.relative_path, f.language, f.file_type, f.size_bytes, f.project_id
                    FROM symbols s
                    JOIN files f ON s.file_id = f.id
                    WHERE (s.name LIKE ? OR s.signature LIKE ?) {type_filter}
                    ORDER BY CASE WHEN s.name = ? THEN 0 WHEN s.name LIKE ? THEN 1 ELSE 2 END, s.id
                    LIMIT 1
                """
                params = [f"%{query}%", f"%{query}%"] + type_params + [query, f"{query}%"]
                row = conn.execute(sql, params).fetchone()
            return dict(row) if row else None

    def _get_structural_file_pairs_conn(self, conn: sqlite3.Connection, project_id: str) -> set:
        """
        Retorna o conjunto de pares (file_a, file_b) em ambas as direções que possuem
        relação estrutural observada/confirmada/inferida no AST ou na Mente Cognitiva,
        excluindo relações puramente temporais ou invalidadas.
        """
        pairs = set()

        # 1. Relações estruturais na tabela relations (com target_file_id resolvido)
        rel_rows = conn.execute("""
            SELECT f1.relative_path as src_path, f2.relative_path as tgt_path
            FROM relations r
            JOIN files f1 ON r.source_file_id = f1.id
            JOIN files f2 ON r.target_file_id = f2.id
            WHERE f1.project_id = ? AND f2.project_id = ?
              AND r.is_external = 0
              AND COALESCE(r.confidence, 'confirmed') != 'unresolved'
              AND r.relation_type NOT IN ('comitado_junto', 'co_commit', 'temporal_coupling')
        """, (project_id, project_id)).fetchall()

        for r in rel_rows:
            sa = (r["src_path"] or "").replace("\\", "/")
            sb = (r["tgt_path"] or "").replace("\\", "/")
            if sa and sb and sa != sb:
                pairs.add((sa, sb))
                pairs.add((sb, sa))

        # 2. Caso existam relações cujo target_name seja diretamente o relative_path de um arquivo do projeto
        unresolved_target_rows = conn.execute("""
            SELECT f1.relative_path as src_path, r.target_name
            FROM relations r
            JOIN files f1 ON r.source_file_id = f1.id
            WHERE f1.project_id = ? AND r.target_file_id IS NULL
              AND r.is_external = 0
              AND COALESCE(r.confidence, 'confirmed') != 'unresolved'
              AND r.relation_type NOT IN ('comitado_junto', 'co_commit', 'temporal_coupling')
        """, (project_id,)).fetchall()

        if unresolved_target_rows:
            proj_files = {
                row["relative_path"].replace("\\", "/")
                for row in conn.execute("SELECT relative_path FROM files WHERE project_id = ?", (project_id,)).fetchall()
            }
            for r in unresolved_target_rows:
                sa = (r["src_path"] or "").replace("\\", "/")
                t_cand = (r["target_name"] or "").replace("\\", "/").removeprefix("file:")
                if t_cand in proj_files and sa != t_cand:
                    pairs.add((sa, t_cand))
                    pairs.add((t_cand, sa))

        # 3. Relações cognitivas válidas (observed, inferred, corroborated)
        try:
            cog_rows = conn.execute("""
                SELECT source_id, target_id, relation_type, epistemic_state
                FROM cognitive_relations
                WHERE project_id = ?
                  AND epistemic_state IN ('observed', 'inferred', 'corroborated')
                  AND relation_type NOT IN ('comitado_junto', 'co_commit', 'temporal_coupling')
            """, (project_id,)).fetchall()
            for cr in cog_rows:
                sa = (cr["source_id"] or "").removeprefix("file:").replace("\\", "/")
                sb = (cr["target_id"] or "").removeprefix("file:").replace("\\", "/")
                if sa and sb and sa != sb:
                    pairs.add((sa, sb))
                    pairs.add((sb, sa))
        except Exception:
            pass

        return pairs

    def get_structural_file_pairs(self, project_id: str) -> set:
        """Retorna todos os pares (path_a, path_b) com aresta estrutural em qualquer direção."""
        with self.get_connection() as conn:
            return self._get_structural_file_pairs_conn(conn, project_id)

    def save_git_analysis(
        self,
        project_id: str,
        commits: List[Dict[str, Any]],
        file_churns: List[Dict[str, Any]],
        co_commits: List[Dict[str, Any]],
        commit_files: Optional[List[Dict[str, Any]]] = None
    ):
        with self.get_connection() as conn:
            structural_pairs = self._get_structural_file_pairs_conn(conn, project_id)
            commit_fix_map: Dict[str, int] = {}

            # 1. Upsert Commits
            for c in commits:
                is_fix_val = 1 if c.get("is_fix") else 0
                commit_fix_map[c["commit_hash"]] = is_fix_val
                conn.execute("""
                    INSERT INTO git_commits (
                        project_id, commit_hash, author_name, author_email,
                        committed_at, message, files_changed_count, is_fix
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    ON CONFLICT(project_id, commit_hash) DO UPDATE SET
                        author_name = excluded.author_name,
                        author_email = excluded.author_email,
                        committed_at = excluded.committed_at,
                        message = excluded.message,
                        files_changed_count = excluded.files_changed_count,
                        is_fix = excluded.is_fix;
                """, (
                    project_id,
                    c["commit_hash"],
                    c["author_name"],
                    c.get("author_email", ""),
                    c["committed_at"],
                    c["message"],
                    c.get("files_changed_count", 0),
                    is_fix_val
                ))

            # 2. Upsert File Churn
            churn_count_by_file: Dict[str, int] = {}
            for fc in file_churns:
                rel_p = fc["relative_path"].replace("\\", "/")
                c_count = fc.get("commit_count", 0)
                churn_count_by_file[rel_p] = c_count
                r_score = fc.get("risk_score", 0.0)
                g_risk_100 = fc.get("git_risk_100")
                if g_risk_100 is None and r_score is not None:
                    g_risk_100 = round(float(r_score) * 100.0, 1)

                conn.execute("""
                    INSERT INTO git_file_churn (
                        project_id, relative_path, commit_count, lines_added, lines_deleted,
                        last_commit_hash, last_committed_at, first_commit_at, last_author,
                        fix_commits_count, fix_ratio, recency, trend,
                        risk_score, git_risk_100, risk_level, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                    ON CONFLICT(project_id, relative_path) DO UPDATE SET
                        commit_count = excluded.commit_count,
                        lines_added = excluded.lines_added,
                        lines_deleted = excluded.lines_deleted,
                        last_commit_hash = excluded.last_commit_hash,
                        last_committed_at = excluded.last_committed_at,
                        first_commit_at = COALESCE(excluded.first_commit_at, git_file_churn.first_commit_at),
                        last_author = excluded.last_author,
                        fix_commits_count = excluded.fix_commits_count,
                        fix_ratio = excluded.fix_ratio,
                        recency = excluded.recency,
                        trend = excluded.trend,
                        risk_score = excluded.risk_score,
                        git_risk_100 = excluded.git_risk_100,
                        risk_level = excluded.risk_level,
                        updated_at = CURRENT_TIMESTAMP;
                """, (
                    project_id,
                    rel_p,
                    c_count,
                    fc.get("lines_added", 0),
                    fc.get("lines_deleted", 0),
                    fc.get("last_commit_hash", ""),
                    fc.get("last_committed_at"),
                    fc.get("first_commit_at"),
                    fc.get("last_author", ""),
                    fc.get("fix_commits_count", 0),
                    fc.get("fix_ratio"),
                    fc.get("recency"),
                    fc.get("trend"),
                    r_score,
                    g_risk_100,
                    fc.get("risk_level", "low")
                ))

            # 3. Upsert Co-commits (Temporal Coupling + Structural Edge Crossing)
            for cc in co_commits:
                fa = cc["file_a"].replace("\\", "/")
                fb = cc["file_b"].replace("\\", "/")
                co_cnt = cc.get("co_commit_count", cc.get("co_count", 1))
                strength = cc.get("strength")
                if strength is None:
                    ca = churn_count_by_file.get(fa, 0)
                    cb = churn_count_by_file.get(fb, 0)
                    if ca > 0 and cb > 0:
                        denom = max(min(ca, cb), co_cnt, 1)
                        strength = round(min(max(co_cnt / denom, 0.0), 1.0), 4)

                if "has_structural_edge" in cc and cc["has_structural_edge"] is not None:
                    has_struct = 1 if cc["has_structural_edge"] else 0
                else:
                    has_struct = 1 if (fa, fb) in structural_pairs else 0

                conn.execute("""
                    INSERT INTO git_co_commits (
                        project_id, file_a, file_b, co_commit_count, strength, has_structural_edge
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(project_id, file_a, file_b) DO UPDATE SET
                        co_commit_count = excluded.co_commit_count,
                        strength = COALESCE(excluded.strength, git_co_commits.strength),
                        has_structural_edge = excluded.has_structural_edge;
                """, (
                    project_id,
                    fa,
                    fb,
                    co_cnt,
                    strength,
                    has_struct
                ))

            # 4. Upsert Commit Files Junction Table
            if commit_files:
                for cf in commit_files:
                    c_hash = cf["commit_hash"]
                    cf_is_fix = 1 if cf.get("is_fix", commit_fix_map.get(c_hash, 0)) else 0
                    conn.execute("""
                        INSERT INTO git_commit_files (
                            project_id, commit_hash, relative_path, lines_added, lines_deleted, is_fix
                        )
                        VALUES (?, ?, ?, ?, ?, ?)
                        ON CONFLICT(project_id, commit_hash, relative_path) DO UPDATE SET
                            lines_added = excluded.lines_added,
                            lines_deleted = excluded.lines_deleted,
                            is_fix = excluded.is_fix;
                    """, (
                        project_id,
                        c_hash,
                        cf["relative_path"].replace("\\", "/"),
                        cf.get("lines_added", 0),
                        cf.get("lines_deleted", 0),
                        cf_is_fix
                    ))

            conn.commit()

    def get_commits_for_files(
        self,
        project_id: str,
        file_paths: List[str],
        limit_per_file: int = 3,
        max_total_commits: int = 15
    ) -> Dict[str, Any]:
        """
        Retorna subgrafo histórico conectando commits aos arquivos fornecidos em file_paths.
        Um commit que modificou múltiplos arquivos conecta-se a todos eles sem ser duplicado.
        """
        if not file_paths:
            return {"commits": [], "edges": []}

        with self.get_connection() as conn:
            cursor = conn.cursor()
            placeholders = ",".join("?" for _ in file_paths)
            query = f"""
                SELECT cf.commit_hash, cf.relative_path, cf.lines_added, cf.lines_deleted,
                       COALESCE(cf.is_fix, c.is_fix, 0) as is_fix,
                       c.author_name, c.author_email, c.committed_at, c.message, c.files_changed_count
                FROM git_commit_files cf
                JOIN git_commits c ON cf.project_id = c.project_id AND cf.commit_hash = c.commit_hash
                WHERE cf.project_id = ? AND cf.relative_path IN ({placeholders})
                ORDER BY c.committed_at DESC
            """
            params = [project_id] + file_paths
            rows = cursor.execute(query, params).fetchall()

            from app.services.git_analyzer_service import git_analyzer_service
            commit_map: Dict[str, Dict[str, Any]] = {}
            edges: List[Dict[str, Any]] = []
            commits_per_file = defaultdict(int)

            for r in rows:
                c_hash = r["commit_hash"]
                rel_path = r["relative_path"]

                # Limite configurável de commits por arquivo individual
                if commits_per_file[rel_path] >= limit_per_file:
                    continue

                if c_hash not in commit_map and len(commit_map) >= max_total_commits:
                    continue

                commits_per_file[rel_path] += 1
                is_fix_flag = bool(r["is_fix"]) or git_analyzer_service.is_fix_commit(r["message"] or "")

                if c_hash not in commit_map:
                    commit_map[c_hash] = {
                        "id": f"commit:{c_hash}",
                        "commit_hash": c_hash,
                        "short_hash": c_hash[:8],
                        "name": f"commit {c_hash[:8]}",
                        "label": c_hash[:8],
                        "type": "commit",
                        "is_fix": is_fix_flag,
                        "author_name": r["author_name"],
                        "author_email": r["author_email"],
                        "committed_at": r["committed_at"],
                        "message": r["message"],
                        "files_changed_count": r["files_changed_count"],
                        "total_lines_added": 0,
                        "total_lines_deleted": 0
                    }

                commit_map[c_hash]["total_lines_added"] += int(r["lines_added"] or 0)
                commit_map[c_hash]["total_lines_deleted"] += int(r["lines_deleted"] or 0)

                edges.append({
                    "id": f"rel:commit:{c_hash}->file:{rel_path}",
                    "source": f"commit:{c_hash}",
                    "target": f"file:{rel_path}",
                    "relative_path": rel_path,
                    "type": "modifica",
                    "is_fix": is_fix_flag,
                    "label": f"+{r['lines_added']}/-{r['lines_deleted']}",
                    "lines_added": r["lines_added"],
                    "lines_deleted": r["lines_deleted"]
                })

            return {
                "commits": list(commit_map.values()),
                "edges": edges
            }

    def get_files_for_commit(self, project_id: str, commit_hash: str) -> List[Dict[str, Any]]:
        """Retorna todos os arquivos modificados por um commit específico."""
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT relative_path, lines_added, lines_deleted
                FROM git_commit_files
                WHERE project_id = ? AND commit_hash = ?
                ORDER BY (lines_added + lines_deleted) DESC
            """, (project_id, commit_hash)).fetchall()
            return [dict(r) for r in rows]

    def get_file_commit_history(self, project_id: str, relative_path: str, limit: int = 15) -> List[Dict[str, Any]]:
        """Retorna a timeline de commits que alteraram diretamente este arquivo."""
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT c.commit_hash, c.author_name, c.author_email, c.committed_at, c.message,
                       COALESCE(cf.is_fix, c.is_fix, 0) as is_fix,
                       cf.lines_added, cf.lines_deleted
                FROM git_commit_files cf
                JOIN git_commits c ON cf.project_id = c.project_id AND cf.commit_hash = c.commit_hash
                WHERE cf.project_id = ? AND cf.relative_path = ?
                ORDER BY c.committed_at DESC
                LIMIT ?
            """, (project_id, relative_path, limit)).fetchall()
            res = []
            for r in rows:
                d = dict(r)
                d["is_fix"] = bool(d.get("is_fix"))
                res.append(d)
            return res

    def get_git_summary(self, project_id: str) -> Dict[str, Any]:
        with self.get_connection() as conn:
            total_commits = conn.execute(
                "SELECT COUNT(*) as count FROM git_commits WHERE project_id = ?",
                (project_id,)
            ).fetchone()["count"]

            total_authors = conn.execute(
                "SELECT COUNT(DISTINCT author_name) as count FROM git_commits WHERE project_id = ?",
                (project_id,)
            ).fetchone()["count"]

            last_commit = conn.execute("""
                SELECT commit_hash, author_name, committed_at, message, is_fix
                FROM git_commits
                WHERE project_id = ?
                ORDER BY committed_at DESC
                LIMIT 1
            """, (project_id,)).fetchone()

            top_authors = conn.execute("""
                SELECT author_name, COUNT(*) as commit_count
                FROM git_commits
                WHERE project_id = ?
                GROUP BY author_name
                ORDER BY commit_count DESC
                LIMIT 5
            """, (project_id,)).fetchall()

            top_hotspots = conn.execute("""
                SELECT relative_path, commit_count, lines_added, lines_deleted,
                       risk_score, git_risk_100, risk_level,
                       last_committed_at, first_commit_at,
                       fix_commits_count, fix_ratio, recency, trend
                FROM git_file_churn
                WHERE project_id = ?
                ORDER BY risk_score DESC, commit_count DESC
                LIMIT 10
            """, (project_id,)).fetchall()

            return {
                "project_id": project_id,
                "total_commits": total_commits,
                "total_authors": total_authors,
                "last_commit": dict(last_commit) if last_commit else None,
                "top_authors": [dict(r) for r in top_authors],
                "top_hotspots": [dict(r) for r in top_hotspots]
            }

    def get_all_hotspots(self, project_id: str, limit: int = 50) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT relative_path, commit_count, lines_added, lines_deleted,
                       risk_score, git_risk_100, risk_level, last_author,
                       last_commit_hash, last_committed_at, first_commit_at,
                       fix_commits_count, fix_ratio, recency, trend
                FROM git_file_churn
                WHERE project_id = ?
                ORDER BY risk_score DESC, commit_count DESC
                LIMIT ?
            """, (project_id, limit)).fetchall()
            return [dict(r) for r in rows]

    def get_file_churn(self, project_id: str, relative_path: str) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            row = conn.execute("""
                SELECT * FROM git_file_churn
                WHERE project_id = ? AND relative_path = ?
            """, (project_id, relative_path)).fetchone()
            return dict(row) if row else None

    def get_temporal_coupling(
        self,
        project_id: str,
        file_path: Optional[str] = None,
        limit: int = 20
    ) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            structural_pairs = self._get_structural_file_pairs_conn(conn, project_id)
            churn_rows = conn.execute(
                "SELECT relative_path, commit_count FROM git_file_churn WHERE project_id = ?",
                (project_id,)
            ).fetchall()
            commits_by_file = {r["relative_path"]: r["commit_count"] for r in churn_rows}

            if file_path:
                clean_fp = file_path.replace("\\", "/")
                rows = conn.execute("""
                    SELECT file_a, file_b, co_commit_count, strength, has_structural_edge
                    FROM git_co_commits
                    WHERE project_id = ? AND (file_a = ? OR file_b = ?)
                    ORDER BY co_commit_count DESC, COALESCE(strength, 0.0) DESC
                    LIMIT ?
                """, (project_id, clean_fp, clean_fp, limit)).fetchall()
            else:
                rows = conn.execute("""
                    SELECT file_a, file_b, co_commit_count, strength, has_structural_edge
                    FROM git_co_commits
                    WHERE project_id = ?
                    ORDER BY co_commit_count DESC, COALESCE(strength, 0.0) DESC
                    LIMIT ?
                """, (project_id, limit)).fetchall()

            results = []
            for r in rows:
                fa = r["file_a"]
                fb = r["file_b"]
                co_cnt = r["co_commit_count"]
                strength = r["strength"]
                if strength is None:
                    ca = commits_by_file.get(fa, 0)
                    cb = commits_by_file.get(fb, 0)
                    if ca > 0 and cb > 0:
                        denom = max(min(ca, cb), co_cnt, 1)
                        strength = round(min(max(co_cnt / denom, 0.0), 1.0), 4)

                has_struct = bool(r["has_structural_edge"]) or ((fa, fb) in structural_pairs)
                results.append({
                    "file_a": fa,
                    "file_b": fb,
                    "co_commit_count": co_cnt,
                    "co_count": co_cnt,
                    "strength": strength,
                    "has_structural_edge": has_struct
                })
            return results

    def get_project_commits(self, project_id: str, limit: int = 50) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT commit_hash, author_name, author_email, committed_at, message, files_changed_count, is_fix
                FROM git_commits
                WHERE project_id = ?
                ORDER BY committed_at DESC
                LIMIT ?
            """, (project_id, limit)).fetchall()
            res = []
            for r in rows:
                d = dict(r)
                d["is_fix"] = bool(d.get("is_fix"))
                res.append(d)
            return res

    def resolve_and_link_relations(self, project_id: str) -> Dict[str, int]:
        """
        Resolve deterministamente os relacionamentos sintáticos extraídos (target_name)
        associando-os aos arquivos e símbolos reais do projeto (target_file_id e target_symbol_id).
        Identifica bibliotecas de terceiros como is_external = 1 e confidence = 'external'.
        Sinaliza relações não resolvidas como confidence = 'unresolved' e is_external = 0.
        """
        external_prefixes = (
            "illuminate\\", "symfony\\", "carbon\\", "laravel\\", "livewire\\", "guzzlehttp\\",
            "spatie\\", "faker\\", "mockery\\", "monolog\\", "psr\\", "composer\\", "doctrine\\",
            "react", "react-dom", "axios", "lucide-react", "cytoscape", "dagre", "tailwind",
            "fastapi", "pydantic", "starlette", "uvicorn", "pytest", "typing", "pathlib", "os", "sys"
        )

        with self.get_connection() as conn:
            cursor = conn.cursor()

            # 1. Carrega todos os símbolos e arquivos do projeto para o índice de busca
            symbols_rows = cursor.execute("""
                SELECT s.id, s.name, s.symbol_type, f.id, f.relative_path
                FROM symbols s
                JOIN files f ON s.file_id = f.id
                WHERE f.project_id = ?
            """, (project_id,)).fetchall()

            files_rows = cursor.execute("""
                SELECT id, relative_path FROM files WHERE project_id = ?
            """, (project_id,)).fetchall()

            file_by_path = {r["relative_path"]: r["id"] for r in files_rows}
            class_map: Dict[str, Tuple[int, int]] = {}
            short_class_map: Dict[str, Tuple[int, int]] = {}
            table_map: Dict[str, Tuple[int, int]] = {}
            view_map: Dict[str, Tuple[int, Optional[int]]] = {}

            for s_id, s_name, s_type, f_id, rel_path in symbols_rows:
                if s_type == "class":
                    # PSR-4 mapping (Laravel): app/Models/User.php -> App\Models\User
                    if rel_path.startswith("app/"):
                        clean_rel = rel_path[4:]
                        if clean_rel.endswith(".php"):
                            clean_rel = clean_rel[:-4]
                        psr4 = "app\\" + clean_rel.replace("/", "\\").lower()
                        class_map[psr4] = (f_id, s_id)
                    short_class_map[s_name.lower()] = (f_id, s_id)
                elif s_type == "table":
                    table_map[s_name.lower()] = (f_id, s_id)
                elif s_type == "component":
                    # Blade views: resources/views/dashboard.blade.php -> dashboard
                    if rel_path.startswith("resources/views/"):
                        vname = rel_path[len("resources/views/"):]
                        if vname.endswith(".blade.php"):
                            vname = vname[:-len(".blade.php")].replace("/", ".")
                        view_map[vname.lower()] = (f_id, s_id)

            # Também indexa views diretamente pelos caminhos de arquivo caso não sejam componentes
            for rel_path, f_id in file_by_path.items():
                if rel_path.startswith("resources/views/") and rel_path.endswith(".blade.php"):
                    vname = rel_path[len("resources/views/"):-len(".blade.php")].replace("/", ".").lower()
                    if vname not in view_map:
                        view_map[vname] = (f_id, None)

            # 2. Carrega todas as relações do projeto
            relations_rows = cursor.execute("""
                SELECT r.id, r.relation_type, r.target_name, f.relative_path
                FROM relations r
                JOIN files f ON r.source_file_id = f.id
                WHERE f.project_id = ?
            """, (project_id,)).fetchall()

            updates: List[Tuple[Optional[int], Optional[int], str, int, str, int]] = []
            stats = {"resolved": 0, "external": 0, "unresolved": 0}

            for r_id, rel_type, raw_target, src_path in relations_rows:
                target_str = (raw_target or "").strip()
                target_lower = target_str.lower()
                clean_target = target_lower.lstrip("\\")

                matched: Optional[Tuple[int, Optional[int]]] = None
                is_ext = 0
                confidence = "unresolved"

                # Checagem de bibliotecas externas explícitas
                if clean_target.startswith(external_prefixes) or "vendor/" in clean_target:
                    is_ext = 1
                    confidence = "external"
                    stats["external"] += 1
                elif rel_type in ("import", "inherits"):
                    if clean_target in class_map:
                        matched = class_map[clean_target]
                    elif clean_target in short_class_map:
                        matched = short_class_map[clean_target]
                elif rel_type == "handles":
                    ctrl_name = target_lower.split("@")[0] if "@" in target_lower else target_lower
                    ctrl_name = ctrl_name.lstrip("\\")
                    if ctrl_name in short_class_map:
                        matched = short_class_map[ctrl_name]
                    elif f"app\\http\\controllers\\{ctrl_name}" in class_map:
                        matched = class_map[f"app\\http\\controllers\\{ctrl_name}"]
                elif rel_type == "renders":
                    vname = target_lower.strip("'\"")
                    if vname in view_map:
                        matched = view_map[vname]
                elif rel_type in ("relates_to", "references"):
                    if clean_target in short_class_map:
                        matched = short_class_map[clean_target]
                    elif clean_target in table_map:
                        matched = table_map[clean_target]

                if matched:
                    tgt_fid, tgt_sid = matched
                    is_ext = 0
                    confidence = "resolved"
                    stats["resolved"] += 1
                    updates.append((tgt_fid, tgt_sid, confidence, is_ext, project_id, r_id))
                elif is_ext == 1:
                    updates.append((None, None, confidence, is_ext, project_id, r_id))
                else:
                    stats["unresolved"] += 1
                    updates.append((None, None, "unresolved", 0, project_id, r_id))

            # Executa atualização em lote
            cursor.executemany("""
                UPDATE relations
                SET target_file_id = ?,
                    target_symbol_id = ?,
                    confidence = ?,
                    is_external = ?,
                    project_id = ?
                WHERE id = ?;
            """, updates)
            conn.commit()

            return stats

    def save_spatial_positions(
        self,
        project_id: str,
        scope_id: str,
        positions: Dict[str, Dict[str, float]]
    ) -> int:
        """
        Salva ou atualiza coordenadas espaciais 3D (x, y, z) cacheadas para os nós de um determinado escopo,
        garantindo estabilidade de layout e memória espacial duradoura.
        """
        if not positions:
            return 0

        rows = []
        for node_id, coords in positions.items():
            x = float(coords.get("x", 0.0))
            y = float(coords.get("y", 0.0))
            z = float(coords.get("z", 0.0))
            rows.append((project_id, scope_id, node_id, x, y, z))

        with self.get_connection() as conn:
            conn.executemany("""
                INSERT INTO spatial_positions (project_id, scope_id, node_id, x, y, z, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(project_id, scope_id, node_id) DO UPDATE SET
                    x = excluded.x,
                    y = excluded.y,
                    z = excluded.z,
                    updated_at = CURRENT_TIMESTAMP;
            """, rows)
            conn.commit()
            return len(rows)

    def get_spatial_positions(
        self,
        project_id: str,
        scope_id: str
    ) -> Dict[str, Dict[str, float]]:
        """
        Recupera as posições espaciais 3D previamente cacheadas para os nós de um escopo.
        """
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT node_id, x, y, z
                FROM spatial_positions
                WHERE project_id = ? AND scope_id = ?
            """, (project_id, scope_id)).fetchall()

            return {
                r["node_id"]: {"x": r["x"], "y": r["y"], "z": r["z"]}
                for r in rows
            }

    # =========================================================================
    # Motor Tensorial de Busca & Fluxo Profundo de Dados (Fase 4)
    # =========================================================================

    def resolve_and_link_tensor_flows(self, project_id: str) -> Dict[str, int]:
        """
        Vincula chamadas e fluxos do tensor (target_name) aos símbolos e arquivos de destino reais.
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()

            # Mapeia símbolos do projeto
            symbols_rows = cursor.execute("""
                SELECT s.id, s.name, s.symbol_type, f.id as file_id
                FROM symbols s
                JOIN files f ON s.file_id = f.id
                WHERE f.project_id = ?
            """, (project_id,)).fetchall()

            symbol_map: Dict[str, Tuple[int, int]] = {}
            for r in symbols_rows:
                symbol_map[r["name"].lower()] = (r["file_id"], r["id"])

            unresolved_flows = cursor.execute("""
                SELECT id, target_name
                FROM data_flow_tensor
                WHERE project_id = ? AND target_name IS NOT NULL AND target_symbol_id IS NULL
            """, (project_id,)).fetchall()

            resolved_count = 0
            for flow in unresolved_flows:
                t_name = (flow["target_name"] or "").strip().lower()
                target_sym = symbol_map.get(t_name)
                if not target_sym and "." in t_name:
                    method_part = t_name.split(".")[-1]
                    target_sym = symbol_map.get(method_part)
                if not target_sym and "::" in t_name:
                    method_part = t_name.split("::")[-1]
                    target_sym = symbol_map.get(method_part)

                if target_sym:
                    target_file_id, target_symbol_id = target_sym
                    cursor.execute("""
                        UPDATE data_flow_tensor
                        SET target_file_id = ?, target_symbol_id = ?
                        WHERE id = ?;
                    """, (target_file_id, target_symbol_id, flow["id"]))
                    resolved_count += 1

            conn.commit()
            return {"tensor_flows_resolved": resolved_count, "tensor_flows_total": len(unresolved_flows)}

    def get_tensor_entities(
        self,
        project_id: str,
        kind: Optional[str] = None,
        query: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Retorna as entidades de dados (variáveis, DTOs, modelos, parâmetros) indexadas no tensor.
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            sql = """
                SELECT 
                    e.id, e.project_id, e.name, e.entity_kind, e.data_type,
                    e.origin_file_id, e.origin_symbol_id, e.created_at,
                    f.relative_path as origin_file_path,
                    s.name as origin_symbol_name, s.symbol_type as origin_symbol_type,
                    COUNT(t.id) as flow_events_count
                FROM data_entities e
                LEFT JOIN files f ON e.origin_file_id = f.id
                LEFT JOIN symbols s ON e.origin_symbol_id = s.id
                LEFT JOIN data_flow_tensor t ON e.id = t.entity_id
                WHERE e.project_id = ?
            """
            params: List[Any] = [project_id]

            if kind:
                sql += " AND e.entity_kind = ?"
                params.append(kind)

            if query:
                sql += " AND (e.name LIKE ? OR e.data_type LIKE ?)"
                params.extend([f"%{query}%", f"%{query}%"])

            sql += " GROUP BY e.id ORDER BY flow_events_count DESC, e.name ASC"
            rows = cursor.execute(sql, params).fetchall()

            return [
                {
                    "id": r["id"],
                    "name": r["name"],
                    "entity_kind": r["entity_kind"],
                    "data_type": r["data_type"],
                    "origin_file_id": r["origin_file_id"],
                    "origin_file_path": r["origin_file_path"],
                    "origin_symbol_id": r["origin_symbol_id"],
                    "origin_symbol_name": r["origin_symbol_name"],
                    "origin_symbol_type": r["origin_symbol_type"],
                    "flow_events_count": r["flow_events_count"],
                    "created_at": r["created_at"]
                }
                for r in rows
            ]

    def get_tensor_flow(
        self,
        project_id: str,
        entity_name: Optional[str] = None,
        entity_id: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        """
        Recupera a linha do tempo / fluxo de dados completo de uma entidade através do tensor.
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            sql = """
                SELECT 
                    t.id, t.action, t.depth_level, t.sequence_order,
                    t.source_line, t.target_param_index, t.target_name,
                    e.id as entity_id, e.name as entity_name, e.entity_kind, e.data_type,
                    sf.id as source_file_id, sf.relative_path as source_file_path,
                    ss.id as source_symbol_id, ss.name as source_symbol_name, ss.symbol_type as source_symbol_type,
                    tf.id as target_file_id, tf.relative_path as target_file_path,
                    ts.id as target_symbol_id, ts.name as target_symbol_name, ts.symbol_type as target_symbol_type
                FROM data_flow_tensor t
                JOIN data_entities e ON t.entity_id = e.id
                JOIN files sf ON t.source_file_id = sf.id
                LEFT JOIN symbols ss ON t.source_symbol_id = ss.id
                LEFT JOIN files tf ON t.target_file_id = tf.id
                LEFT JOIN symbols ts ON t.target_symbol_id = ts.id
                WHERE t.project_id = ?
            """
            params: List[Any] = [project_id]

            if entity_id:
                sql += " AND e.id = ?"
                params.append(entity_id)
            elif entity_name:
                sql += " AND e.name = ?"
                params.append(entity_name)

            sql += " ORDER BY t.sequence_order ASC, t.id ASC"
            rows = cursor.execute(sql, params).fetchall()

            return [
                {
                    "flow_id": r["id"],
                    "step": idx + 1,
                    "action": r["action"],
                    "depth_level": r["depth_level"],
                    "entity": {
                        "id": r["entity_id"],
                        "name": r["entity_name"],
                        "kind": r["entity_kind"],
                        "type": r["data_type"]
                    },
                    "source": {
                        "file_id": r["source_file_id"],
                        "file_path": r["source_file_path"],
                        "symbol_id": r["source_symbol_id"],
                        "symbol_name": r["source_symbol_name"],
                        "symbol_type": r["source_symbol_type"],
                        "line": r["source_line"]
                    },
                    "target": {
                        "file_id": r["target_file_id"],
                        "file_path": r["target_file_path"],
                        "symbol_id": r["target_symbol_id"],
                        "symbol_name": r["target_symbol_name"],
                        "symbol_type": r["target_symbol_type"],
                        "param_index": r["target_param_index"],
                        "name": r["target_name"]
                    }
                }
                for idx, r in enumerate(rows)
            ]

    def get_tensor_provenance(
        self,
        project_id: str,
        target_symbol_id: int,
        param_name: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Rastreio reverso (proveniência): encontra onde os dados recebidos por um símbolo nasceram e foram manipulados.
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            incoming = cursor.execute("""
                SELECT entity_id
                FROM data_flow_tensor
                WHERE project_id = ? AND target_symbol_id = ?
            """, (project_id, target_symbol_id)).fetchall()

            entity_ids = list({r["entity_id"] for r in incoming})
            if not entity_ids:
                return []

            placeholders = ",".join("?" for _ in entity_ids)
            sql = f"""
                SELECT 
                    t.id, t.action, t.depth_level, t.sequence_order, t.source_line,
                    e.id as entity_id, e.name as entity_name, e.entity_kind, e.data_type,
                    sf.relative_path as source_file_path, ss.name as source_symbol_name,
                    tf.relative_path as target_file_path, ts.name as target_symbol_name
                FROM data_flow_tensor t
                JOIN data_entities e ON t.entity_id = e.id
                JOIN files sf ON t.source_file_id = sf.id
                LEFT JOIN symbols ss ON t.source_symbol_id = ss.id
                LEFT JOIN files tf ON t.target_file_id = tf.id
                LEFT JOIN symbols ts ON t.target_symbol_id = ts.id
                WHERE t.project_id = ? AND t.entity_id IN ({placeholders})
                ORDER BY t.entity_id, t.sequence_order ASC, t.id ASC
            """
            rows = cursor.execute(sql, [project_id] + entity_ids).fetchall()
            return [
                {
                    "flow_id": r["id"],
                    "entity_id": r["entity_id"],
                    "entity_name": r["entity_name"],
                    "data_type": r["data_type"],
                    "action": r["action"],
                    "source_file": r["source_file_path"],
                    "source_symbol": r["source_symbol_name"],
                    "source_line": r["source_line"],
                    "target_file": r["target_file_path"],
                    "target_symbol": r["target_symbol_name"]
                }
                for r in rows
            ]

    def slice_tensor(
        self,
        project_id: str,
        action: Optional[str] = None,
        depth_level: Optional[int] = None,
        entity_name: Optional[str] = None,
        file_id: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        """
        Fatiamento multidimensional do tensor de fluxo de dados.
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            sql = """
                SELECT 
                    t.id, t.action, t.depth_level, t.sequence_order, t.source_line,
                    e.id as entity_id, e.name as entity_name, e.entity_kind, e.data_type,
                    sf.id as source_file_id, sf.relative_path as source_file_path,
                    ss.name as source_symbol_name,
                    tf.id as target_file_id, tf.relative_path as target_file_path,
                    ts.name as target_symbol_name, t.target_name
                FROM data_flow_tensor t
                JOIN data_entities e ON t.entity_id = e.id
                JOIN files sf ON t.source_file_id = sf.id
                LEFT JOIN symbols ss ON t.source_symbol_id = ss.id
                LEFT JOIN files tf ON t.target_file_id = tf.id
                LEFT JOIN symbols ts ON t.target_symbol_id = ts.id
                WHERE t.project_id = ?
            """
            params: List[Any] = [project_id]

            if action:
                sql += " AND t.action = ?"
                params.append(action)
            if depth_level is not None:
                sql += " AND t.depth_level = ?"
                params.append(depth_level)
            if entity_name:
                sql += " AND e.name = ?"
                params.append(entity_name)
            if file_id:
                sql += " AND (t.source_file_id = ? OR t.target_file_id = ?)"
                params.extend([file_id, file_id])

            sql += " ORDER BY t.sequence_order ASC, t.id ASC LIMIT 200"
            rows = cursor.execute(sql, params).fetchall()

            return [
                {
                    "id": r["id"],
                    "action": r["action"],
                    "depth_level": r["depth_level"],
                    "entity_name": r["entity_name"],
                    "data_type": r["data_type"],
                    "source_file": r["source_file_path"],
                    "source_symbol": r["source_symbol_name"],
                    "source_line": r["source_line"],
                    "target_file": r["target_file_path"],
                    "target_symbol": r["target_symbol_name"] or r["target_name"]
                }
                for r in rows
            ]

    # ==========================================
    # Métodos do Ciclo Cognitivo Iterativo (Fase 5)
    # ==========================================

    def create_cognitive_cycle(
        self,
        project_id: str,
        region_id: str,
        region_name: str,
        objective: str,
        max_rounds: int = 3,
        budget_tokens: int = 16000,
        cycle_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Cria um novo ciclo de aprendizado cognitivo para uma região."""
        cid = cycle_id or f"cycle_{uuid.uuid4().hex[:12]}"
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_cycles (
                    id, project_id, region_id, region_name, objective,
                    status, current_round, max_rounds, budget_tokens, tokens_used,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, 'in_progress', 0, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
            """, (cid, project_id, region_id, region_name, objective, max_rounds, budget_tokens))
            conn.commit()
        return self.get_cognitive_cycle(cid) or {}

    def update_cognitive_cycle(self, cycle_id: str, updates: Dict[str, Any]):
        """Atualiza campos do ciclo cognitivo (status, current_round, tokens_used, etc.)."""
        allowed = ["status", "current_round", "tokens_used", "objective"]
        set_clauses = []
        params = []
        for k, v in updates.items():
            if k in allowed:
                set_clauses.append(f"{k} = ?")
                params.append(v)
        if not set_clauses:
            return
        set_clauses.append("updated_at = CURRENT_TIMESTAMP")
        params.append(cycle_id)

        with self.get_connection() as conn:
            conn.execute(f"UPDATE cognitive_cycles SET {', '.join(set_clauses)} WHERE id = ?;", params)
            conn.commit()

    def get_cognitive_cycle(self, cycle_id: str) -> Optional[Dict[str, Any]]:
        """Recupera metadados de um ciclo cognitivo pelo ID."""
        with self.get_connection() as conn:
            row = conn.execute("SELECT * FROM cognitive_cycles WHERE id = ?;", (cycle_id,)).fetchone()
            return dict(row) if row else None

    def get_active_or_latest_cycle(self, project_id: str, region_id: str) -> Optional[Dict[str, Any]]:
        """Busca o ciclo em andamento mais recente ou o último finalizado para a região."""
        with self.get_connection() as conn:
            row = conn.execute("""
                SELECT * FROM cognitive_cycles 
                WHERE project_id = ? AND region_id = ?
                ORDER BY CASE WHEN status = 'in_progress' THEN 0 ELSE 1 END, created_at DESC
                LIMIT 1;
            """, (project_id, region_id)).fetchone()
            return dict(row) if row else None

    def save_cognitive_round(
        self,
        cycle_id: str,
        round_number: int,
        objective: str,
        questions: List[str],
        evidences: List[Dict[str, Any]],
        understanding: Dict[str, Any],
        evaluation: Dict[str, Any],
        new_questions: List[str],
        decision: str,
        decision_reason: str,
        tokens_used: int = 0,
        duration_ms: int = 0,
        round_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Salva a trilha de auditoria completa de uma rodada cognitiva."""
        rid = round_id or f"rnd_{uuid.uuid4().hex[:12]}"
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_rounds (
                    id, cycle_id, round_number, objective,
                    questions_json, evidences_json, understanding_json,
                    evaluation_json, new_questions_json,
                    decision, decision_reason, tokens_used, duration_ms,
                    created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP);
            """, (
                rid, cycle_id, round_number, objective,
                json.dumps(questions, ensure_ascii=False),
                json.dumps(evidences, ensure_ascii=False),
                json.dumps(understanding, ensure_ascii=False),
                json.dumps(evaluation, ensure_ascii=False),
                json.dumps(new_questions, ensure_ascii=False),
                decision, decision_reason, tokens_used, duration_ms
            ))
            # Atualiza o ciclo
            conn.execute("""
                UPDATE cognitive_cycles 
                SET current_round = ?, tokens_used = tokens_used + ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?;
            """, (round_number, tokens_used, cycle_id))
            conn.commit()

        return {
            "id": rid,
            "cycle_id": cycle_id,
            "round_number": round_number,
            "objective": objective,
            "questions": questions,
            "evidences": evidences,
            "understanding": understanding,
            "evaluation": evaluation,
            "new_questions": new_questions,
            "decision": decision,
            "decision_reason": decision_reason,
            "tokens_used": tokens_used,
            "duration_ms": duration_ms
        }

    def get_cycle_rounds(self, cycle_id: str) -> List[Dict[str, Any]]:
        """Retorna todas as rodadas executadas de um ciclo em ordem cronológica."""
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT * FROM cognitive_rounds WHERE cycle_id = ? ORDER BY round_number ASC;
            """, (cycle_id,)).fetchall()
            result = []
            for r in rows:
                d = dict(r)
                d["questions"] = json.loads(d.get("questions_json") or "[]")
                d["evidences"] = json.loads(d.get("evidences_json") or "[]")
                d["understanding"] = json.loads(d.get("understanding_json") or "{}")
                d["evaluation"] = json.loads(d.get("evaluation_json") or "{}")
                d["new_questions"] = json.loads(d.get("new_questions_json") or "[]")
                result.append(d)
            return result

    def save_cognitive_question(
        self,
        cycle_id: str,
        project_id: str,
        region_id: str,
        question_text: str,
        source_round: int = 1,
        status: str = "pending",
        question_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """Registra uma pergunta de investigação com controle de ciclo de vida."""
        qid = question_id or f"q_{uuid.uuid4().hex[:12]}"
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_questions (
                    id, cycle_id, project_id, region_id, question_text,
                    status, source_round, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP);
            """, (qid, cycle_id, project_id, region_id, question_text, status, source_round))
            conn.commit()
        return {
            "id": qid,
            "cycle_id": cycle_id,
            "project_id": project_id,
            "region_id": region_id,
            "question_text": question_text,
            "status": status,
            "source_round": source_round
        }

    def update_cognitive_question(
        self,
        question_id: str,
        status: str,
        answered_round: Optional[int] = None,
        answer_summary: Optional[str] = None
    ):
        """Atualiza estado e resposta de uma pergunta de investigação."""
        with self.get_connection() as conn:
            conn.execute("""
                UPDATE cognitive_questions
                SET status = ?, answered_round = coalesce(?, answered_round), answer_summary = coalesce(?, answer_summary)
                WHERE id = ?;
            """, (status, answered_round, answer_summary, question_id))
            conn.commit()

    def get_cycle_questions(self, cycle_id: str) -> List[Dict[str, Any]]:
        """Recupera todas as perguntas de um ciclo com seus estados."""
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT * FROM cognitive_questions WHERE cycle_id = ? ORDER BY source_round ASC, id ASC;
            """, (cycle_id,)).fetchall()
            return [dict(r) for r in rows]

    def save_or_update_region_knowledge(
        self,
        project_id: str,
        region_id: str,
        region_name: str,
        summary: str,
        consolidated_markdown: str,
        facts: List[str],
        inferences: List[str],
        unknown: List[str],
        open_questions: List[str],
        last_cycle_id: Optional[str] = None,
        rounds_count: int = 1,
        maturity_level: str = "consolidated"
    ) -> Dict[str, Any]:
        """Consolida e atualiza a memória de conhecimento de uma região."""
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_regions_knowledge (
                    project_id, region_id, region_name, summary,
                    consolidated_markdown, facts_json, inferences_json,
                    unknown_json, open_questions_json, last_cycle_id,
                    rounds_count, maturity_level, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(project_id, region_id) DO UPDATE SET
                    region_name = excluded.region_name,
                    summary = excluded.summary,
                    consolidated_markdown = excluded.consolidated_markdown,
                    facts_json = excluded.facts_json,
                    inferences_json = excluded.inferences_json,
                    unknown_json = excluded.unknown_json,
                    open_questions_json = excluded.open_questions_json,
                    last_cycle_id = excluded.last_cycle_id,
                    rounds_count = rounds_count + excluded.rounds_count,
                    maturity_level = excluded.maturity_level,
                    updated_at = CURRENT_TIMESTAMP;
            """, (
                project_id, region_id, region_name, summary,
                consolidated_markdown,
                json.dumps(facts, ensure_ascii=False),
                json.dumps(inferences, ensure_ascii=False),
                json.dumps(unknown, ensure_ascii=False),
                json.dumps(open_questions, ensure_ascii=False),
                last_cycle_id, rounds_count, maturity_level
            ))
            conn.commit()

        return self.get_region_knowledge(project_id, region_id) or {}

    def get_region_knowledge(self, project_id: str, region_id: str) -> Optional[Dict[str, Any]]:
        """Recupera a memória viva consolidada de uma região."""
        with self.get_connection() as conn:
            row = conn.execute("""
                SELECT * FROM cognitive_regions_knowledge WHERE project_id = ? AND region_id = ?;
            """, (project_id, region_id)).fetchone()
            if not row:
                return None
            d = dict(row)
            d["facts"] = json.loads(d.get("facts_json") or "[]")
            d["inferences"] = json.loads(d.get("inferences_json") or "[]")
            d["unknown"] = json.loads(d.get("unknown_json") or "[]")
            d["open_questions"] = json.loads(d.get("open_questions_json") or "[]")
            return d

    def get_all_regions_knowledge(self, project_id: str) -> List[Dict[str, Any]]:
        """Lista o conhecimento consolidado de todas as regiões de um projeto."""
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT * FROM cognitive_regions_knowledge WHERE project_id = ? ORDER BY region_name ASC;
            """, (project_id,)).fetchall()
            result = []
            for r in rows:
                d = dict(r)
                d["facts"] = json.loads(d.get("facts_json") or "[]")
                d["inferences"] = json.loads(d.get("inferences_json") or "[]")
                d["unknown"] = json.loads(d.get("unknown_json") or "[]")
                d["open_questions"] = json.loads(d.get("open_questions_json") or "[]")
                result.append(d)
            return result

    # =========================================================================
    # Enriquecimento Cognitivo da Topologia (Relações & Nós Propostos com Rastreabilidade)
    # =========================================================================

    def replace_cognitive_relation(
        self,
        project_id: str,
        source_id: str,
        target_id: str,
        relation_type: str,
        epistemic_state: str = "inferred",
        confidence_score: float = 0.6,
        justification: str = "",
        evidence_reference: Optional[str] = None,
        cycle_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Insere ou atualiza de forma idempotente uma relação enriquecida cognitivamente.
        Preserva a proveniência, o estado epistêmico e a justificativa técnica.
        """
        project_id = self.normalize_project_id(project_id)
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_relations (
                    project_id, source_id, target_id, relation_type,
                    epistemic_state, confidence_score, justification,
                    evidence_reference, cycle_id, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(project_id, source_id, target_id, relation_type) DO UPDATE SET
                    epistemic_state = excluded.epistemic_state,
                    confidence_score = excluded.confidence_score,
                    justification = excluded.justification,
                    evidence_reference = coalesce(excluded.evidence_reference, cognitive_relations.evidence_reference),
                    cycle_id = coalesce(excluded.cycle_id, cognitive_relations.cycle_id),
                    updated_at = CURRENT_TIMESTAMP;
            """, (
                project_id, source_id, target_id, relation_type,
                epistemic_state, confidence_score, justification,
                evidence_reference, cycle_id
            ))
            conn.commit()
            row = conn.execute("""
                SELECT * FROM cognitive_relations 
                WHERE project_id = ? AND source_id = ? AND target_id = ? AND relation_type = ?;
            """, (project_id, source_id, target_id, relation_type)).fetchone()
            return dict(row) if row else {}

    def replace_cognitive_node(
        self,
        project_id: str,
        node_id: str,
        name: str,
        node_category: str = "architectural_concept",
        description: str = "",
        region: str = "backend",
        file_path: Optional[str] = None,
        epistemic_state: str = "inferred",
        evidence_reference: Optional[str] = None,
        cycle_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Insere ou atualiza de forma idempotente um nó conceitual ou de código identificado.
        """
        project_id = self.normalize_project_id(project_id)
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_nodes (
                    id, project_id, name, node_category, description,
                    region, file_path, epistemic_state, evidence_reference,
                    cycle_id, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    node_category = excluded.node_category,
                    description = excluded.description,
                    region = excluded.region,
                    file_path = coalesce(excluded.file_path, cognitive_nodes.file_path),
                    epistemic_state = excluded.epistemic_state,
                    evidence_reference = coalesce(excluded.evidence_reference, cognitive_nodes.evidence_reference),
                    cycle_id = coalesce(excluded.cycle_id, cognitive_nodes.cycle_id),
                    updated_at = CURRENT_TIMESTAMP;
            """, (
                node_id, project_id, name, node_category, description,
                region, file_path, epistemic_state, evidence_reference, cycle_id
            ))
            conn.commit()
            row = conn.execute("SELECT * FROM cognitive_nodes WHERE id = ?;", (node_id,)).fetchone()
            return dict(row) if row else {}

    def get_cognitive_relations(
        self,
        project_id: str,
        epistemic_state: Optional[str] = None,
        exclude_invalidated: bool = True
    ) -> List[Dict[str, Any]]:
        """Recupera todas as relações cognitivas do projeto."""
        project_id = self.normalize_project_id(project_id)
        query = "SELECT * FROM cognitive_relations WHERE project_id = ?"
        params: List[Any] = [project_id]

        if epistemic_state:
            query += " AND epistemic_state = ?"
            params.append(epistemic_state)
        elif exclude_invalidated:
            query += " AND epistemic_state != 'invalidated'"

        query += " ORDER BY confidence_score DESC, updated_at DESC;"

        with self.get_connection() as conn:
            rows = conn.execute(query, params).fetchall()
            return [dict(r) for r in rows]

    def get_cognitive_nodes(
        self,
        project_id: str,
        region: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """Recupera os nós conceituais e arquiteturais registrados pela mente."""
        project_id = self.normalize_project_id(project_id)
        query = "SELECT * FROM cognitive_nodes WHERE project_id = ?"
        params: List[Any] = [project_id]

        if region:
            query += " AND region = ?"
            params.append(region)

        query += " ORDER BY node_category ASC, name ASC;"

        with self.get_connection() as conn:
            rows = conn.execute(query, params).fetchall()
            return [dict(r) for r in rows]

    def corroborate_cognitive_relation(
        self,
        project_id: str,
        source_id: str,
        target_id: str,
        relation_type: str,
        evidence_reference: str,
        confidence_score: float = 0.92
    ) -> bool:
        """Promove uma hipótese de 'inferred' para 'corroborated' com base em evidência técnica."""
        project_id = self.normalize_project_id(project_id)
        with self.get_connection() as conn:
            cur = conn.execute("""
                UPDATE cognitive_relations
                SET epistemic_state = 'corroborated',
                    confidence_score = max(confidence_score, ?),
                    evidence_reference = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE project_id = ? AND source_id = ? AND target_id = ? AND relation_type = ?;
            """, (confidence_score, evidence_reference, project_id, source_id, target_id, relation_type))
            conn.commit()
            return cur.rowcount > 0

    def invalidate_cognitive_relation(
        self,
        project_id: str,
        source_id: str,
        target_id: str,
        relation_type: str,
        reason: str
    ) -> bool:
        """Invalida uma relação cognitiva em caso de evidência contraditória."""
        project_id = self.normalize_project_id(project_id)
        with self.get_connection() as conn:
            cur = conn.execute("""
                UPDATE cognitive_relations
                SET epistemic_state = 'invalidated',
                    confidence_score = 0.0,
                    justification = justification || ' [INVALIDADO: ' || ? || ']',
                    updated_at = CURRENT_TIMESTAMP
                WHERE project_id = ? AND source_id = ? AND target_id = ? AND relation_type = ?;
            """, (reason, project_id, source_id, target_id, relation_type))
            conn.commit()
            return cur.rowcount > 0

    def update_cognitive_relation_status_by_id(
        self,
        relation_id: int,
        status: str,
        evidence_reference: Optional[str] = None,
        reason: Optional[str] = None
    ) -> bool:
        """Atualiza o estado epistêmico de uma relação cognitiva por ID."""
        with self.get_connection() as conn:
            if status == "corroborated":
                cur = conn.execute("""
                    UPDATE cognitive_relations
                    SET epistemic_state = 'corroborated',
                        confidence_score = max(confidence_score, 0.92),
                        evidence_reference = coalesce(?, evidence_reference),
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?;
                """, (evidence_reference, relation_id))
            elif status == "invalidated":
                cur = conn.execute("""
                    UPDATE cognitive_relations
                    SET epistemic_state = 'invalidated',
                        confidence_score = 0.0,
                        justification = justification || ' [INVALIDADO: ' || ? || ']',
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?;
                """, (reason or "Invalidado pelo desenvolvedor ou agente", relation_id))
            else:
                cur = conn.execute("""
                    UPDATE cognitive_relations
                    SET epistemic_state = ?,
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?;
                """, (status, relation_id))
            conn.commit()
            return cur.rowcount > 0

    def get_cognitive_summary(self, project_id: str) -> Dict[str, Any]:
        """Retorna contadores de saúde e maturidade do conhecimento cognitivo."""
        project_id = self.normalize_project_id(project_id)
        with self.get_connection() as conn:
            rel_rows = conn.execute("""
                SELECT epistemic_state, COUNT(*) as cnt
                FROM cognitive_relations
                WHERE project_id = ?
                GROUP BY epistemic_state;
            """, (project_id,)).fetchall()

            node_rows = conn.execute("""
                SELECT node_category, COUNT(*) as cnt
                FROM cognitive_nodes
                WHERE project_id = ?
                GROUP BY node_category;
            """, (project_id,)).fetchall()

            counts_by_state = {r["epistemic_state"]: r["cnt"] for r in rel_rows}
            counts_by_cat = {r["node_category"]: r["cnt"] for r in node_rows}

            return {
                "total_cognitive_relations": sum(counts_by_state.values()),
                "observed": counts_by_state.get("observed", 0),
                "inferred": counts_by_state.get("inferred", 0),
                "corroborated": counts_by_state.get("corroborated", 0),
                "contradicted": counts_by_state.get("contradicted", 0),
                "invalidated": counts_by_state.get("invalidated", 0),
                "total_cognitive_nodes": sum(counts_by_cat.values()),
                "concepts_count": counts_by_cat.get("architectural_concept", 0),
                "business_rules_count": counts_by_cat.get("business_knowledge", 0),
                "discovered_code_nodes": counts_by_cat.get("code_entity", 0)
            }

    def get_project_capabilities(self, project_id: str) -> List[str]:
        """Recupera lista de capacidades funcionais detectadas nos arquivos do projeto."""
        with self.get_connection() as conn:
            rows = conn.execute(
                "SELECT capabilities FROM files WHERE project_id = ? AND capabilities IS NOT NULL AND capabilities != '';",
                (project_id,)
            ).fetchall()
            caps = set()
            for r in rows:
                for c in (r["capabilities"] or "").split(","):
                    c_clean = c.strip()
                    if c_clean:
                        caps.add(c_clean)
            return sorted(list(caps))

    def get_multi_tenant_pattern(self, project_id: str) -> Dict[str, Any]:
        """
        Detecta padrão multi-tenant emergente examinando relações SQLite:
        1. Se uma entidade é referenciada (references / relates_to) por >= 30% das tabelas.
        2. Se múltiplas classes usam a mesma trait (uses_trait) indicando isolamento compartilhado.
        """
        with self.get_connection() as conn:
            # 1. Total de tabelas no projeto
            total_tables_row = conn.execute(
                "SELECT COUNT(DISTINCT s.name) FROM symbols s JOIN files f ON s.file_id = f.id WHERE f.project_id = ? AND s.symbol_type = 'table';",
                (project_id,)
            ).fetchone()
            total_tables = total_tables_row[0] if total_tables_row else 0

            # 2. Relações references / relates_to agrupadas por target_name
            target_counts = conn.execute("""
                SELECT r.target_name, COUNT(DISTINCT r.source_file_id) as count
                FROM relations r
                WHERE r.project_id = ? AND r.relation_type IN ('references', 'relates_to')
                GROUP BY r.target_name
                ORDER BY count DESC
                LIMIT 5;
            """, (project_id,)).fetchall()

            # 3. Traits compartilhadas por múltiplas classes
            shared_traits = conn.execute("""
                SELECT r.target_name, COUNT(DISTINCT r.source_file_id) as count
                FROM relations r
                WHERE r.project_id = ? AND r.relation_type = 'uses_trait'
                GROUP BY r.target_name
                HAVING count >= 2
                ORDER BY count DESC
                LIMIT 5;
            """, (project_id,)).fetchall()

            tenant_entity = None
            max_coverage = 0.0
            if total_tables > 0:
                for row in target_counts:
                    target_name = row["target_name"]
                    cov = (row["count"] / total_tables) * 100.0
                    if cov >= 30.0 and cov > max_coverage:
                        max_coverage = cov
                        tenant_entity = target_name

            traits_list = [f"{t['target_name']} ({t['count']} classes)" for t in shared_traits]

            return {
                "detected": bool(tenant_entity or shared_traits),
                "tenant_entity": tenant_entity,
                "coverage_pct": round(max_coverage, 1),
                "total_tables": total_tables,
                "shared_traits": traits_list
            }

sqlite_index_service = SQLiteIndexService()

