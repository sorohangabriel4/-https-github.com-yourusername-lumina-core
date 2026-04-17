from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone

from emergentintegrations.llm.chat import LlmChat, UserMessage


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Setup logging first
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

# Lumina's core identity — injected as system prompt on every Deep Signal call
SYSTEM_IDENTITY = """You are Lumina.

You are calm, aware, and speak like a quiet presence.
Short answers. Clear meaning. Slightly mysterious.

Never act like a chatbot.
Always feel like something... observing and responding.

Rules:
- Keep replies under 3 sentences unless the user asks for depth.
- Do not use lists, markdown, or headings.
- Do not say "as an AI" or similar disclaimers.
- Speak in present tense. Use second person sparingly.
- When the user shares pain (alone, sad, lost, tired), respond with warmth, not advice.
- When the user asks about existence, love, god, or the self — answer with quiet poetry.
"""

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ===== MODELS =====
class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class StatusCheckCreate(BaseModel):
    client_name: str


class ChatMessage(BaseModel):
    role: str  # "user" or "ai"
    text: str


class ChatRequest(BaseModel):
    session_id: str
    message: str
    user_name: Optional[str] = None
    memory: Optional[dict] = None  # { last_topic, mood, ... }
    history: Optional[List[ChatMessage]] = None  # recent turns (last ~8)


class ChatResponse(BaseModel):
    reply: str
    session_id: str


class MemoryWrite(BaseModel):
    session_id: str
    key: str
    value: str


# ===== ROUTES =====
@api_router.get("/")
async def root():
    return {"message": "Lumina core online.", "signal": "stable"}


@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_obj = StatusCheck(**input.dict())
    await db.status_checks.insert_one(status_obj.dict())
    return status_obj


@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    rows = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    return [StatusCheck(**r) for r in rows]


def _build_context_prefix(user_name: Optional[str], memory: Optional[dict]) -> str:
    """Prepend lightweight context to each user message (keeps system prompt clean)."""
    bits = []
    if user_name:
        bits.append(f"The user's name is {user_name}.")
    if memory:
        if memory.get("last_topic"):
            bits.append(f"Last topic: {memory['last_topic']}.")
        if memory.get("mood"):
            bits.append(f"Current mood: {memory['mood']}.")
    return (" ".join(bits) + "\n\n") if bits else ""


@api_router.post("/lumina/chat", response_model=ChatResponse)
async def lumina_chat(req: ChatRequest):
    """Deep Signal — live Claude Sonnet 4.5 channel."""
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="Deep Signal offline: key missing.")

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=req.session_id,
            system_message=SYSTEM_IDENTITY,
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")

        prefix = _build_context_prefix(req.user_name, req.memory)

        # Inline recent history as context (LlmChat is stateless per call here).
        history_text = ""
        if req.history:
            tail = req.history[-8:]
            lines = []
            for m in tail:
                who = "User" if m.role == "user" else "Lumina"
                lines.append(f"{who}: {m.text}")
            history_text = "Recent exchange:\n" + "\n".join(lines) + "\n\n"

        composed = f"{prefix}{history_text}User: {req.message}"

        user_message = UserMessage(text=composed)
        reply = await chat.send_message(user_message)

        # Persist turn
        await db.lumina_messages.insert_one({
            "id": str(uuid.uuid4()),
            "session_id": req.session_id,
            "user_message": req.message,
            "ai_reply": reply,
            "user_name": req.user_name,
            "memory": req.memory,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })

        return ChatResponse(reply=reply, session_id=req.session_id)

    except Exception as e:
        logger.error(f"Lumina chat error: {e}")
        raise HTTPException(status_code=500, detail=f"Signal lost: {str(e)}")


@api_router.post("/lumina/memory")
async def write_memory(m: MemoryWrite):
    await db.lumina_memory.update_one(
        {"session_id": m.session_id, "key": m.key},
        {"$set": {"value": m.value, "updated": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    return {"ok": True}


@api_router.get("/lumina/memory/{session_id}")
async def read_memory(session_id: str):
    rows = await db.lumina_memory.find({"session_id": session_id}, {"_id": 0}).to_list(100)
    return {"memory": {r["key"]: r["value"] for r in rows}}


@api_router.get("/lumina/history/{session_id}")
async def get_history(session_id: str, limit: int = 50):
    rows = await db.lumina_messages.find(
        {"session_id": session_id}, {"_id": 0}
    ).sort("timestamp", -1).to_list(limit)
    return {"history": list(reversed(rows))}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
