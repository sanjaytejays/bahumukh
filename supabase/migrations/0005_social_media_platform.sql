-- ============================================================================
-- Bahumukh Social Media Evolution
-- 1. Thoughts (short-form posts, likes, replies, reposts)
-- 2. Moments (6-hour ephemeral Stories/Status with unique views)
-- 3. Follows graph (followers / following)
-- 4. Notifications (auto-populated by triggers for both Web & Flutter)
-- ============================================================================

-- 1. THOUGHTS
create table if not exists public.thoughts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 500),
  language text not null default 'en' check (language in ('en', 'hi', 'kn', 'ta', 'mr', 'bn')),
  image_url text,
  parent_id uuid references public.thoughts(id) on delete cascade,
  repost_of_id uuid references public.thoughts(id) on delete set null,
  is_anonymous boolean not null default false,
  pseudonym text,
  likes_count integer not null default 0 check (likes_count >= 0),
  replies_count integer not null default 0 check (replies_count >= 0),
  reposts_count integer not null default 0 check (reposts_count >= 0),
  moderation_status text not null default 'approved' check (moderation_status in ('approved', 'flagged', 'hidden')),
  created_at timestamptz not null default now()
);

create index if not exists idx_thoughts_author_id on public.thoughts(author_id);
create index if not exists idx_thoughts_created_at on public.thoughts(created_at desc);
create index if not exists idx_thoughts_parent_id on public.thoughts(parent_id);
create index if not exists idx_thoughts_repost_of_id on public.thoughts(repost_of_id);

create table if not exists public.thought_likes (
  thought_id uuid not null references public.thoughts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (thought_id, user_id)
);

create index if not exists idx_thought_likes_user_id on public.thought_likes(user_id);

-- 2. MOMENTS (strictly 6-hour ephemeral Stories / Status)
create table if not exists public.moments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  media_type text not null default 'text' check (media_type in ('text', 'image')),
  media_url text,
  caption text not null default '' check (char_length(caption) <= 240),
  bg_color text not null default '#491531',
  views_count integer not null default 0 check (views_count >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '6 hours')
);

create index if not exists idx_moments_author_id on public.moments(author_id);
create index if not exists idx_moments_expires_at on public.moments(expires_at desc);

create table if not exists public.moment_views (
  moment_id uuid not null references public.moments(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (moment_id, viewer_id)
);

create index if not exists idx_moment_views_viewer_id on public.moment_views(viewer_id);

-- 3. FOLLOWS
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint no_self_follow check (follower_id <> following_id)
);

create index if not exists idx_follows_following_id on public.follows(following_id);

-- 4. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('follow', 'like_article', 'comment_article', 'like_thought', 'reply_thought', 'repost_thought')),
  entity_id uuid,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient_created on public.notifications(recipient_id, created_at desc);
create index if not exists idx_notifications_unread on public.notifications(recipient_id) where is_read = false;

-- ----------------------------------------------------------------------------
-- Triggers & Helper Functions (pinned search_path = '')
-- ----------------------------------------------------------------------------

create or replace function public.sync_thought_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_owner uuid;
  actor_name text;
begin
  if (tg_op = 'INSERT') then
    update public.thoughts set likes_count = likes_count + 1 where id = new.thought_id
      returning author_id into target_owner;
    if target_owner is not null and target_owner <> new.user_id then
      select display_name into actor_name from public.profiles where id = new.user_id;
      insert into public.notifications (recipient_id, actor_id, type, entity_id, message)
      values (target_owner, new.user_id, 'like_thought', new.thought_id,
              coalesce(actor_name, 'Someone') || ' liked your thought.');
    end if;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.thoughts set likes_count = greatest(0, likes_count - 1) where id = old.thought_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_thought_likes_count on public.thought_likes;
create trigger trg_thought_likes_count
  after insert or delete on public.thought_likes
  for each row execute function public.sync_thought_likes_count();

create or replace function public.sync_thought_counters()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_owner uuid;
  repost_owner uuid;
  actor_name text;
begin
  if (tg_op = 'INSERT') then
    if new.parent_id is not null then
      update public.thoughts set replies_count = replies_count + 1 where id = new.parent_id
        returning author_id into parent_owner;
      if parent_owner is not null and parent_owner <> new.author_id then
        select display_name into actor_name from public.profiles where id = new.author_id;
        insert into public.notifications (recipient_id, actor_id, type, entity_id, message)
        values (parent_owner, new.author_id, 'reply_thought', new.parent_id,
                coalesce(actor_name, 'Someone') || ' replied to your thought.');
      end if;
    end if;
    if new.repost_of_id is not null then
      update public.thoughts set reposts_count = reposts_count + 1 where id = new.repost_of_id
        returning author_id into repost_owner;
      if repost_owner is not null and repost_owner <> new.author_id then
        select display_name into actor_name from public.profiles where id = new.author_id;
        insert into public.notifications (recipient_id, actor_id, type, entity_id, message)
        values (repost_owner, new.author_id, 'repost_thought', new.repost_of_id,
                coalesce(actor_name, 'Someone') || ' reposted your thought.');
      end if;
    end if;
    return new;
  elsif (tg_op = 'DELETE') then
    if old.parent_id is not null then
      update public.thoughts set replies_count = greatest(0, replies_count - 1) where id = old.parent_id;
    end if;
    if old.repost_of_id is not null then
      update public.thoughts set reposts_count = greatest(0, reposts_count - 1) where id = old.repost_of_id;
    end if;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_thought_counters on public.thoughts;
create trigger trg_thought_counters
  after insert or delete on public.thoughts
  for each row execute function public.sync_thought_counters();

create or replace function public.notify_on_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_name text;
begin
  select display_name into actor_name from public.profiles where id = new.follower_id;
  insert into public.notifications (recipient_id, actor_id, type, entity_id, message)
  values (new.following_id, new.follower_id, 'follow', new.follower_id,
          coalesce(actor_name, 'Someone') || ' started following you.');
  return new;
end;
$$;

drop trigger if exists trg_notify_on_follow on public.follows;
create trigger trg_notify_on_follow
  after insert on public.follows
  for each row execute function public.notify_on_follow();

create or replace function public.notify_on_article_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  post_owner uuid;
  post_title text;
  actor_name text;
begin
  select author_id, title into post_owner, post_title from public.posts where id = new.post_id;
  if post_owner is not null and post_owner <> new.user_id then
    select display_name into actor_name from public.profiles where id = new.user_id;
    insert into public.notifications (recipient_id, actor_id, type, entity_id, message)
    values (post_owner, new.user_id, 'like_article', new.post_id,
            coalesce(actor_name, 'Someone') || ' liked your article "' || left(coalesce(post_title, ''), 48) || '".');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_on_article_like on public.post_likes;
create trigger trg_notify_on_article_like
  after insert on public.post_likes
  for each row execute function public.notify_on_article_like();

create or replace function public.sync_moment_views_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.moments set views_count = views_count + 1 where id = new.moment_id;
  return new;
end;
$$;

drop trigger if exists trg_moment_views_count on public.moment_views;
create trigger trg_moment_views_count
  after insert on public.moment_views
  for each row execute function public.sync_moment_views_count();

revoke execute on function public.sync_thought_likes_count() from public, anon, authenticated;
revoke execute on function public.sync_thought_counters() from public, anon, authenticated;
revoke execute on function public.notify_on_follow() from public, anon, authenticated;
revoke execute on function public.notify_on_article_like() from public, anon, authenticated;
revoke execute on function public.sync_moment_views_count() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.thoughts enable row level security;
alter table public.thought_likes enable row level security;
alter table public.moments enable row level security;
alter table public.moment_views enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;

-- thoughts
drop policy if exists "Approved thoughts are publicly viewable" on public.thoughts;
create policy "Approved thoughts are publicly viewable"
  on public.thoughts for select
  using (moderation_status <> 'hidden' or (select auth.uid()) = author_id);

drop policy if exists "Authenticated users can post thoughts" on public.thoughts;
create policy "Authenticated users can post thoughts"
  on public.thoughts for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

drop policy if exists "Users can update own thoughts" on public.thoughts;
create policy "Users can update own thoughts"
  on public.thoughts for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

drop policy if exists "Users can delete own thoughts" on public.thoughts;
create policy "Users can delete own thoughts"
  on public.thoughts for delete
  to authenticated
  using (
    (select auth.uid()) = author_id
    or exists (select 1 from public.profiles pr where pr.id = (select auth.uid()) and pr.role = 'admin')
  );

-- thought_likes
drop policy if exists "Users can view own thought likes" on public.thought_likes;
create policy "Users can view own thought likes"
  on public.thought_likes for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can like thoughts" on public.thought_likes;
create policy "Users can like thoughts"
  on public.thought_likes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can unlike thoughts" on public.thought_likes;
create policy "Users can unlike thoughts"
  on public.thought_likes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- moments (ONLY active 6-hour moments visible publicly!)
drop policy if exists "Active moments are publicly viewable" on public.moments;
create policy "Active moments are publicly viewable"
  on public.moments for select
  using (expires_at > now() or (select auth.uid()) = author_id);

drop policy if exists "Authenticated users can post moments" on public.moments;
create policy "Authenticated users can post moments"
  on public.moments for insert
  to authenticated
  with check (
    (select auth.uid()) = author_id
    and expires_at <= now() + interval '6 hours 5 minutes'
  );

drop policy if exists "Users can delete own moments" on public.moments;
create policy "Users can delete own moments"
  on public.moments for delete
  to authenticated
  using ((select auth.uid()) = author_id);

-- moment_views
drop policy if exists "Users can record own moment view" on public.moment_views;
create policy "Users can record own moment view"
  on public.moment_views for insert
  to authenticated
  with check ((select auth.uid()) = viewer_id);

drop policy if exists "Moment owners and viewers can see views" on public.moment_views;
create policy "Moment owners and viewers can see views"
  on public.moment_views for select
  to authenticated
  using (
    (select auth.uid()) = viewer_id
    or exists (
      select 1 from public.moments m
      where m.id = moment_id and m.author_id = (select auth.uid())
    )
  );

-- follows
drop policy if exists "Follows are publicly viewable" on public.follows;
create policy "Follows are publicly viewable"
  on public.follows for select
  using (true);

drop policy if exists "Users can follow others" on public.follows;
create policy "Users can follow others"
  on public.follows for insert
  to authenticated
  with check ((select auth.uid()) = follower_id);

drop policy if exists "Users can unfollow others" on public.follows;
create policy "Users can unfollow others"
  on public.follows for delete
  to authenticated
  using ((select auth.uid()) = follower_id);

-- notifications
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications"
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = recipient_id);

drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications"
  on public.notifications for update
  to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);
