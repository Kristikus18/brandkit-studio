/* The brand document: defaults, validation, history. No DOM. */
(function (B) {
  'use strict';
  const ROLES = { primary: 'Primary', secondary: 'Secondary', accent: 'Accent', surface: 'Surface', text: 'Text' };
  const FONTS = { inter: ['Inter', 'sans-serif'], manrope: ['Manrope', 'sans-serif'], montserrat: ['Montserrat', 'sans-serif'], unbounded: ['Unbounded', 'sans-serif'], literata: ['Literata', 'serif'], jetbrainsmono: ['JetBrains Mono', 'monospace'] };
  const RATIOS = { 1.125: 'Major second', 1.2: 'Minor third', 1.25: 'Major third', 1.333: 'Perfect fourth', 1.5: 'Perfect fifth' };
  const MARKS = { circle: 'Circle', square: 'Square', arch: 'Arch', leaf: 'Leaf', hexagon: 'Hexagon', none: 'No symbol' };
  const PAGES = { cover: 'Cover', story: 'Story and voice', logo: 'Logo', backgrounds: 'Logo on colour', colors: 'Colours', scales: 'Colour scales', contrast: 'Contrast', type: 'Typefaces', scale: 'Type scale', layout: 'Spacing and corners', rules: 'Do and don’t' };
  const TEXT = { name: 60, tagline: 120, story: 900, voice: 500, logoNote: 400, dos: 600, donts: 600 };

  const defaults = () => ({
    format: 'brandkit', version: 2, name: 'Forma Studio', tagline: 'Design with intention.', harmony: 'complementary',
    colors: B.color.palette('#2f5d50', 'complementary'), locks: [],
    type: { heading: 'manrope', body: 'inter', headingWeight: 700, base: 16, ratio: 1.25, lineHeight: 1.5 },
    space: 4, radius: 8, mark: { shape: 'arch', letters: 'F' },
    book: {
      story: 'Forma Studio designs furniture and interiors for small public places: libraries, clinics, waiting rooms. We start with how a room is used at its busiest hour.',
      voice: 'Plain: short sentences, everyday words\nExact: name the material, the size, the date\nWarm: speak to one person',
      logoNote: 'Use the logo with the symbol wherever the brand appears for the first time. Use the symbol alone only where the name is already visible.',
      dos: 'Give the logo room to breathe\nUse Primary for one main action per view\nCheck contrast before publishing',
      donts: 'Stretch, rotate or outline the logo\nPlace text on Accent without checking contrast\nAdd colours outside this palette',
      pages: Object.keys(PAGES).map((id) => ({ id, on: true })),
    },
  });

  const pick = (v, options, fallback) => (Object.hasOwn(options, v) ? v : fallback);
  const num = (v, lo, hi, fallback) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);
  const str = (v, max, fallback) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').slice(0, max) : fallback);

  const oneLine = (v, max, fallback) => str(v, max, fallback).replace(/\n/g, ' ');

  /** Turns any object into a valid document. Unknown and unsafe values fall back to defaults. */
  function normalise(input) {
    const d = defaults(), i = input && typeof input === 'object' ? input : {}, t = i.type || {}, m = i.mark || {}, k = i.book || {};
    const out = { ...d, name: oneLine(i.name, TEXT.name, d.name), tagline: oneLine(i.tagline, TEXT.tagline, d.tagline), harmony: pick(i.harmony, B.color.HARMONIES, d.harmony) };
    out.colors = Object.fromEntries(Object.keys(ROLES).map((r) => [r, B.color.parse((i.colors || {})[r]) || d.colors[r]]));
    out.locks = Array.isArray(i.locks) ? Object.keys(ROLES).filter((r) => i.locks.includes(r)) : [];
    out.type = { heading: pick(t.heading, FONTS, d.type.heading), body: pick(t.body, FONTS, d.type.body), headingWeight: t.headingWeight === 400 ? 400 : 700, base: num(t.base, 12, 24, 16), ratio: Number(pick(String(t.ratio), RATIOS, 1.25)), lineHeight: num(t.lineHeight, 1.2, 2, 1.5) };
    out.space = num(i.space, 2, 12, 4); out.radius = num(i.radius, 0, 40, 8);
    out.mark = { shape: pick(m.shape, MARKS, d.mark.shape), letters: oneLine(m.letters, 3, d.mark.letters) };
    out.book = Object.fromEntries(['story', 'voice', 'logoNote', 'dos', 'donts'].map((key) => [key, str(k[key], TEXT[key], d.book[key])]));
    const seen = new Set(), pages = [];
    for (const p of Array.isArray(k.pages) ? k.pages : []) if (p && Object.hasOwn(PAGES, p.id) && !seen.has(p.id)) { seen.add(p.id); pages.push({ id: p.id, on: p.on !== false }); }
    out.book.pages = pages.concat(Object.keys(PAGES).filter((id) => !seen.has(id)).map((id) => ({ id, on: !pages.length })));
    return out;
  }

  /** Opens a project file, or a v0.1 token export. */
  function open(json) {
    let d; try { d = JSON.parse(json); } catch { throw new Error('This file is not valid JSON'); }
    if (d && d.format === 'brandkit') { if (d.version > 2) throw new Error('This project was saved by a newer version of BrandKit Studio'); return normalise(d); }
    if (d && d.colors && typeof d.colors.primary === 'string' && typeof d.font === 'string') {
      const f = /georgia|(?:serif$)/i.test(d.font) && !/sans/i.test(d.font) ? 'literata' : /mono/i.test(d.font) ? 'jetbrainsmono' : 'inter';
      return normalise({ ...d, type: { heading: f, body: f } });
    }
    throw new Error('This is not a BrandKit project file');
  }

  function regenerate(brand) {
    const next = B.color.palette(brand.colors.primary, brand.harmony);
    return { ...brand, colors: Object.fromEntries(Object.keys(ROLES).map((r) => [r, r === 'primary' || brand.locks.includes(r) ? brand.colors[r] : next[r]])) };
  }

  /** Undo history. Changes that share a key within 800 ms count as one step. */
  class History {
    constructor(state) { this.list = [state]; this.at = 0; this.key = null; this.time = 0; }
    get state() { return this.list[this.at]; }
    push(state, key) {
      const now = Date.now();
      if (key && key === this.key && now - this.time < 800 && this.at > 0 && this.at === this.list.length - 1) this.list[this.at] = state;
      else { this.list = this.list.slice(Math.max(0, this.at - 98), this.at + 1).concat([state]); this.at = this.list.length - 1; }
      this.key = key || null; this.time = now;
    }
    undo() { if (this.at) this.at--; this.key = null; return this.state; }
    redo() { if (this.at < this.list.length - 1) this.at++; this.key = null; return this.state; }
    get canUndo() { return this.at > 0; }
    get canRedo() { return this.at < this.list.length - 1; }
  }

  const SIZES = [['display', 'Display', 5], ['h1', 'Heading 1', 4], ['h2', 'Heading 2', 3], ['h3', 'Heading 3', 2], ['h4', 'Heading 4', 1], ['body', 'Body', 0], ['caption', 'Caption', -1]];
  function typeScale(brand) {
    return SIZES.map(([id, label, n]) => ({ id, label, px: Math.round(brand.type.base * brand.type.ratio ** n * 100) / 100, heading: n > 0, font: n > 0 ? brand.type.heading : brand.type.body, weight: n > 0 ? brand.type.headingWeight : 400, lineHeight: n > 0 ? 1.15 : brand.type.lineHeight }));
  }
  const spacing = (brand) => [1, 2, 3, 4, 6, 8, 12, 16].map((n) => ({ id: String(n), px: n * brand.space }));
  const radii = (brand) => [['small', brand.radius / 2], ['medium', brand.radius], ['large', brand.radius * 2]].map(([id, px]) => ({ id, px }));
  const LATIN = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', ъ: '', ы: 'y', э: 'e', ё: 'e', ß: 'ss', æ: 'ae', ø: 'o', ł: 'l', đ: 'd' };
  const INITIAL = { є: 'ye', ї: 'yi', й: 'y', ю: 'yu', я: 'ya' };
  /** File name in plain ASCII. Ukrainian follows the 2010 national romanisation. */
  function slug(name) {
    const s = name.normalize('NFC').toLowerCase().replace(/['’ʼ]/g, '').replace(/зг/g, 'zgh');
    const latin = s.replace(/[^\x00-\x7f]/gu, (ch, at) => { const first = at === 0 || !/\p{L}/u.test(s[at - 1]); return (first ? INITIAL[ch] : undefined) ?? LATIN[ch] ?? ch.normalize('NFD').replace(/\p{M}/gu, ''); });
    return latin.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'brand';
  }

  B.model = { ROLES, FONTS, RATIOS, MARKS, PAGES, TEXT, defaults, normalise, open, regenerate, History, typeScale, spacing, radii, slug };
})((globalThis.BrandKit = globalThis.BrandKit || {}));
