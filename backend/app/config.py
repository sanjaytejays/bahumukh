from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Bahumukh API"
    environment: str = "development"

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "blog-media"
    supabase_audio_bucket: str = "blog-audio"

    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    allow_demo_mode: bool = True

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def supabase_configured(self) -> bool:
        def _is_real(val: str) -> bool:
            cleaned = val.strip()
            if not cleaned:
                return False
            lowered = cleaned.lower()
            return not lowered.startswith("your-") and "placeholder" not in lowered

        return _is_real(self.supabase_url) and (
            _is_real(self.supabase_service_role_key) or _is_real(self.supabase_anon_key)
        )

    @property
    def demo_mode(self) -> bool:
        return (
            not self.supabase_configured
            and self.allow_demo_mode
            and self.environment.lower() != "production"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
