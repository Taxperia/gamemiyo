from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import secrets
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import bcrypt
import httpx
from fastapi import FastAPI, APIRouter, Request, Response, HTTPException, Depends
from fastapi.responses import RedirectResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

FRONTEND_URL = os.environ['FRONTEND_URL']
DISCORD_CLIENT_ID = os.environ['DISCORD_CLIENT_ID']
DISCORD_CLIENT_SECRET = os.environ['DISCORD_CLIENT_SECRET']
DISCORD_REDIRECT_URI = os.environ['DISCORD_REDIRECT_URI']

SESSION_DAYS = 7

app = FastAPI(title="Miyotu Games API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("miyotu")


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def public_user(u: dict) -> dict:
    return {
        "user_id": u["user_id"],
        "email": u.get("email"),
        "name": u.get("name"),
        "avatar": u.get("avatar"),
        "provider": u.get("provider"),
        "role": u.get("role", "user"),
        "created_at": u.get("created_at"),
    }


def set_session_cookie(response: Response, token: str):
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=SESSION_DAYS * 24 * 60 * 60,
        path="/",
    )


async def create_session(user_id: str) -> str:
    token = secrets.token_urlsafe(48)
    await db.sessions.insert_one({
        "session_token": token,
        "user_id": user_id,
        "expires_at": (now_utc() + timedelta(days=SESSION_DAYS)).isoformat(),
        "created_at": now_utc().isoformat(),
    })
    return token


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("session_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    sess = await db.sessions.find_one({"session_token": token})
    if not sess:
        raise HTTPException(status_code=401, detail="Invalid session")
    exp = sess["expires_at"]
    if isinstance(exp, str):
        exp = datetime.fromisoformat(exp)
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now_utc():
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": sess["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def get_optional_user(request: Request) -> Optional[dict]:
    try:
        return await get_current_user(request)
    except HTTPException:
        return None


async def require_admin(request: Request) -> dict:
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class GameIn(BaseModel):
    title: str
    description: str = ""
    category: str
    thumbnail: str = ""
    embed_url: str
    how_to_play: str = ""
    featured: bool = False


class CommentIn(BaseModel):
    text: str = Field(min_length=1)
    rating: int = Field(ge=1, le=5)


# ---------------------------------------------------------------------------
# Auth routes
# ---------------------------------------------------------------------------
@api.post("/auth/register")
async def register(body: RegisterIn, response: Response):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Bu e-posta zaten kayıtlı")
    user = {
        "user_id": f"user_{uuid.uuid4().hex[:12]}",
        "email": email,
        "name": body.name,
        "password_hash": hash_password(body.password),
        "avatar": None,
        "provider": "email",
        "role": "user",
        "created_at": now_utc().isoformat(),
    }
    await db.users.insert_one(user)
    token = await create_session(user["user_id"])
    set_session_cookie(response, token)
    return {**public_user(user), "token": token}


@api.post("/auth/login")
async def login(body: LoginIn, response: Response):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not user.get("password_hash") or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı")
    token = await create_session(user["user_id"])
    set_session_cookie(response, token)
    return {**public_user(user), "token": token}


@api.post("/auth/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get("session_token")
    if token:
        await db.sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return public_user(user)


# --- Emergent Google OAuth ---
@api.post("/auth/session")
async def google_session(request: Request, response: Response):
    session_id = request.headers.get("X-Session-ID")
    if not session_id:
        raise HTTPException(status_code=400, detail="Missing session id")
    async with httpx.AsyncClient(timeout=15) as hc:
        r = await hc.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Google doğrulaması başarısız")
    data = r.json()
    email = data["email"].lower()
    user = await db.users.find_one({"email": email})
    if not user:
        user = {
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "email": email,
            "name": data.get("name") or email.split("@")[0],
            "password_hash": None,
            "avatar": data.get("picture"),
            "provider": "google",
            "role": "user",
            "created_at": now_utc().isoformat(),
        }
        await db.users.insert_one(user)
    token = await create_session(user["user_id"])
    set_session_cookie(response, token)
    return {**public_user(user), "token": token}


# --- Discord OAuth ---
@api.get("/auth/discord/login")
async def discord_login():
    url = (
        "https://discord.com/api/oauth2/authorize"
        f"?client_id={DISCORD_CLIENT_ID}"
        f"&redirect_uri={DISCORD_REDIRECT_URI}"
        "&response_type=code&scope=identify%20email"
    )
    return RedirectResponse(url)


@api.get("/auth/discord/callback")
async def discord_callback(code: Optional[str] = None, error: Optional[str] = None):
    if error or not code:
        return RedirectResponse(f"{FRONTEND_URL}/?auth_error=discord")
    async with httpx.AsyncClient(timeout=15) as hc:
        token_res = await hc.post(
            "https://discord.com/api/oauth2/token",
            data={
                "client_id": DISCORD_CLIENT_ID,
                "client_secret": DISCORD_CLIENT_SECRET,
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": DISCORD_REDIRECT_URI,
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        if token_res.status_code != 200:
            logger.error("Discord token error: %s", token_res.text)
            return RedirectResponse(f"{FRONTEND_URL}/?auth_error=discord")
        access = token_res.json()["access_token"]
        user_res = await hc.get(
            "https://discord.com/api/users/@me",
            headers={"Authorization": f"Bearer {access}"},
        )
    if user_res.status_code != 200:
        return RedirectResponse(f"{FRONTEND_URL}/?auth_error=discord")
    d = user_res.json()
    discord_id = d["id"]
    email = (d.get("email") or f"{discord_id}@discord.local").lower()
    avatar = (
        f"https://cdn.discordapp.com/avatars/{discord_id}/{d['avatar']}.png"
        if d.get("avatar") else None
    )
    username = d.get("global_name") or d.get("username") or "Discord User"
    user = await db.users.find_one({"$or": [{"discord_id": discord_id}, {"email": email}]})
    if not user:
        user = {
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "email": email,
            "name": username,
            "password_hash": None,
            "avatar": avatar,
            "provider": "discord",
            "discord_id": discord_id,
            "role": "user",
            "created_at": now_utc().isoformat(),
        }
        await db.users.insert_one(user)
    else:
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {"discord_id": discord_id, "avatar": avatar or user.get("avatar")}},
        )
    token = await create_session(user["user_id"])
    resp = RedirectResponse(f"{FRONTEND_URL}/?auth=discord&token={token}")
    set_session_cookie(resp, token)
    return resp


# ---------------------------------------------------------------------------
# Games
# ---------------------------------------------------------------------------
async def game_out(g: dict, user: Optional[dict]) -> dict:
    fav = False
    if user:
        fav = bool(await db.favorites.find_one({"user_id": user["user_id"], "game_id": g["game_id"]}))
    agg = await db.comments.aggregate([
        {"$match": {"game_id": g["game_id"]}},
        {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
    ]).to_list(1)
    avg = round(agg[0]["avg"], 1) if agg else 0
    count = agg[0]["count"] if agg else 0
    return {
        "game_id": g["game_id"],
        "title": g["title"],
        "slug": g["slug"],
        "description": g.get("description", ""),
        "category": g["category"],
        "thumbnail": g.get("thumbnail", ""),
        "embed_url": g["embed_url"],
        "how_to_play": g.get("how_to_play", ""),
        "featured": g.get("featured", False),
        "plays": g.get("plays", 0),
        "likes": g.get("likes", 0),
        "dislikes": g.get("dislikes", 0),
        "rating": avg,
        "rating_count": count,
        "is_favorite": fav,
    }


def slugify(title: str) -> str:
    base = "".join(c.lower() if c.isalnum() else "-" for c in title).strip("-")
    while "--" in base:
        base = base.replace("--", "-")
    return base or uuid.uuid4().hex[:8]


@api.get("/games")
async def list_games(request: Request, category: Optional[str] = None, search: Optional[str] = None,
                     featured: Optional[bool] = None, sort: Optional[str] = "newest"):
    user = await get_optional_user(request)
    q = {}
    if category and category != "all":
        q["category"] = category
    if featured is not None:
        q["featured"] = featured
    if search:
        q["title"] = {"$regex": search, "$options": "i"}
    sort_map = {"newest": ("created_at", -1), "popular": ("plays", -1), "title": ("title", 1)}
    field, direction = sort_map.get(sort, ("created_at", -1))
    games = await db.games.find(q, {"_id": 0}).sort(field, direction).to_list(500)
    return [await game_out(g, user) for g in games]


@api.get("/games/categories")
async def categories():
    cats = await db.games.distinct("category")
    return sorted(cats)


@api.get("/games/{slug}")
async def get_game(slug: str, request: Request):
    user = await get_optional_user(request)
    g = await db.games.find_one({"slug": slug}, {"_id": 0})
    if not g:
        raise HTTPException(status_code=404, detail="Oyun bulunamadı")
    return await game_out(g, user)


@api.post("/games/{slug}/play")
async def play_game(slug: str):
    res = await db.games.update_one({"slug": slug}, {"$inc": {"plays": 1}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Oyun bulunamadı")
    return {"ok": True}


@api.post("/games/{slug}/vote")
async def vote_game(slug: str, value: str, user: dict = Depends(get_current_user)):
    if value not in ("like", "dislike"):
        raise HTTPException(status_code=400, detail="Geçersiz oy")
    g = await db.games.find_one({"slug": slug})
    if not g:
        raise HTTPException(status_code=404, detail="Oyun bulunamadı")
    existing = await db.game_votes.find_one({"user_id": user["user_id"], "game_id": g["game_id"]})
    inc = {}
    if existing:
        if existing["value"] == value:
            return {"ok": True}
        inc = {value + "s": 1, existing["value"] + "s": -1}
        await db.game_votes.update_one({"_id": existing["_id"]}, {"$set": {"value": value}})
    else:
        inc = {value + "s": 1}
        await db.game_votes.insert_one({"user_id": user["user_id"], "game_id": g["game_id"], "value": value})
    await db.games.update_one({"game_id": g["game_id"]}, {"$inc": inc})
    return {"ok": True}


# --- Favorites ---
@api.post("/games/{slug}/favorite")
async def toggle_favorite(slug: str, user: dict = Depends(get_current_user)):
    g = await db.games.find_one({"slug": slug})
    if not g:
        raise HTTPException(status_code=404, detail="Oyun bulunamadı")
    existing = await db.favorites.find_one({"user_id": user["user_id"], "game_id": g["game_id"]})
    if existing:
        await db.favorites.delete_one({"_id": existing["_id"]})
        return {"is_favorite": False}
    await db.favorites.insert_one({
        "user_id": user["user_id"], "game_id": g["game_id"], "created_at": now_utc().isoformat()
    })
    return {"is_favorite": True}


@api.get("/favorites")
async def my_favorites(request: Request, user: dict = Depends(get_current_user)):
    favs = await db.favorites.find({"user_id": user["user_id"]}).to_list(500)
    ids = [f["game_id"] for f in favs]
    games = await db.games.find({"game_id": {"$in": ids}}, {"_id": 0}).to_list(500)
    return [await game_out(g, user) for g in games]


# --- Comments / Ratings ---
@api.get("/games/{slug}/comments")
async def get_comments(slug: str):
    g = await db.games.find_one({"slug": slug})
    if not g:
        raise HTTPException(status_code=404, detail="Oyun bulunamadı")
    comments = await db.comments.find({"game_id": g["game_id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return comments


@api.post("/games/{slug}/comments")
async def add_comment(slug: str, body: CommentIn, user: dict = Depends(get_current_user)):
    g = await db.games.find_one({"slug": slug})
    if not g:
        raise HTTPException(status_code=404, detail="Oyun bulunamadı")
    comment = {
        "comment_id": uuid.uuid4().hex,
        "game_id": g["game_id"],
        "user_id": user["user_id"],
        "user_name": user.get("name"),
        "user_avatar": user.get("avatar"),
        "text": body.text,
        "rating": body.rating,
        "created_at": now_utc().isoformat(),
    }
    await db.comments.insert_one(comment)
    comment.pop("_id", None)
    return comment


# --- Admin game management ---
@api.post("/admin/games")
async def create_game(body: GameIn, admin: dict = Depends(require_admin)):
    slug = slugify(body.title)
    if await db.games.find_one({"slug": slug}):
        slug = f"{slug}-{uuid.uuid4().hex[:4]}"
    game = {
        "game_id": uuid.uuid4().hex,
        "slug": slug,
        "title": body.title,
        "description": body.description,
        "category": body.category,
        "thumbnail": body.thumbnail,
        "embed_url": body.embed_url,
        "how_to_play": body.how_to_play,
        "featured": body.featured,
        "plays": 0, "likes": 0, "dislikes": 0,
        "created_at": now_utc().isoformat(),
    }
    await db.games.insert_one(game)
    game.pop("_id", None)
    return game


@api.put("/admin/games/{game_id}")
async def update_game(game_id: str, body: GameIn, admin: dict = Depends(require_admin)):
    res = await db.games.update_one({"game_id": game_id}, {"$set": body.model_dump()})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Oyun bulunamadı")
    g = await db.games.find_one({"game_id": game_id}, {"_id": 0})
    return g


@api.delete("/admin/games/{game_id}")
async def delete_game(game_id: str, admin: dict = Depends(require_admin)):
    res = await db.games.delete_one({"game_id": game_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Oyun bulunamadı")
    await db.favorites.delete_many({"game_id": game_id})
    await db.comments.delete_many({"game_id": game_id})
    return {"ok": True}


@api.get("/")
async def root():
    return {"message": "Miyotu Games API"}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Seed data
# ---------------------------------------------------------------------------
SEED_GAMES = [
    {"slug": "snake", "title": "Neon Snake", "category": "Arcade", "featured": True,
     "embed_url": "/games/snake.html",
     "thumbnail": "https://static.prod-images.emergentagent.com/jobs/e15b2e6a-d9d6-4464-8ccb-0c12b88e25f0/images/e46dea62caf9090a3ecd87e1827adf06705acc8ca8d525237940f55fa2d6030e.jpeg",
     "description": "Klasik yılan oyununun modern neon versiyonu. Elmaları topla, kuyruğunu uzat ve kendine çarpmadan en yüksek skoru yap!",
     "how_to_play": "Yön tuşları (↑ ↓ ← →) veya WASD ile yılanı yönlendir. Elmaları ye, duvarlara ve kendine çarpma."},
    {"slug": "2048", "title": "2048 Puzzle", "category": "Bulmaca", "featured": True,
     "embed_url": "/games/2048.html",
     "thumbnail": "https://static.prod-images.emergentagent.com/jobs/e15b2e6a-d9d6-4464-8ccb-0c12b88e25f0/images/ce9ca38a59b78a55eb12af11f6742d11240682aa81fa794c016e3a151caecfb0.jpeg",
     "description": "Sayıları birleştirerek 2048'e ulaş! Bağımlılık yapan efsane bulmaca oyunu.",
     "how_to_play": "Yön tuşları ile tüm taşları kaydır. Aynı sayılar birleşerek büyür. 2048 taşını oluşturmaya çalış!"},
    {"slug": "tictactoe", "title": "XOX Düello", "category": "Zeka", "featured": False,
     "embed_url": "/games/tictactoe.html",
     "thumbnail": "https://static.prod-images.emergentagent.com/jobs/e15b2e6a-d9d6-4464-8ccb-0c12b88e25f0/images/49baa17d90625d35d6202089b54d17bab8f984df299c8df0120e88665eed10d9.jpeg",
     "description": "Yapay zekaya karşı klasik XOX oyunu. Üç taşını arka arkaya diz ve kazan!",
     "how_to_play": "Boş bir kareye tıkla. Yatay, dikey veya çapraz üç işaret yapan kazanır."},
    {"slug": "memory", "title": "Hafıza Kartları", "category": "Zeka", "featured": False,
     "embed_url": "/games/memory.html",
     "thumbnail": "https://static.prod-images.emergentagent.com/jobs/e15b2e6a-d9d6-4464-8ccb-0c12b88e25f0/images/14ee5fd507a2b313eefc5a839855c2b6e3eafa07972f111ff427795a45bc74a4.jpeg",
     "description": "Eşleşen kartları bul, hafızanı test et! En az hamlede tüm çiftleri eşleştir.",
     "how_to_play": "İki kartı aç, eşleşirse açık kalır. Tüm çiftleri en az hamlede bul."},
    {"slug": "breakout", "title": "Brick Breaker", "category": "Arcade", "featured": True,
     "embed_url": "/games/breakout.html",
     "thumbnail": "https://static.prod-images.emergentagent.com/jobs/e15b2e6a-d9d6-4464-8ccb-0c12b88e25f0/images/18d4900df7043080dc56b5fc923854f3a975d2aacb7ea1d68a9bb62647f52272.jpeg",
     "description": "Topu sektir, tüm tuğlaları kır! Retro arcade heyecanı modern tasarımla.",
     "how_to_play": "Fare veya ← → tuşları ile paleti hareket ettir. Topu düşürme, tüm tuğlaları kır."},
    {"slug": "flappy", "title": "Flappy Neon", "category": "Arcade", "featured": False,
     "embed_url": "/games/flappy.html",
     "thumbnail": "https://static.prod-images.emergentagent.com/jobs/e15b2e6a-d9d6-4464-8ccb-0c12b88e25f0/images/cbeea01e783950369113ae5ac89ca68c1a5b86c413a04cccd23d2a996005e1c7.jpeg",
     "description": "Borulara çarpmadan uç! Basit ama bağımlılık yapan refleks oyunu.",
     "how_to_play": "Boşluk tuşuna bas veya ekrana tıkla / dokun. Borulardan geçerek puan topla."},
    {"slug": "pong", "title": "Neon Pong", "category": "Spor", "featured": False,
     "embed_url": "/games/pong.html",
     "thumbnail": "https://static.prod-images.emergentagent.com/jobs/e15b2e6a-d9d6-4464-8ccb-0c12b88e25f0/images/5d33751fd06ab8646f3c972732fefc490242e44dbcae734cff56389e6b7cf63c.jpeg",
     "description": "Efsane Pong oyunu. Yapay zekaya karşı topu kaçırmadan 5 sayıya ulaş!",
     "how_to_play": "↑ ↓ tuşları veya fare ile paletini hareket ettir. Topu kaçırma, ilk 5 sayıyı yapan kazanır."},
    {"slug": "whack", "title": "Köstebek Vur", "category": "Arcade", "featured": False,
     "embed_url": "/games/whack.html",
     "thumbnail": "https://static.prod-images.emergentagent.com/jobs/e15b2e6a-d9d6-4464-8ccb-0c12b88e25f0/images/9a5bba7f9ef76dcaee5e9402935e2972ecb461c2c17e455672fc63715db16b77.jpeg",
     "description": "Köstebekler çıktıkça vur! 30 saniyede en yüksek skoru yapmaya çalış.",
     "how_to_play": "Ekranda çıkan köstebeklere tıkla / dokun. Süre dolmadan en çok puanı topla."},
]


async def seed():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.sessions.create_index("session_token", unique=True)
    await db.games.create_index("slug", unique=True)

    admin_email = os.environ["ADMIN_EMAIL"].lower()
    admin_password = os.environ["ADMIN_PASSWORD"]
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "email": admin_email, "name": "Miyotu Admin",
            "password_hash": hash_password(admin_password),
            "avatar": None, "provider": "email", "role": "admin",
            "created_at": now_utc().isoformat(),
        })
    elif not verify_password(admin_password, existing.get("password_hash") or ""):
        await db.users.update_one({"email": admin_email},
                                  {"$set": {"password_hash": hash_password(admin_password), "role": "admin"}})

    for g in SEED_GAMES:
        if not await db.games.find_one({"slug": g["slug"]}):
            await db.games.insert_one({
                "game_id": uuid.uuid4().hex, **g,
                "plays": 0, "likes": 0, "dislikes": 0,
                "created_at": now_utc().isoformat(),
            })
    logger.info("Seed complete")


@app.on_event("startup")
async def on_startup():
    await seed()


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
