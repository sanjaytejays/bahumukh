"""Curated sample editorial data used ONLY in local demo mode before Supabase keys are configured."""

from datetime import datetime, timedelta, timezone

_NOW = datetime.now(timezone.utc)

SEED_CATEGORIES = [
    {
        "id": "cat-technology",
        "name": "Technology",
        "slug": "technology",
        "description": "Engineering deep dives, systems architecture, and the tools shaping software.",
        "accent_color": "#1D4ED8",
    },
    {
        "id": "cat-design",
        "name": "Design",
        "slug": "design",
        "description": "Typography, visual craft, interaction patterns, and editorial aesthetics.",
        "accent_color": "#BE185D",
    },
    {
        "id": "cat-essays",
        "name": "Essays",
        "slug": "essays",
        "description": "Long-form reflections on culture, creativity, and building enduring work.",
        "accent_color": "#B45309",
    },
    {
        "id": "cat-product",
        "name": "Product",
        "slug": "product",
        "description": "Strategy, user research, roadmaps, and lessons from shipping.",
        "accent_color": "#047857",
    },
    {
        "id": "cat-ai-data",
        "name": "AI & Data",
        "slug": "ai-data",
        "description": "Applied machine learning, retrieval systems, and practical intelligence.",
        "accent_color": "#6D28D9",
    },
    {
        "id": "cat-culture",
        "name": "Culture",
        "slug": "culture",
        "description": "Stories, books, travel notes, and perspectives from around the world.",
        "accent_color": "#B91C1C",
    },
]

SEED_AUTHORS = [
    {
        "id": "author-ananya",
        "username": "ananya_rao",
        "display_name": "Ananya Rao",
        "bio": "Design engineer writing about calm software, editorial typography, and humane interfaces.",
        "avatar_url": "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=256&q=80",
        "website_url": "https://example.com/ananya",
        "role": "author",
        "created_at": (_NOW - timedelta(days=180)).isoformat(),
    },
    {
        "id": "author-kabir",
        "username": "kabir_mehta",
        "display_name": "Kabir Mehta",
        "bio": "Distributed systems & Python developer. Exploring FastAPI, Postgres internals, and fast web stacks.",
        "avatar_url": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=256&q=80",
        "website_url": "https://example.com/kabir",
        "role": "author",
        "created_at": (_NOW - timedelta(days=210)).isoformat(),
    },
    {
        "id": "author-mira",
        "username": "mira_sen",
        "display_name": "Mira Sen",
        "bio": "Essayist and product strategist fascinated by books, slow cities, and thoughtful digital spaces.",
        "avatar_url": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=256&q=80",
        "website_url": "https://example.com/mira",
        "role": "author",
        "created_at": (_NOW - timedelta(days=150)).isoformat(),
    },
]

SEED_POSTS = [
    {
        "id": "post-01",
        "author_id": "author-ananya",
        "category_slug": "design",
        "title": "The Quiet Craft of Reading: Designing Blogs That Respect Attention",
        "slug": "quiet-craft-of-reading-designing-blogs",
        "excerpt": "Why generous margins, optical serif proportions, and restrained color palettes outperform noisy dashboards when people actually come to read.",
        "cover_image_url": "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1600&q=85",
        "status": "published",
        "is_featured": True,
        "views_count": 4820,
        "likes_count": 318,
        "published_at": (_NOW - timedelta(days=2)).isoformat(),
        "tags": ["Typography", "Minimalism", "Craft"],
        "content": """Great publications feel effortless before you read a single headline. The eye lands on a title with clear hierarchy, breathes across generous whitespace, and slips naturally into the first sentence without fighting pop-ups, floating badges, or screaming gradients.

> "Typography is what language looks like — and good editorial layout is what hospitality feels like on screen."

## Measure, Rhythm, and Restraint

Most web interfaces optimize for density: packing charts, cards, and notifications into every pixel. A blog has a completely different contract with its reader. Someone gave you five quiet minutes of their attention. Honor it with three simple decisions:

1. **Line length between 60 and 72 characters.** Shorter feels choppy; longer forces the eye to lose its return path.
2. **Pair an expressive serif with a calm sans.** Headlines carry warmth and voice; navigation and metadata stay crisp and invisible.
3. **Use one deliberate accent color.** Let photography, ink, and paper surface carry the page, reserving color for moments of intent.

## Designing for Long-Form Focus

When we designed **Bahumukh**, we treated the reading canvas like a Sunday magazine resting on a warm wooden desk. Off-white paper tones (`#FAF8F5`) reduce eye fatigue compared to harsh `#FFFFFF` glare, while deep charcoal ink (`#1C1917`) maintains crisp WCAG contrast.

```css
.prose-editorial {
  max-width: 68ch;
  font-size: 1.125rem;
  line-height: 1.8;
  letter-spacing: -0.003em;
}
```

### The Invisible Details

Notice how the metadata stays quiet — just an author portrait, a reading time estimate, and a publication date separated by subtle dots. Nothing bounces. Nothing pulses. Good software recedes so ideas can take center stage.

Whether you write technical postmortems, weekend essays, or photo journals, give your words a room worthy of them.""",
    },
    {
        "id": "post-02",
        "author_id": "author-kabir",
        "category_slug": "technology",
        "title": "Why Next.js, FastAPI, and Supabase Form a Remarkably Balanced Stack",
        "slug": "nextjs-fastapi-supabase-balanced-stack",
        "excerpt": "Combining React Server Components with Python's cleanest API framework and Postgres Row Level Security without over-engineering.",
        "cover_image_url": "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1600&q=85",
        "status": "published",
        "is_featured": False,
        "views_count": 3910,
        "likes_count": 264,
        "published_at": (_NOW - timedelta(days=5)).isoformat(),
        "tags": ["Next.js", "FastAPI", "Supabase", "Architecture"],
        "content": """Every few months a new meta-framework promises to collapse the entire stack into a single directory. Yet for teams shipping real products — especially those blending content, APIs, and future AI workflows — a clean separation between frontend, API, and database still shines.

## Three Tools, Zero Overlap

- **Next.js (App Router)** handles editorial rendering, SEO metadata, instant navigation, and crisp client interactivity.
- **FastAPI** owns business logic, input validation via Pydantic v2, custom search/ranking endpoints, and clean OpenAPI documentation.
- **Supabase** provides real PostgreSQL, Row Level Security (RLS), managed Auth, and object storage for cover images.

## Security Without Fragility

One subtle win is verifying Supabase Auth JWTs cleanly on the FastAPI side without duplicating secret management:

```python
async def _verify_supabase_token(token: str, settings: Settings):
    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.get(
            f"{settings.supabase_url}/auth/v1/user",
            headers={"Authorization": f"Bearer {token}", "apikey": apikey},
        )
```

This keeps your API compatible with modern asymmetric signing keys (ES256) out of the box, while Postgres RLS acts as a second safety net directly at the database layer.

## When to Choose This Trio

If you plan to expand your blog into semantic search, summarization pipelines, or newsletter digests, having Python already sitting behind FastAPI means you never have to bolt on a separate microservice later. Everything stays small, readable, and fast to iterate on.""",
    },
    {
        "id": "post-03",
        "author_id": "author-mira",
        "category_slug": "essays",
        "title": "On Keeping a Public Notebook in an Age of Finished Feeds",
        "slug": "public-notebook-in-age-of-finished-feeds",
        "excerpt": "Social timelines reward certainty and polish. Personal blogs invite curiosity, half-formed questions, and thoughts that evolve over years.",
        "cover_image_url": "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=1600&q=85",
        "status": "published",
        "is_featured": False,
        "views_count": 2945,
        "likes_count": 209,
        "published_at": (_NOW - timedelta(days=8)).isoformat(),
        "tags": ["Essays", "Minimalism", "Craft"],
        "content": """There is a strange pressure whenever we hit publish today: as if every paragraph must arrive fully armored against critique, distilled into ten punchy bullet points, engineered for maximum shares.

Before algorithmic feeds, personal websites felt more like studio tables than billboards. You could sketch an idea on Tuesday, link to three strangers' essays on Friday, and revisit your own mind six months later.

> "Writing in public isn't about announcing what you already know. It's about leaving breadcrumbs so sharper thinkers can walk alongside you."

## Small Habits That Keep You Writing

1. **Lower the bar for drafts.** Capture the spark in a messy paragraph before your inner editor steals it.
2. **Write for one curious reader.** Trying to satisfy everyone produces prose that moves no one.
3. **Own your archive.** Ten thoughtful essays on your own domain outlast ten thousand ephemeral posts.

Start smaller than feels impressive. Publish one honest observation a week, and let the body of work surprise you a year from now.""",
    },
    {
        "id": "post-04",
        "author_id": "author-kabir",
        "category_slug": "ai-data",
        "title": "Practical Full-Text Search in PostgreSQL Before Reaching for Vector DBs",
        "slug": "practical-full-text-search-postgresql",
        "excerpt": "How tsvector weights, GIN indexes, and simple ranking triggers deliver millisecond editorial search with zero extra infrastructure.",
        "cover_image_url": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85",
        "status": "published",
        "is_featured": False,
        "views_count": 3210,
        "likes_count": 195,
        "published_at": (_NOW - timedelta(days=11)).isoformat(),
        "tags": ["PostgreSQL", "Supabase", "AI"],
        "content": """When builders add search to a content platform, it's tempting to spin up a dedicated search cluster or embedding pipeline on day one. For the first hundred thousand articles, **PostgreSQL already ships everything you need**.

## Weighted Search Vectors

By indexing titles with weight `A`, excerpts with weight `B`, and body copy with weight `C`, exact title matches naturally float above incidental mentions in paragraph twelve:

```sql
new.search_vector :=
  setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(new.excerpt, '')), 'B') ||
  setweight(to_tsvector('english', coalesce(new.content, '')), 'C');
```

Paired with a GIN index, search queries stay well under 10 milliseconds even on modest database tiers — and there's zero sync lag between publishing a post and discovering it in search.

## Looking Ahead to Hybrid Search

Once your archive grows, you can layer `pgvector` right beside `tsvector` inside the exact same Supabase database, combining keyword precision with semantic recall using Reciprocal Rank Fusion.""",
    },
    {
        "id": "post-05",
        "author_id": "author-ananya",
        "category_slug": "product",
        "title": "Designing Empty States and First-Draft Rituals That Encourage Finishing",
        "slug": "designing-first-draft-rituals",
        "excerpt": "Most writers abandon a tool inside the first ten minutes. Here is how small affordances turn a blank page into a published story.",
        "cover_image_url": "https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1600&q=85",
        "status": "published",
        "is_featured": False,
        "views_count": 2180,
        "likes_count": 148,
        "published_at": (_NOW - timedelta(days=14)).isoformat(),
        "tags": ["Product", "Craft", "Minimalism"],
        "content": """A blinking cursor on a white screen can be intimidating. When you build a writing studio, your job isn't to offer fifty formatting ribbons — it's to reduce the emotional friction between having a thought and seeing it look like a finished article.

## Three Principles of Kind Editors

- **Live preview builds momentum.** Watching raw markdown immediately transform into crisp serif typography tricks the brain into finishing.
- **Drafts should feel safe.** Clear status badges (`Draft` vs `Published`) remove the fear of accidentally announcing work in progress.
- **One click to publish, one click to refine.** Editing a published story should be just as calm as writing a new one.

The best writing tools disappear until the exact second you need a blockquote, a cover photograph, or a quiet preview toggle.""",
    },
    {
        "id": "post-06",
        "author_id": "author-mira",
        "category_slug": "culture",
        "title": "Notes from Five Independent Bookshops That Refused to Rush",
        "slug": "five-independent-bookshops-notes",
        "excerpt": "Handwritten shelf talkers, sunlit reading nooks, and what curated physical spaces can teach us about building warmer communities online.",
        "cover_image_url": "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=85",
        "status": "published",
        "is_featured": False,
        "views_count": 2670,
        "likes_count": 231,
        "published_at": (_NOW - timedelta(days=19)).isoformat(),
        "tags": ["Culture", "Minimalism", "Open Source"],
        "content": """Walk into any remarkable independent bookshop and you immediately sense the presence of a human curator. No algorithm chose the slender poetry volume leaning beside the register; someone read it on a rainy Sunday and couldn't stop thinking about it.

## Lessons for Digital Publications

- **Curation beats infinite scroll.** A carefully chosen featured story tells visitors what you care about.
- **Voices matter more than metrics.** A short bio and a handful of sincere essays build more trust than follower counts.
- **Returnability is underrated.** Good archives invite readers to wander backward through older writing.

In a world overflowing with generated summaries, the unmistakably human shelf talker is more magnetic than ever.""",
    },
]

SEED_COMMENTS = [
    {
        "id": "comment-01",
        "post_id": "post-01",
        "author_id": "author-kabir",
        "parent_id": None,
        "content": "The 60–72 character measure rule alone makes such an instant difference. Paired with Newsreader and warm paper tones, it genuinely feels calm to read.",
        "created_at": (_NOW - timedelta(days=1, hours=18)).isoformat(),
    },
    {
        "id": "comment-02",
        "post_id": "post-01",
        "author_id": "author-ananya",
        "parent_id": "comment-01",
        "content": "Thank you, Kabir! Getting the line height and paragraph spacing balanced took more tweaking than the entire layout grid.",
        "created_at": (_NOW - timedelta(days=1, hours=12)).isoformat(),
    },
    {
        "id": "comment-03",
        "post_id": "post-02",
        "author_id": "author-mira",
        "parent_id": None,
        "content": "Love seeing a clear argument for keeping Python and Next.js side by side instead of squeezing everything into one runtime.",
        "created_at": (_NOW - timedelta(days=3)).isoformat(),
    },
]
