import sqlite3
import hashlib
import shutil
import re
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
                return SQLiteIndexService.slugify(Path(root_path).name)
            return "default"

        p_str = str(project).strip()
        if "/" in p_str or "\\" in p_str or ":" in p_str:
            return SQLiteIndexService.slugify(Path(p_str).name)
        return SQLiteIndexService.slugify(p_str)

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
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, relative_path)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_files_project_id ON files(project_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_files_project_rel_path ON files(project_id, relative_path);")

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
                    relation_type TEXT NOT NULL, -- 'import', 'call', 'inherits', 'references'
                    FOREIGN KEY (source_file_id) REFERENCES files(id) ON DELETE CASCADE,
                    FOREIGN KEY (target_file_id) REFERENCES files(id) ON DELETE SET NULL
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_relations_source ON relations(source_file_id);")
            conn.execute("CREATE INDEX IF NOT EXISTS idx_relations_target ON relations(target_file_id);")

            conn.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_memory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id TEXT NOT NULL,
                    layer TEXT NOT NULL, -- 'overview', 'domains', etc.
                    file_path TEXT NOT NULL,
                    content_hash TEXT NOT NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, layer)
                );
            """)
            conn.execute("CREATE INDEX IF NOT EXISTS idx_cognitive_memory_project_layer ON cognitive_memory(project_id, layer);")
            conn.commit()

    def _ensure_migrated(self, conn: sqlite3.Connection):
        """
        Verifica esquemas anteriores (sem project_id ou com unicidade global em relative_path)
        e migra com segurança absoluta preservando dados e chaves estrangeiras.
        """
        table_names = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
        if "files" not in table_names:
            return

        file_cols = [r[1] for r in conn.execute("PRAGMA table_info(files)").fetchall()]
        cm_cols = [r[1] for r in conn.execute("PRAGMA table_info(cognitive_memory)").fetchall()] if "cognitive_memory" in table_names else []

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
                        file_type, size_bytes, parser_version, analysis_status, error_message, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'v1', 'parsed', NULL, ?)
                """, (
                    f["id"], p_id, f["project_path"], f["relative_path"], f["hash"],
                    f["language"], f["file_type"], f["size_bytes"], f["updated_at"]
                ))

            conn.execute("DROP TABLE files;")
            conn.execute("ALTER TABLE files_new RENAME TO files;")
            conn.execute("CREATE INDEX idx_files_project_id ON files(project_id);")
            conn.execute("CREATE INDEX idx_files_project_rel_path ON files(project_id, relative_path);")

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
        error_message: Optional[str] = None
    ) -> int:
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO files (
                    project_id, project_path, relative_path, hash, language,
                    file_type, size_bytes, parser_version, analysis_status, error_message, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(project_id, relative_path) DO UPDATE SET
                    project_path = excluded.project_path,
                    hash = excluded.hash,
                    language = excluded.language,
                    file_type = excluded.file_type,
                    size_bytes = excluded.size_bytes,
                    parser_version = excluded.parser_version,
                    analysis_status = excluded.analysis_status,
                    error_message = excluded.error_message,
                    updated_at = CURRENT_TIMESTAMP;
            """, (
                project_id, str(project_path), relative_path, file_hash, language,
                file_type, size_bytes, parser_version, analysis_status, error_message
            ))
            
            # Recupera o ID exato persistido
            row = cursor.execute(
                "SELECT id FROM files WHERE project_id = ? AND relative_path = ?",
                (project_id, relative_path)
            ).fetchone()
            conn.commit()
            return row["id"]

    def replace_file_analysis(
        self,
        file_id: int,
        symbols: List[Dict[str, Any]],
        relations: List[Dict[str, Any]],
        analysis_status: str = "parsed",
        error_message: Optional[str] = None
    ):
        """
        Atualização atômica dos símbolos e relações extraídos de um arquivo.
        Se qualquer inserção falhar, toda a operação faz rollback mantendo o estado válido anterior.
        """
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM symbols WHERE file_id = ?;", (file_id,))
            cursor.execute("DELETE FROM relations WHERE source_file_id = ?;", (file_id,))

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

            cursor.execute("""
                UPDATE files SET analysis_status = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?;
            """, (analysis_status, error_message, file_id))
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

    def save_cognitive_memory(self, project_id: str, layer: str, file_path: str, content_hash: str):
        with self.get_connection() as conn:
            conn.execute("""
                INSERT INTO cognitive_memory (project_id, layer, file_path, content_hash, updated_at)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(project_id, layer) DO UPDATE SET
                    file_path = excluded.file_path,
                    content_hash = excluded.content_hash,
                    updated_at = CURRENT_TIMESTAMP;
            """, (project_id, layer, file_path, content_hash))
            conn.commit()

    def get_cognitive_memory(self, project_id: str, layer: str) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            row = conn.execute(
                "SELECT * FROM cognitive_memory WHERE project_id = ? AND layer = ?",
                (project_id, layer)
            ).fetchone()
            return dict(row) if row else None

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

sqlite_index_service = SQLiteIndexService()
