(function () {
  'use strict';
  const B = globalThis.BrandKit, M = B.model, C = B.color, $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k !== null && k !== undefined)); return n; };
  const STORE = 'brandkit.project.v2';
  let history, wait = 0;

  function say(message, error) { $('status').textContent = message; $('status').classList.toggle('error', !!error); }
  const brand = () => history.state;
  const read = (path) => path.split('.').reduce((o, k) => o[k], brand());
  function change(path, value, key) {
    const next = structuredClone(brand()), keys = path.split('.'), last = keys.pop();
    keys.reduce((o, k) => o[k], next)[last] = value; commit(next, key || path);
  }
  function commit(next, key) { history.push(M.normalise(next), key); store(); refresh(); }
  function store() { try { localStorage.setItem(STORE, JSON.stringify(brand())); } catch { /* storage is optional */ } }

  // ---------------------------------------------------------------- draw
  async function refresh() {
    const run = ++wait, b = brand();
    try { await Promise.all([B.fonts.load(b.type.heading), B.fonts.load(b.type.body)]); } catch (e) { return say(e.message, true); }
    if (run !== wait) return; // a newer change is already being drawn
    drawControls(b); drawSheets(b);
  }
  const svgNode = (markup) => document.importNode(new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement, true);

  function drawSheets(b) {
    const pages = B.book.pages(b), box = $('sheets'), cut = pages.filter((p) => p.cut).map((p) => p.title);
    $('cut').hidden = !cut.length; $('cut').textContent = cut.length ? `Too much text to fit. It ends with … on: ${cut.join(', ')}` : '';
    while (box.children.length > pages.length) box.lastChild.remove();
    pages.forEach((p, i) => {
      const markup = B.book.svg(p); let sheet = box.children[i];
      if (!sheet) { sheet = el('div', { className: 'sheet' }); box.append(sheet); }
      if (sheet.markup === markup) return;
      const save = el('button', { type: 'button', textContent: 'SVG' }); save.setAttribute('aria-label', `Download page ${p.title} as SVG`);
      save.onclick = () => download(`${M.slug(brand().name)}-${p.id}.svg`, markup, 'image/svg+xml');
      sheet.replaceChildren(svgNode(markup), save); sheet.markup = markup;
    });
    if (!pages.length) box.append(el('p', { textContent: 'All pages are turned off. Turn some on under Book.' }));
  }

  function drawControls(b) {
    document.querySelectorAll('[data-path]').forEach((n) => { const v = String(read(n.dataset.path)); if (document.activeElement !== n && n.value !== v) { n.value = v; n.removeAttribute('aria-invalid'); } });
    if (document.activeElement !== $('harmony')) $('harmony').value = b.harmony;
    $('undo').disabled = !history.canUndo; $('redo').disabled = !history.canRedo;
    for (const role of Object.keys(M.ROLES)) {
      $('c-' + role).value = b.colors[role]; if (document.activeElement !== $('h-' + role)) { $('h-' + role).value = b.colors[role]; $('h-' + role).removeAttribute('aria-invalid'); }
      if ($('l-' + role)) $('l-' + role).checked = b.locks.includes(role);
    }
    $('shapes').querySelectorAll('button').forEach((n) => { n.setAttribute('aria-pressed', String(n.dataset.shape === b.mark.shape)); });
    $('logo-kind').disabled = b.mark.shape === 'none';
    drawPairs(b); drawPages(b);
    $('tokens').textContent = B.tokens[$('format').value](b);
    const missing = (id, text) => B.fonts.missing(id, text), bad = Array.from(new Set([...missing(b.type.heading, b.name + b.mark.letters), ...missing(b.type.body, b.tagline + b.book.story + b.book.voice + b.book.dos + b.book.donts + b.book.logoNote)]));
    $('glyphs').hidden = !bad.length; $('glyphs').textContent = bad.length ? `The chosen typefaces have no sign for: ${bad.slice(0, 12).join(' ')}` : '';
  }

  const PAIRS = [['text', 'surface', 4.5, 'Text on Surface'], ['primary', 'surface', 4.5, 'Primary on Surface'], ['secondary', 'surface', 4.5, 'Secondary on Surface'], ['surface', 'primary', 4.5, 'Surface on Primary'], ['text', 'accent', 4.5, 'Text on Accent']];
  function drawPairs(b) {
    $('pairs').replaceChildren(...PAIRS.map(([fg, bg, need, label]) => {
      const r = Number(C.ratio(b.colors[fg], b.colors[bg])), ok = r >= need, sample = el('b', { textContent: 'Aa' }); sample.style.color = b.colors[fg]; sample.style.background = b.colors[bg];
      const target = fg === 'surface' ? bg : fg, fixed = ok ? null : C.fix(b.colors[target], b.colors[target === fg ? bg : fg], need);
      const button = fixed && !b.locks.includes(target) ? el('button', { type: 'button', textContent: 'Fix' }) : null;
      if (button) { button.setAttribute('aria-label', `Fix ${label}`); button.onclick = () => { change('colors.' + target, fixed, 'fix-' + target); say(`${M.ROLES[target]} changed to ${fixed.toUpperCase()}.`); $('h-' + target).focus(); }; }
      return el('div', { className: 'pair' }, sample, el('span', {}, label, el('br'), el('span', { className: ok ? 'good' : 'bad', textContent: `${r.toFixed(2)}:1, ${ok ? 'passes ' + C.grade(r) : 'needs 4.5:1'}` })), button);
    }));
  }
  function drawPages(b) {
    const move = (i, d) => { const next = structuredClone(b), [p] = next.book.pages.splice(i, 1); next.book.pages.splice(i + d, 0, p); commit(next); };
    const focused = document.activeElement?.dataset?.key;
    $('pages').replaceChildren(...b.book.pages.map((p, i) => {
      const box = el('input', { type: 'checkbox', checked: p.on }); box.dataset.key = p.id; box.onchange = () => { const next = structuredClone(b); next.book.pages[i].on = box.checked; commit(next); };
      const up = el('button', { type: 'button', textContent: 'Up', disabled: i === 0 }), down = el('button', { type: 'button', textContent: 'Down', disabled: i === b.book.pages.length - 1 });
      up.dataset.key = p.id + '-up'; down.dataset.key = p.id + '-down'; up.setAttribute('aria-label', `Move ${M.PAGES[p.id]} up`); down.setAttribute('aria-label', `Move ${M.PAGES[p.id]} down`);
      up.onclick = () => move(i, -1); down.onclick = () => move(i, 1);
      return el('li', {}, el('label', { className: 'check' }, box, M.PAGES[p.id]), up, down);
    }));
    if (focused) $('pages').querySelector(`[data-key="${focused}"]`)?.focus();
  }

  // ------------------------------------------------------------- exports
  function download(name, data, type) { const a = el('a', { href: URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  let pdfLibrary;
  const jspdf = () => (pdfLibrary ||= new Promise((ok, no) => { const s = el('script', { src: 'vendor/jspdf.umd.min.js' }); s.onload = () => ok(globalThis.jspdf.jsPDF); s.onerror = () => { pdfLibrary = null; no(new Error('Could not load the PDF library')); }; document.head.append(s); }));
  async function build(button, make) {
    button.disabled = true; say('Preparing the file');
    try { const [name, data, type] = await make(await jspdf()); download(name, data, type); say(`${name} is ready.`); } catch (e) { say(e.message, true); } finally { button.disabled = false; }
  }

  // --------------------------------------------------------------- setup
  const options = (id, entries) => $(id).replaceChildren(...entries.map(([value, textContent]) => el('option', { value, textContent })));
  options('harmony', Object.entries(C.HARMONIES).map(([id, [label]]) => [id, label]));
  options('heading', Object.entries(M.FONTS).map(([id, [n]]) => [id, n])); options('body', Object.entries(M.FONTS).map(([id, [n]]) => [id, n]));
  options('ratio', Object.entries(M.RATIOS).sort((a, b) => a[0] - b[0]).map(([v, n]) => [v, `${v} ${n}`]));
  $('shapes').append(...Object.entries(M.MARKS).map(([id, label]) => {
    const b = el('button', { type: 'button', title: label }); b.dataset.shape = id;
    if (id === 'none') b.textContent = label;
    else { b.setAttribute('aria-label', label); const d = B.logo.shape(id, 0, 0, 100).map((c) => c[0] + c.slice(1).join(' ')).join(''); b.append(svgNode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${d}" fill="#141414"/></svg>`)); }
    b.onclick = () => change('mark.shape', id); return b;
  }));
  $('roles').append(...Object.entries(M.ROLES).map(([role, label]) => {
    const color = el('input', { type: 'color', id: 'c-' + role }), hex = el('input', { id: 'h-' + role, maxLength: 7, spellcheck: false });
    color.setAttribute('aria-label', label + ' colour picker'); color.oninput = () => change('colors.' + role, color.value);
    hex.oninput = () => { const v = C.parse(hex.value); hex.setAttribute('aria-invalid', String(!v)); if (v) change('colors.' + role, v); };
    hex.onblur = () => { hex.value = brand().colors[role]; hex.removeAttribute('aria-invalid'); };
    let lock = el('span', {});
    if (role !== 'primary') { const box = el('input', { type: 'checkbox', id: 'l-' + role }); box.onchange = () => change('locks', box.checked ? brand().locks.concat(role) : brand().locks.filter((r) => r !== role)); lock = el('label', { className: 'check' }, box, 'Lock'); box.setAttribute('aria-label', `Lock ${label}`); }
    return el('div', { className: 'role' }, color, el('label', { htmlFor: 'h-' + role, textContent: label }), hex, lock);
  }));
  document.querySelectorAll('[data-path]').forEach((n) => {
    const key = n.dataset.path.split('.').pop(); if (M.TEXT[key]) n.maxLength = M.TEXT[key]; if (key === 'letters') n.maxLength = 3;
    n.addEventListener(n.tagName === 'SELECT' ? 'change' : 'input', () => {
      if (!('number' in n.dataset)) return change(n.dataset.path, n.value);
      const v = n.valueAsNumber ?? Number(n.value), number = n.tagName === 'SELECT' ? Number(n.value) : v, ok = Number.isFinite(number) && n.checkValidity();
      n.setAttribute('aria-invalid', String(!ok)); if (ok) change(n.dataset.path, number); else if (n.min) say(`Enter a number from ${n.min} to ${n.max}.`, true);
    });
    n.addEventListener('blur', () => { n.value = read(n.dataset.path); n.removeAttribute('aria-invalid'); });
  });

  const tabs = Array.from(document.querySelectorAll('[role=tab]'));
  function show(tab) { tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; $(t.getAttribute('aria-controls')).hidden = !on; }); }
  tabs.forEach((t, i) => { t.onclick = () => show(t); t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; show(n); n.focus(); } }; });
  show(tabs[0]);

  const applyScheme = () => options('logo-scheme', Object.entries(B.logo.schemes).map(([id, make]) => [id, make(brand()).label]));
  $('harmony').onchange = () => commit(M.regenerate({ ...brand(), harmony: $('harmony').value }));
  $('generate').onclick = () => { commit(M.regenerate(brand())); say('Palette generated.'); };
  $('undo').onclick = () => { history.undo(); store(); refresh(); }; $('redo').onclick = () => { history.redo(); store(); refresh(); };
  addEventListener('keydown', (e) => { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); document.activeElement?.blur(); $(k === 'y' || e.shiftKey ? 'redo' : 'undo').click(); } });
  $('new').onclick = () => { commit(M.defaults()); say('Started from the example brand. Undo brings your work back.'); };
  $('open').onclick = () => $('file').click();
  $('file').onchange = async () => { const f = $('file').files[0]; $('file').value = ''; if (!f) return; try { if (f.size > 1e6) throw new Error('This file is too large for a project'); commit(M.open(await f.text())); say(`${f.name} opened.`); } catch (e) { say(e.message + '.', true); } };
  $('save').onclick = () => { download(`${M.slug(brand().name)}.brandkit.json`, JSON.stringify(brand(), null, 2), 'application/json'); say('Project saved. Open this file later to continue.'); };
  $('logo-svg').onclick = () => { const kind = brand().mark.shape === 'none' ? 'full' : $('logo-kind').value, s = $('logo-scheme').value; download(`${M.slug(brand().name)}-${kind}-${s}.svg`, B.book.logoSvg(brand(), kind, s), 'image/svg+xml'); };
  $('pdf').onclick = () => build($('pdf'), (lib) => [`${M.slug(brand().name)}-brand-book.pdf`, B.book.pdf(brand(), lib), 'application/pdf']);
  $('zip').onclick = () => build($('zip'), (lib) => [`${M.slug(brand().name)}-brandkit.zip`, B.zip(B.book.files(brand(), lib)), 'application/zip']);
  $('format').onchange = () => { $('tokens').textContent = B.tokens[$('format').value](brand()); };
  $('tokens-copy').onclick = async () => { try { await navigator.clipboard.writeText($('tokens').textContent); say('Tokens copied.'); } catch { getSelection().selectAllChildren($('tokens')); say('Press Ctrl+C or Cmd+C to copy the selected tokens.'); } };
  $('tokens-save').onclick = () => { const f = $('format').value; download({ css: 'tokens.css', tailwind: 'tailwind.css', json: 'tokens.json' }[f], $('tokens').textContent, f === 'json' ? 'application/json' : 'text/css'); };
  $('vision').onchange = () => { $('sheets').style.filter = $('vision').value ? `url(#${$('vision').value})` : ''; };
  $('overview').onclick = () => { const on = $('sheets').classList.toggle('grid'); $('overview').setAttribute('aria-pressed', String(on)); };

  let start; try { start = JSON.parse(localStorage.getItem(STORE)); } catch { start = null; }
  history = new M.History(start ? M.normalise(start) : M.defaults()); applyScheme(); refresh();
})();
