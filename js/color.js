/* Colour maths: sRGB, OKLCH, WCAG contrast. No DOM. */
(function (B) {
  'use strict';
  const HEX = /^#[0-9a-f]{6}$/i;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const toHex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

  /** Accepts "#abc", "abc", "#aabbcc"; returns lowercase #rrggbb or null. */
  function parse(value) {
    let s = String(value).trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(s)) s = s.replace(/./g, '$&$&');
    return HEX.test('#' + s) ? '#' + s.toLowerCase() : null;
  }

  function toOklch(hex) {
    const [r, g, b] = rgb(hex).map(lin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, Bb), h: ((Math.atan2(Bb, A) * 180) / Math.PI + 360) % 360 };
  }
  function linearFrom({ l, c, h }) {
    const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180);
    const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3, M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
  }
  /** Lowers chroma until the colour fits sRGB, which keeps hue and lightness. */
  function fromOklch(o) {
    const fits = (c) => linearFrom({ ...o, c }).every((v) => v > -0.0005 && v < 1.0005);
    let c = Math.max(0, o.c);
    if (!fits(c)) { let lo = 0, hi = c; for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } c = lo; }
    return toHex(linearFrom({ ...o, c }).map((v) => gam(Math.min(1, Math.max(0, v)))));
  }

  const luminance = (h) => rgb(h).map(lin).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  /** Rounded down, so that 4.499 is never shown as a passing 4.5. */
  const ratio = (a, b) => (Math.floor(contrast(a, b) * 100) / 100).toFixed(2);
  const grade = (r) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large text' : 'Fails');
  const on = (bg) => (contrast(bg, '#ffffff') >= contrast(bg, '#111111') ? '#ffffff' : '#111111');

  /** Nearest lightness of the same hue that reaches the target ratio, or null. */
  function fix(fg, bg, target) {
    if (contrast(fg, bg) >= target) return fg;
    const o = toOklch(fg);
    for (let d = 0.005; d <= 1; d += 0.005) {
      const ok = [o.l - d, o.l + d].filter((l) => l >= 0 && l <= 1).map((l) => fromOklch({ ...o, l })).filter((h) => contrast(h, bg) >= target);
      if (ok.length) return ok[0];
    }
    return null;
  }

  const HARMONIES = { analogous: ['Analogous', 35, -35], complementary: ['Complementary', 180, 35], split: ['Split complementary', 150, 210], triadic: ['Triadic', 120, 240], mono: ['One hue', 0, 0] };
  function palette(primary, harmony) {
    const o = toOklch(primary), [, a, b] = HARMONIES[harmony];
    const grey = o.c < 0.015; // the hue of a grey is noise; a grey brand stays grey
    const make = (l, c, turn) => fromOklch({ l, c: grey ? 0 : c, h: (o.h + turn + 360) % 360 });
    const mid = Math.max(o.c, 0.07);
    const secondary = make(Math.abs(o.l - 0.42) < 0.08 ? 0.54 : 0.42, mid * 0.85, a);
    const accent = make(o.l > 0.7 ? 0.58 : 0.78, mid, b);
    const surface = make(0.975, Math.min(o.c * 0.12, 0.014), 0);
    return { primary, secondary, accent, surface, text: fix(make(0.24, Math.min(o.c * 0.3, 0.035), 0), surface, 7) };
  }

  const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const LIGHT = [0.975, 0.945, 0.89, 0.815, 0.725, 0.635, 0.55, 0.47, 0.39, 0.315, 0.235];
  /** Eleven tints. The brand colour itself replaces the closest step. */
  function scale(hex) {
    const o = toOklch(hex);
    const at = LIGHT.reduce((best, l, i) => (Math.abs(l - o.l) < Math.abs(LIGHT[best] - o.l) ? i : best), 0);
    return STEPS.map((step, i) => ({ step, hex: i === at ? hex : fromOklch({ l: LIGHT[i], c: o.c * (LIGHT[i] > 0.9 ? 0.35 : LIGHT[i] > 0.8 ? 0.7 : 1), h: o.h }), base: i === at }));
  }

  B.color = { parse, rgb, toHex, toOklch, fromOklch, contrast, ratio, grade, on, fix, palette, scale, HARMONIES, STEPS };
})((globalThis.BrandKit = globalThis.BrandKit || {}));
