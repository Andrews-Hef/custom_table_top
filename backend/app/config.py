"""Application configuration loaded from environment."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings."""

    database_url: str
    upload_dir: str = "./uploads"
    max_upload_size: int = 10 * 1024 * 1024
    cors_origins: str = "http://localhost:5173"

    model_config = SettingsConfigDict(env_file=".env.dev", env_file_encoding="utf-8")


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
