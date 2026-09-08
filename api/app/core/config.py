import os
from pathlib import Path
from pydantic import BaseModel

class Settings(BaseModel):
    PROJECT_ROOT: Path = Path(__file__).resolve().parent.parent.parent.parent
    DATABASES_DIR: Path = PROJECT_ROOT / "databases"
    CACHE_DIR: Path = PROJECT_ROOT / ".cache"
    MODEL_FILE_1: Path = PROJECT_ROOT / "model.txt"
    MODEL_FILE_2: Path = PROJECT_ROOT / "model_txt.txt"
    API_KEY_FILE_1: Path = PROJECT_ROOT / "api_key.txt"
    API_KEY_FILE_2: Path = PROJECT_ROOT / "api-key.txt"
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"

    def get_model_name(self) -> str:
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
        if self.API_KEY_FILE_1.exists():
            content = self.API_KEY_FILE_1.read_text(encoding="utf-8").strip()
            if content:
                return content
        if self.API_KEY_FILE_2.exists():
            content = self.API_KEY_FILE_2.read_text(encoding="utf-8").strip()
            if content:
                return content
        return os.environ.get("OPENROUTER_API_KEY", "")

    def is_llm_configured(self) -> bool:
        key = self.get_api_key()
        return bool(key and len(key) > 5)

settings = Settings()
settings.DATABASES_DIR.mkdir(parents=True, exist_ok=True)
settings.CACHE_DIR.mkdir(parents=True, exist_ok=True)
