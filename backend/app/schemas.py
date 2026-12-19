from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


PostStatus = Literal["draft", "published"]
PostSort = Literal["latest", "popular", "trending"]


class AuthorSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    display_name: str
    bio: str = ""
    avatar_url: Optional[str] = None
    website_url: Optional[str] = None


class ProfileResponse(AuthorSummary):
    role: str = "author"
    posts_count: int = 0
    total_views: int = 0
    total_likes: int = 0
    created_at: datetime


class ProfileUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=60)
    username: Optional[str] = Field(default=None, min_length=3, max_length=32, pattern=r"^[a-z0-9_-]{3,32}$")
    bio: Optional[str] = Field(default=None, max_length=400)
    avatar_url: Optional[str] = Field(default=None, max_length=500)
    website_url: Optional[str] = Field(default=None, max_length=300)

    @field_validator("avatar_url", "website_url")
    @classmethod
    def validate_http_url(cls, value: Optional[str]) -> Optional[str]:
        if value is None or value == "":
            return None
        if not (value.startswith("https://") or value.startswith("http://")):
            raise ValueError("URL must start with http:// or https://")
        return value


class CategoryResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: str = ""
    accent_color: str = "#B45309"
    posts_count: int = 0


class TagResponse(BaseModel):
    id: str
    name: str
    slug: str
    posts_count: int = 0


class PostSummary(BaseModel):
    id: str
    title: str
    slug: str
    excerpt: str
    cover_image_url: Optional[str] = None
    status: PostStatus = "published"
    is_featured: bool = False
    reading_time_minutes: int = 1
    views_count: int = 0
    likes_count: int = 0
    comments_count: int = 0
    published_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    author: AuthorSummary
    category: Optional[CategoryResponse] = None
    tags: list[TagResponse] = Field(default_factory=list)
    liked_by_me: bool = False
    bookmarked_by_me: bool = False


class PostDetail(PostSummary):
    content: str = ""
    related_posts: list[PostSummary] = Field(default_factory=list)


class PostListResponse(BaseModel):
    items: list[PostSummary]
    total: int
    page: int
    page_size: int
    total_pages: int


class PostCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=180)
    excerpt: Optional[str] = Field(default=None, max_length=400)
    content: str = Field(..., min_length=10, max_length=120000)
    cover_image_url: Optional[str] = Field(default=None, max_length=600)
    category_slug: Optional[str] = None
    tags: list[str] = Field(default_factory=list, max_length=6)
    status: PostStatus = "draft"
    is_featured: bool = False

    @field_validator("cover_image_url")
    @classmethod
    def validate_cover_url(cls, value: Optional[str]) -> Optional[str]:
        if value is None or value.strip() == "":
            return None
        v = value.strip()
        if not (v.startswith("https://") or v.startswith("http://")):
            raise ValueError("Cover image URL must start with http:// or https://")
        return v


class PostUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=180)
    excerpt: Optional[str] = Field(default=None, max_length=400)
    content: Optional[str] = Field(default=None, min_length=10, max_length=120000)
    cover_image_url: Optional[str] = Field(default=None, max_length=600)
    category_slug: Optional[str] = None
    tags: Optional[list[str]] = Field(default=None, max_length=6)
    status: Optional[PostStatus] = None
    is_featured: Optional[bool] = None

    @field_validator("cover_image_url")
    @classmethod
    def validate_cover_url(cls, value: Optional[str]) -> Optional[str]:
        if value is None or value.strip() == "":
            return None
        v = value.strip()
        if not (v.startswith("https://") or v.startswith("http://")):
            raise ValueError("Cover image URL must start with http:// or https://")
        return v


class ToggleResponse(BaseModel):
    active: bool
    count: int


class ViewIncrementResponse(BaseModel):
    views_count: int


class CommentCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=3000)
    parent_id: Optional[str] = None

    @field_validator("content")
    @classmethod
    def strip_content(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Comment cannot be empty")
        return cleaned


class CommentResponse(BaseModel):
    id: str
    post_id: str
    parent_id: Optional[str] = None
    content: str
    created_at: datetime
    updated_at: datetime
    author: AuthorSummary
    replies: list["CommentResponse"] = Field(default_factory=list)


CommentResponse.model_rebuild()


class NewsletterSubscribeRequest(BaseModel):
    email: EmailStr


class NewsletterSubscribeResponse(BaseModel):
    email: str
    message: str
    already_subscribed: bool = False


class UploadResponse(BaseModel):
    url: str
    path: str
    content_type: str


class AuthorStatsResponse(BaseModel):
    total_posts: int
    published_posts: int
    draft_posts: int
    total_views: int
    total_likes: int
    total_comments: int
    bookmarks_count: int


class HealthResponse(BaseModel):
    status: str
    app: str
    mode: Literal["supabase", "demo"]
    supabase_configured: bool
    supabase_url: Optional[str] = None
