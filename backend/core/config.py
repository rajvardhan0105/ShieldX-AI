"""Application configuration using Pydantic BaseSettings."""

from functools import lru_cache
from pathlib import Path
import secrets
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "datasets"
MODELS_DIR = ROOT_DIR / "trained_models"
REPORTS_DIR = ROOT_DIR / "reports"


class Settings(BaseSettings):
    """Centralized configuration loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "ShieldX AI"
    app_version: str = "2.0.0"
    app_env: str = "development"
    app_debug: bool = False
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Ephemeral fallback secret for local dev if JWT_SECRET_KEY is not set in .env
    jwt_secret_key: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 720

    database_url: str = f"sqlite:///{(ROOT_DIR / 'shieldx_ai.db').as_posix()}"

    risk_low_max: int = 29
    risk_medium_max: int = 69

    llm_provider: str = "auto"  # auto | ollama | openai | gemini | disabled
    llm_timeout_seconds: int = 90

    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "phishguard-ai:latest"

    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    enable_demo_user_seed: bool = True

    @field_validator("risk_low_max")
    @classmethod
    def validate_low_max(cls, v: int) -> int:
        if not 5 <= v <= 70:
            raise ValueError("RISK_LOW_MAX must be between 5 and 70")
        return v

    @field_validator("risk_medium_max")
    @classmethod
    def validate_medium_max(cls, v: int) -> int:
        if not 20 <= v <= 95:
            raise ValueError("RISK_MEDIUM_MAX must be between 20 and 95")
        return v

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached settings instance."""
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    return Settings()
