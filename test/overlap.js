'use strict';
/* Finds elements that collide. It reads the drawing operations, which are the common source of the preview, SVG and PDF. */
const { B } = require('./load.js');

/** Ink boxes of text come from the glyph outlines, not from estimated line heights. */
function inkBox(o) {
  const b = B.logo.bounds(o.t === 'text' ? B.fonts.outline(o.font, o.weight, o.text, o.x, o.y, o.size) : o.cmds);
  return { ...b, label: o.t === 'text' ? `"${o.text.slice(0, 24)}"` : `shape ${o.fill}` };
}
const hit = (a, b, slack = 0.3) => a.x < b.x + b.w - slack && b.x < a.x + a.w - slack && a.y < b.y + b.h - slack && b.y < a.y + a.h - slack;
const inside = (a, b, slack = 0.3) => a.x >= b.x - slack && a.y >= b.y - slack && a.x + a.w <= b.x + b.w + slack && a.y + a.h <= b.y + b.h + slack;
const say = (page, a, b, what) => `${page.id}: ${a.label} ${what} ${b.label}`;

function problems(page) {
  const out = [], texts = page.ops.filter((o) => o.t === 'text').map(inkBox).filter((x) => x.w), sheet = { x: 0, y: 0, w: B.book.W, h: B.book.H, label: 'the sheet' };
  texts.forEach((a, i) => { if (!inside(a, sheet)) out.push(say(page, a, sheet, 'leaves')); for (const b of texts.slice(i + 1)) if (hit(a, b)) out.push(say(page, a, b, 'overlaps')); });
  // Text may sit on a shape or beside it, but not across its edge. The cropped cover symbol and thin lines are meant to be crossed or touched.
  if (page.id !== 'cover') for (const s of page.ops.filter((o) => o.t === 'path').map(inkBox)) if (s.w > 1 && s.h > 1) for (const t of texts) if (hit(t, s) && !inside(t, s)) out.push(say(page, t, s, 'crosses the edge of'));
  return out;
}

/** Extreme but valid brands: every text at its limit, and the ends of every range. */
function extremes() {
  const M = B.model, texts = {
    normal: {},
    empty: { name: '', tagline: '', story: '', voice: '', logoNote: '', dos: '', donts: '' },
    words: { name: 'Найдовша назва бренду, яку можна придумати для тесту щйґ', tagline: 'Щоденна їжа, яку готують поруч '.repeat(4), story: 'довге слово '.repeat(75), voice: Array(12).fill('Довге пояснення: ' + 'текст '.repeat(4)).join('\n'), logoNote: 'примітка про знак '.repeat(23), dos: Array(14).fill('Правило номер ' + 'x'.repeat(20)).join('\n'), donts: 'не робіть цього '.repeat(38) },
    solid: { name: 'Щ'.repeat(60), tagline: 'W'.repeat(120), story: 'W'.repeat(900), voice: 'W'.repeat(500), logoNote: 'W'.repeat(400), dos: 'W'.repeat(600), donts: 'Щ'.repeat(600) },
    lines: { name: 'Å\nÇ\nq\nq', tagline: 'q\n'.repeat(60), story: 'Щ\n'.repeat(450), voice: 'a: b\n'.repeat(100), logoNote: 'q\n'.repeat(200), dos: 'q\n'.repeat(300), donts: 'Щ\n'.repeat(300) },
  };
  const list = [];
  for (const [kind, t] of Object.entries(texts)) for (const space of [2, 4, 7, 12]) for (const [heading, body] of [['manrope', 'inter'], ['unbounded', 'unbounded'], ['literata', 'jetbrainsmono']]) for (const [base, ratio, lineHeight, radius] of [[16, 1.25, 1.5, 8], [24, 1.5, 2, 40], [12, 1.125, 1.2, 0]]) {
    const d = M.defaults(), { name = d.name, tagline = d.tagline, ...book } = t;
    list.push([`${kind}, space ${space}, ${heading}, line ${lineHeight}, radius ${radius}`, M.normalise({ ...d, name, tagline, space, radius, type: { ...d.type, heading, body, base, ratio, lineHeight }, book: { ...d.book, ...book } })]);
  }
  return list;
}
module.exports = { problems, extremes, inkBox, inside, hit };
