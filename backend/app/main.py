from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import admin, categories, comments, newsletter, posts, profiles, uploads
from app.schemas import HealthResponse

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    description="REST API powering the Bahumukh multi-user blogging, newsletter & audio platform (Next.js + FastAPI + Supabase).",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(categories.router)
app.include_router(posts.router)
app.include_router(comments.router)
app.include_router(profiles.router)
app.include_router(uploads.router)
app.include_router(newsletter.router)
app.include_router(admin.router)


@app.get("/", tags=["Health"])
def root():
    return {
        "name": settings.app_name,
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", response_model=HealthResponse, tags=["Health"])
def health_check():
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        mode="supabase" if settings.supabase_configured else "demo",
        supabase_configured=settings.supabase_configured,
        supabase_url=settings.supabase_url or None,
    )
