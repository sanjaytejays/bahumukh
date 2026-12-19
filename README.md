# Bahumukh

A calm, editorial blogging platform built with **Next.js** (App Router, TypeScript, Tailwind CSS), **FastAPI** (Python, Pydantic v2), and **Supabase** (PostgreSQL, Row Level Security, Auth, Storage).

> **Repository:** `https://github.com/sanjaytejays/bahumukh.git`  
> **Supabase Project Ref:** `enjlyuugobkigawrrbgf`

## Architecture

```
Bahumukh/
├── frontend/                  # Next.js editorial web app
│   ├── src/app/               # App Router pages (feed, post reader, studio, dashboard, profile, auth)
│   ├── src/components/        # Reusable UI (Markdown editor, comments, engagement bar, Cmd+K search)
│   └── src/lib/               # Typed FastAPI client, Supabase browser client, types, utils
├── backend/                   # FastAPI REST API
│   ├── app/
│   │   ├── routers/           # Posts, comments, categories/tags, profiles, uploads, newsletter
│   │   ├── dependencies.py    # Supabase Auth JWT verification (/auth/v1/user)
│   │   ├── store.py           # Supabase repository (+ safe local preview mode when keys are unset)
│   │   └── schemas.py         # Pydantic v2 models
│   └── tests/                 # Pytest API suite
├── supabase/
│   ├── migrations/
│   │   └── 0001_initial_schema.sql  # Tables, triggers, full-text search, RPCs, RLS, storage bucket
│   └── seed.sql               # Optional starter tags
└── docker-compose.yml         # Optional local container orchestration
```

## Features

- **Editorial Reading Experience** — Optical serif typography (`Newsreader` + `Inter` + `JetBrains Mono`), warm paper light mode and matching dark mode, full Markdown/GFM rendering, reading-time estimates, and view tracking.
- **Discovery & Search** — Featured hero story, category filter pills, `Latest / Trending / Popular` sorting, tag filters, pagination, and `⌘K` instant search modal.
- **Markdown Writing Studio** — Split-pane / Write / Preview modes, formatting toolbar, cover image URL or direct upload to Supabase Storage (`blog-media`), tags, category assignment, draft/publish workflow.
- **Community & Engagement** — Likes, bookmarks, threaded comments & replies, author public profiles, share links, and newsletter subscription.
- **Author Dashboard** — Manage published stories, drafts, saved bookmarks, and readership stats (views, likes, comments).
- **Security by Design** — Strict Row Level Security (RLS) across every table and Storage bucket, server-side Supabase JWT verification, and input validation with Pydantic v2.

## 1. Supabase Setup & MCP

Your Antigravity MCP config (`~/.gemini/antigravity/mcp_config.json`) has been pointed to project `enjlyuugobkigawrrbgf`:

```json
{
  "mcpServers": {
    "supabase": {
      "serverUrl": "https://mcp.supabase.com/mcp?project_ref=enjlyuugobkigawrrbgf&features=docs%2Caccount%2Cdatabase%2Cdebugging%2Cdevelopment%2Cfunctions%2Cbranching%2Cfeedback%2Cnotebooks"
    }
  }
}
```

1. Restart Antigravity and complete the Supabase OAuth flow (or open Settings → Customizations → **Authenticate** next to `supabase`).
2. Run the database migration [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) in the Supabase SQL Editor (or via the Supabase MCP `apply_migration` tool once authenticated).
3. Optionally run [`supabase/seed.sql`](supabase/seed.sql) for starter tags.
4. *(Optional)* Install Supabase Agent Skills locally:
   ```bash
   npx skills add supabase/agent-skills
   ```

## 2. Environment Variables

Copy the example env files and insert your Supabase project keys (from Supabase Dashboard → Project Settings → API):

```bash
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local
```

- `backend/.env`:
  - `SUPABASE_URL=https://enjlyuugobkigawrrbgf.supabase.co`
  - `SUPABASE_ANON_KEY=<your-anon-key>`
  - `SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>`
- `frontend/.env.local`:
  - `NEXT_PUBLIC_API_URL=http://localhost:8000`
  - `NEXT_PUBLIC_SUPABASE_URL=https://enjlyuugobkigawrrbgf.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>`

> **Preview Mode:** Before live Supabase keys are added, in non-production environments the backend serves curated sample stories (`mode: "demo"` on `/api/health`) so you can explore the full editorial UI right away. Once keys are configured, all reads, writes, auth, and uploads switch directly to Supabase.

## 3. Running Locally

### Backend (FastAPI)

```bash
cd backend
uv venv .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs: `http://localhost:8000/docs`

### Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

App URL: `http://localhost:3000`

### Running Tests

```bash
cd backend
.venv/bin/pytest -v
```

```bash
cd frontend
npx tsc --noEmit && npm run build
```
