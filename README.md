# Bahumukh

A multi-user editorial blogging platform built with **Next.js** (App Router, TypeScript, Tailwind CSS v4, **Tiptap**), **FastAPI** (Python, Pydantic v2), and **Supabase** (PostgreSQL, Row Level Security, Auth, Storage).

> **Repository:** `https://github.com/sanjaytejays/bahumukh.git`  
> **Supabase Project Ref:** `enjlyuugobkigawrrbgf`

## Key Capabilities

1. **Regional Languages & Focused Niche Categories**
   - Languages: **English, Hindi (`हिन्दी`), Kannada (`ಕನ್ನಡ`), Tamil (`தமிழ்`), Marathi (`मराठी`), Bengali (`বাংলা`)**
   - 17 categories including *Startup Post-Mortems*, *Personal Finance*, *UPSC & Exam Prep*, *Indie Fiction*, *Career & Workplace*, *Health & Medicine*, and dedicated regional-language feeds
2. **Anonymous / Pseudonymous Verified Long-Form**
   - Writers can toggle **Pseudonymous Mode** per post with a custom pseudonym and role badge (e.g., *Verified Engineer*, *Verified Founder*, *Verified Doctor*)
   - Public API responses mask `author_id`, `username`, `display_name`, `avatar_url`, and `website_url`, and exclude anonymous posts from public `/u/[username]` profiles
3. **Blog + Author-Owned Newsletter + Audio Companion**
   - Every writer owns their subscriber list (`author_subscribers`), can **export CSV** anytime, and can **Send Newsletter** dispatches from `/dashboard`
   - Writers can record directly in the browser (up to **2 minutes**) or upload an audio summary (`mp3/m4a/wav/ogg/webm`, max 8 MB) to the `blog-audio` Supabase Storage bucket, playable inline via the audio companion player
4. **Tiptap Rich-Text Studio**
   - Full open-source Tiptap editor (headings, bold/italic/underline/strike/highlight, lists, blockquote, code block, links, inline photo upload, undo/redo)
   - Debounced **auto-save drafts** (localStorage + backend sync for signed-in drafts)
   - Clean **Preview mode** mirroring the live article layout
5. **Moderation, Reporting & Profanity/Spam Filter**
   - **Report Post** button & modal on every article (`POST /api/posts/{id}/report`)
   - Automated profanity & spam filter ([`backend/app/moderation.py`](backend/app/moderation.py)) blocks severe abuse and flags suspicious posts/comments
   - **`/admin`** Moderation Console to review reports, hide/restore posts, or permanently delete abusive content
6. **Discovery & SEO-Friendly URLs**
   - Inline search bar, `⌘K` search modal, language pills, niche category pills, tag filtering, and `Anonymous Deep Dives` / `With Audio Note` toggles
   - Clean canonical URLs: **`/post/[slug]`** and **`/u/[username]`** with dynamic Next.js `generateMetadata` (legacy `/posts/*` and `/profile/*` redirect cleanly)
7. **Max 4 Photos Per Post & Sponsor Section**
   - Enforced on both frontend (`X / 4 photos`) and backend (schema + HTML image count validation)
   - Optional per-post **Sponsor Section** with sponsor name, message, photo, CTA label, and `rel="sponsored noopener noreferrer"` link

## Database Migrations

All migrations in `supabase/migrations/` are applied to live project `enjlyuugobkigawrrbgf`:

- `0001_initial_schema.sql` — Core tables, triggers, full-text search, RLS, `blog-media` bucket
- `0002_lock_increment_post_views.sql` — Restricted `increment_post_views` RPC to `service_role`
- `0003_multi_user_platform.sql` — Multi-user columns, regional/niche categories, `author_subscribers`, `newsletter_dispatches`, `post_reports`, `blog-audio` bucket, updated RLS policies

### Promote Yourself to Admin

After signing up in the app, run this once in the Supabase SQL Editor to unlock `/admin`:

```sql
update public.profiles
set role = 'admin'
where username = 'your_username';
```

## Running Locally

```bash
# Backend (FastAPI)
cd backend
.venv/bin/uvicorn app.main:app --reload --port 8000

# Frontend (Next.js)
cd frontend
npm run dev
```

## Verification

```bash
cd backend && .venv/bin/pytest -v
cd frontend && npx tsc --noEmit && npm run build
```
