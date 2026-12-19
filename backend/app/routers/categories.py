from fastapi import APIRouter

from app import store
from app.schemas import CategoryResponse, TagResponse

router = APIRouter(prefix="/api", tags=["Taxonomy"])


@router.get("/categories", response_model=list[CategoryResponse])
def list_categories():
    return store.list_categories()


@router.get("/tags", response_model=list[TagResponse])
def list_tags():
    return store.list_tags()
