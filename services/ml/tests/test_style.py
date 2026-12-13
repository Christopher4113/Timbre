import hashlib
import hmac
import json
import time

from fastapi.testclient import TestClient

from app.main import app, verify
from app.style import DEFAULT_WEIGHTS, quoted_phrases, score

# Two people who write nothing alike.
CASUAL = [
    "ok so the hike was brutal lol but honestly so worth it 🙃 we're def going back",
    "can't do thursday sorry!! maybe sat? lmk",
    "haha yeah i saw that. so dumb. anyway u still coming tonight?",
    "omg the new place downtown is sooo good, we should go this week",
    "lol no worries, it's fine. just text me when ur free",
]
FORMAL = [
    "Thank you for your message. I have reviewed the proposal in detail, and I believe the timeline requires further discussion before we proceed.",
    "Please find attached the quarterly report. The figures for the third quarter indicate a moderate increase in operating costs, which we should address at the next meeting.",
    "I would like to schedule a meeting to review the contract terms. Kindly let me know which of the proposed dates is most convenient for your team.",
    "Following our conversation yesterday, I have prepared a summary of the outstanding issues. The most pressing concern is the delay in supplier payments.",
    "The committee has approved the revised budget. Implementation will commence at the start of the next fiscal year, subject to final confirmation.",
]


def test_same_writer_scores_higher_than_a_different_one():
    # Draft-length texts (~40 words): word-frequency signals are noise on a one-liner.
    casual_new = "lol yeah i'm down!! saturday works way better for me tbh. what time u thinking? we could grab food first, there's that taco place by ur apartment that's sooo good. lmk and i'll tell the others 🙃"
    formal_new = "Thank you for the update on the project. I have reviewed the revised schedule, and I believe the proposed dates are reasonable. I would be grateful if you could confirm the final timeline, as the committee will need it before the next meeting."
    for refs, own, other in ((CASUAL, casual_new, formal_new), (FORMAL, formal_new, casual_new)):
        mine, theirs = score(refs, [own, other], weights=DEFAULT_WEIGHTS)
        # Ordering only: the size of the gap is set by calibrate.py on real authors, not by toy texts.
        assert mine["score"] > theirs["score"] + 0.1, (mine, theirs)


def test_tells_count_only_when_the_person_never_writes_that_way():
    draft = "I hope this email finds you well — I wanted to reach out about Friday."
    (r,) = score(CASUAL, [draft], weights=DEFAULT_WEIGHTS)
    assert "em dash" in r["tells"] and "'I wanted to reach out'" in r["tells"]
    (r,) = score(CASUAL + ["the plan — if it works — is saturday"], [draft], weights=DEFAULT_WEIGHTS)
    assert "em dash" not in r["tells"]


def test_avoid_rules_become_tells_and_explanations_are_plain():
    rules = ["Never open with 'I hope this email finds you well'.", "Avoid exclamation marks."]
    assert quoted_phrases(rules) == ["I hope this email finds you well"]
    (r,) = score(FORMAL, ["hey!! i hope this email finds you well lol"], avoid=rules, weights=DEFAULT_WEIGHTS)
    assert "'I hope this email finds you well'" in r["tells"]
    assert r["top_differences"] and all(" than you usually write" in d or d.startswith("uses ") for d in r["top_differences"])


def test_confidence_drops_for_short_texts():
    short, long_ = score(FORMAL, ["Thanks.", " ".join(FORMAL[:2])], weights=DEFAULT_WEIGHTS)
    assert short["confidence"] < 0.2 < long_["confidence"]


def sign(body: bytes, secret: str, t: int | None = None) -> str:
    t = t or int(time.time())
    return f"t={t},v0=" + hmac.new(secret.encode(), f"{t}.".encode() + body, hashlib.sha256).hexdigest()


def test_signature(monkeypatch):
    monkeypatch.setenv("ML_SECRET", "s3cret")
    body = b'{"x":1}'
    assert verify(body, sign(body, "s3cret"))
    assert not verify(body, sign(body, "wrong"))
    assert not verify(body + b" ", sign(body, "s3cret"))
    assert not verify(body, sign(body, "s3cret", t=int(time.time()) - 3600))  # replay
    assert not verify(body, None)
    monkeypatch.setenv("ML_SECRET", "")
    assert not verify(body, sign(body, ""))  # no secret configured: refuse everything


def test_score_route(monkeypatch):
    monkeypatch.setenv("ML_SECRET", "s3cret")
    client = TestClient(app)
    body = json.dumps({"references": CASUAL, "candidates": ["lol ok see u sat"]}).encode()
    assert client.post("/score", content=body).status_code == 401
    res = client.post("/score", content=body, headers={"x-timbre-signature": sign(body, "s3cret")})
    assert res.status_code == 200
    assert 0 <= res.json()["scores"][0]["score"] <= 1
    bad = json.dumps({"references": [], "candidates": ["x"]}).encode()
    assert client.post("/score", content=bad, headers={"x-timbre-signature": sign(bad, "s3cret")}).status_code == 422
