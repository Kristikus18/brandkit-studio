/* Loads bundled fonts, measures text and converts it to outlines. */
(function (B) {
  'use strict';
  const raw = {}, parsed = {}, loading = {};
  const opentype = () => globalThis.opentype || B.opentype;
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;

  function load(id) {
    if (!Object.hasOwn(B.model.FONTS, id)) return Promise.reject(new Error('Unknown font'));
    if (!loading[id]) loading[id] = (raw[id] ? Promise.resolve() : new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = `fonts/${id}.js`; s.onload = ok; s.onerror = () => { delete loading[id]; no(new Error(`Could not load the font ${id}`)); }; document.head.append(s);
    })).then(() => { parsed[id] = { 400: opentype().parse(bytes(raw[id][400])), 700: opentype().parse(bytes(raw[id][700])) }; });
    return loading[id];
  }
  const get = (id, weight) => parsed[id][weight === 400 ? 400 : 700];
  // Widths grow in proportion to the size, so one measurement per text is enough while a paragraph is being fitted.
  let measured = new Map();
  function width(id, weight, text, size, kerning) {
    const key = `${id} ${weight} ${kerning ? 1 : 0} ${text}`; let w = measured.get(key);
    if (w === undefined) { if (measured.size > 20000) measured = new Map(); w = get(id, weight).getAdvanceWidth(text, 1000, { kerning: !!kerning }) / 1000; measured.set(key, w); }
    return w * size;
  }
  /** Path commands [type, ...numbers] with y pointing down. */
  function outline(id, weight, text, x, y, size, kerning) {
    return get(id, weight).getPath(text, x, y, size, { kerning: !!kerning }).commands.map((c) => (c.type === 'Z' ? ['Z'] : c.type === 'Q' ? ['Q', c.x1, c.y1, c.x, c.y] : c.type === 'C' ? ['C', c.x1, c.y1, c.x2, c.y2, c.x, c.y] : [c.type, c.x, c.y]));
  }
  /** Characters the font cannot draw. */
  const missing = (id, text) => Array.from(new Set(Array.from(text))).filter((ch) => !/\s/.test(ch) && !get(id, 400).charToGlyphIndex(ch));

  function wrap(id, weight, text, size, max) {
    const lines = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (let word of para.split(/\s+/)) {
        const most = Math.ceil(max / (size * 0.2)); // no real text is narrower; saves measuring very long words
        const fits = (s) => s.length <= most && width(id, weight, s, size) <= max;
        if (fits(line ? line + ' ' + word : word)) { line = line ? line + ' ' + word : word; continue; }
        if (line) lines.push(line);
        while (word.length > 1 && !fits(word)) { // longer than a line: binary search for the longest part that fits
          let lo = 1, hi = Math.min(word.length - 1, most);
          while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (fits(word.slice(0, mid))) lo = mid; else hi = mid - 1; }
          lines.push(word.slice(0, lo)); word = word.slice(lo);
        }
        line = word;
      }
      lines.push(line);
    }
    return lines;
  }
  B.fonts = { data: (id, weights) => { raw[id] = weights; }, load, get, raw, width, outline, missing, wrap };
})((globalThis.BrandKit = globalThis.BrandKit || {}));
