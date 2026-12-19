from functools import lru_cache
from typing import Optional
from supabase import Client, create_client

from app.config import get_settings


@lru_cache
def get_supabase_admin() -> Optional[Client]:
    """Return a Supabase client configured with the service role key (server-side only)."""
    settings = get_settings()
    if not settings.supabase_configured:
        return None
    key = settings.supabase_service_role_key.strip() or settings.supabase_anon_key.strip()
    return create_client(settings.supabase_url.strip(), key)


@lru_cache
def get_supabase_anon() -> Optional[Client]:
    """Return a Supabase client configured with the anon key."""
    settings = get_settings()
    if not settings.supabase_configured:
        return None
    key = settings.supabase_anon_key.strip() or settings.supabase_service_role_key.strip()
    return create_client(settings.supabase_url.strip(), key)
