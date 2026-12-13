"""How much a text sounds like a given person, from their own writing.

Three signals, combined by a small logistic model (weights in weights.json, fit by calibrate.py):
- distance: how far (root mean square) the candidate's writing habits (sentence length, punctuation,
  contractions...) sit from this person's usual range, in standard deviations.
- function_words: cosine similarity of small-word usage ("so", "just", "the"...), the
  classic authorship signal (Burrows). Topic-free by construction.
- tells: AI-writing habits in the candidate that never appear in the person's own writing.

Pure standard library on purpose: it runs on a small CPU container and has nothing to download.
"""

import json
import math
import re
from dataclasses import dataclass
from pathlib import Path
from statistics import fmean, pstdev

WORD = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)?|\d+")
SENTENCE_END = re.compile(r"(?<=[.!?…])\s+|\n+")
EMOJI = re.compile("[\U0001F300-\U0001FAFF☀-➿]")
CONTRACTION = re.compile(r"\b[A-Za-z]+'(?:s|t|re|ve|ll|d|m)\b", re.I)

FUNCTION_WORDS = (
    "the a an and but so or if then because just really like actually honestly maybe also "
    "i me my you your we it that this to of in for with on at as be is was are not no yeah"
).split()

# Habits measured per text. Rates are per sentence unless noted.
# floor: the smallest spread we trust; a person's 3 samples rarely show their real range.
# phrase: how a difference is shown to people (more, less).
FEATURES: dict[str, dict] = {
    "sentence_length": {"floor": 4.0, "phrase": ("longer sentences", "shorter sentences")},
    "sentence_spread": {"floor": 3.0, "phrase": ("more uneven sentence lengths", "more even sentence lengths")},
    "word_length": {"floor": 0.3, "phrase": ("longer words", "shorter words")},
    "contractions": {"floor": 0.015, "phrase": ("more contractions", "fewer contractions")},  # per word
    "exclamations": {"floor": 0.15, "phrase": ("more exclamation marks", "fewer exclamation marks")},
    "questions": {"floor": 0.15, "phrase": ("more questions", "fewer questions")},
    "ellipses": {"floor": 0.1, "phrase": ("more ellipses", "fewer ellipses")},
    "dashes": {"floor": 0.1, "phrase": ("more dashes", "fewer dashes")},
    "semicolons": {"floor": 0.05, "phrase": ("more semicolons", "fewer semicolons")},
    "commas": {"floor": 0.5, "phrase": ("more commas", "fewer commas")},
    "emoji": {"floor": 0.1, "phrase": ("more emoji", "fewer emoji")},
    "lowercase_starts": {"floor": 0.15, "phrase": ("more lowercase sentence starts", "fewer lowercase sentence starts")},
    "sentences_per_paragraph": {"floor": 1.0, "phrase": ("longer paragraphs", "shorter paragraphs")},
}

# Phrasing models reach for and people rarely write. A tell only counts when the person's
# own writing never uses it: someone who loves em dashes isn't penalized for one.
TELLS: dict[str, re.Pattern] = {
    "em dash": re.compile("—"),
    "'I hope this finds you well'": re.compile(r"\bhope (this|that) (email |message |note )?finds you well", re.I),
    "'delve'": re.compile(r"\bdelv(e|es|ing)\b", re.I),
    "'I wanted to reach out'": re.compile(r"\bwanted to reach out\b", re.I),
    "'circle back'": re.compile(r"\bcircle back\b", re.I),
    "'furthermore'/'moreover'": re.compile(r"\b(furthermore|moreover|additionally),", re.I),
    "'I'd be happy to'": re.compile(r"\b(I'd|I would) be (happy|glad) to\b", re.I),
    "'Please don't hesitate'": re.compile(r"\bdon't hesitate to\b", re.I),
    "'at your earliest convenience'": re.compile(r"\bat your earliest convenience\b", re.I),
    "'in today's fast-paced'": re.compile(r"\bin today's (fast-paced|digital)\b", re.I),
    "'not just X, but Y'": re.compile(r"\bnot (just|only) [^.!?]{1,40}, but\b", re.I),
    "'seamless'/'robust'/'leverage'": re.compile(r"\b(seamless(ly)?|robust|leverag(e|ing))\b", re.I),
}

MAX_Z = 4.0  # one wild habit shouldn't decide the whole score
DEFAULT_WEIGHTS = {"bias": 1.0, "distance": -1.4, "function_words": 2.5, "tells": -0.9}
WEIGHTS_FILE = Path(__file__).with_name("weights.json")


def words(text: str) -> list[str]:
    return WORD.findall(text)


def sentences(text: str) -> list[str]:
    return [s for s in SENTENCE_END.split(text.strip()) if WORD.search(s)]


def habits(text: str) -> dict[str, float]:
    """The writing habits of one text."""
    sents = sentences(text)
    ws = words(text)
    n_s, n_w = max(len(sents), 1), max(len(ws), 1)
    lengths = [len(words(s)) for s in sents] or [0]
    paragraphs = [p for p in re.split(r"\n\s*\n", text) if p.strip()]
    return {
        "sentence_length": fmean(lengths),
        "sentence_spread": pstdev(lengths),
        "word_length": fmean(len(w) for w in ws) if ws else 0.0,
        "contractions": len(CONTRACTION.findall(text)) / n_w,
        "exclamations": text.count("!") / n_s,
        "questions": text.count("?") / n_s,
        "ellipses": (text.count("...") + text.count("…")) / n_s,
        "dashes": (text.count("—") + text.count(" - ") + text.count("--")) / n_s,
        "semicolons": text.count(";") / n_s,
        "commas": text.count(",") / n_s,
        "emoji": len(EMOJI.findall(text)) / n_s,
        "lowercase_starts": sum(1 for s in sents if s.lstrip()[:1].islower()) / n_s,
        "sentences_per_paragraph": n_s / max(len(paragraphs), 1),
    }


def function_word_profile(texts: list[str]) -> list[float]:
    counts = dict.fromkeys(FUNCTION_WORDS, 0)
    total = 0
    for t in texts:
        for w in words(t):
            total += 1
            lw = w.lower()
            if lw in counts:
                counts[lw] += 1
    return [counts[w] / max(total, 1) for w in FUNCTION_WORDS]


def cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na, nb = math.sqrt(sum(x * x for x in a)), math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def quoted_phrases(rules: list[str]) -> list[str]:
    """Phrases inside quotes in the voice's 'avoid' rules, e.g. Never open with 'I hope this email finds you well'."""
    out = []
    for r in rules:
        out += [m.strip() for m in re.findall(r"[\"“‘']([^\"”’']{4,80})[\"”’']", r)]
    return out


@dataclass(frozen=True)
class Reference:
    """What the person's own writing looks like."""

    mean: dict[str, float]
    spread: dict[str, float]
    function_words: list[float]
    joined: str
    word_count: int

    @classmethod
    def of(cls, texts: list[str]) -> "Reference":
        per_text = [habits(t) for t in texts]
        mean = {f: fmean(h[f] for h in per_text) for f in FEATURES}
        spread = {f: max(pstdev([h[f] for h in per_text]) if len(per_text) > 1 else 0.0, FEATURES[f]["floor"]) for f in FEATURES}
        joined = "\n".join(texts)
        return cls(mean, spread, function_word_profile(texts), joined, len(words(joined)))


def signals(ref: Reference, candidate: str, avoid: list[str] | None = None) -> tuple[dict[str, float], dict[str, float], list[str]]:
    """(signal values, per-habit z-scores, tells found) for one candidate."""
    h = habits(candidate)
    z = {f: max(-MAX_Z, min(MAX_Z, (h[f] - ref.mean[f]) / ref.spread[f])) for f in FEATURES}
    # Root mean square, not mean: habits both people never use (semicolons, emoji) are zeros that
    # would otherwise dilute the few big differences that actually tell writers apart.
    distance = math.sqrt(fmean(v * v for v in z.values()))
    fw = cosine(ref.function_words, function_word_profile([candidate]))
    found = [name for name, pat in TELLS.items() if pat.search(candidate) and not pat.search(ref.joined)]
    lowered = candidate.lower()
    found += [f"'{p}'" for p in quoted_phrases(avoid or []) if p.lower() in lowered]
    return {"distance": distance, "function_words": fw, "tells": float(len(found))}, z, found


def load_weights() -> dict[str, float]:
    if WEIGHTS_FILE.exists():
        return {**DEFAULT_WEIGHTS, **json.loads(WEIGHTS_FILE.read_text())["weights"]}
    return dict(DEFAULT_WEIGHTS)


def combine(sig: dict[str, float], weights: dict[str, float]) -> float:
    x = weights["bias"] + sum(weights[k] * sig[k] for k in ("distance", "function_words", "tells"))
    return 1 / (1 + math.exp(-x))


def explain(z: dict[str, float], ref: Reference, tells: list[str], limit: int = 3) -> list[str]:
    """The biggest differences from the person's usual writing, in plain words."""
    out = [f"uses {t}, which you don't" for t in tells]
    for f, v in sorted(z.items(), key=lambda kv: -abs(kv[1])):
        if abs(v) < 1.5:
            break
        more, less = FEATURES[f]["phrase"]
        out.append(f"{more if v > 0 else less} than you usually write")
    return out[:limit]


def score(references: list[str], candidates: list[str], avoid: list[str] | None = None, weights: dict[str, float] | None = None) -> list[dict]:
    ref = Reference.of(references)
    w = weights or load_weights()
    results = []
    for c in candidates:
        sig, z, found = signals(ref, c, avoid)
        # Short texts and thin references give noisy scores; say so instead of hiding it.
        confidence = min(1.0, len(words(c)) / 40) * min(1.0, ref.word_count / 250)
        results.append({
            "score": round(combine(sig, w), 3),
            "confidence": round(confidence, 2),
            "signals": {k: round(v, 3) for k, v in sig.items()},
            "tells": found,
            "top_differences": explain(z, ref, found),
        })
    return results
