import type {
  AdminOverview,
  AuthorStats,
  AuthorSubscriber,
  Category,
  CommentItem,
  HealthStatus,
  LanguageCode,
  ModerationStatus,
  NewsletterDispatch,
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

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    ...(headers as Record<string, string> | undefined),
  };

  if (rest.body && !(rest.body instanceof FormData) && !finalHeaders["Content-Type"]) {
    finalHeaders["Content-Type"] = "application/json";
  }
  if (token) {
    finalHeaders["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    cache: rest.cache ?? "no-store",
  });

  if (res.status === 204) return undefined as T;

  let body: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!res.ok) {
    const detail =
      typeof body === "object" && body && "detail" in body
        ? String((body as { detail: unknown }).detail)
        : `Request failed with status ${res.status}`;
    throw new ApiError(detail, res.status);
  }

  return body as T;
}

export const api = {
  health: () => request<HealthStatus>("/api/health"),

  listCategories: () => request<Category[]>("/api/categories"),

  listTags: () => request<Tag[]>("/api/tags"),

  listPosts: (params: {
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
  } = {}) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.category) qs.set("category", params.category);
    if (params.tag) qs.set("tag", params.tag);
    if (params.author) qs.set("author", params.author);
    if (params.language) qs.set("language", params.language);
    if (params.anonymous !== undefined) qs.set("anonymous", String(params.anonymous));
    if (params.has_audio !== undefined) qs.set("has_audio", String(params.has_audio));
    if (params.featured !== undefined) qs.set("featured", String(params.featured));
    if (params.sort) qs.set("sort", params.sort);
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<PostListResponse>(`/api/posts${suffix}`, { token: params.token });
  },

  getPost: (slug: string, token?: string | null) =>
    request<PostDetail>(`/api/posts/${encodeURIComponent(slug)}`, { token }),

  getPostForEdit: (id: string, token: string) =>
    request<PostDetail>(`/api/posts/id/${encodeURIComponent(id)}`, { token }),

  createPost: (payload: PostInput, token: string) =>
    request<PostDetail>("/api/posts", {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }),

  updatePost: (id: string, payload: Partial<PostInput>, token: string) =>
    request<PostDetail>(`/api/posts/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }),

  deletePost: (id: string, token: string) =>
    request<void>(`/api/posts/${encodeURIComponent(id)}`, { method: "DELETE", token }),

  incrementView: (id: string) =>
    request<{ views_count: number }>(`/api/posts/${encodeURIComponent(id)}/view`, {
      method: "POST",
    }),

  toggleLike: (id: string, token: string) =>
    request<{ active: boolean; count: number }>(`/api/posts/${encodeURIComponent(id)}/like`, {
      method: "POST",
      token,
    }),

  toggleBookmark: (id: string, token: string) =>
    request<{ active: boolean; count: number }>(`/api/posts/${encodeURIComponent(id)}/bookmark`, {
      method: "POST",
      token,
    }),

  reportPost: (
    id: string,
    payload: { reason: ReportReason; details: string },
    token?: string | null
  ) =>
    request<ReportItem>(`/api/posts/${encodeURIComponent(id)}/report`, {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }),

  dispatchPostNewsletter: (id: string, token: string) =>
    request<NewsletterDispatch>(`/api/posts/${encodeURIComponent(id)}/dispatch`, {
      method: "POST",
      token,
    }),

  listMyPosts: (token: string) => request<PostSummary[]>("/api/posts/me/all", { token }),

  listMyBookmarks: (token: string) => request<PostSummary[]>("/api/posts/me/bookmarks", { token }),

  listComments: (postId: string) =>
    request<CommentItem[]>(`/api/posts/${encodeURIComponent(postId)}/comments`),

  createComment: (
    postId: string,
    payload: { content: string; parent_id?: string | null },
    token: string
  ) =>
    request<CommentItem>(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }),

  deleteComment: (commentId: string, token: string) =>
    request<void>(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: "DELETE",
      token,
    }),

  getMyProfile: (token: string) => request<Profile>("/api/profiles/me", { token }),

  updateMyProfile: (
    payload: Partial<{
      display_name: string;
      username: string;
      bio: string;
      avatar_url: string | null;
      website_url: string | null;
      verified_role_badge: string | null;
    }>,
    token: string
  ) =>
    request<Profile>("/api/profiles/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }),

  getMyStats: (token: string) => request<AuthorStats>("/api/profiles/me/stats", { token }),

  getProfile: (username: string) =>
    request<Profile>(`/api/profiles/${encodeURIComponent(username)}`),

  subscribeNewsletter: (email: string) =>
    request<{ email: string; message: string; already_subscribed: boolean }>(
      "/api/newsletter/subscribe",
      { method: "POST", body: JSON.stringify({ email }) }
    ),

  subscribeToAuthor: (username: string, email: string) =>
    request<{ email: string; message: string; already_subscribed: boolean }>(
      `/api/authors/${encodeURIComponent(username)}/subscribe`,
      { method: "POST", body: JSON.stringify({ email }) }
    ),

  listMySubscribers: (token: string) =>
    request<AuthorSubscriber[]>("/api/newsletter/me/subscribers", { token }),

  deleteMySubscriber: (subscriberId: string, token: string) =>
    request<void>(`/api/newsletter/me/subscribers/${encodeURIComponent(subscriberId)}`, {
      method: "DELETE",
      token,
    }),

  listMyDispatches: (token: string) =>
    request<NewsletterDispatch[]>("/api/newsletter/me/dispatches", { token }),

  uploadImage: (file: File, token: string) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ url: string; path: string; content_type: string }>("/api/uploads/image", {
      method: "POST",
      body: form,
      token,
    });
  },

  uploadAudio: (file: File, token: string) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ url: string; path: string; content_type: string }>("/api/uploads/audio", {
      method: "POST",
      body: form,
      token,
    });
  },

  // Admin moderation
  adminOverview: (token: string) => request<AdminOverview>("/api/admin/overview", { token }),
  adminListPosts: (token: string) => request<PostSummary[]>("/api/admin/posts", { token }),
  adminModeratePost: (
    postId: string,
    payload: { moderation_status: ModerationStatus; moderation_note?: string },
    token: string
  ) =>
    request<PostSummary>(`/api/admin/posts/${encodeURIComponent(postId)}/moderation`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }),
  adminDeletePost: (postId: string, token: string) =>
    request<void>(`/api/admin/posts/${encodeURIComponent(postId)}`, { method: "DELETE", token }),
  adminListReports: (token: string) => request<ReportItem[]>("/api/admin/reports", { token }),
  adminUpdateReport: (reportId: string, status: ReportStatus, token: string) =>
    request<ReportItem>(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
      token,
    }),
};
