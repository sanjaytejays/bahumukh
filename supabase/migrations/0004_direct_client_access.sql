-- ============================================================================
-- Bahumukh — Direct Client Access Policies (FastAPI removed)
-- Allows Next.js & Flutter clients to talk directly to Supabase with strict RLS
-- ============================================================================

-- 1. Allow public view counting on published non-hidden posts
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
  where id = p_post_id
    and status = 'published'
    and moderation_status <> 'hidden'
  returning views_count into updated_views;
  return coalesce(updated_views, 0);
end;
$$;

grant execute on function public.increment_post_views(uuid) to anon, authenticated;

-- 2. Allow authenticated writers to create new tags directly
drop policy if exists "Authenticated users can create tags" on public.tags;
create policy "Authenticated users can create tags"
  on public.tags for insert
  to authenticated
  with check (char_length(trim(name)) between 1 and 32 and slug ~ '^[a-z0-9-]+$');

-- 3. Allow admins to update (moderate) or delete any post directly
drop policy if exists "Admins can update any post" on public.posts;
create policy "Admins can update any post"
  on public.posts for update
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

drop policy if exists "Admins can delete any post" on public.posts;
create policy "Admins can delete any post"
  on public.posts for delete
  to authenticated
  using (
    exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.role = 'admin'
    )
  );

-- 4. Allow authors & admins to update post tags
drop policy if exists "Admins can manage post tags" on public.post_tags;
drop policy if exists "Public can view post_likes count" on public.post_likes;

-- 5. Update storage upload policy to support direct uploads nicely (already scoped to auth.uid() folder)
-- 6. Allow authenticated users to update/delete reports if admin
drop policy if exists "Admins can delete reports" on public.post_reports;
create policy "Admins can delete reports"
  on public.post_reports for delete
  to authenticated
  using (
    exists (
      select 1 from public.profiles pr
      where pr.id = (select auth.uid()) and pr.role = 'admin'
    )
  );
