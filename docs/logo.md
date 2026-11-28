# Timbre logo

**Idea:** the i in "timbre" speaks. Its dot sends out two arcs of sound.

## Pieces

| File | Use |
|---|---|
| `client/components/wordmark.tsx` | The wordmark in the app. Live Bricolage Grotesque 700 text with a dotless ı and an SVG dot and arcs. |
| `client/public/brand/timbre-symbol.svg` | Symbol master: ink stem, ember-gradient dot and arcs. |
| `timbre-symbol-flat.svg` | Same, with flat ember `#E8401C` instead of the gradient (print, embroidery). |
| `timbre-symbol-black.svg` / `-white.svg` | One-colour versions. White is for dark backgrounds. |
| `timbre-symbol-small.svg` | Small-size cut for 16 to 32 px: one heavier arc and a bigger dot. Use it below 48 px. |
| `timbre-app-icon.svg` | White symbol on an ember `#D93A17` tile. |
| `client/app/icon.svg`, `favicon.ico`, `apple-icon.png`, `public/icon-*.png` | Browser and PWA icons, built from the small cut. |

## Construction (256 grid)

- Stem: 36 wide, rounded ends, from y 136 to 228.
- Dot: radius 22, centred at (92, 96).
- Arcs: centred on the dot, radii 50 and 78, stroke 16, round caps. Inner arc from -70° to 10°, outer arc from -62° to 2°.
- Gradient: `#FF5A36` to `#FF2E7E`, running from lower left to upper right.

## Rules

- Clear space: keep at least the dot's diameter clear on every side.
- Minimum size: wordmark 18 px tall; symbol 48 px, or 16 px with the small cut.
- Colours: ink `#121216` with ember. On dark or photo backgrounds, use the white version.
- Don't: recolour the arcs separately from the dot, add a glow or shadow, stretch it, add a third arc, or set "timbre" in another font.

The wordmark depends on Bricolage Grotesque having a dotless ı (it does). If the font ever changes, re-tune the dot's position in `wordmark.tsx`.

Trademark clearance has not been checked.
