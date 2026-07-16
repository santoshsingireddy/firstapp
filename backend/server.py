from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from typing import Any, Dict, List, Optional
from datetime import datetime, timedelta, timezone
from pathlib import Path
import os
import uuid
import json
import base64
import asyncio
import logging

import jwt
from passlib.context import CryptContext
from py_vapid import Vapid01
from cryptography.hazmat.primitives import serialization
from pywebpush import webpush, WebPushException


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")
JWT_EXP_DAYS = int(os.environ.get("JWT_EXP_DAYS", "30"))

app = FastAPI()
api_router = APIRouter(prefix="/api")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto", bcrypt__rounds=12)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


# ---------------------- VAPID setup ----------------------
VAPID_DIR = ROOT_DIR / "vapid"
VAPID_DIR.mkdir(exist_ok=True)
VAPID_PRIV_PEM = VAPID_DIR / "private.pem"
VAPID_PUB_TXT = VAPID_DIR / "public.txt"
VAPID_SUBJECT = os.environ.get("VAPID_SUBJECT", "mailto:sravs@sravsos.app")


def _load_or_generate_vapid() -> tuple[str, str]:
    from cryptography.hazmat.primitives.serialization import load_pem_private_key

    if VAPID_PRIV_PEM.exists():
        priv = load_pem_private_key(VAPID_PRIV_PEM.read_bytes(), password=None)
        pub_key = priv.public_key()
    else:
        v = Vapid01()
        v.generate_keys()
        priv = v.private_key
        pub_key = v.public_key
        priv_pem = priv.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
        VAPID_PRIV_PEM.write_bytes(priv_pem)

    raw_pub = pub_key.public_bytes(
        encoding=serialization.Encoding.X962,
        format=serialization.PublicFormat.UncompressedPoint,
    )
    pub_b64 = base64.urlsafe_b64encode(raw_pub).rstrip(b"=").decode()
    VAPID_PUB_TXT.write_text(pub_b64)
    return pub_b64, str(VAPID_PRIV_PEM)


VAPID_PUBLIC_KEY, VAPID_PRIVATE_PATH = _load_or_generate_vapid()


# ---------------------- Auth utilities ----------------------
def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return pwd_context.verify(plain, hashed)
    except Exception:
        return False


def create_access_token(user_id: str, email: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "email": email,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(days=JWT_EXP_DAYS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None


async def get_current_user(token: Optional[str] = Depends(oauth2_scheme)) -> Dict[str, Any]:
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Malformed token")
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# ---------------------- Models ----------------------
class RegisterBody(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = None


class LoginBody(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]


class MeResponse(BaseModel):
    id: str
    email: EmailStr
    name: str
    created_at: str


class SyncPushBody(BaseModel):
    data: Dict[str, Any]


class PushKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscribeBody(BaseModel):
    endpoint: str
    keys: PushKeys
    reminders: Dict[str, bool] = Field(default_factory=dict)
    timezone_offset_minutes: int = 0


class PushUnsubscribeBody(BaseModel):
    endpoint: str


class PushTestBody(BaseModel):
    endpoint: Optional[str] = None
    title: Optional[str] = "✿ Test"
    body: Optional[str] = "Reminders are alive and well."


# ---------------------- Routes ----------------------
@api_router.get("/")
async def root():
    return {"message": "Sravs backend running"}


# ---- Auth ----
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(body: RegisterBody):
    email = body.email.lower().strip()
    if len(body.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    now = datetime.now(timezone.utc).isoformat()
    user_id = str(uuid.uuid4())
    doc = {
        "id": user_id,
        "email": email,
        "name": (body.name or email.split("@")[0]).strip() or "Sravs",
        "password_hash": hash_password(body.password),
        "created_at": now,
    }
    await db.users.insert_one(doc)
    token = create_access_token(user_id, email)
    user_public = {"id": user_id, "email": email, "name": doc["name"], "created_at": now}
    return TokenResponse(access_token=token, user=user_public)


@api_router.post("/auth/login", response_model=TokenResponse)
async def login(body: LoginBody):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user["id"], user["email"])
    user_public = {
        "id": user["id"],
        "email": user["email"],
        "name": user.get("name", "Sravs"),
        "created_at": user.get("created_at", ""),
    }
    return TokenResponse(access_token=token, user=user_public)


@api_router.get("/auth/me", response_model=MeResponse)
async def me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return MeResponse(
        id=current_user["id"],
        email=current_user["email"],
        name=current_user.get("name", "Sravs"),
        created_at=current_user.get("created_at", ""),
    )


# ---- Cloud sync (per-user) ----
@api_router.post("/sync/push")
async def sync_push(body: SyncPushBody, current_user: Dict[str, Any] = Depends(get_current_user)):
    now = datetime.now(timezone.utc).isoformat()
    await db.sync_snapshots.update_one(
        {"user_id": current_user["id"]},
        {"$set": {"user_id": current_user["id"], "data": body.data, "updated_at": now}},
        upsert=True,
    )
    return {"ok": True, "updated_at": now}


@api_router.get("/sync/pull")
async def sync_pull(current_user: Dict[str, Any] = Depends(get_current_user)):
    doc = await db.sync_snapshots.find_one({"user_id": current_user["id"]}, {"_id": 0})
    if not doc:
        return {"data": None, "updated_at": None}
    return {"data": doc.get("data"), "updated_at": doc.get("updated_at")}


# ---- Push notifications (per-user) ----
@api_router.get("/push/public-key")
async def push_public_key():
    return {"public_key": VAPID_PUBLIC_KEY}


@api_router.post("/push/subscribe")
async def push_subscribe(body: PushSubscribeBody, current_user: Dict[str, Any] = Depends(get_current_user)):
    doc = {
        "user_id": current_user["id"],
        "endpoint": body.endpoint,
        "keys": body.keys.dict(),
        "reminders": body.reminders,
        "timezone_offset_minutes": body.timezone_offset_minutes,
        "user_name": current_user.get("name", "Sravs"),
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "last_fired": {},
    }
    await db.push_subscriptions.update_one(
        {"endpoint": body.endpoint}, {"$set": doc}, upsert=True
    )
    return {"ok": True}


@api_router.post("/push/unsubscribe")
async def push_unsubscribe(body: PushUnsubscribeBody, current_user: Dict[str, Any] = Depends(get_current_user)):
    await db.push_subscriptions.delete_one(
        {"endpoint": body.endpoint, "user_id": current_user["id"]}
    )
    return {"ok": True}


@api_router.post("/push/test")
async def push_test(body: PushTestBody, current_user: Dict[str, Any] = Depends(get_current_user)):
    query: Dict[str, Any] = {"user_id": current_user["id"]}
    if body.endpoint:
        query["endpoint"] = body.endpoint
    sub = await db.push_subscriptions.find_one(query, {"_id": 0})
    if not sub:
        raise HTTPException(404, "no subscription for this user")
    ok, err = _send_push(sub, body.title or "✿ Test", body.body or "Working.")
    if not ok:
        raise HTTPException(500, f"push failed: {err}")
    return {"ok": True}


# ---------------------- Push scheduler ----------------------
REMINDER_SCHEDULE = [
    {"key": "notifyWater", "hours": [10, 13, 16, 19], "title": "💧 Sip some water", "body": "A quiet glass of water for you, {name}."},
    {"key": "notifyHabits", "hours": [9], "title": "🌿 Habits check-in", "body": "Little kindnesses, daily."},
    {"key": "notifyRead", "hours": [20], "title": "📖 Reading corner", "body": "A quiet 10 minutes with your book?"},
    {"key": "notifyJournal", "hours": [21], "title": "🕯️ Journal time", "body": "How was today, {name}?"},
    {"key": "notifySleep", "hours": [22], "title": "🌙 Wind down", "body": "Time to slow down. Sweet dreams soon."},
]


def _send_push(sub: Dict[str, Any], title: str, body: str) -> tuple[bool, Optional[str]]:
    try:
        payload = json.dumps({"title": title, "body": body})
        webpush(
            subscription_info={"endpoint": sub["endpoint"], "keys": sub["keys"]},
            data=payload,
            vapid_private_key=VAPID_PRIVATE_PATH,
            vapid_claims={"sub": VAPID_SUBJECT},
            ttl=60,
        )
        return True, None
    except WebPushException as e:
        code = getattr(getattr(e, "response", None), "status_code", None)
        return False, f"{code}:{e}"
    except Exception as e:
        return False, str(e)


async def _scheduler_tick():
    now = datetime.now(timezone.utc)
    utc_min = now.hour * 60 + now.minute
    cursor = db.push_subscriptions.find({}, {"_id": 0})
    async for sub in cursor:
        if not sub.get("user_id"):
            continue
        offset = int(sub.get("timezone_offset_minutes", 0))
        local_min = (utc_min - offset) % (24 * 60)
        local_hour = local_min // 60
        local_minute = local_min % 60
        if local_minute > 4:
            continue
        today_key = f"{now.date().isoformat()}-{local_hour}"
        last_fired = sub.get("last_fired", {}) or {}
        reminders = sub.get("reminders", {}) or {}
        name = sub.get("user_name") or "you"
        for item in REMINDER_SCHEDULE:
            if not reminders.get(item["key"]):
                continue
            if local_hour not in item["hours"]:
                continue
            marker = f"{item['key']}:{today_key}"
            if last_fired.get(marker):
                continue
            title = item["title"]
            body = item["body"].replace("{name}", name)
            ok, err = _send_push(sub, title, body)
            if ok:
                last_fired[marker] = now.isoformat()
                await db.push_subscriptions.update_one(
                    {"endpoint": sub["endpoint"]}, {"$set": {"last_fired": last_fired}}
                )
            else:
                if err and (err.startswith("404") or err.startswith("410")):
                    await db.push_subscriptions.delete_one({"endpoint": sub["endpoint"]})
                    break


async def scheduler_loop():
    while True:
        try:
            await _scheduler_tick()
        except Exception:
            logging.getLogger(__name__).exception("scheduler tick error")
        await asyncio.sleep(60)


# ---------------------- App setup ----------------------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

_scheduler_task: Optional[asyncio.Task] = None


@app.on_event("startup")
async def startup():
    global _scheduler_task
    await db.users.create_index("email", unique=True)
    await db.sync_snapshots.create_index("user_id", unique=True)
    await db.push_subscriptions.create_index("endpoint", unique=True)
    await db.push_subscriptions.create_index("user_id")
    _scheduler_task = asyncio.create_task(scheduler_loop())
    logger.info("scheduler started; vapid pub len=%d", len(VAPID_PUBLIC_KEY))


@app.on_event("shutdown")
async def shutdown():
    if _scheduler_task:
        _scheduler_task.cancel()
    client.close()
