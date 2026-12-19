-- Optional seed data for local Supabase instances.
-- Note: Categories are already inserted by 0001_initial_schema.sql.
-- Default tags for writers to discover:

insert into public.tags (name, slug) values
  ('Next.js', 'nextjs'),
  ('FastAPI', 'fastapi'),
  ('Supabase', 'supabase'),
  ('PostgreSQL', 'postgresql'),
  ('Typography', 'typography'),
  ('Architecture', 'architecture'),
  ('AI', 'ai'),
  ('Minimalism', 'minimalism'),
  ('Craft', 'craft'),
  ('Open Source', 'open-source')
on conflict (slug) do nothing;
