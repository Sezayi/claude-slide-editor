---
name: slide-editor
description: Add Sezayi's Google Slides-style in-browser editor to any self-contained HTML presentation deck — edit mode with multi-select (Shift-click), drag with snap guides, resize handles (⌥ scales text along), object align L/C/R+T/M/B, snapshot undo/redo (Cmd+Z), shapes, image insert/replace/drag-drop/paste, z-order, custom color picker + auto-derived brand swatches, font picker (Google Fonts on demand), slide background color, slide management, localStorage persistence, and "save deck to file". Chrome is Perpetuum-styled (paars, sharp corners). Use when building a new HTML deck ("maak de presentatie bewerkbaar", "voeg de slide editor toe") or retrofitting an existing one. Extracted from the tradin-finance-deck editor and extended (v2.x, Jul 2026).
---

# Slide editor (Google Slides-style, self-contained)

Canonical reference implementation: `~/Projects/tradin-finance-deck/index.html` (working, client-proven). The generic extraction lives in this skill's `assets/`:

- `assets/editor.css` — editor chrome styling, themed via `--ed-*` variables
- `assets/editor.html` — toolbar, nav rail, edit FAB, image picker, toast
- `assets/editor.js` — the full editor logic (IIFE, config via data attributes)
- `assets/demo.html` — 3-slide demo with the assets fully wired (open it to show/verify the editor)

## Deck contract (what the deck must have)

- A scroll container `<div class="deck" id="deck">` holding `<section class="slide">` children, one viewport high each (scroll-snap vertical) — nav math uses `deck.scrollTop / window.innerHeight`.
- Optional per slide: `.slidenum` (auto-renumbered "n / total"), an `h1`/`h2` (nav-rail titles).
- The deck must be a **single self-contained index.html** — that's what makes 💾 Save work (it re-serializes the whole document).

## How to inject (keep the deck self-contained)

1. **Inline** `editor.css` into the deck's `<style>` (or a second style tag), `editor.html` just before `</body>`, and `editor.js` in a `<script>` after it. Never link external files.
2. **Configure via `<html>` data attributes:**
   - `data-editor-ns="<deck-slug>"` — unique localStorage namespace (e.g. `kpn-workshop-editor`). Never reuse across decks.
   - `data-editor-colors="#…,#…"` — optional. Omit it and the editor auto-derives the swatch palette from the deck itself: CSS custom properties (brand tokens) first, then the most-used colors in the slides. Set it explicitly when you want exact brand control — pull from `Clients/<Client>/brand/tokens.css` (via /create-client-brand-style) + `#212529,#ffffff`.
   - `data-editor-blocks=".card,.quote,…"` — this deck's card/component classes so they become selectable/draggable blocks. Walk the deck's CSS and list every visual block class. This is the step that makes the editor feel native — don't skip it.
   - Optional `data-editor-loose` / `data-editor-texts` — extra container / text-editable selectors beyond the generic defaults.
3. **Chrome stays Perpetuum-branded** (deep purple #1d0360, accent #8a68e8, minimal) — it's Sezayi's tool; only the deck content is client-branded. Override `--ed-*` variables only if a client explicitly objects. The swatch *palette* (`data-editor-colors`) is always the client's.
4. **Dark slides:** for slides/cards with dark backgrounds add `.<dark-class> [contenteditable="true"] { background: rgba(255,255,255,.1); }` so inline editing stays readable.
5. **New-slide template:** add `<template id="slide-template">` with deck-styled starter markup (kicker + h2 + p + `.slidenum`); the editor uses it for ＋ New slide.
6. **Print block:** append to the deck's `@media print`: hide `.hint, .topbar, .editfab, .navrail, .toast` and clear `.sel/.hov` outlines (snippet at the bottom of editor.css).

## Verify after injecting (open in browser)

Press `E` → toolbar + nav rail (top-left) appear · click a card → select outline + 8 resize handles · Shift-click a second card → both selected · align buttons line them up (1 selected = relative to slide, 2+ = to selection bounds) · drag → group moves with purple snap guides · pull a corner → box resizes, text reflows at the same size (⌥-corner-drag scales the text along; Shift keeps ratio) · arrow keys nudge (Shift = 10px) · Cmd+Z undoes the move/resize/align, Cmd+Shift+Z redoes · double-click text → caret (native text undo while typing) · double-click an image → replace picker · drag-drop and Cmd+V insert images · ▢ ◯ ─ → drop shapes, swatch recolors them · the color input picks any custom color · the font dropdown swaps fonts on text or blocks (Google Fonts inject on demand, "Deck default" reverts) · ⤒/⤓ reorder layers · ＋T adds a textbox · ＋ adds a styled slide · reload → edits persisted · 💾 downloads a working index.html · print preview shows no editor chrome.

## Known limits (fine for its purpose, don't "fix" unasked)

- Rich text via `document.execCommand` (deprecated but works in Chrome — the target environment).
- Images embed as base64 in localStorage (~5 MB budget); the toast warns when full.
- Undo/redo is snapshot-based (60 steps, Cmd+Z / Cmd+Shift+Z) covering moves, resizes, aligns, block and slide ops; while typing in a text the browser's native text undo applies.
- No rotation, no image crop, no marquee/rubber-band select (multi-select is Shift-click only) — see ROADMAP.md.
- Chrome style: sharp corners only, no border-radius in the editor chrome (Sezayi's rule; the ellipse shape is the one exception).

## Editing behavior recap (for explaining to Sezayi's clients)

Viewers just scroll/arrow through. Press `E` or the ✎ FAB for edit mode: click = select block, drag = move, double-click = type, Delete = remove, Esc = deselect. Changes autosave to the browser (localStorage) per deck namespace; ⟲ resets to the authored original; 💾 exports the edited deck as a new index.html.
