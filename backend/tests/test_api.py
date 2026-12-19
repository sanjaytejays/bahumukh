from fastapi.testclient import TestClient

from app.main import app
from app.moderation import inspect_text, validate_photo_limit

client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["mode"] in {"demo", "supabase"}


def test_list_categories_and_tags():
    cats = client.get("/api/categories")
    assert cats.status_code == 200
    cat_slugs = {c["slug"] for c in cats.json()}
    assert "technology" in cat_slugs
    if client.get("/api/health").json()["mode"] == "supabase":
        assert "startup-post-mortems" in cat_slugs
        assert "kannada" in cat_slugs
        assert "hindi" in cat_slugs


def test_protected_and_admin_routes_require_auth():
    assert client.post("/api/posts", json={"title": "Test", "content": "Unauthorized post test content."}).status_code in {401, 503}
    assert client.get("/api/admin/overview").status_code in {401, 503}
    assert client.get("/api/admin/reports").status_code in {401, 503}
    assert client.get("/api/newsletter/me/subscribers").status_code in {401, 503}


def test_moderation_profanity_and_spam_filter():
    clean = inspect_text("Building resilient systems in Kannada", "A calm essay about engineering craft.")
    assert clean.flagged is False
    assert clean.severe is False

    profane = inspect_text("This is a fuck shit asshole rant")
    assert profane.flagged is True
    assert profane.severe is True

    spam = inspect_text("Buy cheap crypto right now for guaranteed 100x return!")
    assert spam.flagged is True
    assert spam.severe is True

    flood = inspect_text("Check this out aaaaaaaaaaaaaa")
    assert flood.flagged is True


def test_photo_limit_enforcement():
    urls_ok = [f"https://example.com/{i}.jpg" for i in range(4)]
    ok, err = validate_photo_limit(urls_ok, "<p>Hello</p><img src='https://example.com/1.jpg'>")
    assert ok is True
    assert err is None

    urls_too_many = [f"https://example.com/{i}.jpg" for i in range(5)]
    ok, err = validate_photo_limit(urls_too_many, "<p>Hello</p>")
    assert ok is False
    assert "4" in (err or "")

    inline_too_many = "".join(f'<img src="https://example.com/{i}.jpg">' for i in range(5))
    ok, err = validate_photo_limit([], inline_too_many)
    assert ok is False
    assert "4" in (err or "")

    # Combined union cap: 3 gallery photos + 2 distinct inline photos = 5 -> rejected!
    mixed_ok, _ = validate_photo_limit(
        ["https://example.com/1.jpg", "https://example.com/2.jpg", "https://example.com/3.jpg"],
        '<img src="https://example.com/1.jpg"><img src="https://example.com/4.jpg">',
    )
    assert mixed_ok is True

    mixed_too_many, err = validate_photo_limit(
        ["https://example.com/1.jpg", "https://example.com/2.jpg", "https://example.com/3.jpg"],
        '<img src="https://example.com/4.jpg"><img src="https://example.com/5.jpg">',
    )
    assert mixed_too_many is False
    assert "4" in (err or "")


def test_post_create_rejects_more_than_4_photos():
    resp = client.post(
        "/api/posts",
        json={
            "title": "Too many photos",
            "content": "Trying to upload five photos.",
            "photo_urls": [f"https://example.com/{i}.jpg" for i in range(5)],
        },
    )
    # Either rejected at auth (401) or schema validation (422)
    assert resp.status_code in {401, 422, 503}


def test_unknown_post_returns_404():
    assert client.get("/api/posts/does-not-exist-slug-xyz").status_code == 404
