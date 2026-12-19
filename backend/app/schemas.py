from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


PostStatus = Literal["draft", "published"]
PostSort = Literal["latest", "popular", "trending"]
LanguageCode = Literal["en", "hi", "kn", "ta", "mr", "bn"]
ContentFormat = Literal["html", "markdown"]
ModerationStatus = Literal["approved", "flagged", "hidden"]
ReportReason = Literal["spam", "harassment", "hate_speech", "misinformation", "doxxing", "nsfw", "other"]
ReportStatus = Literal["open", "reviewed", "dismissed"]


def _validate_http_url(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    v = value.strip()
    if not v:
        return None
    if not (v.startswith("https://") or v.startswith("http://")):
        raise ValueError("URL must start with http:// or https://")
    return v


class AuthorSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    display_name: str
    bio: str = ""
    avatar_url: Optional[str] = None
    website_url: Optional[str] = None
    is_anonymous: bool = False
    is_verified: bool = False
    verified_role_badge: Optional[str] = None


class ProfileResponse(AuthorSummary):
    role: str = "author"
    posts_count: int = 0
    subscribers_count: int = 0
    total_views: int = 0
    total_likes: int = 0
    created_at: datetime


class ProfileUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=2, max_length=60)
    username: Optional[str] = Field(default=None, min_length=3, max_length=32, pattern=r"^[a-z0-9_-]{3,32}$")
    bio: Optional[str] = Field(default=None, max_length=400)
    avatar_url: Optional[str] = Field(default=None, max_length=500)
    website_url: Optional[str] = Field(default=None, max_length=300)
    verified_role_badge: Optional[str] = Field(default=None, max_length=48)

    @field_validator("avatar_url", "website_url")
    @classmethod
    def check_url(cls, value: Optional[str]) -> Optional[str]:
        return _validate_http_url(value)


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
    language: LanguageCode = "en"
    content_format: ContentFormat = "html"
    status: PostStatus = "published"
    is_featured: bool = False
    is_anonymous: bool = False
    pseudonym: Optional[str] = None
    verified_role_badge: Optional[str] = None
    audio_url: Optional[str] = None
    audio_duration_seconds: Optional[int] = None
    photo_urls: list[str] = Field(default_factory=list)
    sponsor_name: Optional[str] = None
    sponsor_description: Optional[str] = None
    sponsor_url: Optional[str] = None
    sponsor_image_url: Optional[str] = None
    sponsor_cta_label: str = "Learn more"
    moderation_status: ModerationStatus = "approved"
    moderation_note: Optional[str] = None
    reports_count: int = 0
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
    content: str = Field(..., min_length=10, max_length=200000)
    content_format: ContentFormat = "html"
    language: LanguageCode = "en"
    cover_image_url: Optional[str] = Field(default=None, max_length=600)
    photo_urls: list[str] = Field(default_factory=list, max_length=4)
    category_slug: Optional[str] = None
    tags: list[str] = Field(default_factory=list, max_length=6)
    status: PostStatus = "draft"
    is_featured: bool = False
    is_anonymous: bool = False
    pseudonym: Optional[str] = Field(default=None, max_length=48)
    verified_role_badge: Optional[str] = Field(default=None, max_length=48)
    audio_url: Optional[str] = Field(default=None, max_length=600)
    audio_duration_seconds: Optional[int] = Field(default=None, ge=0, le=180)
    sponsor_name: Optional[str] = Field(default=None, max_length=80)
    sponsor_description: Optional[str] = Field(default=None, max_length=280)
    sponsor_url: Optional[str] = Field(default=None, max_length=600)
    sponsor_image_url: Optional[str] = Field(default=None, max_length=600)
    sponsor_cta_label: str = Field(default="Learn more", max_length=32)

    @field_validator("cover_image_url", "audio_url", "sponsor_url", "sponsor_image_url")
    @classmethod
    def check_url(cls, value: Optional[str]) -> Optional[str]:
        return _validate_http_url(value)

    @field_validator("photo_urls")
    @classmethod
    def check_photo_urls(cls, value: list[str]) -> list[str]:
        cleaned = []
        for item in value or []:
            valid = _validate_http_url(item)
            if valid and valid not in cleaned:
                cleaned.append(valid)
        if len(cleaned) > 4:
            raise ValueError("Maximum 4 photos are allowed per post.")
        return cleaned


class PostUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=180)
    excerpt: Optional[str] = Field(default=None, max_length=400)
    content: Optional[str] = Field(default=None, min_length=10, max_length=200000)
    content_format: Optional[ContentFormat] = None
    language: Optional[LanguageCode] = None
    cover_image_url: Optional[str] = Field(default=None, max_length=600)
    photo_urls: Optional[list[str]] = Field(default=None, max_length=4)
    category_slug: Optional[str] = None
    tags: Optional[list[str]] = Field(default=None, max_length=6)
    status: Optional[PostStatus] = None
    is_featured: Optional[bool] = None
    is_anonymous: Optional[bool] = None
    pseudonym: Optional[str] = Field(default=None, max_length=48)
    verified_role_badge: Optional[str] = Field(default=None, max_length=48)
    audio_url: Optional[str] = Field(default=None, max_length=600)
    audio_duration_seconds: Optional[int] = Field(default=None, ge=0, le=180)
    sponsor_name: Optional[str] = Field(default=None, max_length=80)
    sponsor_description: Optional[str] = Field(default=None, max_length=280)
    sponsor_url: Optional[str] = Field(default=None, max_length=600)
    sponsor_image_url: Optional[str] = Field(default=None, max_length=600)
    sponsor_cta_label: Optional[str] = Field(default=None, max_length=32)

    @field_validator("cover_image_url", "audio_url", "sponsor_url", "sponsor_image_url")
    @classmethod
    def check_url(cls, value: Optional[str]) -> Optional[str]:
        return _validate_http_url(value)

    @field_validator("photo_urls")
    @classmethod
    def check_photo_urls(cls, value: Optional[list[str]]) -> Optional[list[str]]:
        if value is None:
            return None
        cleaned = []
        for item in value:
            valid = _validate_http_url(item)
            if valid and valid not in cleaned:
                cleaned.append(valid)
        if len(cleaned) > 4:
            raise ValueError("Maximum 4 photos are allowed per post.")
        return cleaned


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


class AuthorSubscriberResponse(BaseModel):
    id: str
    email: str
    status: str
    created_at: datetime


class NewsletterDispatchResponse(BaseModel):
    id: str
    post_id: str
    post_title: Optional[str] = None
    subject: str
    recipient_count: int
    status: str
    sent_at: datetime


class ReportCreate(BaseModel):
    reason: ReportReason
    details: str = Field(default="", max_length=1000)


class ReportResponse(BaseModel):
    id: str
    post_id: str
    post_title: Optional[str] = None
    post_slug: Optional[str] = None
    reason: ReportReason
    details: str = ""
    status: ReportStatus
    created_at: datetime


class ReportUpdate(BaseModel):
    status: ReportStatus


class AdminModerationUpdate(BaseModel):
    moderation_status: ModerationStatus
    moderation_note: Optional[str] = Field(default=None, max_length=400)


class AdminOverviewResponse(BaseModel):
    total_posts: int
    published_posts: int
    flagged_posts: int
    hidden_posts: int
    open_reports: int
    total_users: int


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
    subscribers_count: int = 0


class HealthResponse(BaseModel):
    status: str
    app: str
    mode: Literal["supabase", "demo"]
    supabase_configured: bool
    supabase_url: Optional[str] = None
