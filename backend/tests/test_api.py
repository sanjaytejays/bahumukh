from fastapi.testclient import TestClient

from app.main import app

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
    cat_list = cats.json()
    assert len(cat_list) >= 4
    assert any(c["slug"] == "technology" for c in cat_list)

    tags = client.get("/api/tags")
    assert tags.status_code == 200
    assert isinstance(tags.json(), list)


def test_list_filter_and_search_posts():
    resp = client.get("/api/posts?page_size=6")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] >= 1
    assert len(data["items"]) >= 1

    filtered = client.get("/api/posts?category=design")
    assert filtered.status_code == 200
    for item in filtered.json()["items"]:
        assert item["category"]["slug"] == "design"

    search = client.get("/api/posts?q=FastAPI")
    assert search.status_code == 200
    assert search.json()["total"] >= 1


def test_post_detail_comments_and_view_increment():
    first_slug = client.get("/api/posts").json()["items"][0]["slug"]
    detail = client.get(f"/api/posts/{first_slug}")
    assert detail.status_code == 200
    post = detail.json()
    assert len(post["content"]) > 20
    assert isinstance(post["related_posts"], list)

    comments = client.get(f"/api/posts/{post['id']}/comments")
    assert comments.status_code == 200
    assert isinstance(comments.json(), list)

    prev_views = post["views_count"]
    inc = client.post(f"/api/posts/{post['id']}/view")
    assert inc.status_code == 200
    assert inc.json()["views_count"] == prev_views + 1


def test_unknown_post_returns_404():
    resp = client.get("/api/posts/does-not-exist-slug")
    assert resp.status_code == 404


def test_newsletter_subscribe_and_deduplicate():
    email = "reader@example.com"
    r1 = client.post("/api/newsletter/subscribe", json={"email": email})
    assert r1.status_code == 201
    assert r1.json()["already_subscribed"] is False

    r2 = client.post("/api/newsletter/subscribe", json={"email": email})
    assert r2.status_code == 201
    assert r2.json()["already_subscribed"] is True


def test_newsletter_invalid_email_rejected():
    resp = client.post("/api/newsletter/subscribe", json={"email": "not-an-email"})
    assert resp.status_code == 422


def test_protected_routes_require_auth_or_config():
    resp = client.post(
        "/api/posts",
        json={"title": "Unauthorized Draft", "content": "Trying to post without credentials."},
    )
    assert resp.status_code in {401, 503}


def test_profile_lookup():
    resp = client.get("/api/profiles/ananya_rao")
    assert resp.status_code == 200
    assert resp.json()["username"] == "ananya_rao"
