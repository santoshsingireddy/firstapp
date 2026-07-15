from fastapi import FastAPI, APIRouter, HTTPException, Body
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from typing import Any, Dict, List, Optional
from datetime import datetime, timezone
from pathlib import Path
import os
import uuid
import json
import base64
import asyncio
import logging

from py_vapid import Vapid01
from cryptography.hazmat.primitives import serialization
from pywebpush import webpush, WebPushException


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ---------------------- VAPID setup ----------------------
VAPID_DIR = ROOT_DIR / "vapid"
VAPID_DIR.mkdir(exist_ok=True)
VAPID_PRIV_PEM = VAPID_DIR / "private.pem"
VAPID_PUB_TXT = VAPID_DIR / "public.txt"
VAPID_SUBJECT = os.environ.get("VAPID_SUBJECT", "mailto:sravs@sravsos.app")


def _load_or_generate_vapid() -> tuple[str, str]:
    """Return (public_key_urlsafe_b64, private_pem_path_str)."""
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


# ---------------------- Models ----------------------
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class StatusCheckCreate(BaseModel):
    client_name: str


class SyncPushBody(BaseModel):
    sync_id: str
    data: Dict[str, Any]


class SyncPullResponse(BaseModel):
    sync_id: str
    data: Optional[Dict[str, Any]] = None
    updated_at: Optional[str] = None


class PushKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscribeBody(BaseModel):
    endpoint: str
    keys: PushKeys
    reminders: Dict[str, bool] = Field(default_factory=dict)
    timezone_offset_minutes: int = 0
    user_name: Optional[str] = "Sravs"
    sync_id: Optional[str] = None


class PushUnsubscribeBody(BaseModel):
    endpoint: str


class PushTestBody(BaseModel):
    endpoint: str
    title: Optional[str] = "✿ Test"
    body: Optional[str] = "Reminders are alive and well."


# ---------------------- Routes ----------------------
@api_router.get("/")
async def root():
    return {"message": "Sravs backend running"}


@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_obj = StatusCheck(**input.dict())
    doc = status_obj.dict()
    await db.status_checks.insert_one(doc)
    return status_obj


@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    items = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    return [StatusCheck(**i) for i in items]


# ---- Cloud sync ----
@api_router.post("/sync/push")
async def sync_push(body: SyncPushBody):
    if not body.sync_id or len(body.sync_id) < 6:
        raise HTTPException(400, "invalid sync_id")
    now = datetime.now(timezone.utc).isoformat()
    await db.sync_snapshots.update_one(
        {"sync_id": body.sync_id},
        {"$set": {"sync_id": body.sync_id, "data": body.data, "updated_at": now}},
        upsert=True,
    )
    return {"ok": True, "updated_at": now}


@api_router.get("/sync/pull", response_model=SyncPullResponse)
async def sync_pull(sync_id: str):
    if not sync_id or len(sync_id) < 6:
        raise HTTPException(400, "invalid sync_id")
    doc = await db.sync_snapshots.find_one({"sync_id": sync_id}, {"_id": 0})
    if not doc:
        return SyncPullResponse(sync_id=sync_id, data=None, updated_at=None)
    return SyncPullResponse(**doc)


# ---- Push notifications ----
@api_router.get("/push/public-key")
async def push_public_key():
    return {"public_key": VAPID_PUBLIC_KEY}


@api_router.post("/push/subscribe")
async def push_subscribe(body: PushSubscribeBody):
    doc = {
        "endpoint": body.endpoint,
        "keys": body.keys.dict(),
        "reminders": body.reminders,
        "timezone_offset_minutes": body.timezone_offset_minutes,
        "user_name": body.user_name or "Sravs",
        "sync_id": body.sync_id,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "last_fired": {},
    }
    await db.push_subscriptions.update_one(
        {"endpoint": body.endpoint}, {"$set": doc}, upsert=True
    )
    return {"ok": True}


@api_router.post("/push/unsubscribe")
async def push_unsubscribe(body: PushUnsubscribeBody):
    await db.push_subscriptions.delete_one({"endpoint": body.endpoint})
    return {"ok": True}


@api_router.post("/push/test")
async def push_test(body: PushTestBody):
    sub = await db.push_subscriptions.find_one({"endpoint": body.endpoint}, {"_id": 0})
    if not sub:
        raise HTTPException(404, "subscription not found")
    ok, err = _send_push(sub, body.title or "✿ Test", body.body or "Working.")
    if not ok:
        raise HTTPException(500, f"push failed: {err}")
    return {"ok": True}


# ---------------------- Push scheduler ----------------------
# schedule matches the client-side hint labels
REMINDER_SCHEDULE = [
    {"key": "notifyWater", "hours": [10, 13, 16, 19], "title": "💧 Sip some water", "body": "A quiet glass of water for you, Sravs."},
    {"key": "notifyHabits", "hours": [9], "title": "🌿 Habits check-in", "body": "Little kindnesses, daily."},
    {"key": "notifyRead", "hours": [20], "title": "📖 Reading corner", "body": "A quiet 10 minutes with your book?"},
    {"key": "notifyJournal", "hours": [21], "title": "🕯️ Journal time", "body": "How was today, Sravs?"},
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
        # 404/410 mean the subscription is gone — remove it
        code = getattr(getattr(e, "response", None), "status_code", None)
        return False, f"{code}:{e}"
    except Exception as e:
        return False, str(e)


async def _scheduler_tick():
    now = datetime.now(timezone.utc)
    utc_min = now.hour * 60 + now.minute
    cursor = db.push_subscriptions.find({}, {"_id": 0})
    async for sub in cursor:
        offset = int(sub.get("timezone_offset_minutes", 0))
        # Convert current UTC to the subscription's local minute-of-day
        # JS Date.getTimezoneOffset() returns UTC - local in minutes (i.e. +330 for IST=UTC+5:30)
        # So local = UTC - offset
        local_min = (utc_min - offset) % (24 * 60)
        local_hour = local_min // 60
        local_minute = local_min % 60
        if local_minute > 4:
            continue
        today_key = f"{now.date().isoformat()}-{local_hour}"
        last_fired = sub.get("last_fired", {}) or {}
        reminders = sub.get("reminders", {}) or {}
        for item in REMINDER_SCHEDULE:
            if not reminders.get(item["key"]):
                continue
            if local_hour not in item["hours"]:
                continue
            marker = f"{item['key']}:{today_key}"
            if last_fired.get(marker):
                continue
            title = item["title"]
            body = item["body"]
            if sub.get("user_name") and "Sravs" not in title:
                # personalize body
                body = body.replace("Sravs", sub["user_name"])
            ok, err = _send_push(sub, title, body)
            if ok:
                last_fired[marker] = now.isoformat()
                await db.push_subscriptions.update_one(
                    {"endpoint": sub["endpoint"]}, {"$set": {"last_fired": last_fired}}
                )
            else:
                # Cleanup dead subs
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

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


_scheduler_task: Optional[asyncio.Task] = None


@app.on_event("startup")
async def startup():
    global _scheduler_task
    _scheduler_task = asyncio.create_task(scheduler_loop())
    logger.info("scheduler started; vapid public key len=%d", len(VAPID_PUBLIC_KEY))


@app.on_event("shutdown")
async def shutdown():
    if _scheduler_task:
        _scheduler_task.cancel()
    client.close()
