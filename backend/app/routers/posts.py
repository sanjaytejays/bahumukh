from typing import Optional
from fastapi import APIRouter, Depends, Query, Response, status

from app import store
from app.dependencies import AuthenticatedUser, get_current_user, get_optional_user
from app.schemas import (
    LanguageCode,
    NewsletterDispatchResponse,
    PostCreate,
    PostDetail,
    PostListResponse,
    PostSort,
    PostSummary,
    PostUpdate,
    ReportCreate,
    ReportResponse,
    ToggleResponse,
    ViewIncrementResponse,
)

router = APIRouter(prefix="/api/posts", tags=["Posts"])


@router.get("", response_model=PostListResponse)
def list_posts(
    q: Optional[str] = Query(default=None, max_length=120),
    category: Optional[str] = Query(default=None, max_length=64),
    tag: Optional[str] = Query(default=None, max_length=64),
    author: Optional[str] = Query(default=None, max_length=64),
    language: Optional[LanguageCode] = Query(default=None),
    anonymous: Optional[bool] = Query(default=None),
    has_audio: Optional[bool] = Query(default=None),
    featured: Optional[bool] = Query(default=None),
    sort: PostSort = Query(default="latest"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=9, ge=1, le=50),
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
):
    return store.list_posts(
        q=q,
        category=category,
        tag=tag,
        author=author,
        language=language,
        anonymous=anonymous,
        has_audio=has_audio,
        featured=featured,
        sort=sort,
        page=page,
        page_size=page_size,
        current_user_id=user.id if user else None,
    )


@router.get("/me/all", response_model=list[PostSummary])
def list_my_posts(user: AuthenticatedUser = Depends(get_current_user)):
    return store.list_my_posts(user)


@router.get("/me/bookmarks", response_model=list[PostSummary])
def list_my_bookmarks(user: AuthenticatedUser = Depends(get_current_user)):
    return store.list_my_bookmarks(user)


@router.get("/id/{post_id}", response_model=PostDetail)
def get_post_for_edit(post_id: str, user: AuthenticatedUser = Depends(get_current_user)):
    return store.get_post_by_id_for_author(post_id, user)


@router.get("/{slug}", response_model=PostDetail)
def get_post(
    slug: str,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
):
    return store.get_post_by_slug(slug, current_user_id=user.id if user else None)


@router.post("", response_model=PostDetail, status_code=status.HTTP_201_CREATED)
def create_post(
    payload: PostCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return store.create_post(payload, user)


@router.patch("/{post_id}", response_model=PostDetail)
def update_post(
    post_id: str,
    payload: PostUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return store.update_post(post_id, payload, user)


@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(
    post_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    store.delete_post(post_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{post_id}/view", response_model=ViewIncrementResponse)
def increment_view(post_id: str):
    views = store.increment_views(post_id)
    return ViewIncrementResponse(views_count=views)


@router.post("/{post_id}/like", response_model=ToggleResponse)
def toggle_like(
    post_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return store.toggle_like(post_id, user)


@router.post("/{post_id}/bookmark", response_model=ToggleResponse)
def toggle_bookmark(
    post_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return store.toggle_bookmark(post_id, user)


@router.post("/{post_id}/report", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
def report_post(
    post_id: str,
    payload: ReportCreate,
    user: Optional[AuthenticatedUser] = Depends(get_optional_user),
):
    return store.report_post(post_id, payload, reporter_id=user.id if user else None)


@router.post("/{post_id}/dispatch", response_model=NewsletterDispatchResponse, status_code=status.HTTP_201_CREATED)
def dispatch_post_newsletter(
    post_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return store.dispatch_post_newsletter(post_id, user)
