/* Logo geometry. Everything is outlines, so files look the same without the font. */
(function (B) {
  'use strict';
  const K = 0.5522847498;
  const rect = (x, y, w, h) => [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
  const poly = (pts) => pts.map((p, i) => [i ? 'L' : 'M', ...p]).concat([['Z']]);
  function corner(x, y, w, h, [tl, tr, br, bl]) {
    return [['M', x + tl, y], ['L', x + w - tr, y], ['C', x + w - tr + tr * K, y, x + w, y + tr - tr * K, x + w, y + tr], ['L', x + w, y + h - br], ['C', x + w, y + h - br + br * K, x + w - br + br * K, y + h, x + w - br, y + h],
      ['L', x + bl, y + h], ['C', x + bl - bl * K, y + h, x, y + h - bl + bl * K, x, y + h - bl], ['L', x, y + tl], ['C', x, y + tl - tl * K, x + tl - tl * K, y, x + tl, y], ['Z']];
  }
  const round = (x, y, w, h, r) => { const q = Math.min(r, w / 2, h / 2); return q > 0 ? corner(x, y, w, h, [q, q, q, q]) : rect(x, y, w, h); };
  function shape(kind, x, y, s) {
    if (kind === 'circle') return round(x, y, s, s, s / 2);
    if (kind === 'square') return round(x, y, s, s, s * 0.14);
    if (kind === 'arch') return corner(x, y, s, s, [s / 2, s / 2, 0, 0]);
    if (kind === 'leaf') return corner(x, y, s, s, [0, s / 2, 0, s / 2]);
    if (kind === 'hexagon') return poly([0, 1, 2, 3, 4, 5].map((i) => { const a = (Math.PI / 3) * i - Math.PI / 2; return [x + s / 2 + (s / 2) * Math.cos(a), y + s / 2 + (s / 2) * Math.sin(a)]; }));
    return [];
  }
  function bounds(cmds) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of cmds) for (let i = 1; i < c.length; i += 2) { x0 = Math.min(x0, c[i]); x1 = Math.max(x1, c[i]); y0 = Math.min(y0, c[i + 1]); y1 = Math.max(y1, c[i + 1]); }
    return x1 < x0 ? { x: 0, y: 0, w: 0, h: 0 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  const move = (cmds, dx, dy, k = 1) => cmds.map((c) => c.map((v, i) => (i === 0 ? v : v * k + (i % 2 ? dx : dy))));

  /**
   * kind: 'full' (symbol and name), 'mark' or 'name'. Colours: symbol, letters, name.
   * Returns {w, h, parts: [{cmds, fill}]} at a height of about 100 units.
   */
  function build(brand, kind, colors) {
    const parts = [], font = brand.type.heading, weight = brand.type.headingWeight;
    const letters = brand.mark.letters.trim(), withMark = brand.mark.shape !== 'none' && kind !== 'name';
    let x = 0;
    if (withMark) {
      parts.push({ cmds: shape(brand.mark.shape, 0, 0, 100), fill: colors.mark });
      if (letters) {
        const glyphs = B.fonts.outline(font, 700, letters, 0, 0, 60, true), b = bounds(glyphs);
        const k = Math.min(1, 62 / b.w, 50 / b.h) || 1;
        parts.push({ cmds: move(glyphs, 50 - (b.x + b.w / 2) * k, 50 - (b.y + b.h / 2) * k, k), fill: colors.letters });
      }
      x = 126;
    }
    if (kind !== 'mark' || !withMark) {
      const glyphs = B.fonts.outline(font, weight, brand.name.trim() || ' ', 0, 0, 62, true), b = bounds(glyphs);
      // Centre on the capital height, so descenders do not push the name upwards.
      const cap = bounds(B.fonts.outline(font, weight, 'H', 0, 0, 62));
      parts.push({ cmds: move(glyphs, x - b.x, 50 + cap.h / 2), fill: colors.name });
    }
    const all = bounds(parts.flatMap((p) => p.cmds)), y0 = Math.min(withMark ? 0 : all.y, all.y);
    return { w: all.x + all.w, h: Math.max(withMark ? 100 : 0, all.y + all.h) - y0, parts: parts.map((p) => ({ ...p, cmds: move(p.cmds, 0, -y0) })) };
  }
  const schemes = {
    color: (b) => ({ label: 'Full colour', mark: b.colors.primary, letters: B.color.on(b.colors.primary), name: b.colors.text }),
    reversed: (b) => ({ label: 'Reversed', mark: '#ffffff', letters: b.colors.primary, name: '#ffffff' }),
    black: () => ({ label: 'Black', mark: '#000000', letters: '#ffffff', name: '#000000' }),
    white: () => ({ label: 'White', mark: '#ffffff', letters: '#000000', name: '#ffffff' }),
  };
  B.logo = { build, schemes, shape, round, rect, bounds, move };
})((globalThis.BrandKit = globalThis.BrandKit || {}));
