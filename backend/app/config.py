"""Application configuration, loaded from environment variables / .env."""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    db_host: str = "localhost"
    db_port: int = 3306
    db_user: str = "root"
    db_password: str = "change_me"
    db_name: str = "tn_mla_portal"
    database_url_override: str | None = None

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Single-owner administration. Override every value in backend/.env before
    # exposing the portal outside a local development machine.
    admin_name: str = "Portal Administrator"
    admin_email: str = "admin@tnmla.local"
    admin_password: str = "Admin@12345"
    admin_recovery_code: str = "TNMLA-Recovery@2026"
    admin_recovery_hint: str = "Use the private recovery code configured by the portal owner."
    admin_token_secret: str = "change-this-admin-token-secret-before-production"
    admin_token_minutes: int = 480

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def database_url(self) -> str:
        if self.database_url_override:
            return self.database_url_override
        return (
            f"mysql+pymysql://{self.db_user}:{self.db_password}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
