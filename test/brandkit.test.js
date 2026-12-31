'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { B, jsPDF, ready } = require('./load.js');
const { problems, extremes, inkBox, hit, inside } = require('./overlap.js');
const C = B.color, M = B.model;
const has = (cmd) => !spawnSync(cmd, ['-v']).error;
test.before(() => ready);

test('contrast matches published WCAG values and never rounds up', () => {
  assert.equal(C.ratio('#000000', '#ffffff'), '21.00'); assert.equal(C.ratio('#767676', '#ffffff'), '4.54'); assert.equal(C.ratio('#777777', '#ffffff'), '4.47');
  assert.equal(C.grade(4.49), 'Large text'); assert.equal(C.grade(4.5), 'AA');
});
test('OKLCH round trip is exact for sRGB colours', () => { for (const h of ['#ff0000', '#00ff00', '#0000ff', '#2f5d50', '#808080', '#ffffff', '#000000', '#fedcba']) assert.equal(C.fromOklch(C.toOklch(h)), h); });
test('hex input', () => { assert.equal(C.parse(' #AbC '), '#aabbcc'); assert.equal(C.parse('112233'), '#112233'); for (const x of ['', '#12', 'red', '#12345g', null, 'url(x)']) assert.equal(C.parse(x), null); });
test('v0.1 regressions: a grey brand stays grey; complementary secondary and accent have different hues', () => {
  for (const h of Object.values(C.palette('#808080', 'analogous'))) assert.ok(C.toOklch(h).c < 0.01, h);
  const p = C.palette('#a46e54', 'complementary'), d = Math.abs(C.toOklch(p.secondary).h - C.toOklch(p.accent).h); assert.ok(Math.min(d, 360 - d) > 30);
});
test('generated palettes always have readable text', () => {
  for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) for (const h of Object.keys(C.HARMONIES)) { const p = C.palette(C.toHex([r / 255, g / 255, b / 255]), h); assert.ok(C.contrast(p.text, p.surface) >= 7, JSON.stringify(p)); }
});
test('contrast fix reaches the target and keeps the hue', () => {
  const f = C.fix('#81c4cf', '#ffffff', 4.5); assert.ok(C.contrast(f, '#ffffff') >= 4.5); assert.ok(Math.abs(C.toOklch(f).h - C.toOklch('#81c4cf').h) < 6); assert.equal(C.fix('#808080', '#777777', 7), null);
});
test('scales run from light to dark and contain the brand colour', () => {
  for (const h of ['#2f5d50', '#ffee00', '#000000', '#ffffff']) { const s = C.scale(h); assert.equal(s.length, 11); assert.equal(s.filter((x) => x.base)[0].hex, h); }
  const l = C.scale('#2f5d50').map((x) => C.toOklch(x.hex).l); assert.ok(l.every((v, i) => !i || v < l[i - 1]));
});

test('normalise repairs hostile and broken documents', () => {
  for (const x of [null, 1, 'x', [], {}, { colors: { primary: 'url(javascript:1)' }, type: { heading: '__proto__', base: NaN, ratio: 'constructor' }, mark: { shape: 'toString', letters: 5 }, book: { pages: [{ id: 'cover' }, { id: 'cover' }, { id: 'evil' }, null] }, locks: 'x' }]) {
    const b = M.normalise(x); assert.match(b.colors.primary, /^#[0-9a-f]{6}$/); assert.ok(M.FONTS[b.type.heading]); assert.equal(b.book.pages.length, Object.keys(M.PAGES).length); assert.equal(B.book.pages(b).length > 0, true);
  }
  assert.deepEqual(M.normalise(M.defaults()), M.defaults());
});
test('project files round-trip; v0.1 exports open; other files are refused', () => {
  const b = M.defaults(); b.name = 'Їжак & Söhne'; assert.deepEqual(M.open(JSON.stringify(b)), b);
  const old = M.open(JSON.stringify({ name: 'Old', tagline: 'T', colors: { primary: '#a46e54', secondary: '#111111', accent: '#222222', surface: '#ffffff', text: '#000000' }, font: 'Georgia, serif' })); assert.equal(old.type.body, 'literata'); assert.equal(old.colors.accent, '#222222');
  for (const x of ['x', '{}', 'null', '{"format":"brandkit","version":3}']) assert.throws(() => M.open(x));
});
test('locked colours survive a new palette', () => { const b = M.defaults(); b.locks = ['accent']; b.colors.accent = '#123456'; const r = M.regenerate({ ...b, harmony: 'triadic' }); assert.equal(r.colors.accent, '#123456'); assert.notEqual(r.colors.secondary, b.colors.secondary); });
test('undo groups typing and redo is dropped after a new change', () => {
  const h = new M.History(0); h.push(1, 'a'); h.push(2, 'a'); assert.equal(h.undo(), 0); assert.equal(h.redo(), 2); h.undo(); h.push(5); assert.equal(h.canRedo, false); for (let i = 0; i < 300; i++) h.push(i); assert.ok(h.list.length <= 100); assert.equal(h.state, 299);
});

test('DTCG tokens follow the 2025.10 value shapes and references resolve', () => {
  const t = JSON.parse(B.tokens.json(M.defaults()));
  assert.deepEqual(t.color.primary.$value, { colorSpace: 'srgb', components: [0.1843, 0.3647, 0.3137], hex: '#2f5d50' }); assert.deepEqual(t.space['2'].$value, { value: 8, unit: 'px' });
  const ref = t.typography.h1.$value.fontFamily.slice(1, -1).split('.').reduce((o, k) => o[k], t); assert.deepEqual(ref.$value, ['Manrope', 'sans-serif']);
  (function walk(o) { for (const [k, v] of Object.entries(o)) { assert.ok(!/[.{}]/.test(k)); if (v && typeof v === 'object' && !Array.isArray(v) && k !== '$value') walk(v); } })(t);
});
test('CSS cannot be broken by a brand name', () => { const b = M.defaults(); b.name = '*/ body{display:none} /*'; for (const f of ['css', 'tailwind']) assert.equal(B.tokens[f](b).split('*/').length, 2); });

test('SVG files are self-contained outlines with escaped names', () => {
  const b = M.defaults(); b.name = '<script>&"Ґ'; for (const k of ['full', 'mark', 'name']) for (const s of Object.keys(B.logo.schemes)) { const x = B.book.logoSvg(b, k, s); assert.ok(!/<script|<text|font-family|href|NaN|Infinity|undefined/.test(x), k + s); assert.match(x, /viewBox="0 0 [\d.]+ [\d.]+"/); }
  assert.match(B.book.logoSvg(b, 'full', 'white'), /<mask/);
});
test('pages stay inside the sheet with long, empty and Cyrillic text', () => {
  const long = M.defaults(); long.name = 'Найдовша назва бренду, яку можна придумати для тесту'; long.tagline = 'W'.repeat(120); long.book.story = 'слово '.repeat(150); long.book.voice = Array(12).fill('Довге пояснення: ' + 'текст '.repeat(5)).join('\n'); long.book.dos = Array(14).fill('Правило номер ' + 'x'.repeat(20)).join('\n'); long.book.donts = 'x'.repeat(600); long.book.logoNote = 'y '.repeat(200); long.type.heading = 'unbounded'; long.type.base = 24; long.type.ratio = 1.5; long.space = 12; long.radius = 40; long.mark.letters = 'ЩЮЖ';
  const empty = M.defaults(); empty.name = empty.tagline = empty.mark.letters = ''; Object.assign(empty.book, { story: '', voice: '', dos: '', donts: '', logoNote: '' }); const bare = M.defaults(); bare.mark.shape = 'none';
  for (const raw of [M.defaults(), long, empty, bare]) for (const p of B.book.pages(M.normalise(raw))) for (const o of p.ops) if (o.t === 'text') {
    const w = B.fonts.width(o.font, o.weight, o.text, o.size); assert.ok(o.x >= 0 && o.x + w <= B.book.W + 1 && o.y > 0 && o.y <= B.book.H, `${p.id}: "${o.text.slice(0, 30)}" ${Math.round(o.x + w)},${Math.round(o.y)}`); assert.ok(o.size > 4, `${p.id} size ${o.size}`);
  }
});
test('file names are plain ASCII', () => { for (const [a, b] of [['Кава Львів', 'kava-lviv'], ['Їжак і Ґава', 'yizhak-i-gava'], ['Згурський', 'zghurskyi'], ['Söhne & Café', 'sohne-cafe'], ['漢字', 'brand'], ['../../x', 'x']]) assert.equal(M.slug(a), b); });
test('missing characters are detected', () => { assert.deepEqual(B.fonts.missing('inter', 'Aї漢 €₴'), ['漢']); });

test('PDF: page count, embedded fonts and searchable Ukrainian text', { skip: !['pdftotext', 'pdfinfo', 'pdffonts'].every(has) && 'poppler is not installed' }, () => {
  const b = M.defaults(); b.name = 'Їжак і Ґава'; b.book.pages[3].on = false; const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'brandkit-')), 'x.pdf');
  try {
    fs.writeFileSync(f, Buffer.from(B.book.pdf(b, jsPDF))); const run = (c, ...a) => execFileSync(c, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    assert.match(run('pdfinfo', f), /Pages:\s+10\n/); assert.match(run('pdfinfo', f), /Page size:\s+842 x 595/); assert.match(run('pdftotext', f, '-'), /Їжак і Ґава[\s\S]*АБВГҐДЕЄЖЗИІЇЙ/);
    const fonts = run('pdffonts', f).split('\n').slice(2).filter((l) => /inter|manrope/i.test(l)); assert.ok(fonts.length >= 3 && fonts.every((l) => / yes /.test(l)), fonts.join('\n'));
  } finally { fs.rmSync(path.dirname(f), { recursive: true, force: true }); }
});
test('ZIP opens in unzip and holds every file', { skip: !has('unzip') && 'unzip is not installed' }, async () => {
  const files = B.book.files({ ...M.defaults(), name: 'Їжак' }, jsPDF), f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'brandkit-')), 'x.zip');
  try { fs.writeFileSync(f, Buffer.from(await B.zip(files).arrayBuffer())); assert.match(execFileSync('unzip', ['-t', f], { encoding: 'utf8' }), /No errors/); assert.equal(files.length, 5 + 12 + 11); assert.equal(new Set(files.map((x) => x[0])).size, files.length); } finally { fs.rmSync(path.dirname(f), { recursive: true, force: true }); }
});

test('nothing overlaps on any page, with every text at its limit and every range at its ends', () => {
  for (const [name, brand] of extremes()) for (const page of B.book.pages(brand)) assert.deepEqual(problems(page), [], name);
});
test('no drawn text contains a line break, which PDF and SVG would treat differently', () => { for (const [name, brand] of extremes()) for (const p of B.book.pages(brand)) for (const o of p.ops) assert.ok(o.t !== 'text' || !/\n/.test(o.text), `${name}: ${p.id}`); });
test('the overlap check itself finds collisions', () => {
  const page = B.book.pages(M.defaults()).find((p) => p.id === 'layout'); page.text('On top of the button', 500, 480, 13); assert.ok(problems(page).length);
});
test('layout sample stays inside its card at every spacing', () => {
  for (const [name, brand] of extremes()) {
    const page = B.book.pages(brand).find((p) => p.id === 'layout'), boxes = page.ops.map((o) => ({ ...inkBox(o), o })), at = boxes.findIndex((b) => b.label === '"In use"');
    const [card, picture, ...rest] = boxes.slice(at + 1), button = rest.find((b) => b.o.t === 'path');
    assert.equal(card.h, 366); for (const b of [picture, ...rest]) assert.ok(inside(b, card), `${name}: ${b.label}`);
    assert.ok(!hit(picture, button), name); assert.ok(picture.h >= 60, name);
  }
});
test('cut text is reported, shortened samples are not', () => {
  const cut = (book) => B.book.pages(M.normalise({ ...M.defaults(), book: { ...M.defaults().book, ...book } })).filter((p) => p.cut).map((p) => p.id);
  assert.deepEqual(cut({}), []); assert.deepEqual(cut({ story: 'Ordinary words. '.repeat(56) }), []); assert.deepEqual(cut({ dos: 'x\n'.repeat(300) }), ['rules']);
});
test('text without spaces wraps quickly and completely', () => {
  const word = 'WiЩ1'.repeat(225), t = performance.now(), lines = B.fonts.wrap('unbounded', 700, word, 6, 300);
  assert.equal(lines.join(''), word); assert.ok(lines.every((l) => B.fonts.width('unbounded', 700, l, 6) <= 300)); assert.ok(performance.now() - t < 2000);
});
