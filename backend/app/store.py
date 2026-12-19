from datetime import datetime, timezone
import math
from typing import Literal, Optional
from uuid import uuid4

from fastapi import HTTPException, status

from app.config import get_settings
from app.dependencies import AuthenticatedUser
from app.moderation import inspect_text, validate_photo_limit
from app.schemas import (
    AdminModerationUpdate,
    AdminOverviewResponse,
    AuthorStatsResponse,
    AuthorSubscriberResponse,
    AuthorSummary,
    CategoryResponse,
    CommentCreate,
    CommentResponse,
    LanguageCode,
    NewsletterDispatchResponse,
    NewsletterSubscribeResponse,
    PostCreate,
    PostDetail,
    PostListResponse,
    PostSort,
    PostSummary,
    PostUpdate,
    ProfileResponse,
    ProfileUpdate,
    ReportCreate,
    ReportResponse,
    ReportUpdate,
    TagResponse,
    ToggleResponse,
)
from app.seed_data import SEED_AUTHORS, SEED_CATEGORIES, SEED_COMMENTS, SEED_POSTS
from app.supabase_client import get_supabase_admin
from app.utils import (
    estimate_reading_time,
    generate_excerpt,
    normalize_tag_names,
    slugify,
    unique_slug,
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_dt(value: Optional[str]) -> datetime:
    if not value:
        return datetime.now(timezone.utc)
    if isinstance(value, datetime):
        return value
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _masked_author(row: dict) -> AuthorSummary:
    """Return a privacy-preserving anonymous author card so real identity never leaks."""
    pseudonym = (row.get("pseudonym") or "").strip() or "Anonymous Contributor"
    badge = (row.get("verified_role_badge") or "").strip() or None
    return AuthorSummary(
        id="anonymous",
        username="anonymous",
        display_name=pseudonym,
        bio="Verified contributor writing pseudonymously on Bahumukh to share candid long-form insights.",
        avatar_url=None,
        website_url=None,
        is_anonymous=True,
        is_verified=bool(badge),
        verified_role_badge=badge,
    )


def _photo_list(row: dict) -> list[str]:
    raw = row.get("photo_urls")
    if isinstance(raw, list):
        return [str(u) for u in raw if u][:4]
    return []


# ---------------------------------------------------------------------------
# In-memory Demo Store (ONLY active when Supabase keys are unset & non-prod)
# ---------------------------------------------------------------------------

class _DemoStore:
    def __init__(self) -> None:
        self.categories: list[dict] = [dict(c) for c in SEED_CATEGORIES]
        self.authors: dict[str, dict] = {a["id"]: dict(a) for a in SEED_AUTHORS}
        self.posts: list[dict] = []
        self.comments: list[dict] = []
        self.subscribers: set[str] = set()
        for raw in SEED_POSTS:
            p = dict(raw)
            p["language"] = "en"
            p["content_format"] = "markdown"
            p["is_anonymous"] = False
            p["pseudonym"] = None
            p["verified_role_badge"] = None
            p["audio_url"] = None
            p["audio_duration_seconds"] = None
            p["photo_urls"] = [p["cover_image_url"]] if p.get("cover_image_url") else []
            p["moderation_status"] = "approved"
            p["moderation_note"] = None
            p["reports_count"] = 0
            p["reading_time_minutes"] = estimate_reading_time(p["content"])
            p["created_at"] = p["published_at"]
            p["updated_at"] = p["published_at"]
            p["comments_count"] = 0
            self.posts.append(p)
        for c in SEED_COMMENTS:
            comment = dict(c)
            comment["updated_at"] = comment["created_at"]
            self.comments.append(comment)
        self._recount_comments()

    def _recount_comments(self) -> None:
        counts: dict[str, int] = {}
        for c in self.comments:
            counts[c["post_id"]] = counts.get(c["post_id"], 0) + 1
        for p in self.posts:
            p["comments_count"] = counts.get(p["id"], 0)

    def _cat_by_slug(self, slug: Optional[str]) -> Optional[CategoryResponse]:
        if not slug:
            return None
        for c in self.categories:
            if c["slug"] == slug:
                return CategoryResponse(**c, posts_count=0)
        return None

    def _author(self, author_id: str) -> AuthorSummary:
        raw = self.authors.get(author_id) or next(iter(self.authors.values()))
        return AuthorSummary(
            id=raw["id"],
            username=raw["username"],
            display_name=raw["display_name"],
            bio=raw.get("bio", ""),
            avatar_url=raw.get("avatar_url"),
            website_url=raw.get("website_url"),
        )

    def _to_summary(self, p: dict) -> PostSummary:
        return PostSummary(
            id=p["id"],
            title=p["title"],
            slug=p["slug"],
            excerpt=p["excerpt"],
            cover_image_url=p.get("cover_image_url"),
            language=p.get("language", "en"),
            content_format=p.get("content_format", "markdown"),
            status=p["status"],
            is_featured=bool(p.get("is_featured", False)),
            is_anonymous=bool(p.get("is_anonymous", False)),
            photo_urls=_photo_list(p),
            reading_time_minutes=p.get("reading_time_minutes", 1),
            views_count=p.get("views_count", 0),
            likes_count=p.get("likes_count", 0),
            comments_count=p.get("comments_count", 0),
            published_at=_parse_dt(p.get("published_at")) if p.get("published_at") else None,
            created_at=_parse_dt(p.get("created_at")),
            updated_at=_parse_dt(p.get("updated_at")),
            author=_masked_author(p) if p.get("is_anonymous") else self._author(p["author_id"]),
            category=self._cat_by_slug(p.get("category_slug")),
            tags=[TagResponse(id=f"tag-{slugify(t)}", name=t, slug=slugify(t), posts_count=0) for t in p.get("tags", [])],
        )

    def list_categories(self) -> list[CategoryResponse]:
        return [CategoryResponse(**c, posts_count=0) for c in self.categories]

    def list_tags(self) -> list[TagResponse]:
        seen: dict[str, tuple[str, int]] = {}
        for p in self.posts:
            for t in p.get("tags", []):
                s = slugify(t)
                name, cnt = seen.get(s, (t, 0))
                seen[s] = (name, cnt + 1)
        return [TagResponse(id=f"tag-{s}", name=n, slug=s, posts_count=c) for s, (n, c) in seen.items()]

    def list_posts(self, *, q=None, category=None, tag=None, author=None, language=None,
                   anonymous=None, has_audio=None, featured=None, sort="latest",
                   page=1, page_size=9) -> PostListResponse:
        items = [p for p in self.posts if p["status"] == "published"]
        if category:
            items = [p for p in items if p.get("category_slug") == category]
        if language:
            items = [p for p in items if p.get("language", "en") == language]
        if anonymous is not None:
            items = [p for p in items if bool(p.get("is_anonymous")) == anonymous]
        if has_audio:
            items = [p for p in items if bool(p.get("audio_url"))]
        if tag:
            ts = slugify(tag)
            items = [p for p in items if any(slugify(t) == ts for t in p.get("tags", []))]
        if author:
            items = [p for p in items if not p.get("is_anonymous") and self._author(p["author_id"]).username == author]
        if q:
            n = q.strip().lower()
            items = [p for p in items if n in p["title"].lower() or n in p["excerpt"].lower() or n in p["content"].lower()]
        total = len(items)
        start = (page - 1) * page_size
        return PostListResponse(
            items=[self._to_summary(p) for p in items[start:start + page_size]],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=max(1, math.ceil(total / page_size)),
        )

    def get_post_by_slug(self, slug: str) -> PostDetail:
        target = next((p for p in self.posts if p["slug"] == slug), None)
        if not target:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
        summary = self._to_summary(target)
        return PostDetail(**summary.model_dump(), content=target["content"], related_posts=[])

    def list_comments(self, post_id: str) -> list[CommentResponse]:
        return []

    def get_profile_by_username(self, username: str) -> ProfileResponse:
        a = next((x for x in self.authors.values() if x["username"] == username), None)
        if not a:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Author not found.")
        return ProfileResponse(
            id=a["id"], username=a["username"], display_name=a["display_name"],
            bio=a.get("bio", ""), avatar_url=a.get("avatar_url"),
            website_url=a.get("website_url"), created_at=_parse_dt(a["created_at"]),
        )

    def subscribe_newsletter(self, email: str) -> NewsletterSubscribeResponse:
        norm = email.strip().lower()
        already = norm in self.subscribers
        self.subscribers.add(norm)
        return NewsletterSubscribeResponse(
            email=norm,
            message="You are subscribed (demo mode)." if not already else "Already subscribed.",
            already_subscribed=already,
        )


_demo_store = _DemoStore()


# ---------------------------------------------------------------------------
# Live Supabase helpers
# ---------------------------------------------------------------------------

def _require_supabase():
    client = get_supabase_admin()
    if not client:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase credentials are not configured yet. Check backend/.env.",
        )
    return client


def _ensure_profile(client, user: AuthenticatedUser) -> dict:
    existing = client.table("profiles").select("*").eq("id", user.id).limit(1).execute()
    if existing.data:
        return existing.data[0]
    base_username = slugify(user.username, max_length=24).replace("-", "_")
    if len(base_username) < 3:
        base_username = "writer"
    candidate = base_username
    taken = client.table("profiles").select("username").ilike("username", f"{base_username}%").execute()
    existing_names = {row["username"] for row in (taken.data or [])}
    idx = 1
    while candidate in existing_names:
        candidate = f"{base_username[:24]}_{idx}"
        idx += 1
    inserted = client.table("profiles").insert({
        "id": user.id,
        "username": candidate,
        "display_name": user.display_name,
    }).execute()
    return inserted.data[0]


def _hydrate_posts(
    client,
    rows: list[dict],
    current_user_id: Optional[str] = None,
    *,
    mask_anonymous: bool = True,
) -> list[PostSummary]:
    if not rows:
        return []

    post_ids = [r["id"] for r in rows]
    author_ids = list({r["author_id"] for r in rows if r.get("author_id")})
    category_ids = list({r["category_id"] for r in rows if r.get("category_id")})

    authors_map: dict[str, AuthorSummary] = {}
    if author_ids:
        aresp = (
            client.table("profiles")
            .select("id,username,display_name,bio,avatar_url,website_url,is_verified,verified_role_badge")
            .in_("id", author_ids)
            .execute()
        )
        for a in aresp.data or []:
            authors_map[a["id"]] = AuthorSummary(**a)

    cats_map: dict[str, CategoryResponse] = {}
    if category_ids:
        cresp = client.table("categories").select("id,name,slug,description,accent_color").in_("id", category_ids).execute()
        for c in cresp.data or []:
            cats_map[c["id"]] = CategoryResponse(**c, posts_count=0)

    tags_by_post: dict[str, list[TagResponse]] = {pid: [] for pid in post_ids}
    pt_resp = client.table("post_tags").select("post_id,tags(id,name,slug)").in_("post_id", post_ids).execute()
    for row in pt_resp.data or []:
        t = row.get("tags")
        if t:
            tags_by_post[row["post_id"]].append(TagResponse(**t, posts_count=0))

    liked_ids: set[str] = set()
    bookmarked_ids: set[str] = set()
    if current_user_id:
        lresp = client.table("post_likes").select("post_id").eq("user_id", current_user_id).in_("post_id", post_ids).execute()
        liked_ids = {r["post_id"] for r in (lresp.data or [])}
        bresp = client.table("bookmarks").select("post_id").eq("user_id", current_user_id).in_("post_id", post_ids).execute()
        bookmarked_ids = {r["post_id"] for r in (bresp.data or [])}

    summaries: list[PostSummary] = []
    for r in rows:
        is_anon = bool(r.get("is_anonymous", False))
        if is_anon and mask_anonymous:
            author = _masked_author(r)
        else:
            author = authors_map.get(r["author_id"]) or AuthorSummary(
                id=r["author_id"], username="writer", display_name="Writer"
            )

        summaries.append(
            PostSummary(
                id=r["id"],
                title=r["title"],
                slug=r["slug"],
                excerpt=r.get("excerpt") or "",
                cover_image_url=r.get("cover_image_url"),
                language=r.get("language") or "en",
                content_format=r.get("content_format") or "html",
                status=r["status"],
                is_featured=bool(r.get("is_featured", False)),
                is_anonymous=is_anon,
                pseudonym=r.get("pseudonym") if (not mask_anonymous or is_anon) else None,
                verified_role_badge=r.get("verified_role_badge"),
                audio_url=r.get("audio_url"),
                audio_duration_seconds=r.get("audio_duration_seconds"),
                photo_urls=_photo_list(r),
                sponsor_name=r.get("sponsor_name"),
                sponsor_description=r.get("sponsor_description"),
                sponsor_url=r.get("sponsor_url"),
                sponsor_image_url=r.get("sponsor_image_url"),
                sponsor_cta_label=r.get("sponsor_cta_label") or "Learn more",
                moderation_status=r.get("moderation_status") or "approved",
                moderation_note=r.get("moderation_note") if not mask_anonymous else None,
                reports_count=r.get("reports_count") or 0,
                reading_time_minutes=r.get("reading_time_minutes", 1),
                views_count=r.get("views_count", 0),
                likes_count=r.get("likes_count", 0),
                comments_count=r.get("comments_count", 0),
                published_at=_parse_dt(r["published_at"]) if r.get("published_at") else None,
                created_at=_parse_dt(r["created_at"]),
                updated_at=_parse_dt(r["updated_at"]),
                author=author,
                category=cats_map.get(r["category_id"]) if r.get("category_id") else None,
                tags=tags_by_post.get(r["id"], []),
                liked_by_me=r["id"] in liked_ids,
                bookmarked_by_me=r["id"] in bookmarked_ids,
            )
        )
    return summaries


def _sync_post_tags(client, post_id: str, tag_names: list[str]) -> None:
    cleaned = normalize_tag_names(tag_names)
    client.table("post_tags").delete().eq("post_id", post_id).execute()
    if not cleaned:
        return
    slugs = [slugify(name, max_length=32) for name in cleaned]
    existing_resp = client.table("tags").select("id,slug").in_("slug", slugs).execute()
    slug_to_id = {row["slug"]: row["id"] for row in (existing_resp.data or [])}

    for name, slug in zip(cleaned, slugs):
        if slug not in slug_to_id:
            inserted = client.table("tags").upsert({"name": name, "slug": slug}, on_conflict="slug").execute()
            if inserted.data:
                slug_to_id[slug] = inserted.data[0]["id"]

    links = [{"post_id": post_id, "tag_id": slug_to_id[s]} for s in slugs if s in slug_to_id]
    if links:
        client.table("post_tags").insert(links).execute()


def _resolve_category_id(client, category_slug: Optional[str]) -> Optional[str]:
    if not category_slug:
        return None
    resp = client.table("categories").select("id").eq("slug", category_slug).limit(1).execute()
    return resp.data[0]["id"] if resp.data else None


# ---------------------------------------------------------------------------
# Public Taxonomy
# ---------------------------------------------------------------------------

def list_categories() -> list[CategoryResponse]:
    if get_settings().demo_mode:
        return _demo_store.list_categories()
    client = _require_supabase()
    cats = client.table("categories").select("*").order("name").execute().data or []
    posts = (
        client.table("posts")
        .select("category_id")
        .eq("status", "published")
        .neq("moderation_status", "hidden")
        .execute()
        .data
        or []
    )
    counts: dict[str, int] = {}
    for p in posts:
        if p.get("category_id"):
            counts[p["category_id"]] = counts.get(p["category_id"], 0) + 1
    return [CategoryResponse(**c, posts_count=counts.get(c["id"], 0)) for c in cats]


def list_tags() -> list[TagResponse]:
    if get_settings().demo_mode:
        return _demo_store.list_tags()
    client = _require_supabase()
    tags = client.table("tags").select("*").order("name").execute().data or []
    links = (
        client.table("post_tags")
        .select("tag_id,posts!inner(status,moderation_status)")
        .eq("posts.status", "published")
        .neq("posts.moderation_status", "hidden")
        .execute()
        .data
        or []
    )
    counts: dict[str, int] = {}
    for l in links:
        counts[l["tag_id"]] = counts.get(l["tag_id"], 0) + 1
    result = [TagResponse(**t, posts_count=counts.get(t["id"], 0)) for t in tags]
    result.sort(key=lambda t: (-t.posts_count, t.name.lower()))
    return result


# ---------------------------------------------------------------------------
# Posts
# ---------------------------------------------------------------------------

def list_posts(
    *,
    q: Optional[str] = None,
    category: Optional[str] = None,
    tag: Optional[str] = None,
    author: Optional[str] = None,
    language: Optional[LanguageCode] = None,
    anonymous: Optional[bool] = None,
    has_audio: Optional[bool] = None,
    featured: Optional[bool] = None,
    sort: PostSort = "latest",
    page: int = 1,
    page_size: int = 9,
    current_user_id: Optional[str] = None,
) -> PostListResponse:
    if get_settings().demo_mode:
        return _demo_store.list_posts(
            q=q, category=category, tag=tag, author=author, language=language,
            anonymous=anonymous, has_audio=has_audio, featured=featured,
            sort=sort, page=page, page_size=page_size,
        )

    client = _require_supabase()
    query = (
        client.table("posts")
        .select("*", count="exact")
        .eq("status", "published")
        .neq("moderation_status", "hidden")
    )

    if category:
        cat_id = _resolve_category_id(client, category)
        if not cat_id:
            return PostListResponse(items=[], total=0, page=page, page_size=page_size, total_pages=1)
        query = query.eq("category_id", cat_id)

    if language:
        query = query.eq("language", language)

    if anonymous is not None:
        query = query.eq("is_anonymous", anonymous)

    if has_audio:
        query = query.not_.is_("audio_url", "null")

    if author:
        prof = client.table("profiles").select("id").eq("username", author).limit(1).execute()
        if not prof.data:
            return PostListResponse(items=[], total=0, page=page, page_size=page_size, total_pages=1)
        # Never show anonymous posts on an author's public profile page!
        query = query.eq("author_id", prof.data[0]["id"]).eq("is_anonymous", False)

    if tag:
        tag_slug = slugify(tag)
        tresp = client.table("tags").select("id").eq("slug", tag_slug).limit(1).execute()
        if not tresp.data:
            return PostListResponse(items=[], total=0, page=page, page_size=page_size, total_pages=1)
        pt = client.table("post_tags").select("post_id").eq("tag_id", tresp.data[0]["id"]).execute()
        pids = [r["post_id"] for r in (pt.data or [])]
        if not pids:
            return PostListResponse(items=[], total=0, page=page, page_size=page_size, total_pages=1)
        query = query.in_("id", pids)

    if featured is not None:
        query = query.eq("is_featured", featured)

    if q and q.strip():
        needle = q.strip().replace(",", " ")
        query = query.or_(f"title.ilike.%{needle}%,excerpt.ilike.%{needle}%,content.ilike.%{needle}%")

    if sort == "popular":
        query = query.order("views_count", desc=True).order("likes_count", desc=True)
    elif sort == "trending":
        query = query.order("likes_count", desc=True).order("comments_count", desc=True).order("views_count", desc=True)
    else:
        query = query.order("published_at", desc=True)

    start = (page - 1) * page_size
    end = start + page_size - 1
    resp = query.range(start, end).execute()

    rows = resp.data or []
    total = resp.count if resp.count is not None else len(rows)
    return PostListResponse(
        items=_hydrate_posts(client, rows, current_user_id=current_user_id, mask_anonymous=True),
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


def get_post_by_slug(slug: str, current_user_id: Optional[str] = None) -> PostDetail:
    if get_settings().demo_mode:
        return _demo_store.get_post_by_slug(slug)

    client = _require_supabase()
    resp = client.table("posts").select("*").eq("slug", slug).limit(1).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    row = resp.data[0]
    is_owner = current_user_id is not None and row["author_id"] == current_user_id
    if row["status"] != "published" and not is_owner:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    if row.get("moderation_status") == "hidden" and not is_owner:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This post has been hidden by moderation.")

    summary = _hydrate_posts(client, [row], current_user_id=current_user_id, mask_anonymous=not is_owner)[0]
    # Keep anonymous visual card on public reader view even for owner unless editing
    if row.get("is_anonymous") and not is_owner:
        summary.author = _masked_author(row)

    rel_query = (
        client.table("posts")
        .select("*")
        .eq("status", "published")
        .neq("moderation_status", "hidden")
        .neq("id", row["id"])
        .order("likes_count", desc=True)
        .limit(6)
    )
    rel_rows: list[dict] = []
    if row.get("category_id"):
        same_cat = (
            client.table("posts")
            .select("*")
            .eq("status", "published")
            .neq("moderation_status", "hidden")
            .eq("category_id", row["category_id"])
            .neq("id", row["id"])
            .order("published_at", desc=True)
            .limit(3)
            .execute()
        )
        rel_rows = same_cat.data or []
    if len(rel_rows) < 3:
        existing = {r["id"] for r in rel_rows}
        for fr in (rel_query.execute().data or []):
            if fr["id"] not in existing and len(rel_rows) < 3:
                rel_rows.append(fr)

    related = _hydrate_posts(client, rel_rows, current_user_id=current_user_id, mask_anonymous=True)
    return PostDetail(**summary.model_dump(), content=row.get("content", ""), related_posts=related)


def get_post_by_id_for_author(post_id: str, user: AuthenticatedUser) -> PostDetail:
    client = _require_supabase()
    resp = client.table("posts").select("*").eq("id", post_id).limit(1).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    row = resp.data[0]
    if row["author_id"] != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only edit your own posts.")
    summary = _hydrate_posts(client, [row], current_user_id=user.id, mask_anonymous=False)[0]
    return PostDetail(**summary.model_dump(), content=row.get("content", ""), related_posts=[])


def create_post(payload: PostCreate, user: AuthenticatedUser) -> PostDetail:
    client = _require_supabase()
    profile = _ensure_profile(client, user)

    ok, photo_err = validate_photo_limit(payload.photo_urls, payload.content)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=photo_err)

    mod = inspect_text(
        payload.title, payload.excerpt, payload.content,
        payload.pseudonym, payload.sponsor_name, payload.sponsor_description,
    )
    if mod.severe and payload.status == "published":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Post blocked by automated moderation: {mod.note}",
        )

    base_slug = slugify(payload.title)
    existing = client.table("posts").select("slug").ilike("slug", f"{base_slug}%").execute()
    slug = unique_slug(payload.title, {r["slug"] for r in (existing.data or [])})

    category_id = _resolve_category_id(client, payload.category_slug)
    excerpt = (payload.excerpt or "").strip() or generate_excerpt(payload.content)
    reading_time = estimate_reading_time(payload.content)
    now_iso = _now_iso()

    cover_url = payload.cover_image_url or (payload.photo_urls[0] if payload.photo_urls else None)
    badge = payload.verified_role_badge or (profile.get("verified_role_badge") if payload.is_anonymous else None)

    row_data = {
        "author_id": user.id,
        "category_id": category_id,
        "title": payload.title.strip(),
        "slug": slug,
        "excerpt": excerpt,
        "content": payload.content,
        "content_format": payload.content_format,
        "language": payload.language,
        "cover_image_url": cover_url,
        "photo_urls": payload.photo_urls,
        "status": payload.status,
        "is_featured": payload.is_featured,
        "is_anonymous": payload.is_anonymous,
        "pseudonym": (payload.pseudonym or "").strip() or None if payload.is_anonymous else None,
        "verified_role_badge": badge.strip() if badge else None,
        "audio_url": payload.audio_url,
        "audio_duration_seconds": payload.audio_duration_seconds,
        "sponsor_name": (payload.sponsor_name or "").strip() or None,
        "sponsor_description": (payload.sponsor_description or "").strip() or None,
        "sponsor_url": payload.sponsor_url,
        "sponsor_image_url": payload.sponsor_image_url,
        "sponsor_cta_label": (payload.sponsor_cta_label or "Learn more").strip(),
        "moderation_status": "flagged" if mod.flagged else "approved",
        "moderation_note": mod.note,
        "reading_time_minutes": reading_time,
        "published_at": now_iso if payload.status == "published" else None,
    }
    inserted = client.table("posts").insert(row_data).execute()
    if not inserted.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create post.")
    created = inserted.data[0]
    _sync_post_tags(client, created["id"], payload.tags)

    summary = _hydrate_posts(client, [created], current_user_id=user.id, mask_anonymous=False)[0]
    return PostDetail(**summary.model_dump(), content=created["content"], related_posts=[])


def update_post(post_id: str, payload: PostUpdate, user: AuthenticatedUser) -> PostDetail:
    client = _require_supabase()
    existing_resp = client.table("posts").select("*").eq("id", post_id).limit(1).execute()
    if not existing_resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    current = existing_resp.data[0]
    if current["author_id"] != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only modify your own posts.")

    next_photos = payload.photo_urls if payload.photo_urls is not None else _photo_list(current)
    next_content = payload.content if payload.content is not None else current.get("content", "")
    ok, photo_err = validate_photo_limit(next_photos, next_content)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=photo_err)

    next_status = payload.status if payload.status is not None else current["status"]
    mod = inspect_text(
        payload.title if payload.title is not None else current.get("title"),
        payload.excerpt if payload.excerpt is not None else current.get("excerpt"),
        next_content,
        payload.pseudonym if payload.pseudonym is not None else current.get("pseudonym"),
        payload.sponsor_name if payload.sponsor_name is not None else current.get("sponsor_name"),
        payload.sponsor_description if payload.sponsor_description is not None else current.get("sponsor_description"),
    )
    if mod.severe and next_status == "published":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Post blocked by automated moderation: {mod.note}",
        )

    updates: dict = {}
    simple_fields = [
        "content_format", "language", "is_featured", "is_anonymous",
        "verified_role_badge", "audio_url", "audio_duration_seconds",
        "sponsor_name", "sponsor_description", "sponsor_url", "sponsor_image_url",
        "sponsor_cta_label", "photo_urls", "cover_image_url",
    ]
    for field in simple_fields:
        if field in payload.model_fields_set:
            val = getattr(payload, field)
            if isinstance(val, str):
                val = val.strip() or None
            updates[field] = val

    if payload.title is not None:
        updates["title"] = payload.title.strip()
    if payload.content is not None:
        updates["content"] = payload.content
        updates["reading_time_minutes"] = estimate_reading_time(payload.content)
    if payload.excerpt is not None:
        updates["excerpt"] = payload.excerpt.strip() or generate_excerpt(next_content)
    elif payload.content is not None and not current.get("excerpt"):
        updates["excerpt"] = generate_excerpt(next_content)
    if "category_slug" in payload.model_fields_set:
        updates["category_id"] = _resolve_category_id(client, payload.category_slug)
    if "pseudonym" in payload.model_fields_set:
        updates["pseudonym"] = (payload.pseudonym or "").strip() or None
    if payload.status is not None:
        updates["status"] = payload.status
        if payload.status == "published" and not current.get("published_at"):
            updates["published_at"] = _now_iso()

    if mod.flagged and current.get("moderation_status") != "hidden":
        updates["moderation_status"] = "flagged"
        updates["moderation_note"] = mod.note

    if updates:
        resp = client.table("posts").update(updates).eq("id", post_id).execute()
        updated = resp.data[0]
    else:
        updated = current

    if payload.tags is not None:
        _sync_post_tags(client, post_id, payload.tags)

    summary = _hydrate_posts(client, [updated], current_user_id=user.id, mask_anonymous=False)[0]
    return PostDetail(**summary.model_dump(), content=updated["content"], related_posts=[])


def delete_post(post_id: str, user: AuthenticatedUser) -> None:
    client = _require_supabase()
    existing = client.table("posts").select("id,author_id").eq("id", post_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    if existing.data[0]["author_id"] != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only delete your own posts.")
    client.table("posts").delete().eq("id", post_id).execute()


def increment_views(post_id: str) -> int:
    if get_settings().demo_mode:
        return 1
    client = _require_supabase()
    resp = client.rpc("increment_post_views", {"p_post_id": post_id}).execute()
    return int(resp.data or 0)


def toggle_like(post_id: str, user: AuthenticatedUser) -> ToggleResponse:
    client = _require_supabase()
    _ensure_profile(client, user)
    post = client.table("posts").select("id,likes_count,status").eq("id", post_id).limit(1).execute()
    if not post.data or post.data[0]["status"] != "published":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    existing = client.table("post_likes").select("post_id").eq("post_id", post_id).eq("user_id", user.id).limit(1).execute()
    if existing.data:
        client.table("post_likes").delete().eq("post_id", post_id).eq("user_id", user.id).execute()
        active = False
    else:
        client.table("post_likes").insert({"post_id": post_id, "user_id": user.id}).execute()
        active = True
    refreshed = client.table("posts").select("likes_count").eq("id", post_id).limit(1).execute()
    return ToggleResponse(active=active, count=refreshed.data[0]["likes_count"] if refreshed.data else 0)


def toggle_bookmark(post_id: str, user: AuthenticatedUser) -> ToggleResponse:
    client = _require_supabase()
    _ensure_profile(client, user)
    post = client.table("posts").select("id,status").eq("id", post_id).limit(1).execute()
    if not post.data or post.data[0]["status"] != "published":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    existing = client.table("bookmarks").select("post_id").eq("post_id", post_id).eq("user_id", user.id).limit(1).execute()
    if existing.data:
        client.table("bookmarks").delete().eq("post_id", post_id).eq("user_id", user.id).execute()
        active = False
    else:
        client.table("bookmarks").insert({"post_id": post_id, "user_id": user.id}).execute()
        active = True
    total_resp = client.table("bookmarks").select("post_id", count="exact").eq("user_id", user.id).execute()
    return ToggleResponse(active=active, count=total_resp.count or 0)


def list_my_posts(user: AuthenticatedUser) -> list[PostSummary]:
    client = _require_supabase()
    _ensure_profile(client, user)
    resp = client.table("posts").select("*").eq("author_id", user.id).order("updated_at", desc=True).execute()
    return _hydrate_posts(client, resp.data or [], current_user_id=user.id, mask_anonymous=False)


def list_my_bookmarks(user: AuthenticatedUser) -> list[PostSummary]:
    client = _require_supabase()
    _ensure_profile(client, user)
    bresp = client.table("bookmarks").select("post_id,created_at").eq("user_id", user.id).order("created_at", desc=True).execute()
    pids = [r["post_id"] for r in (bresp.data or [])]
    if not pids:
        return []
    presp = client.table("posts").select("*").in_("id", pids).eq("status", "published").neq("moderation_status", "hidden").execute()
    rows_by_id = {r["id"]: r for r in (presp.data or [])}
    ordered = [rows_by_id[pid] for pid in pids if pid in rows_by_id]
    return _hydrate_posts(client, ordered, current_user_id=user.id, mask_anonymous=True)


def get_my_stats(user: AuthenticatedUser) -> AuthorStatsResponse:
    client = _require_supabase()
    _ensure_profile(client, user)
    rows = client.table("posts").select("status,views_count,likes_count,comments_count").eq("author_id", user.id).execute().data or []
    bresp = client.table("bookmarks").select("post_id", count="exact").eq("user_id", user.id).execute()
    sresp = client.table("author_subscribers").select("id", count="exact").eq("author_id", user.id).eq("status", "active").execute()
    return AuthorStatsResponse(
        total_posts=len(rows),
        published_posts=sum(1 for r in rows if r["status"] == "published"),
        draft_posts=sum(1 for r in rows if r["status"] == "draft"),
        total_views=sum(r.get("views_count", 0) for r in rows),
        total_likes=sum(r.get("likes_count", 0) for r in rows),
        total_comments=sum(r.get("comments_count", 0) for r in rows),
        bookmarks_count=bresp.count or 0,
        subscribers_count=sresp.count or 0,
    )


# ---------------------------------------------------------------------------
# Comments (with profanity/spam filter)
# ---------------------------------------------------------------------------

def list_comments(post_id: str) -> list[CommentResponse]:
    if get_settings().demo_mode:
        return _demo_store.list_comments(post_id)
    client = _require_supabase()
    resp = (
        client.table("comments")
        .select("id,post_id,author_id,parent_id,content,created_at,updated_at")
        .eq("post_id", post_id)
        .order("created_at", desc=False)
        .execute()
    )
    rows = resp.data or []
    author_ids = list({r["author_id"] for r in rows})
    authors_map: dict[str, AuthorSummary] = {}
    if author_ids:
        aresp = client.table("profiles").select("id,username,display_name,bio,avatar_url,website_url,is_verified,verified_role_badge").in_("id", author_ids).execute()
        for a in aresp.data or []:
            authors_map[a["id"]] = AuthorSummary(**a)

    nodes: dict[str, CommentResponse] = {}
    roots: list[CommentResponse] = []
    for r in rows:
        author = authors_map.get(r["author_id"]) or AuthorSummary(
            id=r["author_id"], username="reader", display_name="Reader"
        )
        node = CommentResponse(
            id=r["id"], post_id=r["post_id"], parent_id=r.get("parent_id"),
            content=r["content"], created_at=_parse_dt(r["created_at"]),
            updated_at=_parse_dt(r["updated_at"]), author=author, replies=[],
        )
        nodes[node.id] = node
        if node.parent_id and node.parent_id in nodes:
            nodes[node.parent_id].replies.append(node)
        else:
            roots.append(node)
    return roots


def create_comment(post_id: str, payload: CommentCreate, user: AuthenticatedUser) -> CommentResponse:
    mod = inspect_text(payload.content)
    if mod.flagged:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Comment blocked by community filter: {mod.note}",
        )
    client = _require_supabase()
    profile = _ensure_profile(client, user)
    post = client.table("posts").select("id,status").eq("id", post_id).limit(1).execute()
    if not post.data or post.data[0]["status"] != "published":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    if payload.parent_id:
        parent = client.table("comments").select("id,post_id").eq("id", payload.parent_id).limit(1).execute()
        if not parent.data or parent.data[0]["post_id"] != post_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid parent comment.")

    inserted = client.table("comments").insert({
        "post_id": post_id, "author_id": user.id,
        "parent_id": payload.parent_id, "content": payload.content,
    }).execute()
    row = inserted.data[0]
    return CommentResponse(
        id=row["id"], post_id=row["post_id"], parent_id=row.get("parent_id"),
        content=row["content"], created_at=_parse_dt(row["created_at"]),
        updated_at=_parse_dt(row["updated_at"]),
        author=AuthorSummary(
            id=profile["id"], username=profile["username"], display_name=profile["display_name"],
            bio=profile.get("bio", ""), avatar_url=profile.get("avatar_url"),
            website_url=profile.get("website_url"),
            is_verified=bool(profile.get("is_verified", False)),
            verified_role_badge=profile.get("verified_role_badge"),
        ),
        replies=[],
    )


def delete_comment(comment_id: str, user: AuthenticatedUser) -> None:
    client = _require_supabase()
    existing = client.table("comments").select("id,author_id").eq("id", comment_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found.")
    if existing.data[0]["author_id"] != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only delete your own comments.")
    client.table("comments").delete().eq("id", comment_id).execute()


# ---------------------------------------------------------------------------
# Profiles
# ---------------------------------------------------------------------------

def get_my_profile(user: AuthenticatedUser) -> ProfileResponse:
    client = _require_supabase()
    profile = _ensure_profile(client, user)
    stats = get_my_stats(user)
    return ProfileResponse(
        id=profile["id"], username=profile["username"], display_name=profile["display_name"],
        bio=profile.get("bio", ""), avatar_url=profile.get("avatar_url"),
        website_url=profile.get("website_url"), role=profile.get("role", "author"),
        is_verified=bool(profile.get("is_verified", False)),
        verified_role_badge=profile.get("verified_role_badge"),
        posts_count=stats.published_posts, subscribers_count=stats.subscribers_count,
        total_views=stats.total_views, total_likes=stats.total_likes,
        created_at=_parse_dt(profile["created_at"]),
    )


def update_my_profile(payload: ProfileUpdate, user: AuthenticatedUser) -> ProfileResponse:
    client = _require_supabase()
    _ensure_profile(client, user)
    updates = payload.model_dump(exclude_unset=True)
    if "username" in updates and updates["username"] is not None:
        clash = client.table("profiles").select("id").eq("username", updates["username"]).neq("id", user.id).limit(1).execute()
        if clash.data:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username is already taken.")
    if updates:
        client.table("profiles").update(updates).eq("id", user.id).execute()
    return get_my_profile(user)


def get_profile_by_username(username: str) -> ProfileResponse:
    if get_settings().demo_mode:
        return _demo_store.get_profile_by_username(username)
    client = _require_supabase()
    resp = client.table("profiles").select("*").eq("username", username).limit(1).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Author not found.")
    profile = resp.data[0]
    posts = (
        client.table("posts")
        .select("views_count,likes_count")
        .eq("author_id", profile["id"])
        .eq("status", "published")
        .eq("is_anonymous", False)
        .neq("moderation_status", "hidden")
        .execute()
        .data
        or []
    )
    subs = client.table("author_subscribers").select("id", count="exact").eq("author_id", profile["id"]).eq("status", "active").execute()
    return ProfileResponse(
        id=profile["id"], username=profile["username"], display_name=profile["display_name"],
        bio=profile.get("bio", ""), avatar_url=profile.get("avatar_url"),
        website_url=profile.get("website_url"), role=profile.get("role", "author"),
        is_verified=bool(profile.get("is_verified", False)),
        verified_role_badge=profile.get("verified_role_badge"),
        posts_count=len(posts), subscribers_count=subs.count or 0,
        total_views=sum(p.get("views_count", 0) for p in posts),
        total_likes=sum(p.get("likes_count", 0) for p in posts),
        created_at=_parse_dt(profile["created_at"]),
    )


# ---------------------------------------------------------------------------
# Newsletter (Platform + Author-Owned Lists + Dispatches)
# ---------------------------------------------------------------------------

def subscribe_newsletter(email: str) -> NewsletterSubscribeResponse:
    if get_settings().demo_mode:
        return _demo_store.subscribe_newsletter(email)
    client = _require_supabase()
    normalized = email.strip().lower()
    existing = client.table("newsletter_subscribers").select("id").eq("email", normalized).limit(1).execute()
    if existing.data:
        return NewsletterSubscribeResponse(
            email=normalized, message="You are already subscribed to the Bahumukh dispatch.", already_subscribed=True
        )
    client.table("newsletter_subscribers").insert({"email": normalized}).execute()
    return NewsletterSubscribeResponse(
        email=normalized, message="Welcome aboard! You will receive our best new stories.", already_subscribed=False
    )


def subscribe_to_author(username: str, email: str) -> NewsletterSubscribeResponse:
    client = _require_supabase()
    prof = client.table("profiles").select("id,display_name").eq("username", username).limit(1).execute()
    if not prof.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Author not found.")
    author_id = prof.data[0]["id"]
    display_name = prof.data[0]["display_name"]
    normalized = email.strip().lower()
    existing = (
        client.table("author_subscribers")
        .select("id")
        .eq("author_id", author_id)
        .eq("email", normalized)
        .limit(1)
        .execute()
    )
    if existing.data:
        return NewsletterSubscribeResponse(
            email=normalized,
            message=f"You are already subscribed to {display_name}'s newsletter.",
            already_subscribed=True,
        )
    client.table("author_subscribers").insert({"author_id": author_id, "email": normalized}).execute()
    return NewsletterSubscribeResponse(
        email=normalized,
        message=f"Subscribed to {display_name}'s newsletter!",
        already_subscribed=False,
    )


def list_my_subscribers(user: AuthenticatedUser) -> list[AuthorSubscriberResponse]:
    client = _require_supabase()
    resp = (
        client.table("author_subscribers")
        .select("id,email,status,created_at")
        .eq("author_id", user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return [
        AuthorSubscriberResponse(
            id=r["id"], email=r["email"], status=r["status"], created_at=_parse_dt(r["created_at"])
        )
        for r in (resp.data or [])
    ]


def delete_my_subscriber(subscriber_id: str, user: AuthenticatedUser) -> None:
    client = _require_supabase()
    client.table("author_subscribers").delete().eq("id", subscriber_id).eq("author_id", user.id).execute()


def dispatch_post_newsletter(post_id: str, user: AuthenticatedUser) -> NewsletterDispatchResponse:
    client = _require_supabase()
    post_resp = client.table("posts").select("id,author_id,title,status").eq("id", post_id).limit(1).execute()
    if not post_resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    post = post_resp.data[0]
    if post["author_id"] != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only dispatch your own posts.")
    if post["status"] != "published":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Publish this post before sending as a newsletter.")

    subs = client.table("author_subscribers").select("id", count="exact").eq("author_id", user.id).eq("status", "active").execute()
    recipient_count = subs.count or 0
    inserted = client.table("newsletter_dispatches").insert({
        "post_id": post_id,
        "author_id": user.id,
        "subject": post["title"],
        "recipient_count": recipient_count,
        "status": "sent",
    }).execute()
    row = inserted.data[0]
    return NewsletterDispatchResponse(
        id=row["id"], post_id=row["post_id"], post_title=post["title"],
        subject=row["subject"], recipient_count=row["recipient_count"],
        status=row["status"], sent_at=_parse_dt(row["sent_at"]),
    )


def list_my_dispatches(user: AuthenticatedUser) -> list[NewsletterDispatchResponse]:
    client = _require_supabase()
    resp = (
        client.table("newsletter_dispatches")
        .select("id,post_id,subject,recipient_count,status,sent_at")
        .eq("author_id", user.id)
        .order("sent_at", desc=True)
        .execute()
    )
    return [
        NewsletterDispatchResponse(
            id=r["id"], post_id=r["post_id"], post_title=r["subject"],
            subject=r["subject"], recipient_count=r["recipient_count"],
            status=r["status"], sent_at=_parse_dt(r["sent_at"]),
        )
        for r in (resp.data or [])
    ]


# ---------------------------------------------------------------------------
# Post Reporting & Admin Moderation
# ---------------------------------------------------------------------------

def report_post(post_id: str, payload: ReportCreate, reporter_id: Optional[str] = None) -> ReportResponse:
    client = _require_supabase()
    post = client.table("posts").select("id,title,slug,status").eq("id", post_id).limit(1).execute()
    if not post.data or post.data[0]["status"] != "published":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    inserted = client.table("post_reports").insert({
        "post_id": post_id,
        "reporter_id": reporter_id,
        "reason": payload.reason,
        "details": payload.details.strip(),
        "status": "open",
    }).execute()
    row = inserted.data[0]
    # Auto-flag post once it receives reports
    client.table("posts").update({"moderation_status": "flagged"}).eq("id", post_id).eq("moderation_status", "approved").execute()
    return ReportResponse(
        id=row["id"], post_id=row["post_id"],
        post_title=post.data[0]["title"], post_slug=post.data[0]["slug"],
        reason=row["reason"], details=row.get("details", ""),
        status=row["status"], created_at=_parse_dt(row["created_at"]),
    )


def get_admin_overview() -> AdminOverviewResponse:
    client = _require_supabase()
    posts = client.table("posts").select("status,moderation_status").execute().data or []
    reports = client.table("post_reports").select("id", count="exact").eq("status", "open").execute()
    users = client.table("profiles").select("id", count="exact").execute()
    return AdminOverviewResponse(
        total_posts=len(posts),
        published_posts=sum(1 for p in posts if p["status"] == "published"),
        flagged_posts=sum(1 for p in posts if p.get("moderation_status") == "flagged"),
        hidden_posts=sum(1 for p in posts if p.get("moderation_status") == "hidden"),
        open_reports=reports.count or 0,
        total_users=users.count or 0,
    )


def list_admin_posts() -> list[PostSummary]:
    client = _require_supabase()
    resp = client.table("posts").select("*").order("reports_count", desc=True).order("updated_at", desc=True).limit(100).execute()
    return _hydrate_posts(client, resp.data or [], mask_anonymous=False)


def moderate_post(post_id: str, payload: AdminModerationUpdate) -> PostSummary:
    client = _require_supabase()
    existing = client.table("posts").select("id").eq("id", post_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    resp = client.table("posts").update({
        "moderation_status": payload.moderation_status,
        "moderation_note": payload.moderation_note,
    }).eq("id", post_id).execute()
    if payload.moderation_status in {"approved", "hidden"}:
        client.table("post_reports").update({"status": "reviewed"}).eq("post_id", post_id).eq("status", "open").execute()
    return _hydrate_posts(client, [resp.data[0]], mask_anonymous=False)[0]


def admin_delete_post(post_id: str) -> None:
    client = _require_supabase()
    client.table("posts").delete().eq("id", post_id).execute()


def list_admin_reports() -> list[ReportResponse]:
    client = _require_supabase()
    resp = client.table("post_reports").select("id,post_id,reason,details,status,created_at,posts(title,slug)").order("created_at", desc=True).limit(100).execute()
    items: list[ReportResponse] = []
    for r in resp.data or []:
        p = r.get("posts") or {}
        items.append(
            ReportResponse(
                id=r["id"], post_id=r["post_id"],
                post_title=p.get("title"), post_slug=p.get("slug"),
                reason=r["reason"], details=r.get("details", ""),
                status=r["status"], created_at=_parse_dt(r["created_at"]),
            )
        )
    return items


def update_report_status(report_id: str, payload: ReportUpdate) -> ReportResponse:
    client = _require_supabase()
    resp = client.table("post_reports").update({"status": payload.status}).eq("id", report_id).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    row = resp.data[0]
    p = client.table("posts").select("title,slug").eq("id", row["post_id"]).limit(1).execute().data or [{}]
    return ReportResponse(
        id=row["id"], post_id=row["post_id"],
        post_title=p[0].get("title"), post_slug=p[0].get("slug"),
        reason=row["reason"], details=row.get("details", ""),
        status=row["status"], created_at=_parse_dt(row["created_at"]),
    )


# ---------------------------------------------------------------------------
# Storage Uploads (Images & Audio Companion)
# ---------------------------------------------------------------------------

def upload_media(
    user: AuthenticatedUser,
    filename: str,
    content_type: str,
    data: bytes,
    kind: Literal["image", "audio"] = "image",
) -> dict:
    settings = get_settings()
    client = _require_supabase()
    allowed_exts = {"jpg", "jpeg", "png", "webp", "gif"} if kind == "image" else {"mp3", "m4a", "mp4", "wav", "ogg", "webm"}
    default_ext = "png" if kind == "image" else "webm"
    ext = default_ext
    if "." in filename:
        raw_ext = filename.rsplit(".", 1)[-1].lower()
        if raw_ext in allowed_exts:
            ext = raw_ext
    path = f"{user.id}/{uuid4().hex}.{ext}"
    bucket = settings.supabase_storage_bucket if kind == "image" else settings.supabase_audio_bucket
    client.storage.from_(bucket).upload(
        path=path,
        file=data,
        file_options={"content-type": content_type, "upsert": "false"},
    )
    public_url = client.storage.from_(bucket).get_public_url(path)
    return {"url": public_url, "path": path, "content_type": content_type}
