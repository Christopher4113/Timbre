# Timbre: Design Instructions

Use this with the main build `instructions.md`. This file covers look and feel only: palettes, gradients, type, components, motion and image assets. It is written for building the UI with 21st.dev components and the ui-ux-pro-max skill.

---

## 1. Design concept: "your voice, made visible"

Timbre is about sound turning into writing. Every visual should feel warm, alive and in motion, like a voice: waveforms, ripples, glowing orbs, flowing lines. Use clean white or paper space for structure, then add bursts of saturated gradient that feel human rather than corporate.

Three ideas run through everything:
1. **Sound shapes**: waveforms, ripples and orbs replace generic tech imagery.
2. **Warm and alive**: vibrant gradients, grain texture and soft glow. Never flat gray SaaS.
3. **Calm structure**: lots of whitespace, big type, rounded cards, so the color has room to breathe.

Reference mood: a premium enterprise landing page (huge headline, pill nav, rounded image panels, tag chips like `// Key features //`). Make it more colorful and playful than that reference, and don't copy its layout one-to-one.

---

## 2. Color system

There are three palettes. **Ember** is the primary brand. **Dusk** is a secondary pair for variety. **Acid** is deliberately different and is used for dark, high-energy moments.

### 2.1 Ember (primary): coral + hot pink
| Token | Hex | Use |
|---|---|---|
| `ember-500` | `#FF5A36` | Primary brand, CTAs, active states |
| `ember-pink` | `#FF2E7E` | Gradient partner, highlights |
| `ember-peach` | `#FFB38A` | Soft fills, mesh blobs |
| `ember-50` | `#FFF6F1` | Tinted card backgrounds |
| `ember-700` | `#D93A17` | Hover / pressed, small text on light |

Gradient: `linear-gradient(135deg, #FF5A36 0%, #FF2E7E 100%)`

### 2.2 Dusk (secondary): violet + cyan
| Token | Hex | Use |
|---|---|---|
| `dusk-500` | `#6D4AFF` | Secondary accents, "profile" side in playground |
| `dusk-cyan` | `#22D3EE` | Gradient partner, links on dark |
| `dusk-lilac` | `#B9A8FF` | Soft fills |
| `dusk-50` | `#F4F2FF` | Tinted card backgrounds |

Gradient: `linear-gradient(135deg, #6D4AFF 0%, #22D3EE 100%)`

### 2.3 Acid (contrast palette): lime on ink
| Token | Hex | Use |
|---|---|---|
| `acid-400` | `#D4FF3A` | Electric accent on dark sections, "live" indicators |
| `acid-600` | `#A8E61D` | Gradient partner |
| `ink-950` | `#0B0B10` | Dark section background |
| `ink-800` | `#1A1A22` | Dark cards |

Gradient: `linear-gradient(135deg, #D4FF3A 0%, #A8E61D 100%)` on `#0B0B10`

Use Acid sparingly: one dark section on the landing page (the "how it works" or "export" band), the recording indicator, and success states. It's the surprise.

### 2.4 Neutrals
| Token | Hex | Use |
|---|---|---|
| `paper` | `#FBF7F2` | Page background (warm, not pure white) |
| `white` | `#FFFFFF` | Cards |
| `ink-900` | `#121216` | Headlines, primary text |
| `ink-600` | `#55535C` | Body text |
| `ink-400` | `#8C8A93` | Muted text, captions |
| `line` | `#ECE7E1` | Borders, dividers |

### 2.5 Accessibility rules
- White text on `#FF5A36` fails contrast for body text. Buttons use **white text in bold at 16px or larger**, or ink text. For small text on light backgrounds, use `ember-700`.
- Never put body text directly on mesh gradients. Put it on a white or frosted card.
- Lime (`#D4FF3A`) is only for use on ink, never on white.
- Respect `prefers-reduced-motion` for every animation.

---

## 3. Tokens (Tailwind v4 `@theme` + CSS variables)

```css
@import "tailwindcss";

@theme {
  --color-paper: #FBF7F2;
  --color-ink-950: #0B0B10;
  --color-ink-900: #121216;
  --color-ink-800: #1A1A22;
  --color-ink-600: #55535C;
  --color-ink-400: #8C8A93;
  --color-line: #ECE7E1;

  --color-ember-50: #FFF6F1;
  --color-ember-500: #FF5A36;
  --color-ember-700: #D93A17;
  --color-ember-pink: #FF2E7E;
  --color-ember-peach: #FFB38A;

  --color-dusk-50: #F4F2FF;
  --color-dusk-500: #6D4AFF;
  --color-dusk-cyan: #22D3EE;
  --color-dusk-lilac: #B9A8FF;

  --color-acid-400: #D4FF3A;
  --color-acid-600: #A8E61D;

  --font-display: "Bricolage Grotesque", ui-sans-serif, system-ui;
  --font-sans: "Geist", ui-sans-serif, system-ui;
  --font-mono: "Geist Mono", ui-monospace;

  --radius-card: 28px;
  --radius-panel: 36px;
  --radius-pill: 999px;

  --shadow-soft: 0 1px 2px rgb(18 18 22 / 0.04), 0 8px 24px rgb(18 18 22 / 0.06);
  --shadow-glow-ember: 0 10px 40px rgb(255 90 54 / 0.35);
  --shadow-glow-dusk: 0 10px 40px rgb(109 74 255 / 0.30);
  --shadow-glow-acid: 0 0 32px rgb(212 255 58 / 0.45);
}

.bg-ember { background-image: linear-gradient(135deg, #FF5A36, #FF2E7E); }
.bg-dusk  { background-image: linear-gradient(135deg, #6D4AFF, #22D3EE); }
.bg-acid  { background-image: linear-gradient(135deg, #D4FF3A, #A8E61D); }
.text-ember { background: linear-gradient(135deg,#FF5A36,#FF2E7E); -webkit-background-clip: text; color: transparent; }
.text-dusk  { background: linear-gradient(135deg,#6D4AFF,#22D3EE); -webkit-background-clip: text; color: transparent; }

/* Grain overlay: add class to any gradient section */
.grain { position: relative; isolation: isolate; }
.grain::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 1;
  background-image: url("/assets/grain-tile.png"); background-size: 256px; mix-blend-mode: overlay;
}

/* Animated CSS mesh (no image needed) */
.mesh-ember {
  background:
    radial-gradient(40% 50% at 20% 40%, #FF5A36 0%, transparent 70%),
    radial-gradient(35% 45% at 75% 30%, #FF2E7E 0%, transparent 70%),
    radial-gradient(40% 50% at 55% 90%, #FFB38A 0%, transparent 70%),
    #FBF7F2;
  background-size: 140% 140%;
  animation: mesh-drift 18s ease-in-out infinite alternate;
}
@keyframes mesh-drift { to { background-position: 100% 60%; } }
@media (prefers-reduced-motion: reduce) { .mesh-ember { animation: none; } }
```

---

## 4. Typography

| Role | Font | Size / weight | Notes |
|---|---|---|---|
| Hero display | Bricolage Grotesque | 72–120px / 700, tracking -0.03em | One gradient word allowed (`.text-ember`) |
| H2 section | Bricolage Grotesque | 44–56px / 600, tracking -0.02em | |
| H3 card title | Geist | 22–24px / 600 | |
| Body | Geist | 16–18px / 400, line-height 1.6, `ink-600` | |
| Tag chip | Geist Mono | 13px / 500 | Format: `// how it works //` |
| Data / evidence quotes | Geist Mono | 13–14px | Evidence under rule cards |

Load the fonts with `next/font/google` (Bricolage Grotesque) and the `geist` package.

Copy style: short and direct, sentence case. No em dashes in UI copy.

---

## 5. Layout, shape and texture

- Page background is `paper`. Cards are white with `--shadow-soft` and a 1px `line` border.
- Corners: cards 28px, big image panels 36px, buttons and chips fully round.
- Max content width 1200px. Section padding 120px vertical on desktop, 72px on mobile.
- Use a "card inside a tinted tray" pattern for grouped cards: a tray with an `ember-50` or `#F6F4F1` background, and white cards inside with 12px gaps.
- Put the grain overlay on every gradient surface. It's what makes gradients feel alive rather than plastic.
- Navigation: a floating white pill nav with a blur backdrop, the logo on the left, links in the center, and a gradient CTA on the right.

---

## 6. Motion

| Element | Motion |
|---|---|
| Hero mesh | Slow drift (18s loop) |
| Voice orb | Breathing scale 1 → 1.04 (3s). When the agent or user is speaking, the scale follows audio volume, plus rotating glow rings |
| Waveform | Bars animate height from live audio during the interview, and loop idly on the landing page |
| Section entry | Fade-up 16px, 400ms, staggered 60ms (Framer Motion / `motion`) |
| Cards | Hover lift: translateY -4px, shadow grows, gradient border fades in |
| Buttons | Hover: gradient shifts position, glow shadow appears. Press: scale 0.98 |
| Playground reveal | After the user picks, a confetti-free subtle "reveal" flip shows which side was the profile |

Use the `motion` (Framer Motion) package. Every animation needs a reduced-motion fallback.

---

## 7. Components and page designs

### 7.1 Shared components
| Component | Design |
|---|---|
| `GradientButton` | Pill, `bg-ember`, white bold text, `--shadow-glow-ember` on hover. Variants: `dusk`, `acid` (ink text on lime), `ghost` (white with border) |
| `ArrowButton` | Ink pill with a white circle arrow on the right, like the reference CTA |
| `TagChip` | Mono `// label //`, `#F3F0EC` background, pill |
| `GlassCard` | White at 70% opacity, backdrop blur 16px, 1px white border. Use over gradients |
| `GradientBorderCard` | White card with a 1px gradient border on hover (mask technique) |
| `StepProgress` | Five dots connected by a line, filled with the ember gradient as steps complete |
| `ConfidenceBadge` | Low = `ink-400` outline, medium = `dusk` soft fill, high = `ember` soft fill |
| `SourceBadge` | Speech = waveform icon + dusk, writing = pen icon + ember, both = split gradient |
| `MeterPills` | A row of 6 slanted pills (like the reference's benefit meters), filled by confidence or completion |

### 7.2 Landing page (`/`)
1. **Floating pill nav.**
2. **Hero:** `mesh-ember` + grain background. Headline: "AI that writes like **you**." with "you" in `.text-ember`. Subline: "A 10-minute conversation teaches any AI your voice." Use a `GradientButton` "Find your voice" and a ghost "See how it works". Below, a 36px-radius panel with `ripple-ember.png` and `voice-orb-ember.png` floating in the center, plus an animated waveform under the orb.
3. **Works with strip:** text chips for "SKILL.md", "Claude", "ChatGPT custom instructions", "Any AI tool". Use plain text, not brand logos, unless you have permission.
4. **How it works (Acid dark section):** `ink-950` background, `ripple-acid.png` faded at 30% in a corner. Three steps in dark cards with lime numbers: Talk (10 min) → Review your voice → Take it everywhere.
5. **Before / after demo:** two cards side by side, "Generic AI" (gray, flat) vs "Timbre" (white card with an ember gradient border). Use a real example from the founder's experiment.
6. **Feature cards:** three cards with line-art bottoms (`card-lines-flow-ember.png`, `card-lines-twist-dusk.png`, `card-lines-orbit-acid.png`) like the reference's feature trio. Topics: "Learns from how you speak", "Every rule shows its evidence", "Export anywhere".
7. **Privacy band:** `dusk-50` tray: "No audio stored. Edit or delete anything."
8. **Testimonials:** **only real quotes from testers, with permission.** Until then, leave the section out. Never fabricate quotes, names or company titles.
9. **Final CTA:** a panel with `section-mesh-ember-on-ink.png`, a big white headline and an acid button.
10. **Footer:** minimal, on paper.

### 7.3 Interview (`/interview`)
- A full-height page on `paper`, with `hero-mesh-dusk.png` softly blurred behind it.
- The centerpiece is a large **voice orb** (CSS or `voice-orb-ember.png` as a base layer) with 2–3 concentric rings that pulse with audio amplitude from `useConversation`. The orb turns Dusk while the agent is speaking and Ember while the user is speaking.
- A live waveform strip sits below the orb.
- The left rail is a `ScenarioChecklist` with five chips that fill with gradient as `mark_scenario` fires.
- The recording indicator is an acid dot with `--shadow-glow-acid`, plus a timer in Geist Mono.

### 7.4 Samples (`/samples`)
- Two columns: a large paste area (white card) on the left, the sample list on the right.
- Context tags are colored chips: outreach = ember, application = dusk, casual = peach, technical = ink, other = gray.
- The "AI draft vs what I sent" pair opens as an expandable split card.

### 7.5 Building (`/building`)
- A centered waveform animates while the job runs. Step labels tick through: "Listening to how you speak" → "Reading how you write" → "Writing your voice profile".
- Background is `mesh-ember`, slowly drifting.

### 7.6 Review (`/review`)
- At the top, a `ProfileSummary` card with an ember gradient border: a 2–3 sentence summary and counts.
- Rules are grouped by context in tinted trays. Each `RuleCard` shows the rule text (H3), a `SourceBadge`, a `ConfidenceBadge` and `MeterPills`, plus collapsible evidence quotes in Geist Mono on an `ember-50` background.
- Actions sit at the right edge of each card: keep (check), edit (pen), delete (trash).
- A sticky bottom bar holds the "Save as version N" `GradientButton`.

### 7.7 Playground (`/playground`)
- A task input in a large pill-shaped field at the top.
- Two outputs side by side as neutral white cards labeled "A" and "B", with no color hints before the user picks.
- After the pick, a reveal: the profile card gets an ember gradient border and a "Your voice" badge, and the baseline card goes gray.
- Below: "Would you send this as-is?" as two pill toggles, and an edit box for the winner.

### 7.8 Export (`/export`)
- Two cards: SKILL.md (a code preview in Geist Mono on `ink-950` with acid syntax accents) and custom instructions (a copy block).
- A `GradientButton` downloads, and a ghost button copies.
- A small success toast in acid on ink.

---

## 8. Image assets (included in `assets/`)

All of these are original, generated for Timbre, and free to use with no attribution. See `contact-sheet.png` for a preview.

| File | Size | Use |
|---|---|---|
| `hero-mesh-ember.png` | 2400×1350 | Landing hero background, building page |
| `hero-mesh-dusk.png` | 2400×1350 | Interview background, alternate hero |
| `section-mesh-ember-on-ink.png` | 2400×1350 | Final CTA panel, dark sections |
| `voice-orb-ember.png` | 1200×1200, transparent | Hero centerpiece, interview orb (user speaking) |
| `voice-orb-dusk.png` | 1200×1200, transparent | Interview orb (agent speaking), loading states |
| `ripple-ember.png` | 1600×1600 | Hero panel art behind the orb |
| `ripple-dusk.png` | 1600×1600 | Privacy section, settings |
| `ripple-acid.png` | 1600×1600 | Dark "how it works" section |
| `waveform-ember.png` | 2400×600, transparent | Hero under the orb, OG image |
| `waveform-dusk.png` | 2400×600, transparent | Interview strip placeholder |
| `waveform-acid.png` | 2400×600, transparent | Dark sections, success states |
| `card-lines-flow-ember.png` | 1200×800 | Feature card 1 bottom |
| `card-lines-twist-dusk.png` | 1200×800 | Feature card 2 bottom |
| `card-lines-orbit-acid.png` | 1200×800 | Feature card 3 bottom (dark card) |
| `grain-tile.png` | 512×512, transparent | `.grain` overlay, tile at 256px |
| `og-image.png` | 1200×630 | Social share / Open Graph |

Put these in `public/assets/` and serve them with `next/image`. Convert the large backgrounds to WebP or AVIF for production. For the orb and waveform, prefer live CSS/SVG/canvas versions in the app, and use the PNGs as fallbacks and in marketing.

### 8.1 Optional stock imagery (Unsplash)
If you want extra 3D renders, these are listed as free under the Unsplash License (check each page before use, and skip anything marked Unsplash+):
- Abstract layered orange gradient shapes: https://unsplash.com/photos/abstract-layered-shapes-with-a-gradient-orange-color-5q4zsTaVN4I
- Curved orange 3D object: https://unsplash.com/photos/an-abstract-image-of-a-curved-orange-object-W89Z1p-IfvM
- Warm gradient with curved lines: https://unsplash.com/photos/abstract-warm-gradient-with-curved-lines-PSjJ6KXEW5c
- Orange and white wavy lines (Blender): https://unsplash.com/photos/orange-and-white-wavy-lines-make-an-abstract-pattern-whvxKn9PB0c
- Orange to dark gradient: https://unsplash.com/photos/orange-and-dark-gradient-background-l8eG_K0W5UI
- Warm and cool gradient: https://unsplash.com/photos/abstract-gradient-of-warm-and-cool-colors-WcXbVwCOa-E
- Pastel wavy pattern: https://unsplash.com/photos/abstract-wavy-pattern-with-pastel-colors-M9TYh942ILc

Rules: no photos of real people as fake users, no brand logos without permission, and stock images only where they fit the sound/voice concept.

---

## 9. Using 21st.dev and ui-ux-pro-max

### 21st.dev components to search for
- Floating / pill navbar with blur
- Animated mesh gradient background, aurora background
- Glowing orb or audio-reactive orb, voice visualizer
- Audio waveform / bars visualizer
- Gradient border card, spotlight card, glass card
- Shiny / gradient button, arrow button
- Stepper / progress dots
- Bento grid (feature section)
- Code block with copy button (export page)
- Toast / sonner

Adapt every component to the tokens in section 3. Replace the default colors with the Ember, Dusk and Acid variables, set radius to `--radius-card`, and switch fonts to Bricolage Grotesque and Geist.

### ui-ux-pro-max brief (paste this)
> Product: Timbre, a web app that learns a person's writing voice from a 10-minute voice interview and writing samples, then exports it to AI tools. Style: vibrant, warm, alive; sound-inspired visuals (orbs, waveforms, ripples); big Bricolage Grotesque headlines; paper background with white rounded cards; Ember gradient (#FF5A36 to #FF2E7E) as primary, Dusk (#6D4AFF to #22D3EE) as secondary, Acid lime (#D4FF3A) on ink (#0B0B10) for one dark high-energy section. Grain texture on gradients. Accessible contrast, reduced-motion support, mobile-first. Pages: landing, interview, samples, building, review, playground, export.

---

## 10. Do and don't

**Do**
- Use one hero gradient per screen, with white space around it.
- Pair every gradient surface with grain.
- Let the orb and waveform react to real audio.
- Keep text on solid or frosted surfaces.

**Don't**
- Mix Ember, Dusk and Acid in a single component.
- Use pure `#FFFFFF` as the page background (use `paper`).
- Add fake testimonials, fake customer logos or invented stats.
- Use lime on light backgrounds.
- Animate everything at once. Motion should follow voice and user actions.
