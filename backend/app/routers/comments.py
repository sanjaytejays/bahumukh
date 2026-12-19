from fastapi import APIRouter, Depends, Response, status

from app import store
from app.dependencies import AuthenticatedUser, get_current_user
from app.schemas import CommentCreate, CommentResponse

router = APIRouter(prefix="/api", tags=["Comments"])


@router.get("/posts/{post_id}/comments", response_model=list[CommentResponse])
def list_comments(post_id: str):
    return store.list_comments(post_id)


@router.post(
    "/posts/{post_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_comment(
    post_id: str,
    payload: CommentCreate,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return store.create_comment(post_id, payload, user)


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    comment_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    store.delete_comment(comment_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
