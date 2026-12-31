/*
 * Brand book layout. Every page is a list of drawing operations, and the same
 * list feeds the preview, the SVG files and the PDF. What you see is what you export.
 */
(function (B) {
  'use strict';
  const W = 842, H = 595, M = 48; // A4 landscape in points
  const BESIDE = W - 2 * M - 350; // space to the right of the page heading
  const C = B.color;

  class Page {
    constructor(brand, id, bg) {
      this.brand = brand; this.id = id; this.title = B.model.PAGES[id]; this.ops = []; this.bg = bg; this.cut = false;
      this.ink = bg === brand.colors.surface ? C.fix(brand.colors.text, bg, 7) || C.on(bg) : C.on(bg);
      this.box(0, 0, W, H, bg);
    }
    path(cmds, fill) { this.ops.push({ t: 'path', cmds, fill }); }
    box(x, y, w, h, fill, r = 0) { this.path(r ? B.logo.round(x, y, w, h, r) : B.logo.rect(x, y, w, h), fill); }
    text(text, x, y, size, o = {}) {
      const font = o.heading ? this.brand.type.heading : this.brand.type.body, weight = o.weight || (o.heading ? this.brand.type.headingWeight : 400);
      const w = B.fonts.width(font, weight, text, size), left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
      if (text.trim()) this.ops.push({ t: 'text', text, x: left, y, size, font, weight, fill: o.fill || this.ink });
      return w;
    }
    /** Shrinks one line until it fits; below 6 pt it is cut with an ellipsis instead. */
    line(text, x, y, size, max, o = {}) {
      const font = o.heading ? this.brand.type.heading : this.brand.type.body, weight = o.weight || (o.heading ? this.brand.type.headingWeight : 400);
      const fit = (t) => (size * max) / (B.fonts.width(font, weight, t, size) || 1), least = Math.min(size, 6);
      if (fit(text) < least) { let n = text.length; while (n > 1 && fit(text.slice(0, n) + '…') < least) n--; text = text.slice(0, n) + '…'; if (!o.sample) this.cut = true; }
      const s = Math.min(size, fit(text));
      this.text(text, x, y, s, o); return s;
    }
    /** Wrapped text whose last baseline stays above `bottom`: it shrinks to o.min (6 pt), then ends with an ellipsis. Returns the next baseline. */
    para(text, x, y, size, max, bottom, o = {}) {
      const font = o.heading ? this.brand.type.heading : this.brand.type.body, weight = o.weight || (o.heading ? this.brand.type.headingWeight : 400);
      const leading = o.leading || (o.heading ? 1.15 : this.brand.type.lineHeight);
      const min = Math.min(size, o.min || 6);
      let s = size, lines = B.fonts.wrap(font, weight, text, s, max);
      while (y + (lines.length - 1) * s * leading > bottom && s > min) { s = Math.max(min, s * 0.94); lines = B.fonts.wrap(font, weight, text, s, max); }
      const room = Math.max(1, Math.floor((bottom - y) / (s * leading) + 1.001));
      if (lines.length > room) {
        lines = lines.slice(0, room); let last = lines[room - 1].replace(/[\s.,;:]+$/, '');
        while (last && B.fonts.width(font, weight, last + '…', s) > max) last = last.slice(0, -1);
        lines[room - 1] = last + '…'; if (!o.sample) this.cut = true;
      }
      lines.forEach((l, i) => this.text(l, x, y + i * s * leading, s, o));
      return y + lines.length * s * leading;
    }
    logo(kind, colors, x, y, w, h, align = 'left') {
      const l = B.logo.build(this.brand, kind, colors), k = Math.min(w / l.w, h / l.h);
      const dx = align === 'center' ? x + (w - l.w * k) / 2 : x, dy = align === 'center' ? y + (h - l.h * k) / 2 : y;
      l.parts.forEach((p) => this.path(B.logo.move(p.cmds, dx, dy, k), p.fill));
      return { x: dx, y: dy, w: l.w * k, h: l.h * k };
    }
    heading() { this.line(this.title, M, M + 26, 30, 330, { heading: true }); }
  }

  /** Spreads list items over `room` points. Items that would get less than `least` points are replaced by an ellipsis. */
  function spread(page, items, room, most, least) {
    const n = Math.floor(room / least);
    if (items.length > n) { items = items.slice(0, n - 1).concat('…'); page.cut = true; }
    return { items, gap: Math.min(most, room / Math.max(1, items.length)) };
  }
  const list = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const rgbText = (hex) => C.rgb(hex).map((v) => Math.round(v * 255)).join(' ');

  const DRAW = {
    cover(b) {
      const p = new Page(b, 'cover', b.colors.primary), ink = p.ink, letters = b.colors.primary;
      if (b.mark.shape !== 'none') { // the symbol, enlarged and cropped by the page edge
        const l = B.logo.build(b, 'mark', { mark: b.colors.accent, letters, name: ink });
        l.parts.forEach((x) => p.path(B.logo.move(x.cmds, W - 400, H - 440, 5.2), x.fill));
      }
      p.para(b.name || ' ', M, M + 58, 64, 480, 330, { heading: true, fill: ink });
      p.para(b.tagline, M, H - M - 44, 19, 330, H - M - 20, { fill: ink });
      p.text('Brand guidelines', M, H - M, 12, { fill: ink });
      return p;
    },
    story(b) {
      const p = new Page(b, 'story', b.colors.surface); p.heading();
      p.para(b.book.story, M, 150, 23, 420, H - M, { leading: 1.45 });
      let y = 150; const { items, gap } = spread(p, list(b.book.voice), H - M - y - 30, 82, 30), k = Math.min(1, gap / 62);
      if (items.length) p.text('How we speak', 540, y, 13, { weight: 700 });
      y += 30;
      for (const item of items) {
        const [head, ...rest] = item.split(':');
        if (rest.length) { p.line(head, 540, y, 19 * k, W - M - 540, { heading: true }); p.para(rest.join(':').trim(), 540, y + 20 * k, 12.5 * k, W - M - 540, y + gap - 22 * k); } else p.para(item, 540, y, 15 * k, W - M - 540, y + gap - 22 * k);
        y += gap;
      }
      return p;
    },
    logo(b) {
      const p = new Page(b, 'logo', b.colors.surface), full = B.logo.schemes.color(b); p.heading();
      const panel = C.contrast(b.colors.surface, '#ffffff') < 1.02 ? '#f2f2f2' : '#ffffff';
      const name = C.fix(b.colors.text, panel, 4.5) || C.on(panel);
      p.box(M, 110, W - 2 * M, 270, panel);
      const l = p.logo('full', { ...full, name }, M + 110, 180, W - 2 * M - 220, 130, 'center');
      const g = l.h / 4, line = b.colors.accent;
      for (const [x, y, w, h] of [[l.x - g, l.y - g, l.w + 2 * g, 0.75], [l.x - g, l.y + l.h + g, l.w + 2 * g, 0.75], [l.x - g, l.y - g, 0.75, l.h + 2 * g], [l.x + l.w + g, l.y - g, 0.75, l.h + 2 * g]]) p.box(x, y, w, h, line);
      p.para('Keep the marked space clear. It equals a quarter of the logo height on each side.', M, 412, 12.5, 210, H - M);
      p.para(b.book.logoNote, 290, 412, 12.5, 290, H - M);
      p.text('Smallest size', 620, 412, 12.5, { weight: 700 });
      p.logo('full', { ...full, name: p.ink }, 620, 428, 140, 17);
      p.text('6 mm or 24 px high', 620, 466, 12.5);
      if (b.mark.shape !== 'none') { p.logo('mark', full, 620, 482, 17, 17); p.text('Symbol: 16 px', 646, 495, 12.5); }
      return p;
    },
    backgrounds(b) {
      const p = new Page(b, 'backgrounds', b.colors.surface); p.heading();
      const w = (W - 2 * M - 24) / 3, h = 196;
      [['surface', 'Surface'], ['primary', 'Primary'], ['secondary', 'Secondary'], ['accent', 'Accent'], ['text', 'Text'], ['#ffffff', 'White, one colour']].forEach(([key, label], i) => {
        const bg = b.colors[key] || key, x = M + (i % 3) * (w + 12), y = 104 + Math.floor(i / 3) * (h + 30);
        const useColor = key === 'surface' && C.contrast(b.colors.primary, bg) >= 3, ink = useColor ? b.colors.primary : C.on(bg);
        p.box(x, y, w, h, bg); if (C.contrast(bg, b.colors.surface) < 1.1) for (const [a, c, d, e] of [[x, y, w, 0.6], [x, y + h, w, 0.6], [x, y, 0.6, h], [x + w, y, 0.6, h]]) p.box(a, c, d, e, '#9a9a9a');
        p.logo('full', { mark: ink, letters: useColor ? C.on(ink) : bg, name: useColor ? C.fix(b.colors.text, bg, 4.5) || C.on(bg) : ink }, x + 30, y + 30, w - 60, h - 60, 'center');
        p.text(label, x, y + h + 17, 11.5);
      });
      return p;
    },
    colors(b) {
      const p = new Page(b, 'colors', b.colors.surface), widths = { primary: 3, secondary: 2, accent: 1.4, surface: 1.6, text: 1.4 };
      p.heading(); let x = 0; const unit = W / Object.values(widths).reduce((a, v) => a + v, 0);
      for (const [role, hex] of Object.entries(b.colors)) {
        const w = widths[role] * unit, fill = C.on(hex); p.box(x, 110, w + 0.5, H - 110, hex);
        if (role === 'surface') p.box(x, 110, w, 0.6, '#9a9a9a');
        p.line(B.model.ROLES[role], x + 14, 146, 19, w - 24, { heading: true, fill });
        p.line(hex.toUpperCase(), x + 14, H - 62, 12.5, w - 24, { weight: 700, fill }); p.line('RGB ' + rgbText(hex), x + 14, H - 44, 11, w - 24, { fill });
        x += w;
      }
      p.line('Widths show how much of each colour to use. Ask the printer to match CMYK or spot colours from a proof.', W - M, M + 24, 9.5, BESIDE, { align: 'right' });
      return p;
    },
    scales(b) {
      const p = new Page(b, 'scales', b.colors.surface); p.heading();
      ['primary', 'secondary', 'accent'].forEach((role, r) => {
        const y = 122 + r * 150, w = (W - 2 * M) / 11; p.text(B.model.ROLES[role], M, y, 14, { weight: 700 });
        C.scale(b.colors[role]).forEach((s, i) => {
          const fill = C.on(s.hex); p.box(M + i * w, y + 12, w + 0.4, 96, s.hex);
          p.text(String(s.step), M + i * w + 7, y + 30, 11, { fill, weight: s.base ? 700 : 400 }); p.text(s.hex.slice(1).toUpperCase(), M + i * w + 7, y + 98, 10, { fill });
          if (s.base) p.text('brand', M + i * w + 7, y + 44, 9.5, { fill });
        });
      });
      return p;
    },
    contrast(b) {
      const p = new Page(b, 'contrast', b.colors.surface); p.heading();
      p.para('Text needs 4.5:1. Large text (24 px, or 19 px bold) and icons need 3:1.', 400, M + 12, 12, W - M - 400, 100);
      const roles = Object.keys(B.model.ROLES), left = 150, w = (W - M - left) / 5, h = 78;
      roles.forEach((bg, c) => p.text('on ' + B.model.ROLES[bg], left + c * w + 10, 122, 11.5));
      roles.forEach((fg, r) => {
        p.text(B.model.ROLES[fg], M, 134 + r * h + 44, 12.5, { weight: 700 });
        roles.forEach((bg, c) => {
          const x = left + c * w, y = 134 + r * h; if (fg === bg) return;
          p.box(x, y, w - 4, h - 4, b.colors[bg]); p.text('Aa', x + 10, y + 44, 30, { heading: true, fill: b.colors[fg] });
          const fill = C.on(b.colors[bg]), v = C.ratio(b.colors[fg], b.colors[bg]);
          p.text(v, x + w - 14, y + 26, 11.5, { fill, align: 'right', weight: 700 }); p.text(C.grade(Number(v)), x + w - 14, y + 58, 10.5, { fill, align: 'right' });
        });
      });
      return p;
    },
    type(b) {
      const p = new Page(b, 'type', b.colors.surface); p.heading();
      const col = (x, w, role) => {
        const o = { heading: role === 'heading' }, [name] = B.model.FONTS[b.type[role]];
        p.line('Aa', x, 260, 150, w, o); p.line(name, x, 310, 24, w, o);
        p.text(role === 'heading' ? `Headings, ${b.type.headingWeight === 700 ? 'bold' : 'regular'}` : 'Body text, regular and bold', x, 330, 12);
        p.para('ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ 0123456789 ÄÖÜß €₴ &?!', x, 366, 17, w, H - M, { ...o, leading: 1.5 });
      };
      col(M, 350, 'heading'); col(444, 350, 'body'); return p;
    },
    scale(b) {
      const p = new Page(b, 'scale', b.colors.surface); p.heading();
      const sizes = B.model.typeScale(b), sum = sizes.reduce((a, s) => a + s.px + 16, 0), k = Math.min(1, 425 / sum); let y = 108;
      for (const s of sizes) {
        y += (s.px + 16) * k; p.line(s.label, M, y, 11.5, 70, { weight: 700 }); p.line(`${s.px} px, line ${s.lineHeight}`, M + 78, y, 11.5, 106);
        p.line(b.tagline || b.name || 'Sample', 240, y, Math.max(6, s.px * k), W - M - 240, { heading: s.heading, sample: true });
      }
      p.line(`${b.type.base} px base, ratio ${b.type.ratio} (${B.model.RATIOS[b.type.ratio].toLowerCase()})${k < 1 ? `, shown at ${Math.round(k * 100)}%` : ''}`, W - M, M + 24, 11, BESIDE, { align: 'right' }); return p;
    },
    layout(b) {
      const p = new Page(b, 'layout', b.colors.surface); p.heading();
      p.text(`Spacing in steps of ${b.space} px`, M, 130, 14, { weight: 700 });
      B.model.spacing(b).forEach((s, i) => { p.text(`space-${s.id}`, M, 160 + i * 25, 11.5); p.text(`${s.px} px`, M + 74, 160 + i * 25, 11.5); p.box(M + 130, 149 + i * 25, s.px, 14, b.colors.primary); });
      p.text('Corners', M, 400, 14, { weight: 700 });
      B.model.radii(b).forEach((r, i) => { p.box(M + i * 118, 416, 96, 96, b.colors.secondary, r.px); p.text(`${r.id}, ${r.px} px`, M + i * 118, 532, 11.5); });
      // The card is filled from both ends: picture from the top, button from the bottom, texts share what is left.
      const x = 470, top = 146, w = W - M - x, h = 366, pad = 4 * b.space, gap = Math.min(6 * b.space, 24), button = 36;
      const card = C.contrast(b.colors.surface, '#ffffff') < 1.02 ? '#f2f2f2' : '#ffffff', ink = C.fix(b.colors.text, card, 7) || C.on(card);
      const inner = w - 2 * pad, foot = top + h - pad - button, picture = Math.min(120, (foot - top - pad - 2 * gap) * 0.48);
      const from = top + pad + picture + gap, half = from + (foot - gap - from) * 0.45;
      p.text('In use', x, 130, 14, { weight: 700 });
      p.box(x, top, w, h, card, Math.min(b.radius * 2, pad + Math.min(b.radius, button / 2))); // never rounder than its contents allow
      p.box(x + pad, top + pad, inner, picture, b.colors.accent, b.radius);
      p.para(b.tagline || b.name || ' ', x + pad, from + 18, 24, inner, half - 4, { heading: true, fill: ink, min: 9, sample: true });
      p.para(b.book.story, x + pad, half + 14, 11.5, inner, foot - gap, { fill: ink, min: 9, sample: true });
      p.box(x + pad, foot, 132, button, b.colors.primary, b.radius); p.line('Get in touch', x + pad + 66, foot + 22.5, 13, 112, { align: 'center', weight: 700, fill: C.on(b.colors.primary) }); return p;
    },
    rules(b) {
      const p = new Page(b, 'rules', b.colors.surface); p.heading();
      const col = (x, title, items, bg) => { const w = (W - 2 * M - 20) / 2, fill = C.on(bg); p.box(x, 110, w, H - 110 - M, bg); p.text(title, x + 24, 156, 26, { heading: true, fill }); const { items: shown, gap } = spread(p, items, 330, 76, 16), k = Math.min(1, gap / 26); shown.forEach((t, i) => p.para(t, x + 24, 200 + i * gap, 16 * k, w - 48, 200 + (i + 1) * gap - 20 * k, { fill })); };
      col(M, 'Do', list(b.book.dos), b.colors.primary); col(M + (W - 2 * M - 20) / 2 + 20, 'Don’t', list(b.book.donts), b.colors.text); return p;
    },
  };

  const pages = (brand) => brand.book.pages.filter((x) => x.on).map((x) => DRAW[x.id](brand));
  const n = (v) => String(Math.round(v * 100) / 100);
  const d = (cmds) => cmds.map((c) => c[0] + c.slice(1).map(n).join(' ')).join('');
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function svg(page) {
    const body = page.ops.map((o) => `<path fill="${o.fill}" d="${d(o.t === 'path' ? o.cmds : B.fonts.outline(o.font, o.weight, o.text, o.x, o.y, o.size))}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img"><title>${esc(`${page.brand.name}: ${page.title}`)}</title>${body}</svg>`;
  }
  /** Monochrome logos cut the letters out, so they work on any background. */
  function logoSvg(brand, kind, scheme) {
    const s = B.logo.schemes[scheme](brand), l = B.logo.build(brand, kind, s), cut = (scheme === 'black' || scheme === 'white') && kind !== 'name' && brand.mark.shape !== 'none' && brand.mark.letters.trim();
    const [mark, letters, ...rest] = l.parts, box = `0 0 ${n(l.w)} ${n(l.h)}`;
    const one = (p) => `<path fill="${p.fill}" d="${d(p.cmds)}"/>`;
    const body = cut ? `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${n(l.w)}" height="${n(l.h)}"><path fill="#fff" d="${d(mark.cmds)}"/><path fill="#000" d="${d(letters.cmds)}"/></mask><path fill="${mark.fill}" mask="url(#m)" d="${d(mark.cmds)}"/>${rest.map(one).join('')}` : l.parts.map(one).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${n(l.w)}" height="${n(l.h)}" role="img"><title>${esc(brand.name)}</title>${body}</svg>\n`;
  }

  /** Vector PDF with embedded fonts: text stays selectable and searchable. Returns an ArrayBuffer. */
  function pdf(brand, jsPDF) {
    const list = pages(brand); if (!list.length) throw new Error('Turn on at least one page');
    const doc = new jsPDF({ unit: 'pt', format: [W, H], orientation: 'landscape', compress: true });
    doc.setProperties({ title: `${brand.name}: brand guidelines`, subject: brand.tagline, creator: 'BrandKit Studio' }); doc.setLanguage('en');
    for (const id of new Set([brand.type.heading, brand.type.body])) for (const [weight, style] of [[400, 'normal'], [700, 'bold']]) { doc.addFileToVFS(`${id}-${style}.ttf`, B.fonts.raw[id][weight]); doc.addFont(`${id}-${style}.ttf`, id, style); }
    list.forEach((page, i) => {
      if (i) doc.addPage([W, H], 'landscape');
      doc.outline.add(null, page.title, { pageNumber: i + 1 });
      for (const o of page.ops) {
        if (o.t === 'text') { doc.setFont(o.font, o.weight === 700 ? 'bold' : 'normal'); doc.setFontSize(o.size); doc.setTextColor(o.fill); doc.text(o.text, o.x, o.y); continue; }
        doc.setFillColor(o.fill); let cx = 0, cy = 0;
        for (const c of o.cmds) {
          if (c[0] === 'M') doc.moveTo(c[1], c[2]); else if (c[0] === 'L') doc.lineTo(c[1], c[2]); else if (c[0] === 'C') doc.curveTo(...c.slice(1));
          else if (c[0] === 'Q') doc.curveTo(cx + (2 / 3) * (c[1] - cx), cy + (2 / 3) * (c[2] - cy), c[3] + (2 / 3) * (c[1] - c[3]), c[4] + (2 / 3) * (c[2] - c[4]), c[3], c[4]); else doc.close();
          if (c.length > 1) [cx, cy] = c.slice(-2);
        }
        doc.fill();
      }
    });
    return doc.output('arraybuffer');
  }

  function files(brand, jsPDF) {
    const name = B.model.slug(brand.name), out = [[`${name}-brand-book.pdf`, pdf(brand, jsPDF)], [`${name}.brandkit.json`, JSON.stringify(brand, null, 2)], ['tokens/tokens.json', B.tokens.json(brand)], ['tokens/tokens.css', B.tokens.css(brand)], ['tokens/tailwind.css', B.tokens.tailwind(brand)]];
    const kinds = brand.mark.shape === 'none' ? ['full'] : ['full', 'mark', 'name'];
    for (const kind of kinds) for (const s of Object.keys(B.logo.schemes)) out.push([`logo/${name}-${kind}-${s}.svg`, logoSvg(brand, kind, s)]);
    pages(brand).forEach((p, i) => out.push([`pages/${String(i + 1).padStart(2, '0')}-${p.id}.svg`, svg(p)]));
    return out;
  }
  B.book = { W, H, pages, svg, logoSvg, pdf, files };
})((globalThis.BrandKit = globalThis.BrandKit || {}));
