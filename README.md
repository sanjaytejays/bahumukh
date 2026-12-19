# Bahumukh

A multi-user editorial blogging platform powered directly by **Supabase** (PostgreSQL, Row Level Security, Auth, Storage) — with a **Next.js** web app (in this repo) and a companion **Flutter** mobile app (`../bahumukh_mobile`).

> **Repository:** `https://github.com/sanjaytejays/bahumukh.git`  
> **Supabase Project Ref:** `enjlyuugobkigawrrbgf`

## Architecture

No FastAPI or custom middleware server is needed — both Next.js and Flutter talk directly to Supabase protected by Row Level Security (RLS):

- **`frontend/`** — Next.js App Router, TypeScript, Tailwind CSS v4, **Tiptap** rich-text studio, Stitch **Tactile Folio** design system
- **`supabase/migrations/`** — Schema, triggers, storage buckets (`blog-media` & `blog-audio`), RLS policies, and `increment_post_views` RPC
- **`../bahumukh_mobile/`** — Separate Flutter mobile project on the Desktop sharing the same live Supabase backend

## Running the Web App Locally

```bash
cd frontend
cp .env.local.example .env.local   # fill in Supabase URL & publishable key
npm install
npm run dev
```

Open http://localhost:3000.

## Admin Access

After signing up in the app, run once in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'your-email@example.com')
returning id, username, role;
```
