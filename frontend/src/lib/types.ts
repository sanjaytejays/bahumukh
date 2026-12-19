export type PostStatus = "draft" | "published";
export type PostSort = "latest" | "popular" | "trending";

export interface AuthorSummary {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  website_url: string | null;
}

export interface Profile extends AuthorSummary {
  role: string;
  posts_count: number;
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
  status: PostStatus;
  is_featured: boolean;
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
}

export interface HealthStatus {
  status: string;
  app: string;
  mode: "supabase" | "demo";
  supabase_configured: boolean;
  supabase_url: string | null;
}

export interface PostInput {
  title: string;
  excerpt?: string;
  content: string;
  cover_image_url?: string | null;
  category_slug?: string | null;
  tags?: string[];
  status: PostStatus;
  is_featured?: boolean;
}
