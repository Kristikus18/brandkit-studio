/* Design tokens: W3C Design Tokens (DTCG 2025.10), CSS and Tailwind 4. */
(function (B) {
  'use strict';
  const stack = (id) => { const [name, generic] = B.model.FONTS[id]; return [name, generic]; };
  const cssStack = (id) => { const [n, g] = stack(id); return `"${n}", ${g}`; };
  const comment = (s) => s.replace(/\*\//g, '* /').replace(/\s+/g, ' ');
  const rem = (px) => `${Math.round((px / 16) * 10000) / 10000}rem`;

  function dtcg(brand) {
    const color = (hex) => ({ $value: { colorSpace: 'srgb', components: B.color.rgb(hex).map((v) => Math.round(v * 10000) / 10000), hex } });
    const px = (value) => ({ $value: { value, unit: 'px' } });
    const colors = { $type: 'color' };
    for (const [role, hex] of Object.entries(brand.colors)) colors[role] = { ...color(hex), $description: B.model.ROLES[role] };
    for (const role of ['primary', 'secondary', 'accent']) colors[role + '-scale'] = Object.fromEntries(B.color.scale(brand.colors[role]).map((s) => [String(s.step), color(s.hex)]));
    const type = { $type: 'typography' };
    for (const s of B.model.typeScale(brand)) type[s.id] = { $value: { fontFamily: `{font.${s.heading ? 'heading' : 'body'}}`, fontSize: { value: s.px, unit: 'px' }, fontWeight: s.weight, letterSpacing: { value: 0, unit: 'px' }, lineHeight: s.lineHeight } };
    return {
      $description: `Design tokens for ${brand.name}`,
      color: colors,
      font: { $type: 'fontFamily', heading: { $value: stack(brand.type.heading) }, body: { $value: stack(brand.type.body) } },
      typography: type,
      space: { $type: 'dimension', ...Object.fromEntries(B.model.spacing(brand).map((s) => [s.id, px(s.px)])) },
      radius: { $type: 'dimension', ...Object.fromEntries(B.model.radii(brand).map((r) => [r.id, px(r.px)])) },
    };
  }

  function entries(brand) {
    const out = [];
    for (const [role, hex] of Object.entries(brand.colors)) out.push(['color-' + role, hex]);
    for (const role of ['primary', 'secondary', 'accent']) B.color.scale(brand.colors[role]).forEach((s) => out.push([`color-${role}-${s.step}`, s.hex]));
    out.push(['font-heading', cssStack(brand.type.heading)], ['font-body', cssStack(brand.type.body)]);
    B.model.typeScale(brand).forEach((s) => out.push(['text-' + s.id, rem(s.px)], [`text-${s.id}--line-height`, s.lineHeight]));
    return out;
  }
  function css(brand) {
    const lines = entries(brand).map(([k, v]) => `  --${k.replace('--line-height', '-line-height')}: ${v};`);
    B.model.spacing(brand).forEach((s) => lines.push(`  --space-${s.id}: ${rem(s.px)};`));
    B.model.radii(brand).forEach((r) => lines.push(`  --radius-${r.id}: ${rem(r.px)};`));
    return `/* ${comment(brand.name)}: design tokens from BrandKit Studio */\n:root {\n${lines.join('\n')}\n}\n`;
  }
  function tailwind(brand) {
    const lines = entries(brand).map(([k, v]) => `  --${k}: ${v};`);
    lines.push(`  --spacing: ${rem(brand.space)};`);
    B.model.radii(brand).forEach((r) => lines.push(`  --radius-${r.id}: ${rem(r.px)};`));
    return `/* ${comment(brand.name)}: Tailwind CSS 4 theme from BrandKit Studio */\n@import "tailwindcss";\n\n@theme {\n${lines.join('\n')}\n}\n`;
  }
  B.tokens = { dtcg, css, tailwind, json: (brand) => JSON.stringify(dtcg(brand), null, 2) + '\n' };
})((globalThis.BrandKit = globalThis.BrandKit || {}));
