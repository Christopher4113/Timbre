"""Fit the scorer's weights on real writers and report how well it tells them apart.

    uv run python calibrate.py data/corpus.jsonl [--write]

Input: one JSON object per line, {"author": "...", "text": "..."}, several texts per author.
For each author it builds pairs: (their other texts, one of their texts) should score high,
(their other texts, someone else's text) should score low. Authors are split into 5 groups; weights are fit on four groups and judged on the fifth, five times over (cross-validation by author).

Reports ROC-AUC: the chance a real same-writer pair outscores a different-writer pair.
0.5 is a coin flip; the scorer is only worth trusting well above that.
--write saves the fitted weights to app/weights.json, which the service loads at start.
"""

import hashlib
import json
import math
import random
import sys
from collections import defaultdict
from pathlib import Path

from app.style import DEFAULT_WEIGHTS, WEIGHTS_FILE, Reference, combine, signals, words

KEYS = ("distance", "function_words", "tells")
MIN_WORDS = 30  # draft-length texts only
REFS = 6  # about what a user gives us: 3 to 10 samples


def load(path: str) -> dict[str, list[str]]:
    by_author = defaultdict(list)
    for line in Path(path).read_text().splitlines():
        if line.strip():
            row = json.loads(line)
            if len(words(row["text"])) >= MIN_WORDS:
                by_author[str(row["author"])].append(row["text"])
    return {a: t for a, t in by_author.items() if len(t) >= REFS + 1}


def pairs(authors: dict[str, list[str]], rng: random.Random, per_author: int = 4):
    """(signals, label) rows. Each author's references are fixed; candidates are held out."""
    names = list(authors)
    rows = []
    for a in names:
        texts = authors[a][:]
        rng.shuffle(texts)
        ref = Reference.of(texts[:REFS])
        for own in texts[REFS : REFS + per_author]:
            rows.append((signals(ref, own)[0], 1))
            other = rng.choice([n for n in names if n != a])
            rows.append((signals(ref, rng.choice(authors[other]))[0], 0))
    return rows


def auc(rows, weights) -> float:
    scored = [(combine(s, weights), y) for s, y in rows]
    pos = [p for p, y in scored if y]
    neg = [p for p, y in scored if not y]
    wins = sum((p > n) + 0.5 * (p == n) for p in pos for n in neg)
    return wins / max(len(pos) * len(neg), 1)


def fit(rows, steps: int = 3000, lr: float = 0.1) -> dict[str, float]:
    """Plain logistic regression by gradient descent: 4 numbers, no library needed."""
    w = dict(DEFAULT_WEIGHTS)
    n = len(rows)
    for _ in range(steps):
        grad = dict.fromkeys(w, 0.0)
        for s, y in rows:
            err = combine(s, w) - y
            grad["bias"] += err
            for k in KEYS:
                grad[k] += err * s[k]
        for k in w:
            w[k] -= lr * grad[k] / n
    return {k: round(v, 4) for k, v in w.items()}


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    path = sys.argv[1]
    authors = load(path)
    if len(authors) < 10:
        sys.exit(f"Only {len(authors)} authors with {REFS + 1}+ texts of {MIN_WORDS}+ words. Need at least 10.")
    # 5 folds by author (stable hash), so every score is judged on people the fit never saw.
    fold = lambda a: int(hashlib.sha256(a.encode()).hexdigest(), 16) % 5  # noqa: E731
    rng = random.Random(7)
    groups = [{a: t for a, t in authors.items() if fold(a) == f} for f in range(5)]
    rows = [pairs(g, rng) for g in groups]
    held_out, solo = [], {k: [] for k in KEYS}
    for f in range(5):
        train = [r for i, rs in enumerate(rows) if i != f for r in rs]
        held_out.append(auc(rows[f], fit(train)))
        for k in KEYS:  # each signal alone, to see which ones earn their place
            w = {"bias": 0.0, **dict.fromkeys(KEYS, 0.0), k: -1.0 if k in ("distance", "tells") else 1.0}
            solo[k].append(auc(rows[f], w))
    fitted = fit([r for rs in rows for r in rs])  # final weights use everyone
    cv_auc = sum(held_out) / 5
    print(f"{len(authors)} authors, {sum(map(len, rows))} pairs, 5-fold by author")
    print(f"AUC on held-out authors: {cv_auc:.3f} (folds {', '.join(f'{x:.2f}' for x in held_out)})")
    for k in KEYS:
        print(f"  {k} alone: {sum(solo[k]) / 5:.3f}")
    print("fitted weights:", fitted)

    if "--write" in sys.argv:
        WEIGHTS_FILE.write_text(json.dumps({
            "weights": fitted,
            "corpus": Path(path).name,
            "authors": len(authors),
            "heldout_auc": round(cv_auc, 3),
        }, indent=2) + "\n")
        print(f"wrote {WEIGHTS_FILE}")


if __name__ == "__main__":
    main()
