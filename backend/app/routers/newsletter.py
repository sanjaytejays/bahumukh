import csv
import io
from fastapi import APIRouter, Depends, Response, status
from fastapi.responses import StreamingResponse

from app import store
from app.dependencies import AuthenticatedUser, get_current_user
from app.schemas import (
    AuthorSubscriberResponse,
    NewsletterDispatchResponse,
    NewsletterSubscribeRequest,
    NewsletterSubscribeResponse,
)

router = APIRouter(prefix="/api", tags=["Newsletter"])


@router.post(
    "/newsletter/subscribe",
    response_model=NewsletterSubscribeResponse,
    status_code=status.HTTP_201_CREATED,
)
def subscribe_platform(payload: NewsletterSubscribeRequest):
    return store.subscribe_newsletter(str(payload.email))


@router.post(
    "/authors/{username}/subscribe",
    response_model=NewsletterSubscribeResponse,
    status_code=status.HTTP_201_CREATED,
)
def subscribe_author(username: str, payload: NewsletterSubscribeRequest):
    return store.subscribe_to_author(username, str(payload.email))


@router.get("/newsletter/me/subscribers", response_model=list[AuthorSubscriberResponse])
def list_my_subscribers(user: AuthenticatedUser = Depends(get_current_user)):
    return store.list_my_subscribers(user)


@router.delete("/newsletter/me/subscribers/{subscriber_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_subscriber(subscriber_id: str, user: AuthenticatedUser = Depends(get_current_user)):
    store.delete_my_subscriber(subscriber_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/newsletter/me/subscribers/export")
def export_my_subscribers(user: AuthenticatedUser = Depends(get_current_user)):
    subs = store.list_my_subscribers(user)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["email", "status", "subscribed_at"])
    for sub in subs:
        writer.writerow([sub.email, sub.status, sub.created_at.isoformat()])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="bahumukh-subscribers.csv"'},
    )


@router.get("/newsletter/me/dispatches", response_model=list[NewsletterDispatchResponse])
def list_my_dispatches(user: AuthenticatedUser = Depends(get_current_user)):
    return store.list_my_dispatches(user)
