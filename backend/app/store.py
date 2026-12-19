from datetime import datetime, timezone
import math
from typing import Optional
from uuid import uuid4

from fastapi import HTTPException, status

from app.config import get_settings
from app.dependencies import AuthenticatedUser
from app.schemas import (
    AuthorStatsResponse,
    AuthorSummary,
    CategoryResponse,
    CommentCreate,
    CommentResponse,
    NewsletterSubscribeResponse,
    PostCreate,
    PostDetail,
    PostListResponse,
    PostSort,
    PostSummary,
    PostUpdate,
    ProfileResponse,
    ProfileUpdate,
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


# ---------------------------------------------------------------------------
# In-memory Demo Store (ONLY used when Supabase keys are not yet configured
# and ENVIRONMENT != production)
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

    def _tags_for(self, tag_names: list[str]) -> list[TagResponse]:
        return [
            TagResponse(id=f"tag-{slugify(t)}", name=t, slug=slugify(t), posts_count=0)
            for t in tag_names
        ]

    def _to_summary(self, p: dict) -> PostSummary:
        return PostSummary(
            id=p["id"],
            title=p["title"],
            slug=p["slug"],
            excerpt=p["excerpt"],
            cover_image_url=p.get("cover_image_url"),
            status=p["status"],
            is_featured=bool(p.get("is_featured", False)),
            reading_time_minutes=p.get("reading_time_minutes", 1),
            views_count=p.get("views_count", 0),
            likes_count=p.get("likes_count", 0),
            comments_count=p.get("comments_count", 0),
            published_at=_parse_dt(p.get("published_at")) if p.get("published_at") else None,
            created_at=_parse_dt(p.get("created_at")),
            updated_at=_parse_dt(p.get("updated_at")),
            author=self._author(p["author_id"]),
            category=self._cat_by_slug(p.get("category_slug")),
            tags=self._tags_for(p.get("tags", [])),
            liked_by_me=False,
            bookmarked_by_me=False,
        )

    def list_categories(self) -> list[CategoryResponse]:
        counts: dict[str, int] = {}
        for p in self.posts:
            if p["status"] == "published" and p.get("category_slug"):
                counts[p["category_slug"]] = counts.get(p["category_slug"], 0) + 1
        return [
            CategoryResponse(**c, posts_count=counts.get(c["slug"], 0))
            for c in self.categories
        ]

    def list_tags(self) -> list[TagResponse]:
        counts: dict[str, tuple[str, int]] = {}
        for p in self.posts:
            if p["status"] != "published":
                continue
            for t in p.get("tags", []):
                s = slugify(t)
                name, cnt = counts.get(s, (t, 0))
                counts[s] = (name, cnt + 1)
        items = [
            TagResponse(id=f"tag-{slug}", name=name, slug=slug, posts_count=cnt)
            for slug, (name, cnt) in counts.items()
        ]
        items.sort(key=lambda x: (-x.posts_count, x.name.lower()))
        return items

    def list_posts(
        self,
        *,
        q: Optional[str] = None,
        category: Optional[str] = None,
        tag: Optional[str] = None,
        author: Optional[str] = None,
        featured: Optional[bool] = None,
        sort: PostSort = "latest",
        page: int = 1,
        page_size: int = 9,
    ) -> PostListResponse:
        items = [p for p in self.posts if p["status"] == "published"]

        if category:
            items = [p for p in items if p.get("category_slug") == category]
        if tag:
            tag_slug = slugify(tag)
            items = [p for p in items if any(slugify(t) == tag_slug for t in p.get("tags", []))]
        if author:
            items = [
                p for p in items
                if self._author(p["author_id"]).username == author
            ]
        if featured is not None:
            items = [p for p in items if bool(p.get("is_featured")) == featured]
        if q:
            needle = q.strip().lower()
            items = [
                p for p in items
                if needle in p["title"].lower()
                or needle in p["excerpt"].lower()
                or needle in p["content"].lower()
                or any(needle in t.lower() for t in p.get("tags", []))
            ]

        if sort == "popular":
            items.sort(key=lambda x: (x.get("views_count", 0), x.get("likes_count", 0)), reverse=True)
        elif sort == "trending":
            items.sort(
                key=lambda x: (x.get("likes_count", 0) * 3 + x.get("comments_count", 0) * 5 + x.get("views_count", 0) * 0.1),
                reverse=True,
            )
        else:
            items.sort(key=lambda x: x.get("published_at") or x.get("created_at") or "", reverse=True)

        total = len(items)
        total_pages = max(1, math.ceil(total / page_size))
        start = (page - 1) * page_size
        page_items = [self._to_summary(p) for p in items[start : start + page_size]]

        return PostListResponse(
            items=page_items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    def get_post_by_slug(self, slug: str) -> PostDetail:
        target = next((p for p in self.posts if p["slug"] == slug and p["status"] == "published"), None)
        if not target:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
        summary = self._to_summary(target)
        related = [
            self._to_summary(p)
            for p in self.posts
            if p["id"] != target["id"] and p["status"] == "published"
        ]
        related.sort(
            key=lambda p: (
                1 if (target.get("category_slug") and p.category and p.category.slug == target["category_slug"]) else 0,
                p.likes_count,
            ),
            reverse=True,
        )
        return PostDetail(**summary.model_dump(), content=target["content"], related_posts=related[:3])

    def increment_views(self, post_id: str) -> int:
        for p in self.posts:
            if p["id"] == post_id and p["status"] == "published":
                p["views_count"] = p.get("views_count", 0) + 1
                return p["views_count"]
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    def list_comments(self, post_id: str) -> list[CommentResponse]:
        if not any(p["id"] == post_id for p in self.posts):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
        raw = [c for c in self.comments if c["post_id"] == post_id]
        raw.sort(key=lambda c: c["created_at"])

        nodes: dict[str, CommentResponse] = {}
        roots: list[CommentResponse] = []
        for c in raw:
            node = CommentResponse(
                id=c["id"],
                post_id=c["post_id"],
                parent_id=c.get("parent_id"),
                content=c["content"],
                created_at=_parse_dt(c["created_at"]),
                updated_at=_parse_dt(c.get("updated_at")),
                author=self._author(c["author_id"]),
                replies=[],
            )
            nodes[node.id] = node
            if node.parent_id and node.parent_id in nodes:
                nodes[node.parent_id].replies.append(node)
            else:
                roots.append(node)
        return roots

    def get_profile_by_username(self, username: str) -> ProfileResponse:
        author = next((a for a in self.authors.values() if a["username"] == username), None)
        if not author:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Author not found.")
        authored = [p for p in self.posts if p["author_id"] == author["id"] and p["status"] == "published"]
        return ProfileResponse(
            id=author["id"],
            username=author["username"],
            display_name=author["display_name"],
            bio=author.get("bio", ""),
            avatar_url=author.get("avatar_url"),
            website_url=author.get("website_url"),
            role=author.get("role", "author"),
            posts_count=len(authored),
            total_views=sum(p.get("views_count", 0) for p in authored),
            total_likes=sum(p.get("likes_count", 0) for p in authored),
            created_at=_parse_dt(author.get("created_at")),
        )

    def subscribe_newsletter(self, email: str) -> NewsletterSubscribeResponse:
        normalized = email.strip().lower()
        if normalized in self.subscribers:
            return NewsletterSubscribeResponse(
                email=normalized,
                message="You are already subscribed to the Bahumukh dispatch.",
                already_subscribed=True,
            )
        self.subscribers.add(normalized)
        return NewsletterSubscribeResponse(
            email=normalized,
            message="Welcome! You are subscribed (demo preview — connect Supabase to persist subscribers).",
            already_subscribed=False,
        )


_demo_store = _DemoStore()


# ---------------------------------------------------------------------------
# Helpers for Live Supabase Store
# ---------------------------------------------------------------------------

def _require_supabase():
    client = get_supabase_admin()
    if not client:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase credentials are not configured yet. Set SUPABASE_URL and keys in backend/.env.",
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
) -> list[PostSummary]:
    if not rows:
        return []

    post_ids = [r["id"] for r in rows]
    author_ids = list({r["author_id"] for r in rows if r.get("author_id")})
    category_ids = list({r["category_id"] for r in rows if r.get("category_id")})

    authors_map: dict[str, AuthorSummary] = {}
    if author_ids:
        aresp = client.table("profiles").select("id,username,display_name,bio,avatar_url,website_url").in_("id", author_ids).execute()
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
                status=r["status"],
                is_featured=bool(r.get("is_featured", False)),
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
    if resp.data:
        return resp.data[0]["id"]
    return None


# ---------------------------------------------------------------------------
# Public Repository Functions
# ---------------------------------------------------------------------------

def list_categories() -> list[CategoryResponse]:
    settings = get_settings()
    if settings.demo_mode:
        return _demo_store.list_categories()
    client = _require_supabase()
    cats = client.table("categories").select("*").order("name").execute().data or []
    posts = client.table("posts").select("category_id").eq("status", "published").execute().data or []
    counts: dict[str, int] = {}
    for p in posts:
        if p.get("category_id"):
            counts[p["category_id"]] = counts.get(p["category_id"], 0) + 1
    return [CategoryResponse(**c, posts_count=counts.get(c["id"], 0)) for c in cats]


def list_tags() -> list[TagResponse]:
    settings = get_settings()
    if settings.demo_mode:
        return _demo_store.list_tags()
    client = _require_supabase()
    tags = client.table("tags").select("*").order("name").execute().data or []
    links = client.table("post_tags").select("tag_id,posts!inner(status)").eq("posts.status", "published").execute().data or []
    counts: dict[str, int] = {}
    for l in links:
        counts[l["tag_id"]] = counts.get(l["tag_id"], 0) + 1
    result = [TagResponse(**t, posts_count=counts.get(t["id"], 0)) for t in tags]
    result = [t for t in result if t.posts_count > 0] or result
    result.sort(key=lambda t: (-t.posts_count, t.name.lower()))
    return result


def list_posts(
    *,
    q: Optional[str] = None,
    category: Optional[str] = None,
    tag: Optional[str] = None,
    author: Optional[str] = None,
    featured: Optional[bool] = None,
    sort: PostSort = "latest",
    page: int = 1,
    page_size: int = 9,
    current_user_id: Optional[str] = None,
) -> PostListResponse:
    settings = get_settings()
    if settings.demo_mode:
        return _demo_store.list_posts(
            q=q, category=category, tag=tag, author=author,
            featured=featured, sort=sort, page=page, page_size=page_size,
        )

    client = _require_supabase()
    query = client.table("posts").select("*", count="exact").eq("status", "published")

    if category:
        cat_id = _resolve_category_id(client, category)
        if not cat_id:
            return PostListResponse(items=[], total=0, page=page, page_size=page_size, total_pages=1)
        query = query.eq("category_id", cat_id)

    if author:
        prof = client.table("profiles").select("id").eq("username", author).limit(1).execute()
        if not prof.data:
            return PostListResponse(items=[], total=0, page=page, page_size=page_size, total_pages=1)
        query = query.eq("author_id", prof.data[0]["id"])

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
    total_pages = max(1, math.ceil(total / page_size))

    return PostListResponse(
        items=_hydrate_posts(client, rows, current_user_id=current_user_id),
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_post_by_slug(slug: str, current_user_id: Optional[str] = None) -> PostDetail:
    settings = get_settings()
    if settings.demo_mode:
        return _demo_store.get_post_by_slug(slug)

    client = _require_supabase()
    resp = client.table("posts").select("*").eq("slug", slug).limit(1).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    row = resp.data[0]
    if row["status"] != "published" and row["author_id"] != current_user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    summary = _hydrate_posts(client, [row], current_user_id=current_user_id)[0]

    rel_query = (
        client.table("posts")
        .select("*")
        .eq("status", "published")
        .neq("id", row["id"])
        .order("likes_count", desc=True)
        .limit(6)
    )
    if row.get("category_id"):
        same_cat = (
            client.table("posts")
            .select("*")
            .eq("status", "published")
            .eq("category_id", row["category_id"])
            .neq("id", row["id"])
            .order("published_at", desc=True)
            .limit(3)
            .execute()
        )
        rel_rows = same_cat.data or []
        if len(rel_rows) < 3:
            existing = {r["id"] for r in rel_rows}
            fallback = rel_query.execute().data or []
            for fr in fallback:
                if fr["id"] not in existing and len(rel_rows) < 3:
                    rel_rows.append(fr)
    else:
        rel_rows = (rel_query.execute().data or [])[:3]

    related = _hydrate_posts(client, rel_rows, current_user_id=current_user_id)
    return PostDetail(**summary.model_dump(), content=row.get("content", ""), related_posts=related)


def get_post_by_id_for_author(post_id: str, user: AuthenticatedUser) -> PostDetail:
    client = _require_supabase()
    resp = client.table("posts").select("*").eq("id", post_id).limit(1).execute()
    if not resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    row = resp.data[0]
    if row["author_id"] != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only edit your own posts.")
    summary = _hydrate_posts(client, [row], current_user_id=user.id)[0]
    return PostDetail(**summary.model_dump(), content=row.get("content", ""), related_posts=[])


def create_post(payload: PostCreate, user: AuthenticatedUser) -> PostDetail:
    client = _require_supabase()
    _ensure_profile(client, user)

    base_slug = slugify(payload.title)
    existing = client.table("posts").select("slug").ilike("slug", f"{base_slug}%").execute()
    slug = unique_slug(payload.title, {r["slug"] for r in (existing.data or [])})

    category_id = _resolve_category_id(client, payload.category_slug)
    excerpt = (payload.excerpt or "").strip() or generate_excerpt(payload.content)
    reading_time = estimate_reading_time(payload.content)
    now_iso = _now_iso()

    row_data = {
        "author_id": user.id,
        "category_id": category_id,
        "title": payload.title.strip(),
        "slug": slug,
        "excerpt": excerpt,
        "content": payload.content,
        "cover_image_url": payload.cover_image_url,
        "status": payload.status,
        "is_featured": payload.is_featured,
        "reading_time_minutes": reading_time,
        "published_at": now_iso if payload.status == "published" else None,
    }
    inserted = client.table("posts").insert(row_data).execute()
    if not inserted.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to create post.")
    created = inserted.data[0]
    _sync_post_tags(client, created["id"], payload.tags)

    summary = _hydrate_posts(client, [created], current_user_id=user.id)[0]
    return PostDetail(**summary.model_dump(), content=created["content"], related_posts=[])


def update_post(post_id: str, payload: PostUpdate, user: AuthenticatedUser) -> PostDetail:
    client = _require_supabase()
    existing_resp = client.table("posts").select("*").eq("id", post_id).limit(1).execute()
    if not existing_resp.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")
    current = existing_resp.data[0]
    if current["author_id"] != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only modify your own posts.")

    updates: dict = {}
    if payload.title is not None:
        updates["title"] = payload.title.strip()
    if payload.content is not None:
        updates["content"] = payload.content
        updates["reading_time_minutes"] = estimate_reading_time(payload.content)
    if payload.excerpt is not None:
        updates["excerpt"] = payload.excerpt.strip() or generate_excerpt(
            updates.get("content", current["content"])
        )
    elif payload.content is not None and not current.get("excerpt"):
        updates["excerpt"] = generate_excerpt(payload.content)
    if "cover_image_url" in payload.model_fields_set:
        updates["cover_image_url"] = payload.cover_image_url
    if "category_slug" in payload.model_fields_set:
        updates["category_id"] = _resolve_category_id(client, payload.category_slug)
    if payload.is_featured is not None:
        updates["is_featured"] = payload.is_featured
    if payload.status is not None:
        updates["status"] = payload.status
        if payload.status == "published" and not current.get("published_at"):
            updates["published_at"] = _now_iso()

    if updates:
        resp = client.table("posts").update(updates).eq("id", post_id).execute()
        updated = resp.data[0]
    else:
        updated = current

    if payload.tags is not None:
        _sync_post_tags(client, post_id, payload.tags)

    summary = _hydrate_posts(client, [updated], current_user_id=user.id)[0]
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
    settings = get_settings()
    if settings.demo_mode:
        return _demo_store.increment_views(post_id)
    client = _require_supabase()
    resp = client.rpc("increment_post_views", {"p_post_id": post_id}).execute()
    return int(resp.data or 0)


def toggle_like(post_id: str, user: AuthenticatedUser) -> ToggleResponse:
    client = _require_supabase()
    _ensure_profile(client, user)
    post = client.table("posts").select("id,likes_count,status").eq("id", post_id).limit(1).execute()
    if not post.data or post.data[0]["status"] != "published":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    existing = (
        client.table("post_likes")
        .select("post_id")
        .eq("post_id", post_id)
        .eq("user_id", user.id)
        .limit(1)
        .execute()
    )
    if existing.data:
        client.table("post_likes").delete().eq("post_id", post_id).eq("user_id", user.id).execute()
        active = False
    else:
        client.table("post_likes").insert({"post_id": post_id, "user_id": user.id}).execute()
        active = True

    refreshed = client.table("posts").select("likes_count").eq("id", post_id).limit(1).execute()
    count = refreshed.data[0]["likes_count"] if refreshed.data else 0
    return ToggleResponse(active=active, count=count)


def toggle_bookmark(post_id: str, user: AuthenticatedUser) -> ToggleResponse:
    client = _require_supabase()
    _ensure_profile(client, user)
    post = client.table("posts").select("id,status").eq("id", post_id).limit(1).execute()
    if not post.data or post.data[0]["status"] != "published":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    existing = (
        client.table("bookmarks")
        .select("post_id")
        .eq("post_id", post_id)
        .eq("user_id", user.id)
        .limit(1)
        .execute()
    )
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
    resp = (
        client.table("posts")
        .select("*")
        .eq("author_id", user.id)
        .order("updated_at", desc=True)
        .execute()
    )
    return _hydrate_posts(client, resp.data or [], current_user_id=user.id)


def list_my_bookmarks(user: AuthenticatedUser) -> list[PostSummary]:
    client = _require_supabase()
    _ensure_profile(client, user)
    bresp = (
        client.table("bookmarks")
        .select("post_id,created_at")
        .eq("user_id", user.id)
        .order("created_at", desc=True)
        .execute()
    )
    pids = [r["post_id"] for r in (bresp.data or [])]
    if not pids:
        return []
    presp = client.table("posts").select("*").in_("id", pids).eq("status", "published").execute()
    rows_by_id = {r["id"]: r for r in (presp.data or [])}
    ordered_rows = [rows_by_id[pid] for pid in pids if pid in rows_by_id]
    return _hydrate_posts(client, ordered_rows, current_user_id=user.id)


def get_my_stats(user: AuthenticatedUser) -> AuthorStatsResponse:
    client = _require_supabase()
    _ensure_profile(client, user)
    rows = client.table("posts").select("status,views_count,likes_count,comments_count").eq("author_id", user.id).execute().data or []
    bresp = client.table("bookmarks").select("post_id", count="exact").eq("user_id", user.id).execute()
    return AuthorStatsResponse(
        total_posts=len(rows),
        published_posts=sum(1 for r in rows if r["status"] == "published"),
        draft_posts=sum(1 for r in rows if r["status"] == "draft"),
        total_views=sum(r.get("views_count", 0) for r in rows),
        total_likes=sum(r.get("likes_count", 0) for r in rows),
        total_comments=sum(r.get("comments_count", 0) for r in rows),
        bookmarks_count=bresp.count or 0,
    )


def list_comments(post_id: str) -> list[CommentResponse]:
    settings = get_settings()
    if settings.demo_mode:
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
        aresp = client.table("profiles").select("id,username,display_name,bio,avatar_url,website_url").in_("id", author_ids).execute()
        for a in aresp.data or []:
            authors_map[a["id"]] = AuthorSummary(**a)

    nodes: dict[str, CommentResponse] = {}
    roots: list[CommentResponse] = []
    for r in rows:
        author = authors_map.get(r["author_id"]) or AuthorSummary(
            id=r["author_id"], username="reader", display_name="Reader"
        )
        node = CommentResponse(
            id=r["id"],
            post_id=r["post_id"],
            parent_id=r.get("parent_id"),
            content=r["content"],
            created_at=_parse_dt(r["created_at"]),
            updated_at=_parse_dt(r["updated_at"]),
            author=author,
            replies=[],
        )
        nodes[node.id] = node
        if node.parent_id and node.parent_id in nodes:
            nodes[node.parent_id].replies.append(node)
        else:
            roots.append(node)
    return roots


def create_comment(post_id: str, payload: CommentCreate, user: AuthenticatedUser) -> CommentResponse:
    client = _require_supabase()
    profile = _ensure_profile(client, user)

    post = client.table("posts").select("id,status").eq("id", post_id).limit(1).execute()
    if not post.data or post.data[0]["status"] != "published":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    if payload.parent_id:
        parent = (
            client.table("comments")
            .select("id,post_id")
            .eq("id", payload.parent_id)
            .limit(1)
            .execute()
        )
        if not parent.data or parent.data[0]["post_id"] != post_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid parent comment.")

    inserted = client.table("comments").insert({
        "post_id": post_id,
        "author_id": user.id,
        "parent_id": payload.parent_id,
        "content": payload.content,
    }).execute()
    row = inserted.data[0]
    return CommentResponse(
        id=row["id"],
        post_id=row["post_id"],
        parent_id=row.get("parent_id"),
        content=row["content"],
        created_at=_parse_dt(row["created_at"]),
        updated_at=_parse_dt(row["updated_at"]),
        author=AuthorSummary(
            id=profile["id"],
            username=profile["username"],
            display_name=profile["display_name"],
            bio=profile.get("bio", ""),
            avatar_url=profile.get("avatar_url"),
            website_url=profile.get("website_url"),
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


def get_my_profile(user: AuthenticatedUser) -> ProfileResponse:
    client = _require_supabase()
    profile = _ensure_profile(client, user)
    stats = get_my_stats(user)
    return ProfileResponse(
        id=profile["id"],
        username=profile["username"],
        display_name=profile["display_name"],
        bio=profile.get("bio", ""),
        avatar_url=profile.get("avatar_url"),
        website_url=profile.get("website_url"),
        role=profile.get("role", "author"),
        posts_count=stats.published_posts,
        total_views=stats.total_views,
        total_likes=stats.total_likes,
        created_at=_parse_dt(profile["created_at"]),
    )


def update_my_profile(payload: ProfileUpdate, user: AuthenticatedUser) -> ProfileResponse:
    client = _require_supabase()
    _ensure_profile(client, user)
    updates = payload.model_dump(exclude_unset=True)
    if "username" in updates and updates["username"] is not None:
        clash = (
            client.table("profiles")
            .select("id")
            .eq("username", updates["username"])
            .neq("id", user.id)
            .limit(1)
            .execute()
        )
        if clash.data:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username is already taken.")
    if updates:
        client.table("profiles").update(updates).eq("id", user.id).execute()
    return get_my_profile(user)


def get_profile_by_username(username: str) -> ProfileResponse:
    settings = get_settings()
    if settings.demo_mode:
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
        .execute()
        .data
        or []
    )
    return ProfileResponse(
        id=profile["id"],
        username=profile["username"],
        display_name=profile["display_name"],
        bio=profile.get("bio", ""),
        avatar_url=profile.get("avatar_url"),
        website_url=profile.get("website_url"),
        role=profile.get("role", "author"),
        posts_count=len(posts),
        total_views=sum(p.get("views_count", 0) for p in posts),
        total_likes=sum(p.get("likes_count", 0) for p in posts),
        created_at=_parse_dt(profile["created_at"]),
    )


def subscribe_newsletter(email: str) -> NewsletterSubscribeResponse:
    settings = get_settings()
    if settings.demo_mode:
        return _demo_store.subscribe_newsletter(email)

    client = _require_supabase()
    normalized = email.strip().lower()
    existing = (
        client.table("newsletter_subscribers")
        .select("id")
        .eq("email", normalized)
        .limit(1)
        .execute()
    )
    if existing.data:
        return NewsletterSubscribeResponse(
            email=normalized,
            message="You are already subscribed to the Bahumukh dispatch.",
            already_subscribed=True,
        )
    client.table("newsletter_subscribers").insert({"email": normalized}).execute()
    return NewsletterSubscribeResponse(
        email=normalized,
        message="Welcome aboard! You will receive our best new stories.",
        already_subscribed=False,
    )


def upload_media(user: AuthenticatedUser, filename: str, content_type: str, data: bytes) -> dict:
    settings = get_settings()
    client = _require_supabase()
    ext = "png"
    if "." in filename:
        raw_ext = filename.rsplit(".", 1)[-1].lower()
        if raw_ext in {"jpg", "jpeg", "png", "webp", "gif"}:
            ext = raw_ext
    path = f"{user.id}/{uuid4().hex}.{ext}"
    bucket = settings.supabase_storage_bucket
    client.storage.from_(bucket).upload(
        path=path,
        file=data,
        file_options={"content-type": content_type, "upsert": "false"},
    )
    public_url = client.storage.from_(bucket).get_public_url(path)
    return {"url": public_url, "path": path, "content_type": content_type}
