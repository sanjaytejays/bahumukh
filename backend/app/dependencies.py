from dataclasses import dataclass
from typing import Optional
import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import Settings, get_settings

_bearer = HTTPBearer(auto_error=False)


@dataclass
class AuthenticatedUser:
    id: str
    email: Optional[str]
    display_name: str
    username: str
    access_token: str


async def _verify_supabase_token(token: str, settings: Settings) -> AuthenticatedUser:
    """Verify a Supabase Auth JWT by calling Supabase Auth's /auth/v1/user endpoint.

    This supports both HS256 and modern asymmetric ES256 JWT signing keys without
    requiring manual JWT secret management.
    """
    apikey = settings.supabase_anon_key.strip() or settings.supabase_service_role_key.strip()
    url = f"{settings.supabase_url.rstrip('/')}/auth/v1/user"

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                url,
                headers={
                    "Authorization": f"Bearer {token}",
                    "apikey": apikey,
                },
            )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unable to reach Supabase Auth service: {exc}",
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        )

    data = resp.json()
    meta = data.get("user_metadata") or {}
    email = data.get("email")
    fallback_name = (email.split("@")[0] if email else "Writer")
    display_name = meta.get("display_name") or meta.get("full_name") or fallback_name
    username = (meta.get("username") or fallback_name).lower()

    return AuthenticatedUser(
        id=data["id"],
        email=email,
        display_name=display_name,
        username=username,
        access_token=token,
    )


async def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    settings: Settings = Depends(get_settings),
) -> Optional[AuthenticatedUser]:
    if not credentials or not credentials.credentials:
        return None
    if not settings.supabase_configured:
        return None
    try:
        return await _verify_supabase_token(credentials.credentials, settings)
    except HTTPException:
        return None


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    if not settings.supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase credentials are not configured yet. Add SUPABASE_URL and keys to backend/.env to sign in and publish.",
        )
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in to continue.",
        )
    return await _verify_supabase_token(credentials.credentials, settings)
