-- ============================================================================
-- Bahumukh 2.0 — Multi-User Platform Upgrade
-- 1. Regional language & focused niche categories + post language column
-- 2. Verified anonymous/pseudonymous long-form publishing
-- 3. Author-owned newsletter subscribers & dispatches + audio companion
-- 4. Rich text (Tiptap HTML), max 4 photos constraint, sponsor section
-- 5. Post reporting & admin moderation workflow
-- ============================================================================

-- 1. Profile verification badge fields
alter table public.profiles
  add column if not exists verified_role_badge text,
  add column if not exists is_verified boolean not null default false;

-- 2. Expand posts table
alter table public.posts
  add column if not exists language text not null default 'en'
    check (language in ('en', 'hi', 'kn', 'ta', 'mr', 'bn')),
  add column if not exists content_format text not null default 'html'
    check (content_format in ('html', 'markdown')),
  add column if not exists is_anonymous boolean not null default false,
  add column if not exists pseudonym text,
  add column if not exists verified_role_badge text,
  add column if not exists audio_url text,
  add column if not exists audio_duration_seconds integer
    check (audio_duration_seconds is null or (audio_duration_seconds >= 0 and audio_duration_seconds <= 180)),
  add column if not exists photo_urls jsonb not null default '[]'::jsonb
    check (jsonb_typeof(photo_urls) = 'array' and jsonb_array_length(photo_urls) <= 4),
  add column if not exists sponsor_name text,
  add column if not exists sponsor_description text,
  add column if not exists sponsor_url text,
  add column if not exists sponsor_image_url text,
  add column if not exists sponsor_cta_label text not null default 'Learn more',
  add column if not exists moderation_status text not null default 'approved'
    check (moderation_status in ('approved', 'flagged', 'hidden')),
  add column if not exists moderation_note text,
  add column if not exists reports_count integer not null default 0 check (reports_count >= 0);

create index if not exists idx_posts_language on public.posts(language) where status = 'published';
create index if not exists idx_posts_moderation_status on public.posts(moderation_status);
create index if not exists idx_posts_is_anonymous on public.posts(is_anonymous) where status = 'published';

-- 3. Author-owned newsletter subscribers
create table if not exists public.author_subscribers (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status text not null default 'active' check (status in ('active', 'unsubscribed')),
  created_at timestamptz not null default now(),
  unique (author_id, email)
);

create index if not exists idx_author_subscribers_author_id on public.author_subscribers(author_id);

-- 4. Newsletter dispatch log (tracks when an author sends a post as newsletter)
create table if not exists public.newsletter_dispatches (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  recipient_count integer not null default 0 check (recipient_count >= 0),
  subject text not null,
  status text not null default 'sent' check (status in ('queued', 'sent')),
  sent_at timestamptz not null default now()
);

create index if not exists idx_newsletter_dispatches_post_id on public.newsletter_dispatches(post_id);
create index if not exists idx_newsletter_dispatches_author_id on public.newsletter_dispatches(author_id);

-- 5. Post reports for moderation
create table if not exists public.post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  reporter_id uuid references public.profiles(id) on delete set null,
  reason text not null check (reason in ('spam', 'harassment', 'hate_speech', 'misinformation', 'doxxing', 'nsfw', 'other')),
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_post_reports_post_id on public.post_reports(post_id);
create index if not exists idx_post_reports_reporter_id on public.post_reports(reporter_id);
create index if not exists idx_post_reports_status on public.post_reports(status);

-- Trigger to keep posts.reports_count synced with open reports
create or replace function public.sync_post_reports_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_post_id uuid;
begin
  target_post_id := coalesce(new.post_id, old.post_id);
  update public.posts
  set reports_count = (
    select count(*) from public.post_reports
    where post_id = target_post_id and status = 'open'
  )
  where id = target_post_id;
  return coalesce(new, old);
end;
$$;

revoke execute on function public.sync_post_reports_count() from public, anon, authenticated;

drop trigger if exists trg_post_reports_count on public.post_reports;
create trigger trg_post_reports_count
  after insert or update or delete on public.post_reports
  for each row execute function public.sync_post_reports_count();

-- 6. RLS for new tables
alter table public.author_subscribers enable row level security;
alter table public.newsletter_dispatches enable row level security;
alter table public.post_reports enable row level security;

-- Update posts SELECT policy to exclude hidden posts for regular readers
drop policy if exists "Published posts are publicly viewable" on public.posts;
create policy "Published posts are publicly viewable"
  on public.posts for select
  using (
    (status = 'published' and moderation_status <> 'hidden')
    or (select auth.uid()) = author_id
    or exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.role = 'admin'
    )
  );

-- author_subscribers: anyone can subscribe; only the author owns/reads their list
drop policy if exists "Anyone can subscribe to an author" on public.author_subscribers;
create policy "Anyone can subscribe to an author"
  on public.author_subscribers for insert
  to anon, authenticated
  with check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

drop policy if exists "Authors can view their own subscribers" on public.author_subscribers;
create policy "Authors can view their own subscribers"
  on public.author_subscribers for select
  to authenticated
  using ((select auth.uid()) = author_id);

drop policy if exists "Authors can delete their own subscribers" on public.author_subscribers;
create policy "Authors can delete their own subscribers"
  on public.author_subscribers for delete
  to authenticated
  using ((select auth.uid()) = author_id);

-- newsletter_dispatches: author reads/creates own
drop policy if exists "Authors can view their own dispatches" on public.newsletter_dispatches;
create policy "Authors can view their own dispatches"
  on public.newsletter_dispatches for select
  to authenticated
  using ((select auth.uid()) = author_id);

drop policy if exists "Authors can create their own dispatches" on public.newsletter_dispatches;
create policy "Authors can create their own dispatches"
  on public.newsletter_dispatches for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

-- post_reports: anyone can submit a report on a published post; admins manage
drop policy if exists "Anyone can report a published post" on public.post_reports;
create policy "Anyone can report a published post"
  on public.post_reports for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.status = 'published'
    )
  );

drop policy if exists "Admins can view all reports" on public.post_reports;
create policy "Admins can view all reports"
  on public.post_reports for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.role = 'admin'
    )
  );

drop policy if exists "Admins can update reports" on public.post_reports;
create policy "Admins can update reports"
  on public.post_reports for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.role = 'admin'
    )
  );

-- 7. Storage bucket for Audio Companion voice notes
insert into storage.buckets (id, name, public)
values ('blog-audio', 'blog-audio', true)
on conflict (id) do nothing;

drop policy if exists "Public read access for blog-audio" on storage.objects;
create policy "Public read access for blog-audio"
  on storage.objects for select
  using (bucket_id = 'blog-audio');

drop policy if exists "Authenticated users can upload audio to own folder" on storage.objects;
create policy "Authenticated users can upload audio to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'blog-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own uploaded audio" on storage.objects;
create policy "Users can delete own uploaded audio"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'blog-audio'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 8. Seed focused niche & regional language categories
insert into public.categories (name, slug, description, accent_color) values
  ('Startup Post-Mortems', 'startup-post-mortems', 'Candid lessons, pivots, and honest retrospectives from founders and early teams.', '#DC2626'),
  ('Personal Finance', 'personal-finance', 'Investing, savings, taxation, financial independence, and real money stories.', '#059669'),
  ('UPSC & Exam Prep', 'upsc-exam-prep', 'Strategies, study notes, answer-writing craft, and mental resilience for exams.', '#4F46E5'),
  ('Indie Fiction', 'indie-fiction', 'Short stories, serialized novels, speculative worlds, and literary experiments.', '#9333EA'),
  ('Career & Workplace', 'career-workplace', 'Anonymous deep dives, engineering culture, medicine, law, and navigating work.', '#0284C7'),
  ('Health & Medicine', 'health-medicine', 'Field notes from doctors, researchers, and everyday wellbeing.', '#0D9488'),
  ('Hindi (हिन्दी)', 'hindi', 'Essays, stories, and long-form journalism written in Hindi.', '#C2410C'),
  ('Kannada (ಕನ್ನಡ)', 'kannada', 'Original essays, tech notes, and fiction written in Kannada.', '#B45309'),
  ('Tamil (தமிழ்)', 'tamil', 'Thoughtful long-form writing and storytelling in Tamil.', '#BE123C'),
  ('Marathi (मराठी)', 'marathi', 'Ideas, reflections, and regional voices in Marathi.', '#7E22CE'),
  ('Bengali (বাংলা)', 'bengali', 'Literature, culture, and analytical essays in Bengali.', '#0369A1')
on conflict (slug) do nothing;

insert into public.tags (name, slug) values
  ('Post-Mortem', 'post-mortem'),
  ('Personal Finance', 'personal-finance'),
  ('UPSC', 'upsc'),
  ('Fiction', 'fiction'),
  ('Anonymous', 'anonymous'),
  ('Hindi', 'hindi'),
  ('Kannada', 'kannada'),
  ('Tamil', 'tamil'),
  ('Marathi', 'marathi'),
  ('Bengali', 'bengali'),
  ('Career', 'career'),
  ('Audio Note', 'audio-note')
on conflict (slug) do nothing;
