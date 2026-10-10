import sqlite3
import hashlib
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any
from app.core.config import settings

DB_PATH = settings.CACHE_DIR / "index.db"

class SQLiteIndexService:
    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def get_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def _init_db(self):
        with self.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS files (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_path TEXT NOT NULL,
                    relative_path TEXT NOT NULL UNIQUE,
                    hash TEXT NOT NULL,
                    language TEXT NOT NULL,
                    file_type TEXT NOT NULL, -- 'code', 'doc', 'config'
                    size_bytes INTEGER NOT NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)

            cursor.execute("""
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

            cursor.execute("""
                CREATE TABLE IF NOT EXISTS relations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    source_file_id INTEGER NOT NULL,
                    target_file_id INTEGER,
                    target_name TEXT NOT NULL,
                    relation_type TEXT NOT NULL, -- 'import', 'call', 'inherits', 'references'
                    FOREIGN KEY (source_file_id) REFERENCES files(id) ON DELETE CASCADE,
                    FOREIGN KEY (target_file_id) REFERENCES files(id) ON DELETE CASCADE
                );
            """)

            cursor.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_memory (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    layer TEXT NOT NULL UNIQUE, -- 'overview', 'domains', etc.
                    file_path TEXT NOT NULL,
                    content_hash TEXT NOT NULL,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)
            conn.commit()

    def calculate_file_hash(self, file_path: Path) -> str:
        hasher = hashlib.sha256()
        with open(file_path, "rb") as f:
            while chunk := f.read(8192):
                hasher.update(chunk)
        return hasher.hexdigest()

    def get_file_record(self, relative_path: str) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            row = conn.execute("SELECT * FROM files WHERE relative_path = ?", (relative_path,)).fetchone()
            if row:
                return dict(row)
            return None

    def upsert_file(
        self,
        project_path: str,
        relative_path: str,
        file_hash: str,
        language: str,
        file_type: str,
        size_bytes: int
    ) -> int:
        with self.get_connection() as conn:
            cursor = conn.cursor()
            existing = cursor.execute("SELECT id, hash FROM files WHERE relative_path = ?", (relative_path,)).fetchone()
            if existing:
                file_id = existing["id"]
                cursor.execute("""
                    UPDATE files 
                    SET hash = ?, language = ?, file_type = ?, size_bytes = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                """, (file_hash, language, file_type, size_bytes, file_id))
                cursor.execute("DELETE FROM symbols WHERE file_id = ?", (file_id,))
                cursor.execute("DELETE FROM relations WHERE source_file_id = ?", (file_id,))
            else:
                cursor.execute("""
                    INSERT INTO files (project_path, relative_path, hash, language, file_type, size_bytes)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (project_path, relative_path, file_hash, language, file_type, size_bytes))
                file_id = cursor.lastrowid
            conn.commit()
            return file_id

    def delete_removed_files(self, current_relative_paths: List[str]):
        with self.get_connection() as conn:
            cursor = conn.cursor()
            if not current_relative_paths:
                cursor.execute("DELETE FROM files;")
            else:
                cursor.execute("CREATE TEMP TABLE IF NOT EXISTS temp_active_paths (rel_path TEXT PRIMARY KEY);")
                cursor.execute("DELETE FROM temp_active_paths;")
                cursor.executemany("INSERT OR IGNORE INTO temp_active_paths (rel_path) VALUES (?);", [(p,) for p in current_relative_paths])
                cursor.execute("DELETE FROM files WHERE relative_path NOT IN (SELECT rel_path FROM temp_active_paths);")
                cursor.execute("DROP TABLE temp_active_paths;")
            conn.commit()

    def save_symbols(self, file_id: int, symbols: List[Dict[str, Any]]):
        with self.get_connection() as conn:
            cursor = conn.cursor()
            for s in symbols:
                cursor.execute("""
                    INSERT INTO symbols (file_id, name, symbol_type, signature, line_start, line_end)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (
                    file_id,
                    s["name"],
                    s["symbol_type"],
                    s.get("signature", ""),
                    s.get("line_start"),
                    s.get("line_end")
                ))
            conn.commit()

    def save_relations(self, source_file_id: int, relations: List[Dict[str, Any]]):
        with self.get_connection() as conn:
            cursor = conn.cursor()
            for r in relations:
                target_file_id = r.get("target_file_id")
                cursor.execute("""
                    INSERT INTO relations (source_file_id, target_file_id, target_name, relation_type)
                    VALUES (?, ?, ?, ?)
                """, (
                    source_file_id,
                    target_file_id,
                    r["target_name"],
                    r["relation_type"]
                ))
            conn.commit()

    def get_all_indexed_files(self) -> List[Dict[str, Any]]:
        return self.get_all_files()

    def get_index_summary(self) -> Dict[str, Any]:
        with self.get_connection() as conn:
            total_files = conn.execute("SELECT COUNT(*) as count FROM files").fetchone()["count"]
            code_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE file_type = 'code'").fetchone()["count"]
            doc_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE file_type = 'doc'").fetchone()["count"]
            config_files = conn.execute("SELECT COUNT(*) as count FROM files WHERE file_type = 'config'").fetchone()["count"]
            total_symbols = conn.execute("SELECT COUNT(*) as count FROM symbols").fetchone()["count"]
            total_relations = conn.execute("SELECT COUNT(*) as count FROM relations").fetchone()["count"]
            return {
                "total_files": total_files,
                "code_files": code_files,
                "doc_files": doc_files,
                "config_files": config_files,
                "total_symbols": total_symbols,
                "total_relations": total_relations
            }

    def get_all_symbols(self) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            rows = conn.execute("""
                SELECT s.*, f.relative_path 
                FROM symbols s 
                JOIN files f ON s.file_id = f.id
            """).fetchall()
            return [dict(r) for r in rows]

    def get_all_files(self) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            rows = conn.execute("SELECT * FROM files ORDER BY relative_path").fetchall()
            return [dict(r) for r in rows]

    def get_files_by_type(self, file_type: str) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            rows = conn.execute("SELECT * FROM files WHERE file_type = ? ORDER BY relative_path", (file_type,)).fetchall()
            return [dict(r) for r in rows]

    def get_file_symbols(self, file_id: int) -> List[Dict[str, Any]]:
        with self.get_connection() as conn:
            rows = conn.execute("SELECT * FROM symbols WHERE file_id = ? ORDER BY line_start", (file_id,)).fetchall()
            return [dict(r) for r in rows]

    def get_file_by_path(self, relative_path: str) -> Optional[Dict[str, Any]]:
        with self.get_connection() as conn:
            row = conn.execute("SELECT * FROM files WHERE relative_path = ?", (relative_path,)).fetchone()
            return dict(row) if row else None

sqlite_index_service = SQLiteIndexService()
