import { getSupabaseBrowserClient } from "./supabase";
import {
  generateExcerpt,
  inspectText,
  slugify,
  validatePhotoLimit,
} from "./moderation";
import { estimateReadingTime } from "./utils";
import type {
  AdminOverview,
  AuthorStats,
  AuthorSubscriber,
  AuthorSummary,
  Category,
  CommentItem,
  LanguageCode,
  ModerationStatus,
  PostDetail,
  PostInput,
  PostListResponse,
  PostSort,
  PostSummary,
  Profile,
  ReportItem,
  ReportReason,
  ReportStatus,
  Tag,
} from "./types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function db() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new ApiError("Supabase is not configured. Check frontend/.env.local.", 503);
  }
  return client;
}

async function requireUserId(): Promise<string> {
  const client = db();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new ApiError("Please sign in to continue.", 401);
  return data.user.id;
}

function maskedAuthor(row: Record<string, unknown>): AuthorSummary {
  const pseudonym = String(row.pseudonym || "").trim() || "Anonymous Contributor";
  return {
    id: "anonymous",
    username: "anonymous",
    display_name: pseudonym,
    bio: "Contributor writing pseudonymously on Bahumukh.",
    avatar_url: null,
    website_url: null,
    is_anonymous: true,
    is_verified: false,
    verified_role_badge: null,
  };
}

function parsePhotos(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String).filter(Boolean).slice(0, 4);
  return [];
}

async function hydratePosts(
  rows: Record<string, unknown>[],
  opts: { currentUserId?: string | null; maskAnonymous?: boolean } = {}
): Promise<PostSummary[]> {
  if (!rows.length) return [];
  const client = db();
  const maskAnonymous = opts.maskAnonymous ?? true;

  const postIds = rows.map((r) => String(r.id));
  const authorIds = [...new Set(rows.map((r) => String(r.author_id)).filter(Boolean))];
  const catIds = [...new Set(rows.map((r) => r.category_id).filter(Boolean).map(String))];

  const authorsMap = new Map<string, AuthorSummary>();
  if (authorIds.length) {
    const { data } = await client
      .from("profiles")
      .select("id,username,display_name,bio,avatar_url,website_url")
      .in("id", authorIds);
    for (const a of data || []) {
      authorsMap.set(String(a.id), {
        id: String(a.id),
        username: String(a.username),
        display_name: String(a.display_name),
        bio: String(a.bio || ""),
        avatar_url: a.avatar_url ? String(a.avatar_url) : null,
        website_url: a.website_url ? String(a.website_url) : null,
      });
    }
  }

  const catsMap = new Map<string, Category>();
  if (catIds.length) {
    const { data } = await client
      .from("categories")
      .select("id,name,slug,description,accent_color")
      .in("id", catIds);
    for (const c of data || []) {
      catsMap.set(String(c.id), {
        id: String(c.id),
        name: String(c.name),
        slug: String(c.slug),
        description: String(c.description || ""),
        accent_color: String(c.accent_color || "#004442"),
        posts_count: 0,
      });
    }
  }

  const tagsMap = new Map<string, Tag[]>();
  const { data: ptData } = await client
    .from("post_tags")
    .select("post_id,tags(id,name,slug)")
    .in("post_id", postIds);
  for (const row of (ptData || []) as Array<Record<string, unknown>>) {
    const pid = String(row.post_id);
    const t = row.tags as Record<string, unknown> | null;
    if (t) {
      const list = tagsMap.get(pid) || [];
      list.push({
        id: String(t.id),
        name: String(t.name),
        slug: String(t.slug),
        posts_count: 0,
      });
      tagsMap.set(pid, list);
    }
  }

  const liked = new Set<string>();
  const bookmarked = new Set<string>();
  if (opts.currentUserId) {
    const [{ data: lData }, { data: bData }] = await Promise.all([
      client.from("post_likes").select("post_id").eq("user_id", opts.currentUserId).in("post_id", postIds),
      client.from("bookmarks").select("post_id").eq("user_id", opts.currentUserId).in("post_id", postIds),
    ]);
    for (const r of lData || []) liked.add(String(r.post_id));
    for (const r of bData || []) bookmarked.add(String(r.post_id));
  }

  return rows.map((r) => {
    const isAnon = Boolean(r.is_anonymous);
    const author =
      isAnon && maskAnonymous
        ? maskedAuthor(r)
        : authorsMap.get(String(r.author_id)) || {
            id: String(r.author_id),
            username: "writer",
            display_name: "Writer",
            bio: "",
            avatar_url: null,
            website_url: null,
          };

    return {
      id: String(r.id),
      title: String(r.title),
      slug: String(r.slug),
      excerpt: String(r.excerpt || ""),
      cover_image_url: r.cover_image_url ? String(r.cover_image_url) : null,
      language: (String(r.language || "en") as LanguageCode),
      content_format: String(r.content_format || "html") === "markdown" ? "markdown" : "html",
      status: String(r.status) === "published" ? "published" : "draft",
      is_featured: Boolean(r.is_featured),
      is_anonymous: isAnon,
      pseudonym: !maskAnonymous || isAnon ? (r.pseudonym ? String(r.pseudonym) : null) : null,
      verified_role_badge: null,
      audio_url: r.audio_url ? String(r.audio_url) : null,
      audio_duration_seconds: typeof r.audio_duration_seconds === "number" ? r.audio_duration_seconds : null,
      photo_urls: parsePhotos(r.photo_urls),
      sponsor_name: r.sponsor_name ? String(r.sponsor_name) : null,
      sponsor_description: r.sponsor_description ? String(r.sponsor_description) : null,
      sponsor_url: r.sponsor_url ? String(r.sponsor_url) : null,
      sponsor_image_url: r.sponsor_image_url ? String(r.sponsor_image_url) : null,
      sponsor_cta_label: String(r.sponsor_cta_label || "Learn more"),
      moderation_status: (String(r.moderation_status || "approved") as ModerationStatus),
      moderation_note: !maskAnonymous && r.moderation_note ? String(r.moderation_note) : null,
      reports_count: Number(r.reports_count || 0),
      reading_time_minutes: Number(r.reading_time_minutes || 1),
      views_count: Number(r.views_count || 0),
      likes_count: Number(r.likes_count || 0),
      comments_count: Number(r.comments_count || 0),
      published_at: r.published_at ? String(r.published_at) : null,
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
      author,
      category: r.category_id ? catsMap.get(String(r.category_id)) || null : null,
      tags: tagsMap.get(String(r.id)) || [],
      liked_by_me: liked.has(String(r.id)),
      bookmarked_by_me: bookmarked.has(String(r.id)),
    };
  });
}

async function resolveCategoryId(slug?: string | null): Promise<string | null> {
  if (!slug) return null;
  const { data } = await db().from("categories").select("id").eq("slug", slug).limit(1);
  return data?.[0]?.id ? String(data[0].id) : null;
}

async function syncPostTags(postId: string, tagNames: string[]) {
  const client = db();
  await client.from("post_tags").delete().eq("post_id", postId);
  const cleaned = [...new Set(tagNames.map((t) => t.trim()).filter((t) => t && t.length <= 32))].slice(0, 6);
  if (!cleaned.length) return;

  const pairs = cleaned.map((name) => ({ name, slug: slugify(name, 32) }));
  const slugs = pairs.map((p) => p.slug);
  const { data: existing } = await client.from("tags").select("id,slug").in("slug", slugs);
  const slugToId = new Map<string, string>();
  for (const row of existing || []) slugToId.set(String(row.slug), String(row.id));

  for (const p of pairs) {
    if (!slugToId.has(p.slug)) {
      const { data: created } = await client.from("tags").insert({ name: p.name, slug: p.slug }).select("id").single();
      if (created?.id) slugToId.set(p.slug, String(created.id));
    }
  }

  const links = slugs
    .filter((s) => slugToId.has(s))
    .map((s) => ({ post_id: postId, tag_id: slugToId.get(s)! }));
  if (links.length) await client.from("post_tags").insert(links);
}

async function makeUniqueSlug(title: string): Promise<string> {
  const base = slugify(title);
  const { data } = await db().from("posts").select("slug").ilike("slug", `${base}%`);
  const existing = new Set((data || []).map((r) => String(r.slug)));
  if (!existing.has(base)) return base;
  let candidate = `${base.slice(0, 72)}-${Math.random().toString(36).slice(2, 6)}`;
  while (existing.has(candidate)) {
    candidate = `${base.slice(0, 70)}-${Math.random().toString(36).slice(2, 7)}`;
  }
  return candidate;
}

export const api = {
  health: async () => ({
    status: "ok",
    app: "Bahumukh",
    mode: "supabase" as const,
    supabase_configured: true,
    supabase_url: process.env.NEXT_PUBLIC_SUPABASE_URL || null,
  }),

  listCategories: async (): Promise<Category[]> => {
    const client = db();
    const { data, error } = await client.from("categories").select("*").order("name");
    if (error) throw new ApiError(error.message);
    return (data || []).map((c) => ({
      id: String(c.id),
      name: String(c.name),
      slug: String(c.slug),
      description: String(c.description || ""),
      accent_color: String(c.accent_color || "#004442"),
      posts_count: 0,
    }));
  },

  listTags: async (): Promise<Tag[]> => {
    const client = db();
    const { data, error } = await client.from("tags").select("*").order("name");
    if (error) throw new ApiError(error.message);
    return (data || []).map((t) => ({
      id: String(t.id),
      name: String(t.name),
      slug: String(t.slug),
      posts_count: 0,
    }));
  },

  listPosts: async (params: {
    q?: string;
    category?: string;
    tag?: string;
    author?: string;
    language?: LanguageCode;
    anonymous?: boolean;
    has_audio?: boolean;
    featured?: boolean;
    sort?: PostSort;
    page?: number;
    page_size?: number;
    token?: string | null;
  } = {}): Promise<PostListResponse> => {
    const client = db();
    const page = params.page ?? 1;
    const pageSize = params.page_size ?? 9;

    let query = client
      .from("posts")
      .select("*", { count: "exact" })
      .eq("status", "published")
      .neq("moderation_status", "hidden");

    if (params.category) {
      const catId = await resolveCategoryId(params.category);
      if (!catId) return { items: [], total: 0, page, page_size: pageSize, total_pages: 1 };
      query = query.eq("category_id", catId);
    }
    if (params.language) query = query.eq("language", params.language);
    if (params.anonymous !== undefined) query = query.eq("is_anonymous", params.anonymous);
    if (params.has_audio) query = query.not("audio_url", "is", null);
    if (params.featured !== undefined) query = query.eq("is_featured", params.featured);

    if (params.author) {
      const { data: prof } = await client.from("profiles").select("id").eq("username", params.author).limit(1);
      if (!prof?.[0]?.id) return { items: [], total: 0, page, page_size: pageSize, total_pages: 1 };
      query = query.eq("author_id", prof[0].id).eq("is_anonymous", false);
    }

    if (params.tag) {
      const { data: tagRow } = await client.from("tags").select("id").eq("slug", slugify(params.tag, 32)).limit(1);
      if (!tagRow?.[0]?.id) return { items: [], total: 0, page, page_size: pageSize, total_pages: 1 };
      const { data: links } = await client.from("post_tags").select("post_id").eq("tag_id", tagRow[0].id);
      const pids = (links || []).map((l) => String(l.post_id));
      if (!pids.length) return { items: [], total: 0, page, page_size: pageSize, total_pages: 1 };
      query = query.in("id", pids);
    }

    if (params.q && params.q.trim()) {
      const needle = params.q.trim().replace(/,/g, " ");
      query = query.or(`title.ilike.%${needle}%,excerpt.ilike.%${needle}%,content.ilike.%${needle}%`);
    }

    if (params.sort === "popular") {
      query = query.order("views_count", { ascending: false }).order("likes_count", { ascending: false });
    } else if (params.sort === "trending") {
      query = query.order("likes_count", { ascending: false }).order("comments_count", { ascending: false });
    } else {
      query = query.order("published_at", { ascending: false });
    }

    const from = (page - 1) * pageSize;
    const { data, count, error } = await query.range(from, from + pageSize - 1);
    if (error) throw new ApiError(error.message);

    const authUser = (await client.auth.getUser()).data.user;
    const items = await hydratePosts((data || []) as Record<string, unknown>[], {
      currentUserId: authUser?.id || null,
      maskAnonymous: true,
    });
    const total = count ?? items.length;
    return {
      items,
      total,
      page,
      page_size: pageSize,
      total_pages: Math.max(1, Math.ceil(total / pageSize)),
    };
  },

  getPost: async (slug: string, _token?: string | null): Promise<PostDetail> => {
    const client = db();
    const { data, error } = await client.from("posts").select("*").eq("slug", slug).limit(1);
    if (error) throw new ApiError(error.message);
    if (!data?.length) throw new ApiError("Post not found.", 404);
    const row = data[0] as Record<string, unknown>;
    const authUser = (await client.auth.getUser()).data.user;
    const isOwner = authUser?.id === String(row.author_id);

    const [summary] = await hydratePosts([row], {
      currentUserId: authUser?.id || null,
      maskAnonymous: !isOwner,
    });
    if (Boolean(row.is_anonymous) && !isOwner) summary.author = maskedAuthor(row);

    const { data: relRows } = await client
      .from("posts")
      .select("*")
      .eq("status", "published")
      .neq("moderation_status", "hidden")
      .neq("id", String(row.id))
      .order("likes_count", { ascending: false })
      .limit(3);

    const related = await hydratePosts((relRows || []) as Record<string, unknown>[], {
      currentUserId: authUser?.id || null,
      maskAnonymous: true,
    });

    return { ...summary, content: String(row.content || ""), related_posts: related };
  },

  getPostForEdit: async (id: string, _token?: string): Promise<PostDetail> => {
    const uid = await requireUserId();
    const client = db();
    const { data, error } = await client.from("posts").select("*").eq("id", id).limit(1);
    if (error) throw new ApiError(error.message);
    if (!data?.length) throw new ApiError("Post not found.", 404);
    const row = data[0] as Record<string, unknown>;
    if (String(row.author_id) !== uid) throw new ApiError("You can only edit your own posts.", 403);
    const [summary] = await hydratePosts([row], { currentUserId: uid, maskAnonymous: false });
    return { ...summary, content: String(row.content || ""), related_posts: [] };
  },

  createPost: async (payload: PostInput, _token?: string): Promise<PostDetail> => {
    const uid = await requireUserId();
    const client = db();

    const photoErr = validatePhotoLimit(payload.photo_urls || [], payload.content);
    if (photoErr) throw new ApiError(photoErr, 400);

    const mod = inspectText(
      payload.title, payload.excerpt, payload.content,
      payload.pseudonym, payload.sponsor_name, payload.sponsor_description
    );
    if (mod.severe && payload.status === "published") {
      throw new ApiError(`Post blocked by moderation filter: ${mod.note}`, 400);
    }

    const slug = await makeUniqueSlug(payload.title);
    const categoryId = await resolveCategoryId(payload.category_slug);
    const photos = (payload.photo_urls || []).slice(0, 4);

    const { data, error } = await client
      .from("posts")
      .insert({
        author_id: uid,
        category_id: categoryId,
        title: payload.title.trim(),
        slug,
        excerpt: (payload.excerpt || "").trim() || generateExcerpt(payload.content),
        content: payload.content,
        content_format: payload.content_format || "html",
        language: payload.language || "en",
        cover_image_url: payload.cover_image_url || photos[0] || null,
        photo_urls: photos,
        status: payload.status,
        is_featured: Boolean(payload.is_featured),
        is_anonymous: Boolean(payload.is_anonymous),
        pseudonym: payload.is_anonymous ? (payload.pseudonym || "").trim() || "Anonymous Contributor" : null,
        verified_role_badge: null,
        audio_url: payload.audio_url || null,
        audio_duration_seconds: payload.audio_duration_seconds ?? null,
        sponsor_name: (payload.sponsor_name || "").trim() || null,
        sponsor_description: (payload.sponsor_description || "").trim() || null,
        sponsor_url: payload.sponsor_url || null,
        sponsor_image_url: payload.sponsor_image_url || null,
        sponsor_cta_label: (payload.sponsor_cta_label || "Learn more").trim(),
        moderation_status: mod.flagged ? "flagged" : "approved",
        moderation_note: mod.note,
        reading_time_minutes: estimateReadingTime(payload.content),
        published_at: payload.status === "published" ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (error || !data) throw new ApiError(error?.message || "Failed to create post.");
    await syncPostTags(String(data.id), payload.tags || []);
    const [summary] = await hydratePosts([data as Record<string, unknown>], {
      currentUserId: uid,
      maskAnonymous: false,
    });
    return { ...summary, content: String(data.content || ""), related_posts: [] };
  },

  updatePost: async (id: string, payload: Partial<PostInput>, _token?: string): Promise<PostDetail> => {
    const uid = await requireUserId();
    const client = db();
    const { data: existingData } = await client.from("posts").select("*").eq("id", id).limit(1);
    if (!existingData?.length) throw new ApiError("Post not found.", 404);
    const current = existingData[0] as Record<string, unknown>;
    if (String(current.author_id) !== uid) throw new ApiError("You can only modify your own posts.", 403);

    const nextPhotos = payload.photo_urls ?? parsePhotos(current.photo_urls);
    const nextContent = payload.content ?? String(current.content || "");
    const photoErr = validatePhotoLimit(nextPhotos, nextContent);
    if (photoErr) throw new ApiError(photoErr, 400);

    const nextStatus = payload.status ?? String(current.status);
    const mod = inspectText(
      payload.title ?? String(current.title || ""),
      payload.excerpt ?? String(current.excerpt || ""),
      nextContent,
      payload.pseudonym ?? String(current.pseudonym || ""),
      payload.sponsor_name ?? String(current.sponsor_name || ""),
      payload.sponsor_description ?? String(current.sponsor_description || "")
    );
    if (mod.severe && nextStatus === "published") {
      throw new ApiError(`Post blocked by moderation filter: ${mod.note}`, 400);
    }

    const updates: Record<string, unknown> = {};
    if (payload.title !== undefined) updates.title = payload.title.trim();
    if (payload.excerpt !== undefined) updates.excerpt = payload.excerpt.trim() || generateExcerpt(nextContent);
    if (payload.content !== undefined) {
      updates.content = payload.content;
      updates.reading_time_minutes = estimateReadingTime(payload.content);
    }
    if (payload.content_format !== undefined) updates.content_format = payload.content_format;
    if (payload.language !== undefined) updates.language = payload.language;
    if ("cover_image_url" in payload) updates.cover_image_url = payload.cover_image_url || null;
    if ("photo_urls" in payload) updates.photo_urls = (payload.photo_urls || []).slice(0, 4);
    if ("category_slug" in payload) updates.category_id = await resolveCategoryId(payload.category_slug);
    if (payload.is_featured !== undefined) updates.is_featured = payload.is_featured;
    if (payload.is_anonymous !== undefined) updates.is_anonymous = payload.is_anonymous;
    if ("pseudonym" in payload) updates.pseudonym = payload.pseudonym?.trim() || null;
    if ("audio_url" in payload) updates.audio_url = payload.audio_url || null;
    if ("audio_duration_seconds" in payload) updates.audio_duration_seconds = payload.audio_duration_seconds ?? null;
    if ("sponsor_name" in payload) updates.sponsor_name = payload.sponsor_name?.trim() || null;
    if ("sponsor_description" in payload) updates.sponsor_description = payload.sponsor_description?.trim() || null;
    if ("sponsor_url" in payload) updates.sponsor_url = payload.sponsor_url || null;
    if ("sponsor_image_url" in payload) updates.sponsor_image_url = payload.sponsor_image_url || null;
    if (payload.sponsor_cta_label !== undefined) updates.sponsor_cta_label = payload.sponsor_cta_label.trim() || "Learn more";
    if (payload.status !== undefined) {
      updates.status = payload.status;
      if (payload.status === "published" && !current.published_at) {
        updates.published_at = new Date().toISOString();
      }
    }
    if (mod.flagged && current.moderation_status !== "hidden") {
      updates.moderation_status = "flagged";
      updates.moderation_note = mod.note;
    }

    const { data, error } = await client.from("posts").update(updates).eq("id", id).select("*").single();
    if (error || !data) throw new ApiError(error?.message || "Failed to update post.");
    if (payload.tags !== undefined) await syncPostTags(id, payload.tags);

    const [summary] = await hydratePosts([data as Record<string, unknown>], {
      currentUserId: uid,
      maskAnonymous: false,
    });
    return { ...summary, content: String(data.content || ""), related_posts: [] };
  },

  deletePost: async (id: string, _token?: string): Promise<void> => {
    const uid = await requireUserId();
    const { error } = await db().from("posts").delete().eq("id", id).eq("author_id", uid);
    if (error) throw new ApiError(error.message);
  },

  incrementView: async (id: string): Promise<{ views_count: number }> => {
    const { data } = await db().rpc("increment_post_views", { p_post_id: id });
    return { views_count: Number(data || 0) };
  },

  toggleLike: async (postId: string, _token?: string): Promise<{ active: boolean; count: number }> => {
    const uid = await requireUserId();
    const client = db();
    const { data: existing } = await client
      .from("post_likes")
      .select("post_id")
      .eq("post_id", postId)
      .eq("user_id", uid)
      .limit(1);

    let active: boolean;
    if (existing?.length) {
      await client.from("post_likes").delete().eq("post_id", postId).eq("user_id", uid);
      active = false;
    } else {
      await client.from("post_likes").insert({ post_id: postId, user_id: uid });
      active = true;
    }
    const { data: p } = await client.from("posts").select("likes_count").eq("id", postId).single();
    return { active, count: Number(p?.likes_count || 0) };
  },

  toggleBookmark: async (postId: string, _token?: string): Promise<{ active: boolean; count: number }> => {
    const uid = await requireUserId();
    const client = db();
    const { data: existing } = await client
      .from("bookmarks")
      .select("post_id")
      .eq("post_id", postId)
      .eq("user_id", uid)
      .limit(1);

    let active: boolean;
    if (existing?.length) {
      await client.from("bookmarks").delete().eq("post_id", postId).eq("user_id", uid);
      active = false;
    } else {
      await client.from("bookmarks").insert({ post_id: postId, user_id: uid });
      active = true;
    }
    const { count } = await client.from("bookmarks").select("post_id", { count: "exact", head: true }).eq("user_id", uid);
    return { active, count: count || 0 };
  },

  reportPost: async (
    postId: string,
    payload: { reason: ReportReason; details: string },
    _token?: string | null
  ): Promise<ReportItem> => {
    const client = db();
    const authUser = (await client.auth.getUser()).data.user;
    const { data, error } = await client
      .from("post_reports")
      .insert({
        post_id: postId,
        reporter_id: authUser?.id || null,
        reason: payload.reason,
        details: payload.details.trim(),
        status: "open",
      })
      .select("*")
      .single();
    if (error || !data) throw new ApiError(error?.message || "Failed to submit report.");
    return {
      id: String(data.id),
      post_id: String(data.post_id),
      post_title: null,
      post_slug: null,
      reason: data.reason as ReportReason,
      details: String(data.details || ""),
      status: data.status as ReportStatus,
      created_at: String(data.created_at),
    };
  },

  listMyPosts: async (_token?: string): Promise<PostSummary[]> => {
    const uid = await requireUserId();
    const { data, error } = await db().from("posts").select("*").eq("author_id", uid).order("updated_at", { ascending: false });
    if (error) throw new ApiError(error.message);
    return hydratePosts((data || []) as Record<string, unknown>[], { currentUserId: uid, maskAnonymous: false });
  },

  listMyBookmarks: async (_token?: string): Promise<PostSummary[]> => {
    const uid = await requireUserId();
    const client = db();
    const { data: bRows } = await client.from("bookmarks").select("post_id").eq("user_id", uid).order("created_at", { ascending: false });
    const pids = (bRows || []).map((r) => String(r.post_id));
    if (!pids.length) return [];
    const { data: pRows } = await client.from("posts").select("*").in("id", pids).eq("status", "published").neq("moderation_status", "hidden");
    const byId = new Map((pRows || []).map((r) => [String(r.id), r as Record<string, unknown>]));
    return hydratePosts(pids.map((id) => byId.get(id)).filter(Boolean) as Record<string, unknown>[], {
      currentUserId: uid,
      maskAnonymous: true,
    });
  },

  listComments: async (postId: string): Promise<CommentItem[]> => {
    const client = db();
    const { data, error } = await client
      .from("comments")
      .select("id,post_id,author_id,parent_id,content,created_at,updated_at")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    if (error) throw new ApiError(error.message);
    const rows = data || [];
    const authorIds = [...new Set(rows.map((r) => String(r.author_id)))];
    const authorsMap = new Map<string, AuthorSummary>();
    if (authorIds.length) {
      const { data: aData } = await client
        .from("profiles")
        .select("id,username,display_name,bio,avatar_url,website_url")
        .in("id", authorIds);
      for (const a of aData || []) {
        authorsMap.set(String(a.id), {
          id: String(a.id),
          username: String(a.username),
          display_name: String(a.display_name),
          bio: String(a.bio || ""),
          avatar_url: a.avatar_url ? String(a.avatar_url) : null,
          website_url: a.website_url ? String(a.website_url) : null,
        });
      }
    }

    const nodes = new Map<string, CommentItem>();
    const roots: CommentItem[] = [];
    for (const r of rows) {
      const node: CommentItem = {
        id: String(r.id),
        post_id: String(r.post_id),
        parent_id: r.parent_id ? String(r.parent_id) : null,
        content: String(r.content),
        created_at: String(r.created_at),
        updated_at: String(r.updated_at),
        author: authorsMap.get(String(r.author_id)) || {
          id: String(r.author_id),
          username: "reader",
          display_name: "Reader",
          bio: "",
          avatar_url: null,
          website_url: null,
        },
        replies: [],
      };
      nodes.set(node.id, node);
      if (node.parent_id && nodes.has(node.parent_id)) {
        nodes.get(node.parent_id)!.replies.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  },

  createComment: async (
    postId: string,
    payload: { content: string; parent_id?: string | null },
    _token?: string
  ): Promise<CommentItem> => {
    const mod = inspectText(payload.content);
    if (mod.flagged) throw new ApiError(`Comment blocked by community filter: ${mod.note}`, 400);
    const uid = await requireUserId();
    const client = db();
    const { data, error } = await client
      .from("comments")
      .insert({
        post_id: postId,
        author_id: uid,
        parent_id: payload.parent_id || null,
        content: payload.content.trim(),
      })
      .select("*")
      .single();
    if (error || !data) throw new ApiError(error?.message || "Failed to post comment.");
    const { data: prof } = await client.from("profiles").select("*").eq("id", uid).single();
    return {
      id: String(data.id),
      post_id: String(data.post_id),
      parent_id: data.parent_id ? String(data.parent_id) : null,
      content: String(data.content),
      created_at: String(data.created_at),
      updated_at: String(data.updated_at),
      author: {
        id: String(prof?.id || uid),
        username: String(prof?.username || "writer"),
        display_name: String(prof?.display_name || "Writer"),
        bio: String(prof?.bio || ""),
        avatar_url: prof?.avatar_url ? String(prof.avatar_url) : null,
        website_url: prof?.website_url ? String(prof.website_url) : null,
      },
      replies: [],
    };
  },

  deleteComment: async (commentId: string, _token?: string): Promise<void> => {
    const uid = await requireUserId();
    const { error } = await db().from("comments").delete().eq("id", commentId).eq("author_id", uid);
    if (error) throw new ApiError(error.message);
  },

  getMyProfile: async (_token?: string): Promise<Profile> => {
    const uid = await requireUserId();
    const client = db();
    const { data: prof, error } = await client.from("profiles").select("*").eq("id", uid).single();
    if (error || !prof) throw new ApiError("Profile not found.", 404);
    const stats = await api.getMyStats();
    return {
      id: String(prof.id),
      username: String(prof.username),
      display_name: String(prof.display_name),
      bio: String(prof.bio || ""),
      avatar_url: prof.avatar_url ? String(prof.avatar_url) : null,
      website_url: prof.website_url ? String(prof.website_url) : null,
      role: String(prof.role || "author"),
      posts_count: stats.published_posts,
      subscribers_count: stats.subscribers_count,
      total_views: stats.total_views,
      total_likes: stats.total_likes,
      created_at: String(prof.created_at),
    };
  },

  updateMyProfile: async (
    payload: Partial<{
      display_name: string;
      username: string;
      bio: string;
      avatar_url: string | null;
      website_url: string | null;
    }>,
    _token?: string
  ): Promise<Profile> => {
    const uid = await requireUserId();
    const { error } = await db().from("profiles").update(payload).eq("id", uid);
    if (error) throw new ApiError(error.message.includes("unique") ? "Username is already taken." : error.message);
    return api.getMyProfile();
  },

  getMyStats: async (_token?: string): Promise<AuthorStats> => {
    const uid = await requireUserId();
    const client = db();
    const [{ data: rows }, { count: bCount }, { count: sCount }] = await Promise.all([
      client.from("posts").select("status,views_count,likes_count,comments_count").eq("author_id", uid),
      client.from("bookmarks").select("post_id", { count: "exact", head: true }).eq("user_id", uid),
      client.from("author_subscribers").select("id", { count: "exact", head: true }).eq("author_id", uid).eq("status", "active"),
    ]);
    const list = rows || [];
    return {
      total_posts: list.length,
      published_posts: list.filter((r) => r.status === "published").length,
      draft_posts: list.filter((r) => r.status === "draft").length,
      total_views: list.reduce((a, r) => a + Number(r.views_count || 0), 0),
      total_likes: list.reduce((a, r) => a + Number(r.likes_count || 0), 0),
      total_comments: list.reduce((a, r) => a + Number(r.comments_count || 0), 0),
      bookmarks_count: bCount || 0,
      subscribers_count: sCount || 0,
    };
  },

  getProfile: async (username: string): Promise<Profile> => {
    const client = db();
    const { data, error } = await client.from("profiles").select("*").eq("username", username).limit(1);
    if (error || !data?.length) throw new ApiError("Author not found.", 404);
    const prof = data[0];
    const { data: posts } = await client
      .from("posts")
      .select("views_count,likes_count")
      .eq("author_id", prof.id)
      .eq("status", "published")
      .eq("is_anonymous", false)
      .neq("moderation_status", "hidden");
    const list = posts || [];
    return {
      id: String(prof.id),
      username: String(prof.username),
      display_name: String(prof.display_name),
      bio: String(prof.bio || ""),
      avatar_url: prof.avatar_url ? String(prof.avatar_url) : null,
      website_url: prof.website_url ? String(prof.website_url) : null,
      role: String(prof.role || "author"),
      posts_count: list.length,
      subscribers_count: 0,
      total_views: list.reduce((a, p) => a + Number(p.views_count || 0), 0),
      total_likes: list.reduce((a, p) => a + Number(p.likes_count || 0), 0),
      created_at: String(prof.created_at),
    };
  },

  subscribeNewsletter: async (email: string) => {
    const normalized = email.trim().toLowerCase();
    const { error } = await db().from("newsletter_subscribers").insert({ email: normalized });
    if (error) {
      if (error.code === "23505") {
        return { email: normalized, message: "You are already on the Bahumukh mailing list.", already_subscribed: true };
      }
      throw new ApiError(error.message);
    }
    return { email: normalized, message: "Joined the Bahumukh mailing list!", already_subscribed: false };
  },

  subscribeToAuthor: async (username: string, email: string) => {
    const client = db();
    const { data: prof } = await client.from("profiles").select("id,display_name").eq("username", username).limit(1);
    if (!prof?.[0]?.id) throw new ApiError("Author not found.", 404);
    const normalized = email.trim().toLowerCase();
    const { error } = await client.from("author_subscribers").insert({
      author_id: prof[0].id,
      email: normalized,
    });
    if (error) {
      if (error.code === "23505") {
        return {
          email: normalized,
          message: `You are already on ${prof[0].display_name}'s reader list.`,
          already_subscribed: true,
        };
      }
      throw new ApiError(error.message);
    }
    return {
      email: normalized,
      message: `Joined ${prof[0].display_name}'s reader list!`,
      already_subscribed: false,
    };
  },

  listMySubscribers: async (_token?: string): Promise<AuthorSubscriber[]> => {
    const uid = await requireUserId();
    const { data, error } = await db()
      .from("author_subscribers")
      .select("id,email,status,created_at")
      .eq("author_id", uid)
      .order("created_at", { ascending: false });
    if (error) throw new ApiError(error.message);
    return (data || []).map((r) => ({
      id: String(r.id),
      email: String(r.email),
      status: String(r.status),
      created_at: String(r.created_at),
    }));
  },

  deleteMySubscriber: async (subscriberId: string, _token?: string): Promise<void> => {
    const uid = await requireUserId();
    const { error } = await db().from("author_subscribers").delete().eq("id", subscriberId).eq("author_id", uid);
    if (error) throw new ApiError(error.message);
  },

  exportSubscribersCsv: async (): Promise<string> => {
    const subs = await api.listMySubscribers();
    const rows = ["email,status,subscribed_at", ...subs.map((s) => `${s.email},${s.status},${s.created_at}`)];
    return rows.join("\n");
  },

  uploadImage: async (file: File, _token?: string) => {
    const uid = await requireUserId();
    const client = db();
    const ext = (file.name.split(".").pop() || "png").toLowerCase();
    const path = `${uid}/${crypto.randomUUID()}.${ext}`;
    const { error } = await client.storage.from("blog-media").upload(path, file, {
      contentType: file.type || "image/png",
      upsert: false,
    });
    if (error) throw new ApiError(error.message);
    const { data } = client.storage.from("blog-media").getPublicUrl(path);
    return { url: data.publicUrl, path, content_type: file.type };
  },

  uploadAudio: async (file: File, _token?: string) => {
    const uid = await requireUserId();
    const client = db();
    const ext = (file.name.split(".").pop() || "webm").toLowerCase();
    const path = `${uid}/${crypto.randomUUID()}.${ext}`;
    const { error } = await client.storage.from("blog-audio").upload(path, file, {
      contentType: file.type === "video/webm" ? "audio/webm" : file.type || "audio/webm",
      upsert: false,
    });
    if (error) throw new ApiError(error.message);
    const { data } = client.storage.from("blog-audio").getPublicUrl(path);
    return { url: data.publicUrl, path, content_type: file.type };
  },

  // Admin moderation (protected directly by Supabase RLS role='admin')
  adminOverview: async (_token?: string): Promise<AdminOverview> => {
    const me = await api.getMyProfile();
    if (me.role !== "admin") throw new ApiError("Admin privileges required.", 403);
    const client = db();
    const [{ data: posts }, { count: openReports }, { count: users }] = await Promise.all([
      client.from("posts").select("status,moderation_status"),
      client.from("post_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
      client.from("profiles").select("id", { count: "exact", head: true }),
    ]);
    const list = posts || [];
    return {
      total_posts: list.length,
      published_posts: list.filter((p) => p.status === "published").length,
      flagged_posts: list.filter((p) => p.moderation_status === "flagged").length,
      hidden_posts: list.filter((p) => p.moderation_status === "hidden").length,
      open_reports: openReports || 0,
      total_users: users || 0,
    };
  },

  adminListPosts: async (_token?: string): Promise<PostSummary[]> => {
    const { data, error } = await db()
      .from("posts")
      .select("*")
      .order("reports_count", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new ApiError(error.message);
    return hydratePosts((data || []) as Record<string, unknown>[], { maskAnonymous: false });
  },

  adminModeratePost: async (
    postId: string,
    payload: { moderation_status: ModerationStatus; moderation_note?: string },
    _token?: string
  ): Promise<PostSummary> => {
    const client = db();
    const { data, error } = await client
      .from("posts")
      .update({
        moderation_status: payload.moderation_status,
        moderation_note: payload.moderation_note || null,
      })
      .eq("id", postId)
      .select("*")
      .single();
    if (error || !data) throw new ApiError(error?.message || "Moderation failed.");
    if (payload.moderation_status === "approved" || payload.moderation_status === "hidden") {
      await client.from("post_reports").update({ status: "reviewed" }).eq("post_id", postId).eq("status", "open");
    }
    const [summary] = await hydratePosts([data as Record<string, unknown>], { maskAnonymous: false });
    return summary;
  },

  adminDeletePost: async (postId: string, _token?: string): Promise<void> => {
    const { error } = await db().from("posts").delete().eq("id", postId);
    if (error) throw new ApiError(error.message);
  },

  adminListReports: async (_token?: string): Promise<ReportItem[]> => {
    const { data, error } = await db()
      .from("post_reports")
      .select("id,post_id,reason,details,status,created_at,posts(title,slug)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new ApiError(error.message);
    return ((data || []) as Array<Record<string, unknown>>).map((r) => {
      const p = r.posts as Record<string, unknown> | null;
      return {
        id: String(r.id),
        post_id: String(r.post_id),
        post_title: p?.title ? String(p.title) : null,
        post_slug: p?.slug ? String(p.slug) : null,
        reason: r.reason as ReportReason,
        details: String(r.details || ""),
        status: r.status as ReportStatus,
        created_at: String(r.created_at),
      };
    });
  },

  adminUpdateReport: async (reportId: string, status: ReportStatus, _token?: string): Promise<ReportItem> => {
    const { data, error } = await db().from("post_reports").update({ status }).eq("id", reportId).select("*").single();
    if (error || !data) throw new ApiError(error?.message || "Failed to update report.");
    return {
      id: String(data.id),
      post_id: String(data.post_id),
      post_title: null,
      post_slug: null,
      reason: data.reason as ReportReason,
      details: String(data.details || ""),
      status: data.status as ReportStatus,
      created_at: String(data.created_at),
    };
  },
};
