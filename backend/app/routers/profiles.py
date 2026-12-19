from fastapi import APIRouter, Depends

from app import store
from app.dependencies import AuthenticatedUser, get_current_user
from app.schemas import AuthorStatsResponse, ProfileResponse, ProfileUpdate

router = APIRouter(prefix="/api/profiles", tags=["Profiles"])


@router.get("/me", response_model=ProfileResponse)
def get_me(user: AuthenticatedUser = Depends(get_current_user)):
    return store.get_my_profile(user)


@router.patch("/me", response_model=ProfileResponse)
def update_me(
    payload: ProfileUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return store.update_my_profile(payload, user)


@router.get("/me/stats", response_model=AuthorStatsResponse)
def get_my_stats(user: AuthenticatedUser = Depends(get_current_user)):
    return store.get_my_stats(user)


@router.get("/{username}", response_model=ProfileResponse)
def get_profile(username: str):
    return store.get_profile_by_username(username)
