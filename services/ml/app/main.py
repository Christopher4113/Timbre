"""Timbre ML service. Called only by the Next.js app, with HMAC-signed requests.

No database, no user accounts: the caller sends the texts, we send back scores.
"""

import hashlib
import hmac
import os
import time
from typing import Annotated

from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field, ValidationError

from app.style import score

app = FastAPI(title="Timbre ML", docs_url=None, redoc_url=None, openapi_url=None)

TOLERANCE_SEC = 5 * 60
Text = Annotated[str, Field(min_length=1, max_length=20_000)]


class ScoreIn(BaseModel):
    references: list[Text] = Field(min_length=1, max_length=50)
    candidates: list[Text] = Field(min_length=1, max_length=10)
    avoid: list[Annotated[str, Field(max_length=500)]] = Field(default=[], max_length=60)


def verify(body: bytes, header: str | None, now: float | None = None) -> bool:
    """Header "t=<unix seconds>,v0=<hex HMAC-SHA256 of `t.body`>", the scheme the app already uses for webhooks."""
    secret = os.environ.get("ML_SECRET", "")
    if not secret or not header:
        return False
    parts = dict(p.strip().split("=", 1) for p in header.split(",") if "=" in p)
    try:
        t = int(parts["t"])
    except (KeyError, ValueError):
        return False
    if abs((now or time.time()) - t) > TOLERANCE_SEC:
        return False
    expected = hmac.new(secret.encode(), f"{t}.".encode() + body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, parts.get("v0", ""))


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/score")
async def score_route(request: Request):
    body = await request.body()
    if not verify(body, request.headers.get("x-timbre-signature")):
        raise HTTPException(401, "bad signature")
    try:
        data = ScoreIn.model_validate_json(body)
    except ValidationError as e:
        raise HTTPException(422, e.errors(include_url=False, include_input=False))
    return {"scores": score(data.references, data.candidates, data.avoid)}
