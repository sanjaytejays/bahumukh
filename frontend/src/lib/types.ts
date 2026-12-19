export type PostStatus = "draft" | "published";
export type PostSort = "latest" | "popular" | "trending";
export type LanguageCode = "en" | "hi" | "kn" | "ta" | "mr" | "bn";
export type ContentFormat = "html" | "markdown";
export type ModerationStatus = "approved" | "flagged" | "hidden";
export type ReportReason =
  | "spam"
  | "harassment"
  | "hate_speech"
  | "misinformation"
  | "doxxing"
  | "nsfw"
  | "other";
export type ReportStatus = "open" | "reviewed" | "dismissed";

export interface AuthorSummary {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  website_url: string | null;
  is_anonymous?: boolean;
  is_verified?: boolean;
  verified_role_badge?: string | null;
}

export interface Profile extends AuthorSummary {
  role: string;
  posts_count: number;
  subscribers_count?: number;
  total_views: number;
  total_likes: number;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  accent_color: string;
  posts_count: number;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  posts_count: number;
}

export interface PostSummary {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  cover_image_url: string | null;
  language: LanguageCode;
  content_format: ContentFormat;
  status: PostStatus;
  is_featured: boolean;
  is_anonymous: boolean;
  pseudonym?: string | null;
  verified_role_badge?: string | null;
  audio_url?: string | null;
  audio_duration_seconds?: number | null;
  photo_urls: string[];
  sponsor_name?: string | null;
  sponsor_description?: string | null;
  sponsor_url?: string | null;
  sponsor_image_url?: string | null;
  sponsor_cta_label?: string;
  moderation_status?: ModerationStatus;
  moderation_note?: string | null;
  reports_count?: number;
  reading_time_minutes: number;
  views_count: number;
  likes_count: number;
  comments_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  author: AuthorSummary;
  category: Category | null;
  tags: Tag[];
  liked_by_me: boolean;
  bookmarked_by_me: boolean;
}

export interface PostDetail extends PostSummary {
  content: string;
  related_posts: PostSummary[];
}

export interface PostListResponse {
  items: PostSummary[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface CommentItem {
  id: string;
  post_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  author: AuthorSummary;
  replies: CommentItem[];
}

export interface AuthorStats {
  total_posts: number;
  published_posts: number;
  draft_posts: number;
  total_views: number;
  total_likes: number;
  total_comments: number;
  bookmarks_count: number;
  subscribers_count: number;
}

export interface AuthorSubscriber {
  id: string;
  email: string;
  status: string;
  created_at: string;
}

export interface ReportItem {
  id: string;
  post_id: string;
  post_title: string | null;
  post_slug: string | null;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  created_at: string;
}

export interface AdminOverview {
  total_posts: number;
  published_posts: number;
  flagged_posts: number;
  hidden_posts: number;
  open_reports: number;
  total_users: number;
}

export interface HealthStatus {
  status: string;
  app: string;
  mode: "supabase" | "demo";
  supabase_configured: boolean;
  supabase_url: string | null;
}

export interface ThoughtItem {
  id: string;
  content: string;
  language: LanguageCode;
  image_url: string | null;
  parent_id: string | null;
  repost_of_id: string | null;
  is_anonymous: boolean;
  pseudonym: string | null;
  likes_count: number;
  replies_count: number;
  reposts_count: number;
  created_at: string;
  author: AuthorSummary;
  liked_by_me: boolean;
  reposted_thought?: ThoughtItem | null;
}

export interface MomentItem {
  id: string;
  media_type: "text" | "image";
  media_url: string | null;
  caption: string;
  bg_color: string;
  views_count: number;
  created_at: string;
  expires_at: string;
  author: AuthorSummary;
  viewed_by_me: boolean;
}

export interface MomentGroup {
  author: AuthorSummary;
  moments: MomentItem[];
  has_unseen: boolean;
}

export interface NotificationItem {
  id: string;
  type: "follow" | "like_article" | "comment_article" | "like_thought" | "reply_thought" | "repost_thought";
  entity_id: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface FollowCounts {
  followers: number;
  following: number;
}

export interface PostInput {
  title: string;
  excerpt?: string;
  content: string;
  content_format: ContentFormat;
  language: LanguageCode;
  cover_image_url?: string | null;
  photo_urls?: string[];
  category_slug?: string | null;
  tags?: string[];
  status: PostStatus;
  is_featured?: boolean;
  is_anonymous?: boolean;
  pseudonym?: string | null;
  verified_role_badge?: string | null;
  audio_url?: string | null;
  audio_duration_seconds?: number | null;
  sponsor_name?: string | null;
  sponsor_description?: string | null;
  sponsor_url?: string | null;
  sponsor_image_url?: string | null;
  sponsor_cta_label?: string;
}
