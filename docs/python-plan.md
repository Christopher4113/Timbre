# Python services plan

Status: design, nothing built. Written 2026-12-12.

Three pieces, in this order:

1. **Style-match scorer**: a FastAPI service that scores how much a text sounds like a given person.
2. **Draft model bake-off**: compare Haiku with cheaper open models, judged by the scorer and by blind picks.
3. **Open-source interview voice**: replace the ElevenLabs agent with Pipecat (open source) plus swappable speech models.

Each step has a gate. We only switch something when the data says it's at least as good.

## The big picture

```mermaid
flowchart LR
  subgraph Next["Next.js on Vercel (unchanged front door)"]
    PG[Playground / builds]
    LLM[lib/llm.ts<br/>anthropic, openai, + openai-compatible]
    IV[Interview page]
  end
  subgraph Py["Python (services/)"]
    ML[ml: FastAPI<br/>POST /score]
    VB[voice: Pipecat bot<br/>one process per call]
  end
  PG -- signed request --> ML
  LLM --> H[Haiku]
  LLM --> O[Open models<br/>Together / Groq / Fireworks]
  IV <-- WebRTC audio --> VB
  VB -- signed transcript --> WH["/api/webhooks/voice"]
  VB --> STT[Speech to text] & TTS[Text to speech] & AL[LLM]
```

**Rules for the Python side:**
- **No login code.** Browsers and AI apps never call it directly, except the audio connection the bot opens, which uses a short-lived token from Next.js.
- **No database access.** Next.js sends it what it needs and stores what comes back. Data access stays in `lib/db/queries.ts`, user-scoped as today.
- **Every request is signed:** HMAC over `timestamp.body` with a shared secret, the same scheme as `verifyWebhookSignature` in `lib/elevenlabs.ts`.

---

## 1. Style-match scorer

### What it answers

"Given what this person has written, how much does this new text sound like them?" It returns a 0 to 1 score with a breakdown, so we can see why.

```mermaid
flowchart LR
  R[Their writing<br/>samples + interview answers] --> F1[Style features]
  C[Candidate draft] --> F2[Style features]
  R --> E1[Style embedding]
  C --> E2[Style embedding]
  F1 & F2 --> D[Feature distance]
  E1 & E2 --> S[Embedding similarity]
  C --> T[AI-tells check]
  D & S & T --> M[Calibrated model] --> OUT["score 0-1 + breakdown"]
```

### The three signals

| Signal | What it measures | How |
|---|---|---|
| **Style features** (~30) | Sentence length and spread, word length, contractions, `! ? … ; :` and dash rates, emoji, lowercase starts, paragraph length, openers and sign-offs, function-word frequencies (Burrows' Delta, the classic authorship method) | Plain Python + `spacy` |
| **Style embedding** | Overall "feel" of the writing | A model trained for **style, not topic**, e.g. Wegmann's Style-Embedding or StyleDistance from Hugging Face. Normal sentence embeddings group texts by subject, which is the wrong thing here. Evaluate 2 or 3 candidates and keep the best. |
| **AI tells** | Things people don't write but models do | Phrase and pattern list ("I hope this finds you well", "delve", em-dash runs, three-item lists), plus the voice's own `avoid` rules |

### Calibrating it with data we already have

We have several users' samples, so we can check the scorer against ground truth: a held-out text by the same person should score higher than texts by other people. This is standard authorship verification.

- **Training pairs:** (person's samples, another of their texts) = same; (person's samples, someone else's text) = different. Tester data is small, so add a public corpus (blog or Reddit authorship sets) for bulk.
- **Combine** the three signals with logistic regression. It's small, easy to explain, and the breakdown shows each signal's weight.
- **Report:** ROC-AUC on held-out authors. If it can't tell people apart, it can't judge drafts either.
- **Second check:** does the scorer agree with the blind playground picks in the `comparisons` table? Report the agreement rate.
- **Known limit:** very short texts (a one-line Slack reply) give noisy scores. The response includes a `confidence` that drops below ~40 words.

### API

```
POST /score
{ "references": ["...their texts..."], "candidates": ["draft A", "draft B"] }
→ { "scores": [{ "score": 0.82, "confidence": 0.9,
                  "signals": { "features": 0.78, "embedding": 0.85, "tells": 0.0 },
                  "top_differences": ["sentences 2x longer than usual", "no contractions"] }] }
```

Stateless and CPU only. The embedding model loads once per container.

### What it unlocks in the app
- Score both playground drafts, stored on `comparisons` (new `baseline_score`, `profile_score` columns).
- Best-of-n: generate 3 drafts, keep the highest score. Optional, later.
- A regression check whenever prompts or models change.
- Later, a "sounds 87% like you" line in the UI.

---

## 2. Draft model bake-off

### Plumbing (TypeScript, about 10 lines)

`lib/llm.ts` already picks models by `provider:model` id. Add an OpenAI-compatible provider so open models work the same way:

```
GENERATE_MODEL=together:Qwen/<model>      # or groq:..., fireworks:...
```

This uses `createOpenAI({ baseURL, apiKey })` from the `@ai-sdk/openai` package already installed. No Python is needed for this part.

### Candidates

Pick 2 or 3 at bake-off time from current leaderboards, since the field moves monthly. Roughly:
- a mid-size Qwen,
- a Llama or Gemma,
- `gpt-oss`.

Prefer providers with a zero-data-retention option, because drafts include people's voice profiles and their tasks.

### Two rounds

```mermaid
flowchart TB
  subgraph Offline["Round 1: offline (cheap, fast)"]
    T[~40 fixed tasks across contexts<br/>email, chat, post, longform, technical] --> G[Generate with each model<br/>same profile, same prompt]
    P[Profiles: founder fixture + consenting testers] --> G
    G --> SC["/score"] --> TB[Table per model:<br/>style score, AI-tell rate, length fit,<br/>latency, $ per 1k drafts]
  end
  subgraph Online["Round 2: online (real users)"]
    PL[Playground: profile side uses<br/>Haiku or candidate, 50/50] --> CMP[comparisons.model<br/>already logged]
    CMP --> WR[Win rate vs baseline,<br/>send-as-is rate, edit distance,<br/>per model]
  end
  Offline -- "only finalists" --> Online
```

- **Round 1** is `scripts/bakeoff.ts`, next to `scripts/eval-offline.ts`. It writes a results table to `fixtures/out/`.
- **Round 2** needs no new table. `comparisons` already stores `model`, `picked`, `send_as_is` and `edit_distance`, so per-model win rate is a SQL group-by.

### Picking the one model we use

The outcome is **one model for all drafts**, not a mix. If Haiku wins, nothing changes.

1. **Quality floor:** a model qualifies only if its style score and its playground win rate and send-as-is rate are within noise of the best model's. Latency must be acceptable, and the provider's data terms must match the consent text.
2. **Then price:** the cheapest qualifier becomes `GENERATE_MODEL`. A cheaper model that's clearly worse never qualifies.
3. **The 50/50 split ends** when round 2 does; afterwards everyone gets the winner.

### Round 1 result (2026-12-13): keep Haiku

`pnpm bakeoff`, 3 made-up personas × 12 tasks, every draft scored against the persona's own writing:

| model | style score | vs Haiku (95% CI) | AI tells | avg words | median latency | $ per 1k drafts |
|---|---|---|---|---|---|---|
| Claude Haiku 5.5 | 0.488 | baseline | 6% | 59 | 1.1 s | $0.13 |
| Gemma 4 26B-A4B | 0.447 | −0.041 ± 0.045 | 3% | 30 | 23.7 s* | n/a |
| Gemma 4 31B | 0.450 | −0.038 ± 0.041 | 0% | 29 | 37.7 s* | n/a |

\* Google AI Studio free tier; a paid host would be faster.

- Gemma scores slightly lower, at the edge of noise. It does better on the formal persona and worse on the casual texter.
- Haiku 5.5 costs about **$0.13 per 1,000 drafts**, so even a free open model would save almost nothing.
- No open model clears "clearly cheaper and as good", so round 2 isn't needed. Re-run when a candidate is likely to beat Haiku on quality.

This covers drafts only. Profile building stays on Opus. Keep `scripts/bakeoff.ts` and re-run it when a new candidate model appears; switching is one env var.

---

## 3. Open-source interview voice

### What "open-source ElevenLabs" means

There isn't one drop-in product. ElevenLabs Agents bundles five parts, and the open version is a framework that wires the same parts, each swappable:

| Part | ElevenLabs today | Open replacement |
|---|---|---|
| Orchestration | ElevenLabs Agents | **Pipecat** (Python, BSD license), with **Pipecat Flows** for the fixed question list |
| Audio transport | ElevenLabs WebSocket | WebRTC: Pipecat's SmallWebRTC (peer to peer, free) or Daily (managed) |
| Speech to text | built in | Tier 1: Deepgram / AssemblyAI API. Tier 2: open `faster-whisper` (large-v3-turbo) or NVIDIA Parakeet on a GPU |
| Turn-taking | "Patient", 15 s silence | Silero VAD + Pipecat Smart Turn (open model), tuned for slow, thoughtful answers |
| Interviewer LLM | dashboard-configured | Haiku via API, or a bake-off winner |
| Text to speech | ElevenLabs voices | Tier 1: Cartesia / Deepgram API. Tier 2: open Kokoro or Chatterbox |

**Why Pipecat over LiveKit Agents:**
- It's Python, so it lives next to the FastAPI service.
- Flows models "ask these questions in order" directly.
- LiveKit's best turn-detection model is licensed only for use with LiveKit's own framework, and self-hosting LiveKit means running its media server too.

### How each current feature maps

| Today (ElevenLabs) | With Pipecat |
|---|---|
| `GET /api/elevenlabs/session` → signed URL | `POST /api/voice/session` → starts a bot, returns a short-lived connect token |
| Dynamic variables `questions`, `opening` | Passed to the bot on start (same `sessionVariables()` output) |
| Client tool `mark_scenario` (browser records which question) | **Server-side:** each Flows node is one question, so the bot knows exactly which question is being answered. More reliable than the browser guessing. |
| Post-call webhook with transcript | Bot POSTs transcript + segments to `/api/webhooks/voice`, HMAC-signed. Same `completeInterview()` path. |
| Delete ElevenLabs' copy (`deleteConversations`) | Nothing to delete: the bot keeps nothing after the call |
| `@elevenlabs/react` in `interview-session.tsx` | `@pipecat-ai/client-react`, behind `VOICE_PROVIDER=elevenlabs\|pipecat` so both run side by side |

```mermaid
sequenceDiagram
  actor U as User (browser)
  participant N as Next.js
  participant B as Pipecat bot
  participant M as STT / LLM / TTS

  U->>N: Start interview
  N->>B: start(questions, opening, voice id) [signed]
  B-->>N: connect token
  N-->>U: token
  U->>B: WebRTC audio
  loop each question (Flows node)
    B->>M: speak question (TTS)
    U->>B: answers
    B->>M: transcribe (STT), detect end of turn
    B->>B: record segment {question, start, answered}
  end
  B->>N: POST /api/webhooks/voice {transcript, segments, speech stats} [signed]
  N->>N: completeInterview() → same build pipeline
```

### What you gain beyond cost
- **Speech stats without storing audio:** STT word timestamps give speaking pace, pause lengths and filler-word rate per answer. These are computed live, and only numbers go to Next.js. They're new inputs for the speech extractor that ElevenLabs never exposed.
- No vendor lock-in; every part can be swapped.
- The interview logic becomes code in the repo, not dashboard settings that have to be kept in sync with `interview-agent.md`.

### Costs and risks
- **Turn-taking quality** is the hard part. Interrupting someone mid-thought ruins an interview. Budget real tuning time, and test with people who pause a lot.
- **Running it:** each call is a live process. Tier 1 runs on CPU (Modal, Fly or Pipecat Cloud). Tier 2 needs a GPU for STT and TTS.
- **The savings are small at current volume:** about 10 minutes once per voice. Do this for control and the speech stats first, and for cost only at scale.
- **Consent and Settings copy name ElevenLabs**, so update them when switching.

### Gate to switch
- Testers finish interviews at the same rate.
- Answer-to-next-question delay feels natural (roughly under a second after the user stops).
- No more "it cut me off" complaints than ElevenLabs.
- Transcripts at least as accurate (spot-check word error rate on a few calls).

---

## Repo layout

```
services/
  ml/                      FastAPI style scorer
    pyproject.toml         uv-managed; fastapi + uvicorn only (embedding signal not added yet)
    app/main.py            POST /score, GET /health, HMAC check
    app/style.py           habits, function words, tells, calibrated combination (stdlib only)
    calibrate.py           fits weights on an authorship corpus, prints held-out AUC
    tests/                 pytest: features, signing, a known-author check
  voice/                   Pipecat interview bot
    bot.py                 Flows: one node per question, signed webhook at the end
    pyproject.toml
client/
  lib/ml.ts                signed fetch to services/ml
  lib/llm.ts               + openai-compatible providers
  scripts/bakeoff.ts       round 1 of the bake-off
  app/api/voice/session/   start a bot (behind VOICE_PROVIDER)
  app/api/webhooks/voice/  transcript from the bot
```

**Hosting:** Modal for both services. It's Python-native, serves FastAPI with `@modal.asgi_app`, scales to zero, and has GPUs when Tier 2 voice needs them. Fly.io is the alternative if we'd rather run plain containers.

## Order and gates

```mermaid
flowchart LR
  S1["1. Scorer<br/>build, calibrate (AUC),<br/>score playground drafts"] --> S2["2. Bake-off<br/>offline table → online A/B"]
  S2 --> G2{Open model ≥ Haiku<br/>and cheaper?}
  G2 -- yes --> SW[Switch GENERATE_MODEL]
  G2 -- no --> KH[Keep Haiku]
  S1 --> S3["3. Pipecat interview<br/>Tier 1 behind VOICE_PROVIDER flag"]
  S3 --> G3{Completion, turn-taking,<br/>accuracy hold up?}
  G3 -- yes --> T2[Default to Pipecat,<br/>then try Tier 2 open models]
  G3 -- no --> KE[Keep ElevenLabs]
```

Steps 2 and 3 are independent after step 1, and can run in parallel.

## Privacy checklist
- Scoring and the bake-off only use data for its existing purpose (the user's own drafts), so no consent change.
- New model providers get voice profiles and tasks: zero-retention terms required, and name them in the consent text.
- Training anything on user data (a future fine-tune) needs its own opt-in. This plan doesn't train on user data. Calibration uses public corpora plus consenting testers only.
- Voice: the bot stores no audio; STT and TTS vendors in Tier 1 see audio in transit, as ElevenLabs does today.
