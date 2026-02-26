from fastapi import FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field
from typing import List, Optional, Literal, Dict
import os
import time
import json
import random
import redis

app = FastAPI(title="Python Data Collector", version="1.0.0")

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
PRICE_HISTORY_TTL_SECONDS = int(os.getenv("PRICE_HISTORY_TTL_SECONDS", "2592000"))
INTERNAL_TOKEN = os.getenv("INTERNAL_TOKEN", "")

r = redis.Redis.from_url(REDIS_URL, decode_responses=True)

Currency = Literal["MAD", "USD", "EUR"]

class PriceItem(BaseModel):
    source: str
    product: str
    price: float
    currency: Currency
    unit: str = "item"

class PriceResponse(BaseModel):
    query: str
    normalized_currency: Currency = "MAD"
    items: List[PriceItem]

def require_internal_auth(x_internal_token: Optional[str]):
    # Minimal "private endpoint" mechanism for dev; in real world, use network policy + mTLS or OAuth2.
    if INTERNAL_TOKEN:
        if not x_internal_token or x_internal_token != INTERNAL_TOKEN:
            raise HTTPException(status_code=401, detail="Unauthorized internal call")

def simulate_sources(product: str) -> List[Dict]:
    # Two sources with intentionally different formats to demonstrate normalization.
    base = random.uniform(100, 1500)
    return [
        {"source": "SourceA", "product": product, "price": round(base * random.uniform(0.95, 1.08), 2), "currency": "MAD", "unit": "item"},
        {"source": "SourceB", "product": product, "price": round((base / 10) * random.uniform(0.9, 1.1), 2), "currency": "USD", "unit": "item"},
    ]

def to_mad(amount: float, currency: str) -> float:
    # Simple fixed rates for demo. Replace with real FX provider if needed.
    rates = {"MAD": 1.0, "USD": 10.0, "EUR": 11.0}
    if currency not in rates:
        currency = "MAD"
    return round(amount * rates[currency], 2)

def normalize(raw_items: List[Dict], target_currency: str = "MAD") -> List[PriceItem]:
    items: List[PriceItem] = []
    for it in raw_items:
        price_mad = to_mad(float(it["price"]), str(it["currency"]))
        items.append(PriceItem(
            source=it["source"],
            product=it["product"],
            price=price_mad,
            currency=target_currency,
            unit=it.get("unit", "item"),
        ))
    return items

def history_key(product: str) -> str:
    return f"history:{product.lower().strip()}"

@app.get("/internal/prices", response_model=PriceResponse)
def get_prices(
    q: str = Query(..., min_length=2, description="Product search query"),
    x_internal_token: Optional[str] = Header(default=None)
):
    require_internal_auth(x_internal_token)

    raw = simulate_sources(q)
    items = normalize(raw, target_currency="MAD")

    # store point-in-time prices into Redis list as history
    ts = int(time.time())
    entry = {"ts": ts, "items": [i.model_dump() for i in items]}
    r.lpush(history_key(q), json.dumps(entry))
    r.ltrim(history_key(q), 0, 199)  # keep last 200 points
    r.expire(history_key(q), PRICE_HISTORY_TTL_SECONDS)

    return PriceResponse(query=q, items=items)

@app.get("/internal/history")
def get_history(
    product: str = Query(..., min_length=2),
    limit: int = Query(30, ge=1, le=200),
    x_internal_token: Optional[str] = Header(default=None)
):
    require_internal_auth(x_internal_token)

    key = history_key(product)
    rows = r.lrange(key, 0, limit - 1)
    parsed = []
    for row in rows:
        try:
            parsed.append(json.loads(row))
        except Exception:
            continue
    return {"product": product, "points": list(reversed(parsed))}  # chronological

@app.get("/health")
def health():
    try:
        r.ping()
        return {"ok": True}
    except Exception as e:
        return {"ok": False, "error": str(e)}
