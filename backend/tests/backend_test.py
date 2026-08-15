"""Backend API tests for Miyotu Games"""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://gaming-vault-pro-10.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@miyotu.com"
ADMIN_PASSWORD = "Admin123!"


@pytest.fixture(scope="session")
def admin_session():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    return s


@pytest.fixture(scope="session")
def user_session():
    s = requests.Session()
    email = f"test_{uuid.uuid4().hex[:8]}@example.com"
    r = s.post(f"{API}/auth/register", json={"email": email, "password": "Passw0rd!", "name": "Tester"})
    assert r.status_code == 200, f"register failed: {r.status_code} {r.text}"
    s.email = email
    return s


# --- Health / root ---
class TestHealth:
    def test_root(self):
        r = requests.get(f"{API}/")
        assert r.status_code == 200
        assert "Miyotu" in r.json().get("message", "")


# --- Games listing ---
class TestGames:
    def test_list_games_has_seed(self):
        r = requests.get(f"{API}/games")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 8
        slugs = {g["slug"] for g in data}
        assert {"snake", "2048", "tictactoe", "memory", "breakout", "flappy", "pong", "whack"}.issubset(slugs)

    def test_filter_category(self):
        r = requests.get(f"{API}/games", params={"category": "Arcade"})
        assert r.status_code == 200
        for g in r.json():
            assert g["category"] == "Arcade"

    def test_search(self):
        r = requests.get(f"{API}/games", params={"search": "snake"})
        assert r.status_code == 200
        titles = [g["title"].lower() for g in r.json()]
        assert any("snake" in t for t in titles)

    def test_featured(self):
        r = requests.get(f"{API}/games", params={"featured": "true"})
        assert r.status_code == 200
        for g in r.json():
            assert g["featured"] is True

    def test_sort_popular(self):
        r = requests.get(f"{API}/games", params={"sort": "popular"})
        assert r.status_code == 200

    def test_categories(self):
        r = requests.get(f"{API}/games/categories")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_get_game_detail(self):
        r = requests.get(f"{API}/games/snake")
        assert r.status_code == 200
        assert r.json()["slug"] == "snake"

    def test_get_missing_game(self):
        r = requests.get(f"{API}/games/does-not-exist-xyz")
        assert r.status_code == 404

    def test_play_increments(self):
        before = requests.get(f"{API}/games/snake").json()["plays"]
        r = requests.post(f"{API}/games/snake/play")
        assert r.status_code == 200
        after = requests.get(f"{API}/games/snake").json()["plays"]
        assert after == before + 1


# --- Auth flows ---
class TestAuth:
    def test_register_and_me(self):
        s = requests.Session()
        email = f"reg_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/register", json={"email": email, "password": "Passw0rd!", "name": "Reg User"})
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == email
        assert data["role"] == "user"
        # Cookie was set -> /auth/me works
        me = s.get(f"{API}/auth/me")
        assert me.status_code == 200
        assert me.json()["email"] == email

    def test_register_duplicate(self):
        s = requests.Session()
        email = f"dup_{uuid.uuid4().hex[:8]}@example.com"
        s.post(f"{API}/auth/register", json={"email": email, "password": "Passw0rd!", "name": "Dup"})
        r = s.post(f"{API}/auth/register", json={"email": email, "password": "Passw0rd!", "name": "Dup"})
        assert r.status_code == 400

    def test_login_admin(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        assert r.json()["role"] == "admin"

    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_unauth(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_logout(self, user_session):
        r = user_session.post(f"{API}/auth/logout")
        assert r.status_code == 200


# --- Favorites/vote/comments ---
class TestUserActions:
    def test_favorite_toggle(self):
        s = requests.Session()
        email = f"fav_{uuid.uuid4().hex[:8]}@example.com"
        s.post(f"{API}/auth/register", json={"email": email, "password": "Passw0rd!", "name": "F"})
        r = s.post(f"{API}/games/snake/favorite")
        assert r.status_code == 200
        assert r.json()["is_favorite"] is True
        favs = s.get(f"{API}/favorites").json()
        assert any(g["slug"] == "snake" for g in favs)
        r2 = s.post(f"{API}/games/snake/favorite")
        assert r2.json()["is_favorite"] is False

    def test_favorite_requires_auth(self):
        r = requests.post(f"{API}/games/snake/favorite")
        assert r.status_code == 401

    def test_vote(self):
        s = requests.Session()
        email = f"vote_{uuid.uuid4().hex[:8]}@example.com"
        s.post(f"{API}/auth/register", json={"email": email, "password": "Passw0rd!", "name": "V"})
        r = s.post(f"{API}/games/2048/vote", params={"value": "like"})
        assert r.status_code == 200
        r2 = s.post(f"{API}/games/2048/vote", params={"value": "dislike"})
        assert r2.status_code == 200
        r3 = s.post(f"{API}/games/2048/vote", params={"value": "invalid"})
        assert r3.status_code == 400

    def test_comment_and_rating(self):
        s = requests.Session()
        email = f"com_{uuid.uuid4().hex[:8]}@example.com"
        s.post(f"{API}/auth/register", json={"email": email, "password": "Passw0rd!", "name": "Com"})
        r = s.post(f"{API}/games/memory/comments", json={"text": "Great!", "rating": 5})
        assert r.status_code == 200
        assert r.json()["rating"] == 5
        r2 = requests.get(f"{API}/games/memory/comments")
        assert r2.status_code == 200
        assert any(c["text"] == "Great!" for c in r2.json())
        g = requests.get(f"{API}/games/memory").json()
        assert g["rating_count"] >= 1

    def test_comment_requires_auth(self):
        r = requests.post(f"{API}/games/snake/comments", json={"text": "hi", "rating": 4})
        assert r.status_code == 401


# --- Admin ---
class TestAdmin:
    def test_admin_crud(self, admin_session):
        title = f"TEST Game {uuid.uuid4().hex[:6]}"
        r = admin_session.post(f"{API}/admin/games", json={
            "title": title, "description": "d", "category": "Arcade",
            "embed_url": "/games/snake.html", "thumbnail": "", "how_to_play": "", "featured": False,
        })
        assert r.status_code == 200
        game = r.json()
        gid = game["game_id"]
        slug = game["slug"]

        # Verify GET
        r2 = requests.get(f"{API}/games/{slug}")
        assert r2.status_code == 200
        assert r2.json()["title"] == title

        # Update
        r3 = admin_session.put(f"{API}/admin/games/{gid}", json={
            "title": title + " Updated", "description": "d2", "category": "Bulmaca",
            "embed_url": "/games/2048.html", "thumbnail": "", "how_to_play": "", "featured": True,
        })
        assert r3.status_code == 200
        assert r3.json()["title"].endswith("Updated")
        assert r3.json()["category"] == "Bulmaca"

        # Delete
        r4 = admin_session.delete(f"{API}/admin/games/{gid}")
        assert r4.status_code == 200
        r5 = requests.get(f"{API}/games/{slug}")
        assert r5.status_code == 404

    def test_admin_required(self):
        s = requests.Session()
        email = f"nonadmin_{uuid.uuid4().hex[:8]}@example.com"
        s.post(f"{API}/auth/register", json={"email": email, "password": "Passw0rd!", "name": "NA"})
        r = s.post(f"{API}/admin/games", json={
            "title": "x", "description": "", "category": "Arcade",
            "embed_url": "/games/snake.html", "thumbnail": "", "how_to_play": "", "featured": False,
        })
        assert r.status_code == 403

    def test_admin_unauth(self):
        r = requests.post(f"{API}/admin/games", json={
            "title": "x", "description": "", "category": "Arcade",
            "embed_url": "/games/snake.html", "thumbnail": "", "how_to_play": "", "featured": False,
        })
        assert r.status_code == 401
