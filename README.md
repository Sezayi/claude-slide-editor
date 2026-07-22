# Slide Editor — a Claude Code skill for editable HTML decks

Turn any self-contained HTML presentation into a **Google Slides-style editable deck** — no build step, no dependencies, one file. Built and battle-tested on real client decks at [Perpetuum.agency](https://perpetuum.agency).

Press `E` on the deck and you get a full in-browser editor: drag blocks along snap guides, resize with handles, edit text inline, drop in shapes and images, recolor with the deck's own brand palette, and save the result back to a single `index.html`.

## Try it in 10 seconds

Open [`assets/demo.html`](assets/demo.html) in Chrome and press **E**.

## Features

| | |
|---|---|
| **Select & move** | Click to select, Shift-click for multi-select, drag with snap guides (slide center + other blocks), arrow-key nudge (Shift = 10px) |
| **Resize** | 8 handles per block; corner drag resizes the box while text reflows — hold ⌥ to scale the text along, Shift to keep ratio |
| **Align** | Left / center / right + top / middle / bottom; one block aligns to the slide, multiple align to the selection bounds |
| **Text** | Double-click to edit inline; bold/italic/underline, font size, text align, lists |
| **Color** | Swatches auto-derived from the deck's own CSS (brand tokens first, then most-used colors), plus a free color picker and a slide-background picker |
| **Fonts** | Standard webfont set (Inter, Poppins, Montserrat, Roboto, Lora, Playfair, …), Google Fonts injected on demand, "Deck default" reverts |
| **Shapes & images** | Rectangle / ellipse / line / arrow; insert images via picker, drag-drop, or Cmd+V paste; double-click an image to replace it |
| **Layers** | Bring to front / send to back |
| **Slides** | Add (from a styled template), duplicate, reorder, delete; minimal slide navigator |
| **Undo** | Snapshot-based Cmd+Z / Cmd+Shift+Z across moves, resizes, aligns, block and slide ops (60 steps) |
| **Persistence** | Autosaves to localStorage per deck; 💾 exports the edited deck as a new self-contained `index.html` |
| **Print-safe** | Editor chrome hides in `@media print`, so PDF export stays clean |

Everything ships as one inline script + stylesheet inside the deck file itself. No frameworks, no network dependency (except optional Google Fonts), nothing to install for the person you send the deck to.

## Use as a Claude Code skill

```bash
git clone https://github.com/Sezayi/claude-slide-editor.git ~/.claude/skills/slide-editor
```

Then in any Claude Code session, ask for it in plain language — *"maak de presentatie bewerkbaar"*, *"add the slide editor to this deck"* — or invoke `/slide-editor`. Claude reads `SKILL.md` and injects and configures the editor for your specific deck: it maps your card classes so they become draggable blocks, wires your brand palette into the swatches, and adds the print rules.

## Use without Claude

The editor is plain JS/CSS/HTML — you can wire it into a deck by hand:

1. Your deck needs a scroll container `<div class="deck" id="deck">` with `<section class="slide">` children, one viewport high each (see `assets/demo-shell.html` for a working reference).
2. Inline `assets/editor.css` into your `<style>`, `assets/editor.html` before `</body>`, and `assets/editor.js` in a `<script>` after it.
3. Configure via data attributes on `<html>`:

```html
<html
  data-editor-ns="my-deck"                <!-- unique localStorage namespace -->
  data-editor-blocks=".card,.quote"       <!-- your deck's block classes -->
  data-editor-colors="#004c44,#f1b570"    <!-- optional: swatch palette; omit to auto-derive from the deck -->
  data-editor-fonts="DM Sans"             <!-- optional: extra Google Fonts in the font picker -->
>
```

4. Optional: a `<template id="slide-template">` with styled starter markup for new slides.

## Keyboard reference

| Key | Action |
|---|---|
| `E` | Toggle edit mode |
| Click / Shift-click | Select / multi-select |
| Drag | Move (snaps to guides) |
| Arrows / Shift+Arrows | Nudge 1px / 10px |
| Double-click | Edit text · replace image |
| Delete | Remove selection |
| Cmd+Z / Cmd+Shift+Z | Undo / redo |
| Cmd+V | Paste image from clipboard |
| Esc | Deselect · stop text editing |

## Design notes

- **The chrome stays out of the way**: a slim full-width toolbar, 45%-opacity slide navigator that expands on hover, sharp corners, no decoration.
- **The deck's brand always wins**: the editor derives its swatches from the deck's own CSS and never imposes styling on your slides.
- **One file forever**: 💾 re-serializes the entire document — the exported file is again a fully working, editable, self-contained deck.

Known limits (by design — this is a minimal inline editor, not Figma): rich text uses `document.execCommand` (fine in Chrome, the target environment), images embed as base64 within a ~5 MB localStorage budget, no rotation/crop/marquee-select. See [`ROADMAP.md`](ROADMAP.md) for what's next.

## License

MIT — see [`LICENSE`](LICENSE).
