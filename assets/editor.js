// ================= Slides-style editor v2.2 (generic) =================
// Extracted from tradin-finance-deck (Jul 2026); v2 added resize handles, shapes,
// image replace, drag-drop/paste images, z-order, arrow-key nudge, snap guides.
// v2.1 adds multi-select (Shift-click) + object align (L/C/R + T/M/B).
// v2.2 adds a real undo/redo stack — Cmd+Z / Cmd+Shift+Z cover moves, resizes,
// aligns, block and slide ops (native text undo still applies while typing).
// v2.3: when data-editor-colors is absent, the swatch palette is auto-derived
// from the deck itself (CSS custom properties first, then most-used colors).
// v2.4 adds a free color picker (native input) next to the swatches, and a font
// picker with standard webfonts (Google Fonts loaded on demand; links persist in 💾 save).
// Per-deck config via <html> data attributes:
//   data-editor-ns      unique storage namespace slug (e.g. "kpn-workshop")
//   data-editor-colors  comma-separated hex list for the color swatches
//   data-editor-blocks  extra selectable-block selectors for this deck's card classes
//   data-editor-texts   extra text-editable selectors
// Optional: <template id="slide-template"> for the "new slide" markup.
(function () {
  const root = document.documentElement;
  const NS = (root.dataset.editorNs || 'deck-editor') + ':';
  const deck = document.getElementById('deck');
  const store = {
    get: k => localStorage.getItem(NS + k),
    set: (k, v) => { try { localStorage.setItem(NS + k, v); } catch { toast('Storage full — remove a large image'); } },
    keys: () => Object.keys(localStorage).filter(k => k.startsWith(NS)),
  };
  const toast = m => { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200); };

  // --- stable ids on authored slides, then restore saved state ---
  document.querySelectorAll('.slide').forEach((s, i) => { if (!s.dataset.sid) s.dataset.sid = 's' + i; });
  (function restore() {
    const order = JSON.parse(store.get('order') || 'null');
    if (!order) { document.querySelectorAll('.slide').forEach(s => { const h = store.get('slide:' + s.dataset.sid); if (h) { const t = document.createElement('div'); t.innerHTML = h; s.replaceWith(t.firstElementChild); } }); return; }
    const map = {}; document.querySelectorAll('.slide').forEach(s => map[s.dataset.sid] = s);
    const frag = document.createDocumentFragment();
    order.forEach(sid => {
      const h = store.get('slide:' + sid);
      let node = null;
      if (h) { const t = document.createElement('div'); t.innerHTML = h; node = t.firstElementChild; }
      else node = map[sid];
      if (node) { node.dataset.sid = sid; frag.appendChild(node); }
    });
    deck.innerHTML = ''; deck.appendChild(frag);
  })();

  const getSlides = () => [...deck.querySelectorAll('.slide')];

  // --- persistence: serialize each slide's cleaned DOM ---
  function serialize(s) {
    const c = s.cloneNode(true);
    c.querySelectorAll('.sel, .hov').forEach(el => el.classList.remove('sel', 'hov'));
    c.classList.remove('sel', 'hov');
    c.querySelectorAll('.ed-handle').forEach(el => el.remove());
    c.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
    return c.outerHTML;
  }
  function persistAll() {
    const ss = getSlides();
    store.set('order', JSON.stringify(ss.map(s => s.dataset.sid)));
    ss.forEach(s => store.set('slide:' + s.dataset.sid, serialize(s)));
  }
  let _pt; const persistSoon = () => { clearTimeout(_pt); _pt = setTimeout(persistAll, 350); };

  // --- undo/redo: snapshot-based history (Cmd+Z / Cmd+Shift+Z) ---
  const hist = { undo: [], redo: [] };
  let lastPush = { tag: null, t: 0 };
  const snapshot = () => getSlides().map(serialize);
  function commitHist(pre) { hist.undo.push(pre); if (hist.undo.length > 60) hist.undo.shift(); hist.redo.length = 0; lastPush = { tag: null, t: 0 }; }
  function pushHist(tag) {
    const now = Date.now();
    if (tag && lastPush.tag === tag && now - lastPush.t < 1200) { lastPush.t = now; return; }
    commitHist(snapshot());
    lastPush = { tag: tag || null, t: now };
  }
  function applySnap(sn) {
    select(null);
    deck.innerHTML = '';
    sn.forEach(h => { const t = document.createElement('div'); t.innerHTML = h; if (t.firstElementChild) deck.appendChild(t.firstElementChild); });
    renumber(); if (editing) navRender(); persistAll();
  }
  function undo() {
    if (document.activeElement?.isContentEditable) { document.execCommand('undo'); persistSoon(); return; }
    if (!hist.undo.length) return toast('Nothing to undo');
    hist.redo.push(snapshot());
    const sn = hist.undo.pop();
    lastPush = { tag: null, t: 0 };
    applySnap(sn);
  }
  function redo() {
    if (document.activeElement?.isContentEditable) { document.execCommand('redo'); persistSoon(); return; }
    if (!hist.redo.length) return toast('Nothing to redo');
    hist.undo.push(snapshot());
    applySnap(hist.redo.pop());
  }

  // --- slide numbers + navigator ---
  function renumber() {
    const ss = getSlides();
    ss.forEach((s, i) => { const n = s.querySelector('.slidenum'); if (n) n.textContent = `${i + 1} / ${ss.length}`; });
  }
  function navRender() {
    const rail = document.getElementById('navrail');
    rail.innerHTML = '';
    getSlides().forEach((s, i) => {
      const title = (s.querySelector('h1,h2')?.textContent || 'Slide').trim().slice(0, 26);
      const b = document.createElement('button');
      b.className = 'chip' + (i === idx ? ' cur' : '');
      b.innerHTML = `<span class="n">${i + 1}</span><span class="t"></span>`;
      b.querySelector('.t').textContent = title;
      b.addEventListener('click', () => go(i));
      rail.appendChild(b);
    });
  }

  // --- navigation ---
  let idx = 0;
  deck.addEventListener('scroll', () => {
    const n = Math.round(deck.scrollTop / window.innerHeight);
    if (n !== idx) { idx = n; if (editing) navRender(); }
  }, { passive: true });
  const go = n => { const ss = getSlides(); idx = Math.max(0, Math.min(ss.length - 1, n)); ss[idx].scrollIntoView({ behavior: 'smooth' }); };

  // --- edit mode ---
  let editing = false, selBlock = null, selSet = [];
  function toggleEdit() {
    editing = !editing;
    document.body.classList.toggle('editing', editing);
    select(null);
    if (editing) { navRender(); toast('Edit mode — click to select · Shift-click for multiple · drag to move · double-click to type'); }
    else { persistAll(); }
  }
  document.getElementById('editfab').addEventListener('click', toggleEdit);

  // --- block selection model (extend per deck via data attributes) ---
  const CARDS = '.tbox,.imgbox,.shape' + (root.dataset.editorBlocks ? ',' + root.dataset.editorBlocks : '');
  const LOOSE = 'h1,h2,.kicker,p,ol,ul,figure,table' + (root.dataset.editorLoose ? ',' + root.dataset.editorLoose : '');
  const TEXTS = 'h1,h2,h3,h4,p,li,blockquote,figcaption,.kicker,.tbox' + (root.dataset.editorTexts ? ',' + root.dataset.editorTexts : '');
  const isAbs = b => b.classList.contains('tbox') || b.classList.contains('imgbox') || b.classList.contains('shape');
  const isText = b => b.matches(TEXTS);
  // convert %-positioned floating blocks to px so drag/nudge/resize math is consistent
  const pxify = b => { b.style.left = b.offsetLeft + 'px'; b.style.top = b.offsetTop + 'px'; };
  const shift = (b, dx, dy) => {
    if (isAbs(b)) { pxify(b); b.style.left = parseFloat(b.style.left) + dx + 'px'; b.style.top = parseFloat(b.style.top) + dy + 'px'; }
    else {
      b.dataset.dx = +(b.dataset.dx || 0) + dx; b.dataset.dy = +(b.dataset.dy || 0) + dy;
      b.style.transform = `translate(${b.dataset.dx}px, ${b.dataset.dy}px)`;
    }
  };

  function blockFromTarget(t) {
    if (!(t instanceof Element)) return null;
    const s = t.closest('.slide'); if (!s) return null;
    let b = t.closest(CARDS) || t.closest(LOOSE);
    if (b && (b === s || !s.contains(b))) b = null;
    return b;
  }

  // --- resize handles ---
  const DIRS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const rmHandles = b => b.querySelectorAll('.ed-handle').forEach(h => h.remove());
  function addHandles(b) {
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    DIRS.forEach(d => {
      const h = document.createElement('div');
      h.className = 'ed-handle ed-' + d; h.dataset.dir = d;
      h.addEventListener('pointerdown', startResize);
      b.appendChild(h);
    });
  }
  function startResize(e) {
    if (!editing || !selBlock) return;
    if (isAbs(selBlock)) pxify(selBlock);
    const r = selBlock.getBoundingClientRect();
    rz = {
      dir: e.currentTarget.dataset.dir, x: e.clientX, y: e.clientY, w: r.width, h: r.height,
      fs: parseFloat(getComputedStyle(selBlock).fontSize),
      left: parseFloat(selBlock.style.left || 0), top: parseFloat(selBlock.style.top || 0),
      abs: isAbs(selBlock), text: selBlock.classList.contains('tbox') || isText(selBlock),
      img: selBlock.classList.contains('imgbox'),
      pre: snapshot(), moved: false,
    };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault(); e.stopPropagation();
  }
  // multi-select: selSet holds all selected blocks; selBlock is the primary (last picked, wears the handles)
  function select(b, add = false) {
    if (!b) {
      selSet.forEach(x => { x.classList.remove('sel'); rmHandles(x); });
      selSet = []; selBlock = null; return;
    }
    if (add) {
      const i = selSet.indexOf(b);
      if (i >= 0) { b.classList.remove('sel'); rmHandles(b); selSet.splice(i, 1); }
      else { selSet.push(b); b.classList.add('sel'); }
    } else {
      selSet.forEach(x => { if (x !== b) { x.classList.remove('sel'); rmHandles(x); } });
      selSet = [b]; b.classList.add('sel');
    }
    selSet.forEach(rmHandles);
    selBlock = selSet[selSet.length - 1] || null;
    if (selBlock) addHandles(selBlock);
  }

  // hover affordance
  let hovEl = null;
  deck.addEventListener('pointerover', e => {
    if (!editing) return;
    const b = blockFromTarget(e.target);
    if (hovEl && hovEl !== b) hovEl.classList.remove('hov');
    hovEl = b;
    if (b && !selSet.includes(b) && !b.isContentEditable) b.classList.add('hov');
  });
  deck.addEventListener('pointerout', () => { if (hovEl) { hovEl.classList.remove('hov'); hovEl = null; } });

  // click = select (Shift adds) · double-click = edit text (or replace image)
  deck.addEventListener('click', e => {
    if (!editing || dragMoved) return;
    if (e.target.closest('.ed-handle')) return;
    const b = blockFromTarget(e.target);
    if (b && !b.isContentEditable && !(b.contains(document.activeElement) && document.activeElement.isContentEditable)) { b.classList.remove('hov'); select(b, e.shiftKey); }
    else if (!b && !e.shiftKey) select(null);
  });
  deck.addEventListener('dblclick', e => {
    if (!editing) return;
    const ib = e.target.closest('.imgbox');
    if (ib) { select(ib); imgpickMode = 'replace'; document.getElementById('imgpick').click(); return; }
    if (e.target.closest('.shape')) return;
    let el = e.target.closest(TEXTS);
    const s = e.target.closest('.slide');
    if (!el || !s || !s.contains(el)) el = blockFromTarget(e.target);
    if (!el) return;
    select(null);
    pushHist();
    el.setAttribute('contenteditable', 'true');
    el.focus();
    el.addEventListener('blur', function h() { el.removeAttribute('contenteditable'); el.removeEventListener('blur', h); persistAll(); });
  });
  deck.addEventListener('input', persistSoon);

  // --- drag to move (group-aware, with snap guides) + resize via handles ---
  let drag = null, dragMoved = false, rz = null;
  const gv = document.getElementById('gv'), gh = document.getElementById('gh');
  const hideGuides = () => { gv.style.display = 'none'; gh.style.display = 'none'; };

  deck.addEventListener('pointerdown', e => {
    if (!editing) return;
    if (e.target.closest('.ed-handle')) return; // handled by startResize on the handle itself
    const b = blockFromTarget(e.target);
    if (!b || !selSet.includes(b) || b.isContentEditable) return;
    const slide = b.closest('.slide');
    const sr = slide.getBoundingClientRect();
    const sibs = [...slide.querySelectorAll(CARDS)].filter(x => !selSet.includes(x) && !selSet.some(s => s.contains(x) || x.contains(s)));
    drag = {
      pre: snapshot(),
      x: e.clientX, y: e.clientY,
      r: b.getBoundingClientRect(),
      items: selSet.map(x => {
        const abs = isAbs(x);
        if (abs) pxify(x);
        return { b: x, abs, dx: +(x.dataset.dx || 0), dy: +(x.dataset.dy || 0), left: parseFloat(x.style.left || 0), top: parseFloat(x.style.top || 0) };
      }),
      cands: {
        x: [sr.left + sr.width / 2, ...sibs.flatMap(s => { const r = s.getBoundingClientRect(); return [r.left, r.left + r.width / 2, r.right]; })],
        y: [sr.top + sr.height / 2, ...sibs.flatMap(s => { const r = s.getBoundingClientRect(); return [r.top, r.top + r.height / 2, r.bottom]; })],
      },
    };
    dragMoved = false;
    e.preventDefault();
  });

  window.addEventListener('pointermove', e => {
    if (rz && selBlock) {
      const mx = e.clientX - rz.x, my = e.clientY - rz.y, d = rz.dir;
      if (!rz.moved) {
        rz.moved = true;
        // lift CSS min/max constraints so the drag actually controls the size
        selBlock.style.minWidth = '0'; selBlock.style.maxWidth = 'none'; selBlock.style.maxHeight = 'none';
      }
      let w = rz.w, h = rz.h;
      if (d.includes('e')) w = rz.w + mx;
      if (d.includes('w')) w = rz.w - mx;
      if (d.includes('s')) h = rz.h + my;
      if (d.includes('n')) h = rz.h - my;
      w = Math.max(30, w); h = Math.max(4, h);
      const corner = d.length === 2;
      if (corner && rz.text && e.altKey) {
        // Alt-drag on a text block: scale the type along with the box
        selBlock.style.width = w + 'px';
        selBlock.style.fontSize = (rz.fs * w / rz.w).toFixed(1) + 'px';
      } else if (corner) {
        // default: resize the box only — text reflows, size stays
        if (e.shiftKey) h = rz.h * (w / rz.w);
        selBlock.style.width = w + 'px';
        if (!rz.img) selBlock.style.height = h + 'px';
      } else {
        if (d.includes('e') || d.includes('w')) selBlock.style.width = w + 'px';
        if ((d.includes('n') || d.includes('s')) && !rz.img) selBlock.style.height = h + 'px';
      }
      if (rz.abs) {
        if (d.includes('w')) selBlock.style.left = rz.left + mx + 'px';
        if (d.includes('n')) selBlock.style.top = rz.top + my + 'px';
      }
      return;
    }
    if (!drag) return;
    let mx = e.clientX - drag.x, my = e.clientY - drag.y;
    if (Math.abs(mx) + Math.abs(my) > 4) dragMoved = true;
    if (!dragMoved) return;
    // snap to slide center + unselected sibling edges/centers (measured on the grabbed block)
    const SNAP = 6;
    const t = { l: drag.r.left + mx, t: drag.r.top + my, w: drag.r.width, h: drag.r.height };
    t.r = t.l + t.w; t.b = t.t + t.h; t.cx = t.l + t.w / 2; t.cy = t.t + t.h / 2;
    let gx = null, gy = null;
    for (const c of drag.cands.x) { let done = false; for (const p of [t.l, t.cx, t.r]) { if (Math.abs(p - c) <= SNAP) { mx += c - p; gx = c; done = true; break; } } if (done) break; }
    for (const c of drag.cands.y) { let done = false; for (const p of [t.t, t.cy, t.b]) { if (Math.abs(p - c) <= SNAP) { my += c - p; gy = c; done = true; break; } } if (done) break; }
    if (gx !== null) { gv.style.left = gx + 'px'; gv.style.display = 'block'; } else gv.style.display = 'none';
    if (gy !== null) { gh.style.top = gy + 'px'; gh.style.display = 'block'; } else gh.style.display = 'none';
    drag.items.forEach(it => {
      if (it.abs) { it.b.style.left = it.left + mx + 'px'; it.b.style.top = it.top + my + 'px'; }
      else {
        it.b.dataset.dx = it.dx + mx; it.b.dataset.dy = it.dy + my;
        it.b.style.transform = `translate(${it.dx + mx}px, ${it.dy + my}px)`;
      }
    });
  });
  window.addEventListener('pointerup', () => {
    if (rz) { if (rz.moved) commitHist(rz.pre); rz = null; persistAll(); return; }
    hideGuides();
    if (drag && dragMoved) { commitHist(drag.pre); persistAll(); }
    drag = null;
    setTimeout(() => { dragMoved = false; }, 0);
  });

  // --- object align: 1 selected = relative to slide, 2+ = relative to selection bounds ---
  function alignSel(mode) {
    if (!selSet.length) return toast('Select blocks first — Shift-click to select multiple');
    pushHist();
    const rects = selSet.map(b => ({ b, r: b.getBoundingClientRect() }));
    let L, R, T, B;
    if (selSet.length === 1) {
      const sr = selSet[0].closest('.slide').getBoundingClientRect();
      L = sr.left; R = sr.right; T = sr.top; B = sr.bottom;
    } else {
      L = Math.min(...rects.map(o => o.r.left)); R = Math.max(...rects.map(o => o.r.right));
      T = Math.min(...rects.map(o => o.r.top)); B = Math.max(...rects.map(o => o.r.bottom));
    }
    const cx = (L + R) / 2, cy = (T + B) / 2;
    rects.forEach(({ b, r }) => {
      let dx = 0, dy = 0;
      if (mode === 'l') dx = L - r.left;
      if (mode === 'c') dx = cx - (r.left + r.width / 2);
      if (mode === 'r') dx = R - r.right;
      if (mode === 't') dy = T - r.top;
      if (mode === 'm') dy = cy - (r.top + r.height / 2);
      if (mode === 'b') dy = B - r.bottom;
      if (dx || dy) shift(b, dx, dy);
    });
    persistAll();
  }

  // --- keyboard: nudge selection, otherwise navigate ---
  window.addEventListener('keydown', e => {
    if (e.target.isContentEditable) { if (e.key === 'Escape') e.target.blur(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { if (editing) { e.preventDefault(); e.shiftKey ? redo() : undo(); } return; }
    if (e.key === 'e' || e.key === 'E') { if (!e.metaKey && !e.ctrlKey) toggleEdit(); return; }
    if (editing && selSet.length && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const st = e.shiftKey ? 10 : 1;
      const dx = { ArrowLeft: -st, ArrowRight: st }[e.key] || 0;
      const dy = { ArrowUp: -st, ArrowDown: st }[e.key] || 0;
      pushHist('nudge');
      selSet.forEach(b => shift(b, dx, dy));
      persistSoon(); return;
    }
    if (editing && selSet.length && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); removeBlock(); return; }
    if (editing && e.key === 'Escape') { select(null); return; }
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); go(idx + 1); }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(idx - 1); }
    if (e.key === 'Home') go(0);
    if (e.key === 'End') go(getSlides().length - 1);
  });

  // --- block ops (operate on the whole selection) ---
  function removeBlock() { if (!selSet.length) return toast('Select a block first'); pushHist(); [...selSet].forEach(b => b.remove()); select(null); persistAll(); }
  function dupBlock() {
    if (!selSet.length) return toast('Select a block first');
    pushHist();
    const clones = selSet.map(b => {
      const c = b.cloneNode(true); c.classList.remove('sel');
      c.querySelectorAll('.ed-handle').forEach(h => h.remove());
      c.dataset.dx = (+(b.dataset.dx || 0) + 24); c.dataset.dy = (+(b.dataset.dy || 0) + 24);
      c.style.transform = `translate(${c.dataset.dx}px, ${c.dataset.dy}px)`;
      b.after(c); return c;
    });
    select(null); clones.forEach(c => select(c, true));
    persistAll();
  }
  function addTextbox() {
    const s = getSlides()[idx]; if (!s) return;
    pushHist();
    const d = document.createElement('div');
    d.className = 'tbox'; d.style.left = '38%'; d.style.top = '44%';
    d.textContent = 'New text — double-click to edit';
    s.appendChild(d); select(d); persistAll();
  }

  // --- shapes ---
  function addShape(kind) {
    const s = getSlides()[idx]; if (!s) return;
    pushHist();
    const d = document.createElement('div');
    d.className = 'shape shape-' + kind;
    d.style.left = '40%'; d.style.top = '40%';
    d.style.color = COLORS[0];
    s.appendChild(d); select(d); persistAll();
  }

  // --- images: insert, replace, drag-drop, paste ---
  let imgpickMode = 'insert';
  function addImageBox(src, slide, clientX, clientY) {
    const s = slide || getSlides()[idx]; if (!s) return;
    pushHist();
    const d = document.createElement('div');
    d.className = 'imgbox';
    if (clientX !== undefined) {
      const r = s.getBoundingClientRect();
      d.style.left = Math.max(0, clientX - r.left - 100) + 'px';
      d.style.top = Math.max(0, clientY - r.top - 60) + 'px';
    } else { d.style.left = '34%'; d.style.top = '30%'; }
    const img = document.createElement('img'); img.src = src;
    d.appendChild(img); s.appendChild(d); select(d); persistAll();
  }
  const readImg = (file, cb) => { const r = new FileReader(); r.onload = () => cb(r.result); r.readAsDataURL(file); };
  document.getElementById('imgpick').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    readImg(f, src => {
      if (imgpickMode === 'replace' && selBlock) {
        const img = selBlock.querySelector('img');
        if (img) { pushHist(); img.src = src; persistAll(); imgpickMode = 'insert'; toast('Image replaced'); return; }
      }
      imgpickMode = 'insert';
      addImageBox(src);
    });
    e.target.value = '';
  });
  deck.addEventListener('dragover', e => { if (editing) e.preventDefault(); });
  deck.addEventListener('drop', e => {
    if (!editing) return;
    e.preventDefault();
    const f = [...e.dataTransfer.files].find(f => f.type.startsWith('image/'));
    if (!f) return;
    const s = (e.target.closest && e.target.closest('.slide')) || getSlides()[idx];
    readImg(f, src => addImageBox(src, s, e.clientX, e.clientY));
  });
  document.addEventListener('paste', e => {
    if (!editing || document.activeElement?.isContentEditable) return;
    const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
    if (!it) return;
    e.preventDefault();
    readImg(it.getAsFile(), src => addImageBox(src));
  });

  // --- z-order ---
  let topZ = 20;
  function toFront() { if (!selSet.length) return toast('Select a block first'); pushHist(); selSet.forEach(b => b.style.zIndex = ++topZ); persistAll(); }
  function toBack() { if (!selSet.length) return toast('Select a block first'); pushHist(); selSet.forEach(b => b.style.zIndex = 1); persistAll(); }

  // --- slide ops ---
  function newSlide() {
    const s = document.createElement('section');
    s.className = 'slide'; s.dataset.sid = 'c' + Math.random().toString(36).slice(2, 9);
    const tpl = document.getElementById('slide-template');
    s.innerHTML = tpl ? tpl.innerHTML : '<div class="kicker">Section</div><h2>New slide</h2><p>Double-click any text to edit. Use ＋T for extra text boxes.</p><div class="slidenum"></div>';
    getSlides()[idx].after(s);
    structural(); go(idx + 1);
  }
  function dupSlide() {
    const cur = getSlides()[idx];
    const t = document.createElement('div'); t.innerHTML = serialize(cur);
    const c = t.firstElementChild; c.dataset.sid = 'c' + Math.random().toString(36).slice(2, 9);
    cur.after(c); structural(); go(idx + 1);
  }
  function moveSlide(dir) {
    const ss = getSlides(); const cur = ss[idx]; const other = ss[idx + dir];
    if (!other) return;
    dir < 0 ? other.before(cur) : other.after(cur);
    structural(); go(idx + dir);
  }
  function delSlide() {
    const ss = getSlides(); if (ss.length <= 1) return toast('Cannot delete the last slide');
    ss[idx].remove(); structural(); go(Math.max(0, idx - 1));
  }
  function structural() { select(null); renumber(); navRender(); persistAll(); }

  // --- save the whole deck back to a self-contained index.html ---
  function saveFile() {
    persistAll();
    const doc = document.documentElement.cloneNode(true);
    doc.querySelector('body').classList.remove('editing');
    doc.querySelectorAll('.sel, .hov').forEach(el => el.classList.remove('sel', 'hov'));
    doc.querySelectorAll('.ed-handle').forEach(el => el.remove());
    doc.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
    const t = doc.querySelector('#toast'); if (t) { t.textContent = ''; t.classList.remove('show'); }
    // stamp a fresh storage namespace so the saved file loads exactly as saved
    doc.dataset.editorNs = (root.dataset.editorNs || 'deck-editor') + '-' + Math.random().toString(36).slice(2, 8);
    const html = '<!DOCTYPE html>\n' + doc.outerHTML;
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'index.html';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Saved to Downloads — replace the deck file with it, or ask Claude to swap it in');
  }

  // --- toolbar ---
  // auto-derive the swatch palette from the deck: its CSS custom properties
  // (brand tokens) first, then the most-used computed colors in the slides
  const toHex = v => {
    const m = v.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return /^#[0-9a-f]{3,8}$/i.test(v) ? v.toLowerCase() : null;
    if (m[4] !== undefined && parseFloat(m[4]) < .99) return null;
    return '#' + [1, 2, 3].map(i => (+m[i]).toString(16).padStart(2, '0')).join('');
  };
  function autoPalette() {
    const out = [];
    const add = h => { if (h && !out.includes(h) && out.length < 8) out.push(h); };
    const probe = document.createElement('div'); document.body.appendChild(probe);
    for (const sheet of document.styleSheets) {
      let rules; try { rules = sheet.cssRules; } catch { continue; }
      for (const r of rules || []) {
        if (!r.style) continue;
        for (const name of r.style) {
          if (!name.startsWith('--') || name.startsWith('--ed-')) continue;
          const v = r.style.getPropertyValue(name).trim();
          if (/gradient|url\(/.test(v)) continue;
          probe.style.color = ''; probe.style.color = v;
          if (probe.style.color) add(toHex(getComputedStyle(probe).color));
        }
      }
    }
    probe.remove();
    const counts = {};
    [...document.querySelectorAll('.slide *')].slice(0, 600).forEach(el => {
      const cs = getComputedStyle(el);
      [cs.color, cs.backgroundColor].forEach(v => { const h = toHex(v); if (h) counts[h] = (counts[h] || 0) + 1; });
    });
    Object.keys(counts).sort((a, b) => counts[b] - counts[a]).forEach(add);
    ['#212529', '#ffffff'].forEach(h => { if (!out.includes(h)) out.push(h); });
    return out.length > 2 ? out : ['#111111', '#555555', '#0055aa', '#cc4400', '#ffffff'];
  }
  const COLORS = root.dataset.editorColors ? root.dataset.editorColors.split(',').map(c => c.trim()) : autoPalette();
  const sw = document.getElementById('swatches');
  COLORS.forEach(c => {
    const b = document.createElement('button');
    b.className = 'swatch'; b.style.background = c; b.title = c;
    b.dataset.color = c; sw.appendChild(b);
  });
  const editingText = () => document.activeElement?.isContentEditable ? document.activeElement : null;
  function fmt(cmd, val) { document.execCommand('styleWithCSS', false, true); document.execCommand(cmd, false, val); persistSoon(); }

  // --- free color picker (applies to text selection or selected blocks) ---
  const cp = document.getElementById('cpick');
  if (/^#[0-9a-f]{6}$/i.test(COLORS[0])) cp.value = COLORS[0];
  let cpRange = null, cpEl = null;
  cp.addEventListener('mousedown', () => {
    cpEl = editingText();
    const sel = window.getSelection();
    cpRange = (cpEl && sel.rangeCount) ? sel.getRangeAt(0).cloneRange() : null;
  });
  cp.addEventListener('input', e => {
    const c = e.target.value;
    if (cpRange && cpEl) {
      pushHist('cpick');
      // the picker steals focus, which ends the text-edit session — reopen it briefly
      if (!cpEl.isContentEditable) cpEl.setAttribute('contenteditable', 'true');
      cpEl.focus();
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(cpRange);
      fmt('foreColor', c);
      cpEl.removeAttribute('contenteditable');
      persistSoon();
    } else if (selSet.length) {
      pushHist('cpick');
      selSet.forEach(b => b.style.color = c);
      persistSoon();
    } else toast('Select a block or some text first');
  });
  cp.addEventListener('change', () => { cpRange = null; cpEl = null; persistAll(); });

  // --- slide background color (applies to the current slide) ---
  const bg = document.getElementById('bgpick');
  bg.addEventListener('mousedown', () => {
    const c = toHex(getComputedStyle(getSlides()[idx]).backgroundColor);
    if (c && /^#[0-9a-f]{6}$/i.test(c)) bg.value = c;
  });
  bg.addEventListener('input', e => {
    const s = getSlides()[idx]; if (!s) return;
    pushHist('slidebg');
    s.style.background = e.target.value;
    persistSoon();
  });
  bg.addEventListener('change', persistAll);

  // --- font picker: standard webfonts, Google Fonts injected on demand ---
  const FONTS = [
    ['Deck default', '', ''],
    ['Inter', 'google', 'sans-serif'],
    ['Poppins', 'google', 'sans-serif'],
    ['Montserrat', 'google', 'sans-serif'],
    ['Roboto', 'google', 'sans-serif'],
    ['Lora', 'google', 'serif'],
    ['Playfair Display', 'google', 'serif'],
    ['Georgia', 'system', 'serif'],
    ['Helvetica', 'system', 'sans-serif'],
    ['Courier New', 'system', 'monospace'],
  ];
  (root.dataset.editorFonts || '').split(',').map(f => f.trim()).filter(Boolean).reverse()
    .forEach(f => { if (!FONTS.some(x => x[0] === f)) FONTS.splice(1, 0, [f, 'google', 'sans-serif']); });
  const fp = document.getElementById('fontpick');
  FONTS.forEach(([name]) => {
    const o = document.createElement('option');
    o.value = name; o.textContent = name; o.style.fontFamily = name || 'inherit';
    fp.appendChild(o);
  });
  function ensureFont(name) {
    const f = FONTS.find(x => x[0] === name);
    if (!f || f[1] !== 'google') return;
    if (document.fonts && [...document.fonts].some(x => x.family.replace(/['"]/g, '') === name)) return;
    const id = 'edfont-' + name.replace(/\s+/g, '-').toLowerCase();
    if (document.getElementById(id)) return;
    const l = document.createElement('link');
    l.id = id; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + name.replace(/ /g, '+') + ':wght@400;600;700;800&display=swap';
    document.head.appendChild(l);
  }
  let fpRange = null, fpEl = null;
  fp.addEventListener('mousedown', () => {
    fpEl = editingText();
    const sel = window.getSelection();
    fpRange = (fpEl && sel.rangeCount) ? sel.getRangeAt(0).cloneRange() : null;
  });
  fp.addEventListener('change', e => {
    const name = e.target.value;
    const f = FONTS.find(x => x[0] === name);
    const fam = name === 'Deck default' ? '' : `"${name}", ${f ? f[2] : 'sans-serif'}`;
    if (name !== 'Deck default') ensureFont(name);
    if (fpRange && fpEl) {
      pushHist();
      if (!fpEl.isContentEditable) fpEl.setAttribute('contenteditable', 'true');
      fpEl.focus();
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(fpRange);
      if (fam) fmt('fontName', name); else document.execCommand('removeFormat');
      fpEl.removeAttribute('contenteditable');
      persistAll();
    } else if (selSet.length) {
      pushHist();
      selSet.forEach(b => b.style.fontFamily = fam);
      persistAll();
    } else toast('Select a block or some text first');
    fpRange = null; fpEl = null;
  });
  const armable = {};
  document.getElementById('topbar').addEventListener('mousedown', e => { if (!/^(INPUT|SELECT|OPTION)$/.test(e.target.tagName)) e.preventDefault(); });
  document.getElementById('topbar').addEventListener('click', e => {
    const sb = e.target.closest('.swatch');
    if (sb) {
      if (editingText()) fmt('foreColor', sb.dataset.color);
      else if (selSet.length) { selSet.forEach(b => b.style.color = sb.dataset.color); persistAll(); }
      else toast('Select a block or some text first');
      return;
    }
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const act = btn.dataset.act;
    const arm = () => { if (armable[act]) { armable[act] = false; btn.classList.remove('armed'); return true; } armable[act] = true; btn.classList.add('armed'); setTimeout(() => { armable[act] = false; btn.classList.remove('armed'); }, 2500); return false; };
    switch (act) {
      case 'bold': editingText() ? fmt('bold') : toast('Double-click into text and select it first'); break;
      case 'italic': editingText() ? fmt('italic') : toast('Double-click into text and select it first'); break;
      case 'underline': editingText() ? fmt('underline') : toast('Double-click into text and select it first'); break;
      case 'bigger': case 'smaller': {
        const els = editingText() ? [editingText()] : selSet;
        if (!els.length) { toast('Select a block first'); break; }
        els.forEach(el => {
          const cur = parseFloat(getComputedStyle(el).fontSize);
          el.style.fontSize = (cur * (act === 'bigger' ? 1.12 : 0.9)).toFixed(1) + 'px';
        });
        persistAll(); break;
      }
      case 'alignL': case 'alignC': case 'alignR': {
        const els = editingText() ? [editingText()] : selSet;
        if (!els.length) { toast('Select a block first'); break; }
        els.forEach(el => el.style.textAlign = { alignL: 'left', alignC: 'center', alignR: 'right' }[act]);
        persistAll(); break;
      }
      case 'oal': alignSel('l'); break;
      case 'oac': alignSel('c'); break;
      case 'oar': alignSel('r'); break;
      case 'oat': alignSel('t'); break;
      case 'oam': alignSel('m'); break;
      case 'oab': alignSel('b'); break;
      case 'list': editingText() ? fmt('insertUnorderedList') : toast('Double-click into text first'); break;
      case 'textbox': addTextbox(); break;
      case 'image': imgpickMode = 'insert'; document.getElementById('imgpick').click(); break;
      case 'replaceimg':
        if (selBlock && selBlock.querySelector('img')) { imgpickMode = 'replace'; document.getElementById('imgpick').click(); }
        else toast('Select an image first');
        break;
      case 'shape-rect': case 'shape-ellipse': case 'shape-line': case 'shape-arrow': addShape(act.slice(6)); break;
      case 'tofront': toFront(); break;
      case 'toback': toBack(); break;
      case 'dupblock': dupBlock(); break;
      case 'delblock': removeBlock(); break;
      case 'undo': undo(); break;
      case 'redo': redo(); break;
      case 'save': saveFile(); break;
      case 'newslide': newSlide(); break;
      case 'dupslide': dupSlide(); break;
      case 'upslide': moveSlide(-1); break;
      case 'downslide': moveSlide(1); break;
      case 'delslide': if (arm()) delSlide(); else toast('Click ✕ again to delete this slide'); break;
      case 'reset': if (arm()) { store.keys().forEach(k => localStorage.removeItem(k)); location.reload(); } else toast('Click ⟲ again to reset the whole deck to the original'); break;
      case 'done': toggleEdit(); break;
    }
  });

  renumber();
})();
