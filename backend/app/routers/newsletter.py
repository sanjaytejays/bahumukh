from fastapi import APIRouter, status

from app import store
from app.schemas import NewsletterSubscribeRequest, NewsletterSubscribeResponse

router = APIRouter(prefix="/api/newsletter", tags=["Newsletter"])


@router.post(
    "/subscribe",
    response_model=NewsletterSubscribeResponse,
    status_code=status.HTTP_201_CREATED,
)
def subscribe(payload: NewsletterSubscribeRequest):
    return store.subscribe_newsletter(str(payload.email))
