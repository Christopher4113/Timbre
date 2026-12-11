# Timbre roadmap

Status: plan, nothing built yet. Written 2026-12-10.

Today Timbre has **one voice profile per user**, versioned (`profiles` table, unique on `user_id + version`). Samples are already tagged by context (`casual`, `email`, `outreach`, `technical`...). The roadmap grows that into many voices, then carries those voices into other tools.

## The big picture

```mermaid
flowchart TB
  subgraph clients[Where people use Timbre]
    W[Timbre web app]
    X[Browser extension<br/>Gmail, LinkedIn, Slack web]
    H[AI harnesses<br/>Claude Code, Claude.ai, ChatGPT,<br/>Codex, Cursor, Gemini CLI]
  end

  W --> API[Next.js API routes<br/>+ Inngest jobs]
  X --> API
  H -- MCP --> MCP["/api/mcp<br/>(inside Next.js)"]

  API --> DB[(Neon Postgres<br/>voices + versions)]
  MCP --> DB
  API --> LLM[LLM via Vercel AI SDK<br/>Claude, or free/open models]
  API -. only when a Python-only need shows up .-> PY[FastAPI service]
```

Plain English: the web app is the shop where you build your voices. The MCP server is a library card: any AI assistant can borrow your voice and write with it, using **its own** brain and the user's paid plan. The extension brings your voice into the text boxes you already type in. FastAPI is a back room you only build when you need Python-only equipment.

## Order of work

```mermaid
flowchart LR
  P1[1. Multiple voices<br/>+ starter routes] --> P2[2. MCP connector<br/>read, then write]
  P2 --> P3[3. Browser extension]
  P1 -.any time, small.-> M[Swap-in free / open models]
  P2 -.only if needed.-> F[FastAPI service]
```

Why this order: voices are the product, so they come first. MCP comes second because it spreads the product **and** moves token cost onto the user's own plan. The extension comes last because it is the only piece where someone still has to pay for tokens.

---

## Phase 1: Multiple voices

### What to call it

"Voice" already fits the brand (a timbre is the colour of a voice), and the README already says "voice profile". Keep **Voices** in the UI. The linguistics word for "how you talk in a given setting" is **register**, useful in docs and prompts, too academic for buttons. The templates are **starters**.

Overleaf, mapped over:

| Overleaf | Timbre |
|---|---|
| Project | Voice |
| Template gallery | Starter routes |
| Blank project | Blank voice |
| Copy project | Duplicate voice ("fork Workplace into Manager") |
| History | Versions (already built) |

### The starter routes

Speech changes along two axes: **how formal** it is and **who is listening** (one close person, one stranger, or a crowd). The routes cover that map, plus one emotional route that cuts across it.

```mermaid
quadrantChart
  title Starter routes by formality and audience
  x-axis Close, one person --> Crowd, strangers
  y-axis Casual --> Formal
  Family and close: [0.12, 0.15]
  Friends and casual: [0.3, 0.1]
  Workplace: [0.35, 0.55]
  Technical: [0.6, 0.6]
  Client and outreach: [0.55, 0.75]
  Formal and official: [0.45, 0.92]
  Public and creator: [0.88, 0.4]
```

| Route | Covers | Sample interview questions |
|---|---|---|
| **Workplace** | Coworkers, manager, Slack/Teams, standups | How do you ask a teammate for help? Push back on a deadline? Give a status update? |
| **Client & outreach** | Cold emails, sales, recruiters, support replies | How do you open a message to someone who doesn't know you? Follow up after no reply? |
| **Formal & official** | Applications, cover letters, landlords, institutions, academic | How do you write to someone with power over the outcome? |
| **Technical** | Docs, PR descriptions, code review, bug reports | How do you explain a bug to someone non-technical? Leave review feedback? |
| **Public & creator** | LinkedIn, X, blog, newsletter | How do you announce something you made? What do you never post? |
| **Friends & casual** | Group chats, texting, banter | How do you make plans? React to good news? Slang and emoji you use? |
| **Family & close** | Parents, partner, closest friends | How do you check in on someone? Inside jokes, pet names? |
| **Hard conversations** | Apologies, saying no, conflict, condolences | How do you say no without burning a bridge? Apologize for a real mistake? |
| **Blank** | Anything | General questions: how you greet, sign off, what words you overuse |

Each starter is plain data in code, not a database table:

```ts
// lib/voices/starters.ts
{ id: "workplace", name: "Workplace",
  description: "Use when writing to coworkers or a manager on Slack, Teams or email.",
  questions: ["How do you ask a teammate for help?", ...],
  sampleContexts: ["email", "casual"],
  extractorHint: "Focus on directness, hedging, how requests and pushback are phrased." }
```

The `description` matters: it becomes the SKILL.md description, and Claude picks a skill by its description. Export all voices and Claude chooses "Workplace" for a Slack reply and "Family" for a text to your mom without being told.

### Data model change

```mermaid
erDiagram
  users ||--o{ voices : owns
  voices ||--o{ profiles : "versions"
  voices ||--o{ samples : has
  voices ||--o{ interviews : has
  voices {
    uuid id
    uuid user_id
    text name
    text starter "workplace, blank, ..."
  }
```

- New `voices` table.
- Add `voice_id` to `profiles`, `samples`, `interviews`, `profile_jobs`.
- Unique index moves from `(user_id, version)` to `(voice_id, version)`.
- Migration: every existing user gets one voice named "My voice", starter `blank`, and their rows point at it. Nobody loses anything.

### Create-a-voice flow

```mermaid
flowchart LR
  N[New voice] --> S{Pick a starter}
  S -->|route| R[Route questions<br/>+ route sample tags]
  S -->|blank| B[General questions]
  R --> I[Interview + samples]
  B --> I
  I --> J[Build job] --> V[Review rules] --> E[Export / MCP]
```

The ElevenLabs agent gets the route's questions passed in as dynamic variables, so one agent serves every route.

CRUD: create, rename, duplicate, delete (with the existing data-deletion path), switch active voice.

---

## Phase 2: MCP connector

### The key idea

The Timbre MCP server **never calls an LLM**. It only hands out and saves voice rules. The AI assistant on the other end does all the writing with its own model, on the user's Claude / ChatGPT / Codex plan. Timbre pays for a database read.

```mermaid
sequenceDiagram
  actor U as User
  participant C as Claude / ChatGPT / Codex
  participant T as Timbre MCP
  participant D as Postgres

  U->>C: Reply to this Slack message
  C->>T: get_voice("workplace")
  T->>D: latest version
  T-->>C: voice rules (plain text)
  C->>C: writes the reply (user's tokens)
  C-->>U: draft in their voice

  U->>C: I never say "circle back", remember that
  C->>T: update_voice("workplace", add rule)
  T->>D: save as new version (old one kept)
  T-->>C: saved v8
```

### Tools

| Tool | Does |
|---|---|
| `list_voices` | Names + descriptions |
| `get_voice(name)` | The voice as text, same content as SKILL.md |
| `add_rule` / `edit_rule` / `remove_rule` | Change a voice; each call saves a new version |
| `add_sample(voice, text)` | Save something the user wrote, for the next rebuild |

Write tools are safe because versions are never overwritten: a bad edit is one click to roll back in the web app.

### Where it lives

A route in the existing Next.js app (`app/api/mcp/route.ts`) using Vercel's MCP handler. No new server. Auth is OAuth, which the MCP spec requires for remote servers and which ChatGPT and Claude.ai connectors expect; Better Auth can act as the OAuth provider.

### Per harness

| Harness | How users connect |
|---|---|
| Claude.ai / Claude Desktop | Add custom connector with the Timbre URL |
| Claude Code | `claude mcp add`, or a Timbre plugin that bundles the MCP server and the SKILL.md files |
| ChatGPT | Connector / app pointing at the Timbre MCP URL |
| Codex | Entry in `~/.codex/config.toml` |
| Cursor, Windsurf, Gemini CLI, VS Code | Standard MCP config |

Build read-only tools first (`list_voices`, `get_voice`), ship, then add write tools.

---

## Phase 3: Browser extension

A small button in text boxes on Gmail, LinkedIn, Slack web and X: pick a voice, rewrite or draft.

The catch: an extension can't borrow a harness plan, so someone pays for tokens. Options, cheapest for Timbre first:

1. **No LLM**: copy the chosen voice into the clipboard or into ChatGPT/Claude's input. Zero cost, weaker UX.
2. **Bring your own key**: user pastes an API key, the extension calls the model directly.
3. **Timbre pays**: small free quota through Timbre's API, paid plan above it. Uses the existing `ai_usage` and rate-limit tables.

Start with 1 + 3 with a tight free quota.

---

## Free and open-source models

All of these plug into the Vercel AI SDK already in use, usually a one-line provider swap, so none of them need FastAPI.

| Option | What it is |
|---|---|
| **OpenRouter** | One API for hundreds of models; several marked `:free` |
| **Groq** | Very fast inference of open models; free tier with rate limits |
| **Cerebras** | Fast open-model inference; free tier |
| **Google AI Studio** | Gemini models with a free tier |
| **Mistral La Plateforme** | Free experiment tier |
| **GitHub Models** | Free, rate-limited access with a GitHub account |
| **Cloudflare Workers AI** | Daily free allowance of open models |
| **Hugging Face Inference Providers** | Many open models, small monthly free credit |
| **Self-host**: Ollama, vLLM, llama.cpp | Run Llama, Qwen, DeepSeek, Gemma, Mistral, gpt-oss on your own GPU |

Running list kept current by the community: **github.com/cheahjs/free-llm-api-resources**. Limits change often; check before relying on one.

Warning for Timbre specifically: some free tiers may use your prompts to train their models. Timbre sends people's private writing and interview transcripts, and the consent screen promises how that data is handled. Read each provider's data terms before sending user data to it. Good uses for free models: the playground's baseline draft, dev and testing, evals. Keep extraction on a provider whose terms match the consent text.

---

## FastAPI: when, not if

Next.js with the AI SDK already does every LLM call in this plan, MCP included. A second backend means a second deploy, second auth check, second set of logs. Add FastAPI the day a feature needs a **Python-only** library, for example:

- Hosting an open model yourself (vLLM, transformers)
- Analysing the interview audio itself: pace, pauses, filler words (librosa, whisper)
- Stylometry or embeddings for "how close is this draft to my voice" scoring
- Fine-tuning a small per-voice model (LoRA)

When it comes, it sits behind the Next.js app, called by Inngest jobs with a shared secret. The browser and harnesses never talk to it directly, so auth stays in one place.

```mermaid
flowchart LR
  N[Next.js / Inngest] -- HTTPS + shared secret --> F[FastAPI]
  F --> M[Python-only work]
  F -. results .-> N
```

---

## Checklist

**Phase 1: voices**
- [x] `voices` table + `voice_id` on profiles, samples, interviews, profile_jobs; backfill migration (`drizzle/0006_voices.sql`)
- [x] `lib/starters.ts` with 8 routes + blank
- [x] `/voices`: starter gallery, rename, duplicate, delete; header switcher
- [x] Pass route questions to the ElevenLabs agent (dashboard: remove the `mark_scenario` enum)
- [x] Synthesis reads the voice's starter focus
- [x] Export: one SKILL.md per voice, name and description from the voice and its starter

**Phase 2: MCP**
- [x] OAuth via Better Auth (`@better-auth/mcp`, CIMD + DCR fallback), consent screen at `/oauth/consent`
- [x] `/api/mcp`: `list_voices`, `get_voice`, `apply_voice`, prompts `write_as_me` / `rewrite_in_my_voice`, server instructions so apps use voices on their own
- [x] `suggest_change` with approval: `/suggestions`, header badge, one-click link from the chat
- [x] `/connect` page; disconnect in Settings
- [ ] Test against real Claude.ai, Claude Code and Codex (needs a deploy, or Claude Code against localhost)
- [ ] ChatGPT (its MCP support now covers OAuth with CIMD and DCR)
- [ ] `add_sample` tool; Claude Code plugin bundling the server + skills

**Phase 3: extension**
- [ ] Chrome MV3 extension, login with Timbre account
- [ ] Copy-voice mode, then rewrite mode on a free quota

**Any time**
- [ ] Try one free provider for the playground baseline draft
