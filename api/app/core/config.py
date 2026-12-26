import os
from pathlib import Path
from pydantic import BaseModel

def _resolve_cache_dir(project_root: Path) -> Path:
    custom = os.environ.get("DNA_GRAPH_STORAGE_DIR", "").strip()
    if custom:
        return Path(custom).expanduser().resolve()
    return project_root / ".cache"


def _resolve_initial_target_path(project_root: Path) -> Path:
    env_target = (
        os.environ.get("TARGET_PROJECT_PATH", "").strip()
        or os.environ.get("PROJECT_PATH", "").strip()
    )
    if env_target:
        candidate = Path(env_target).expanduser().resolve()
        if candidate.exists() and candidate.is_dir():
            return candidate
    return project_root


class Settings(BaseModel):
    PROJECT_ROOT: Path = Path(__file__).resolve().parent.parent.parent.parent
    TARGET_PROJECT_PATH: Path = _resolve_initial_target_path(PROJECT_ROOT)
    DATABASES_DIR: Path = TARGET_PROJECT_PATH
    CACHE_DIR: Path = _resolve_cache_dir(PROJECT_ROOT)
    MODEL_FILE_1: Path = PROJECT_ROOT / "model.txt"
    MODEL_FILE_2: Path = PROJECT_ROOT / "model_txt.txt"
    API_KEY_FILE_1: Path = PROJECT_ROOT / "api_key.txt"
    API_KEY_FILE_2: Path = PROJECT_ROOT / "api-key.txt"
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"

    def get_target_project_path(self) -> Path:
        forced_env = os.environ.get("DNA_GRAPH_FORCE_WORKSPACE", "").strip().lower() in ("1", "true", "yes")
        if forced_env:
            env_target = (
                os.environ.get("TARGET_PROJECT_PATH", "").strip()
                or os.environ.get("PROJECT_PATH", "").strip()
            )
            if env_target:
                p = Path(env_target).expanduser().resolve()
                if p.exists() and p.is_dir():
                    self.TARGET_PROJECT_PATH = p
                    self.DATABASES_DIR = p
                    return p

        target_file = self.CACHE_DIR / "target_project.txt"
        if target_file.exists():
            try:
                saved = Path(target_file.read_text(encoding="utf-8").strip())
                if saved.exists() and saved.is_dir():
                    self.TARGET_PROJECT_PATH = saved
                    self.DATABASES_DIR = saved
                    return saved
            except Exception:
                pass
        if not self.TARGET_PROJECT_PATH.exists() or not self.TARGET_PROJECT_PATH.is_dir():
            self.TARGET_PROJECT_PATH = self.PROJECT_ROOT
            self.DATABASES_DIR = self.PROJECT_ROOT
        return self.TARGET_PROJECT_PATH

    def set_target_project_path(self, new_path: str, persist: bool = True) -> Path:
        p = Path(new_path)
        if not p.is_absolute():
            candidate = (self.PROJECT_ROOT / p).resolve()
            if candidate.exists() and candidate.is_dir():
                p = candidate
            else:
                p = p.resolve()
        else:
            p = p.resolve()

        if not p.exists() or not p.is_dir():
            raise ValueError(f"Caminho do projeto não encontrado ou inválido: '{new_path}'")
        self.TARGET_PROJECT_PATH = p
        self.DATABASES_DIR = p
        os.environ["PROJECT_PATH"] = str(p)
        if persist:
            try:
                self.CACHE_DIR.mkdir(parents=True, exist_ok=True)
                (self.CACHE_DIR / "target_project.txt").write_text(str(p), encoding="utf-8")
            except Exception:
                pass
        return p

    def get_model_name(self) -> str:
        env_model = os.environ.get("DNA_GRAPH_MODEL", "").strip()
        if env_model:
            return env_model
        if self.MODEL_FILE_1.exists():
            content = self.MODEL_FILE_1.read_text(encoding="utf-8").strip()
            if content:
                return content
        if self.MODEL_FILE_2.exists():
            content = self.MODEL_FILE_2.read_text(encoding="utf-8").strip()
            if content:
                return content
        return "google/gemini-3.1-flash-lite"

    def get_api_key(self) -> str:
        env_key = os.environ.get("OPENROUTER_API_KEY", "").strip()
        if env_key:
            return env_key
        if self.API_KEY_FILE_1.exists():
            content = self.API_KEY_FILE_1.read_text(encoding="utf-8").strip()
            if content:
                return content
        if self.API_KEY_FILE_2.exists():
            content = self.API_KEY_FILE_2.read_text(encoding="utf-8").strip()
            if content:
                return content
        return ""

    def is_llm_configured(self) -> bool:
        key = self.get_api_key()
        return bool(key and len(key) > 5)

settings = Settings()
settings.CACHE_DIR.mkdir(parents=True, exist_ok=True)
