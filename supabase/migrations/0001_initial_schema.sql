-- ============================================================================
-- Bahumukh Blogging Platform — Initial Supabase Schema & RLS Policies
-- Project ref: enjlyuugobkigawrrbgf
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  bio text not null default '',
  avatar_url text,
  website_url text,
  role text not null default 'author' check (role in ('reader', 'author', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_-]{3,32}$')
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  accent_color text not null default '#B45309',
  created_at timestamptz not null default now()
);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  title text not null check (char_length(title) between 3 and 180),
  slug text not null unique,
  excerpt text not null default '',
  content text not null default '',
  cover_image_url text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  is_featured boolean not null default false,
  reading_time_minutes integer not null default 1 check (reading_time_minutes >= 1),
  views_count integer not null default 0 check (views_count >= 0),
  likes_count integer not null default 0 check (likes_count >= 0),
  comments_count integer not null default 0 check (comments_count >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector
);

create table if not exists public.post_tags (
  post_id uuid not null references public.posts(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (post_id, tag_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.bookmarks (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Indexes (including foreign keys & RLS columns)
-- ----------------------------------------------------------------------------

create index if not exists idx_posts_author_id on public.posts(author_id);
create index if not exists idx_posts_category_id on public.posts(category_id);
create index if not exists idx_posts_status_published_at on public.posts(status, published_at desc);
create index if not exists idx_posts_featured on public.posts(is_featured) where status = 'published';
create index if not exists idx_posts_search_vector on public.posts using gin(search_vector);
create index if not exists idx_comments_post_id_created_at on public.comments(post_id, created_at asc);
create index if not exists idx_comments_author_id on public.comments(author_id);
create index if not exists idx_comments_parent_id on public.comments(parent_id);
create index if not exists idx_post_likes_user_id on public.post_likes(user_id);
create index if not exists idx_bookmarks_user_id on public.bookmarks(user_id, created_at desc);
create index if not exists idx_post_tags_tag_id on public.post_tags(tag_id);

-- ----------------------------------------------------------------------------
-- 3. Functions & Triggers (immutable empty search_path)
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

drop trigger if exists trg_comments_updated_at on public.comments;
create trigger trg_comments_updated_at
  before update on public.comments
  for each row execute function public.set_updated_at();

-- Full-text search vector trigger
create or replace function public.update_post_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.excerpt, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.content, '')), 'C');
  return new;
end;
$$;

drop trigger if exists trg_posts_search_vector on public.posts;
create trigger trg_posts_search_vector
  before insert or update of title, excerpt, content on public.posts
  for each row execute function public.update_post_search_vector();

-- Maintain likes_count on posts
create or replace function public.sync_post_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT') then
    update public.posts set likes_count = likes_count + 1 where id = new.post_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.posts set likes_count = greatest(0, likes_count - 1) where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_post_likes_count on public.post_likes;
create trigger trg_post_likes_count
  after insert or delete on public.post_likes
  for each row execute function public.sync_post_likes_count();

-- Maintain comments_count on posts
create or replace function public.sync_post_comments_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT') then
    update public.posts set comments_count = comments_count + 1 where id = new.post_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_post_comments_count on public.comments;
create trigger trg_post_comments_count
  after insert or delete on public.comments
  for each row execute function public.sync_post_comments_count();

-- Auto-create profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_username text;
  candidate text;
  suffix integer := 0;
begin
  base_username := lower(regexp_replace(
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1), 'writer'),
    '[^a-z0-9_-]', '', 'g'
  ));
  if char_length(base_username) < 3 then
    base_username := 'writer';
  end if;
  base_username := left(base_username, 24);
  candidate := base_username;

  while exists (select 1 from public.profiles where username = candidate) loop
    suffix := suffix + 1;
    candidate := left(base_username, 24) || '-' || suffix::text;
  end loop;

  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    candidate,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(new.email, '@', 1),
      'Writer'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Increment post views safely (published posts only)
create or replace function public.increment_post_views(p_post_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_views integer;
begin
  update public.posts
  set views_count = views_count + 1
  where id = p_post_id and status = 'published'
  returning views_count into updated_views;
  return coalesce(updated_views, 0);
end;
$$;

revoke execute on function public.sync_post_likes_count() from public, anon, authenticated;
revoke execute on function public.sync_post_comments_count() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Row Level Security (RLS) — wrapped (select auth.uid()) for performance
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.posts enable row level security;
alter table public.post_tags enable row level security;
alter table public.comments enable row level security;
alter table public.post_likes enable row level security;
alter table public.bookmarks enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- profiles
drop policy if exists "Profiles are publicly viewable" on public.profiles;
create policy "Profiles are publicly viewable"
  on public.profiles for select
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- categories & tags (public read)
drop policy if exists "Categories are publicly viewable" on public.categories;
create policy "Categories are publicly viewable"
  on public.categories for select
  using (true);

drop policy if exists "Tags are publicly viewable" on public.tags;
create policy "Tags are publicly viewable"
  on public.tags for select
  using (true);

-- posts
drop policy if exists "Published posts are publicly viewable" on public.posts;
create policy "Published posts are publicly viewable"
  on public.posts for select
  using (status = 'published' or (select auth.uid()) = author_id);

drop policy if exists "Authors can create their own posts" on public.posts;
create policy "Authors can create their own posts"
  on public.posts for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists "Authors can update their own posts" on public.posts;
create policy "Authors can update their own posts"
  on public.posts for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

drop policy if exists "Authors can delete their own posts" on public.posts;
create policy "Authors can delete their own posts"
  on public.posts for delete
  to authenticated
  using ((select auth.uid()) = author_id);

-- post_tags (split write policies to avoid overlapping SELECT policy)
drop policy if exists "Post tags are viewable for accessible posts" on public.post_tags;
create policy "Post tags are viewable for accessible posts"
  on public.post_tags for select
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and (p.status = 'published' or p.author_id = (select auth.uid()))
    )
  );

drop policy if exists "Authors can add tags to own posts" on public.post_tags;
create policy "Authors can add tags to own posts"
  on public.post_tags for insert
  to authenticated
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.author_id = (select auth.uid())
    )
  );

drop policy if exists "Authors can remove tags from own posts" on public.post_tags;
create policy "Authors can remove tags from own posts"
  on public.post_tags for delete
  to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.author_id = (select auth.uid())
    )
  );

-- comments
drop policy if exists "Comments on published posts are viewable" on public.comments;
create policy "Comments on published posts are viewable"
  on public.comments for select
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and (p.status = 'published' or p.author_id = (select auth.uid()))
    )
  );

drop policy if exists "Authenticated users can comment on published posts" on public.comments;
create policy "Authenticated users can comment on published posts"
  on public.comments for insert
  to authenticated
  with check (
    (select auth.uid()) = author_id
    and exists (
      select 1 from public.posts p
      where p.id = post_id and p.status = 'published'
    )
  );

drop policy if exists "Users can update their own comments" on public.comments;
create policy "Users can update their own comments"
  on public.comments for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

drop policy if exists "Users can delete their own comments" on public.comments;
create policy "Users can delete their own comments"
  on public.comments for delete
  to authenticated
  using ((select auth.uid()) = author_id);

-- post_likes
drop policy if exists "Users can view post likes" on public.post_likes;
create policy "Users can view post likes"
  on public.post_likes for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can like posts" on public.post_likes;
create policy "Users can like posts"
  on public.post_likes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can unlike posts" on public.post_likes;
create policy "Users can unlike posts"
  on public.post_likes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- bookmarks
drop policy if exists "Users can view their own bookmarks" on public.bookmarks;
create policy "Users can view their own bookmarks"
  on public.bookmarks for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own bookmarks" on public.bookmarks;
create policy "Users can create their own bookmarks"
  on public.bookmarks for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own bookmarks" on public.bookmarks;
create policy "Users can delete their own bookmarks"
  on public.bookmarks for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- newsletter_subscribers (validated insert only; service_role reads)
drop policy if exists "Anyone can subscribe to the newsletter" on public.newsletter_subscribers;
create policy "Anyone can subscribe to the newsletter"
  on public.newsletter_subscribers for insert
  to anon, authenticated
  with check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- ----------------------------------------------------------------------------
-- 5. Storage Bucket for Cover & Inline Images
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('blog-media', 'blog-media', true)
on conflict (id) do nothing;

drop policy if exists "Public read access for blog-media" on storage.objects;
create policy "Public read access for blog-media"
  on storage.objects for select
  using (bucket_id = 'blog-media');

drop policy if exists "Authenticated users can upload to own folder" on storage.objects;
create policy "Authenticated users can upload to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'blog-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own uploaded media" on storage.objects;
create policy "Users can delete own uploaded media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'blog-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ----------------------------------------------------------------------------
-- 6. Seed Default Categories
-- ----------------------------------------------------------------------------

insert into public.categories (name, slug, description, accent_color) values
  ('Technology', 'technology', 'Engineering deep dives, systems architecture, and the tools shaping software.', '#1D4ED8'),
  ('Design', 'design', 'Typography, visual craft, interaction patterns, and editorial aesthetics.', '#BE185D'),
  ('Essays', 'essays', 'Long-form reflections on culture, creativity, and building enduring work.', '#B45309'),
  ('Product', 'product', 'Strategy, user research, roadmaps, and lessons from shipping.', '#047857'),
  ('AI & Data', 'ai-data', 'Applied machine learning, retrieval systems, and practical intelligence.', '#6D28D9'),
  ('Culture', 'culture', 'Stories, books, travel notes, and perspectives from around the world.', '#B91C1C')
on conflict (slug) do nothing;
