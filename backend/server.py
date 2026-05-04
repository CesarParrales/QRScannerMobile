from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import re
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone
from urllib.parse import urlparse


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="QRSnap API")
api_router = APIRouter(prefix="/api")


# ============================================================
# Models
# ============================================================
Verdict = Literal["safe", "warning", "danger"]


class CheckUrlRequest(BaseModel):
    url: str


class CheckUrlResponse(BaseModel):
    url: str
    domain: str
    verdict: Verdict
    reasons: List[str] = Field(default_factory=list)


class ReportRequest(BaseModel):
    url: str
    reason: Optional[str] = None


class ReportResponse(BaseModel):
    id: str
    received: bool = True


# ============================================================
# Heuristics for URL safety
# ============================================================

# Curated lists. Real product would query reputation services.
KNOWN_SAFE_DOMAINS = {
    "google.com", "youtube.com", "github.com", "wikipedia.org",
    "apple.com", "microsoft.com", "amazon.com", "openai.com",
    "anthropic.com", "stackoverflow.com", "linkedin.com", "instagram.com",
    "facebook.com", "twitter.com", "x.com", "tiktok.com", "whatsapp.com",
    "telegram.org", "spotify.com", "netflix.com", "mercadopago.com",
    "paypal.com", "stripe.com", "expo.dev", "react.dev", "expo.io",
}

KNOWN_BAD_DOMAINS = {
    "example-phish.com", "malicious-site.test", "free-bitcoin-claim.xyz",
    "win-iphone-now.top", "verify-account-now.click",
}

SUSPICIOUS_TLDS = {
    "zip", "review", "country", "stream", "kim", "cricket",
    "science", "work", "party", "gq", "cf", "tk", "ml",
}

URL_SHORTENERS = {
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd",
    "buff.ly", "cutt.ly", "rebrand.ly", "shorturl.at", "rb.gy",
}

PHISHING_KEYWORDS = [
    "verify", "secure", "account", "update", "wallet", "claim",
    "bonus", "free", "login", "support", "billing", "confirm",
    "verifica", "verificar", "premio", "ganador", "actualiza",
]


def normalize_url(raw_url: str) -> Optional[str]:
    raw_url = (raw_url or "").strip()
    if not raw_url:
        return None
    if not re.match(r"^https?://", raw_url, re.IGNORECASE):
        raw_url = "http://" + raw_url
    return raw_url


def get_root_domain(host: str) -> str:
    parts = host.lower().split(".")
    if len(parts) <= 2:
        return host.lower()
    return ".".join(parts[-2:])


def analyze_url(url: str) -> CheckUrlResponse:
    norm = normalize_url(url)
    parsed = urlparse(norm or "")
    host = (parsed.hostname or "").lower()
    if not host:
        return CheckUrlResponse(
            url=url,
            domain="",
            verdict="warning",
            reasons=["No fue posible interpretar la URL."],
        )

    root = get_root_domain(host)
    tld = host.rsplit(".", 1)[-1] if "." in host else ""
    reasons: List[str] = []
    score = 0  # higher = more risky

    # Known good
    if root in KNOWN_SAFE_DOMAINS:
        return CheckUrlResponse(
            url=url, domain=host, verdict="safe",
            reasons=["Dominio conocido y verificado."],
        )

    # Known bad
    if root in KNOWN_BAD_DOMAINS:
        return CheckUrlResponse(
            url=url, domain=host, verdict="danger",
            reasons=["Dominio en lista negra de fraudes."],
        )

    # Suspicious TLD
    if tld in SUSPICIOUS_TLDS:
        score += 2
        reasons.append(f"Dominio con extensión poco común (.{tld}).")

    # URL shortener
    if root in URL_SHORTENERS:
        score += 1
        reasons.append("Acortador de URL: el destino real no es visible.")

    # IP address as host
    if re.match(r"^\d{1,3}(\.\d{1,3}){3}$", host):
        score += 3
        reasons.append("La URL utiliza una dirección IP, no un nombre de dominio.")

    # @ in URL (deceptive)
    if "@" in (parsed.netloc or ""):
        score += 3
        reasons.append("La URL contiene un símbolo @, técnica común de engaño.")

    # Excessive subdomains
    sub_count = host.count(".")
    if sub_count > 3:
        score += 1
        reasons.append("Demasiados subdominios.")

    # Phishing keywords
    full = (norm or "").lower()
    matched_keywords = [k for k in PHISHING_KEYWORDS if k in full]
    if matched_keywords:
        score += 1
        reasons.append(
            f"Palabras sensibles detectadas: {', '.join(matched_keywords[:3])}."
        )

    # Non-HTTPS
    if (parsed.scheme or "").lower() != "https":
        score += 1
        reasons.append("La conexión no usa HTTPS.")

    # Punycode / IDN
    if "xn--" in host:
        score += 2
        reasons.append("Dominio internacionalizado (posible homógrafo).")

    if score >= 4:
        verdict: Verdict = "danger"
    elif score >= 2:
        verdict = "warning"
    else:
        verdict = "safe"
        if not reasons:
            reasons.append("No se detectaron señales de riesgo evidentes.")

    return CheckUrlResponse(url=url, domain=host, verdict=verdict, reasons=reasons[:4])


# ============================================================
# Routes
# ============================================================

@api_router.get("/")
async def root():
    return {"app": "QRSnap", "status": "ok"}


@api_router.get("/health")
async def health():
    return {"status": "ok", "ts": datetime.now(timezone.utc).isoformat()}


@api_router.post("/security/check-url", response_model=CheckUrlResponse)
async def check_url(payload: CheckUrlRequest):
    return analyze_url(payload.url)


@api_router.post("/security/report", response_model=ReportResponse)
async def report_url(payload: ReportRequest):
    doc = {
        "id": str(uuid.uuid4()),
        "url": payload.url,
        "reason": payload.reason,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.url_reports.insert_one(doc)
    return ReportResponse(id=doc["id"], received=True)


@api_router.get("/stats", response_model=dict)
async def stats():
    reports = await db.url_reports.count_documents({})
    return {"reports": reports}


# Mount router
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
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
