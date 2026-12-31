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
  const width = (id, weight, text, size, kerning) => get(id, weight).getAdvanceWidth(text, size, { kerning: !!kerning });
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
        const fits = (s) => width(id, weight, s, size) <= max;
        if (fits(line ? line + ' ' + word : word)) { line = line ? line + ' ' + word : word; continue; }
        if (line) lines.push(line);
        while (!fits(word)) { let n = word.length - 1; while (n > 1 && !fits(word.slice(0, n))) n--; if (n < 1) break; lines.push(word.slice(0, n)); word = word.slice(n); if (word.length <= 1) break; }
        line = word;
      }
      lines.push(line);
    }
    return lines;
  }
  B.fonts = { data: (id, weights) => { raw[id] = weights; }, load, get, raw, width, outline, missing, wrap };
})((globalThis.BrandKit = globalThis.BrandKit || {}));
