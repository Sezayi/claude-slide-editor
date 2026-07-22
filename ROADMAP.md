# Slide editor — feature roadmap

Constraint that ranks everything: the editor stays ONE inline script in a self-contained
index.html, no libraries. Every feature is code that ships in every deck — small and sharp wins.

## Tier 1 — SHIPPED in editor v2 (22 Jul 2026)

1. **Resize handles** (Sezayi's ask) — corner + edge handles on the selected block; drag scales
   width/height; corner-drag on text blocks scales font-size proportionally; Shift = keep ratio.
2. **Image replace** (Sezayi's ask) — with an imgbox selected: 🔁 toolbar button or double-click
   opens the file picker and swaps the src in place, keeping size/position.
3. **Image in, the easy ways** — drag-drop an image file onto a slide + Cmd+V paste from
   clipboard (both create an imgbox at drop/center position, base64 like now).
4. **Shapes** (Sezayi's ask) — ▢ rect, ◯ ellipse, — line, → arrow as styled divs/inline SVG;
   fill/stroke from the deck's swatch palette; resize via feature 1.
5. **Z-order** — bring to front / send to back on the selected block (bare z-index bump).
6. **Arrow-key nudge** — 1px, Shift = 10px, on the selected block.
7. **Snap guides** — center/edge alignment lines while dragging (the "Google Slides feel");
   snap to slide center, slide edges, and other blocks' edges within ~6px.

## Shipped after Tier 1 (v2.1/v2.2, 22 Jul 2026)

- **Multi-select + object align** — Shift-click selection; align L/C/R + T/M/B (1 block =
  relative to slide, 2+ = to selection bounds); group drag/nudge/color/delete/dup/z-order.
  (Was listed under Tier 3 "multi-select — probably never"; Sezayi asked for it explicitly.)
- **Real undo/redo stack** (was Tier 2 item) — snapshot-based, 60 steps, Cmd+Z / Cmd+Shift+Z,
  covers moves, resizes, aligns, block + slide ops; native text undo while typing.
- Nav rail moved to top-left (was vertically centered — sat in front of slide designs).

## Shipped v2.3–v2.5 (22 Jul 2026)

- **Auto-derived swatch palette** — no `data-editor-colors` → palette read from the deck's CSS
  custom props + most-used colors. Explicit attribute still wins.
- **Free color picker** (native input) for text/blocks + **slide background color picker**
  (second input, accent underline, applies to current slide).
- **Font picker** — standard webfont set + `data-editor-fonts` extras; Google Fonts injected
  on demand, link persists in 💾 save; "Deck default" reverts.
- **Resize fixes** — corner drag resizes box only (⌥ scales text along); CSS min/max-width
  constraints lifted on resize start; handles capture their own pointer events (11px).
- Full-width toolbar bar; minimal 20px nav chips (45% opacity, expand on hover);
  no shadow on inserted images.

## Tier 2 — worth it, more work

9. **Copy/paste blocks across slides** — internal clipboard (Cmd+C/V on selected block).
10. **Text style presets** — dropdown applying the deck's own kicker/h2/body classes.
11. **Exact font-size input** — small number field next to A+/A−.
12. **Block background/opacity controls** — swatch applies to background (long-press or second
    row), opacity slider.
13. **History snapshots** — a few named restore points in localStorage ("before client call").

## Tier 3 — probably never (poor fit for a minimal inline editor)

- Rotation handles (rare need, drag math + persistence complexity)
- Live slide thumbnails in the nav rail (scaled-clone rendering cost)
- Image cropping (real complexity; workaround: overflow container)
- Multi-select, presenter mode/speaker notes, collaboration/multi-user (different tool class)

## Upgrade path for existing decks

editor.js in this skill is the single source. When features land: bump a version comment,
re-inject into a deck on request ("update de editor in dit deck") by replacing the marked
editor script/CSS/HTML blocks; content slides stay untouched. localStorage stays compatible
as long as serialize()/restore() format doesn't change — keep it stable.
