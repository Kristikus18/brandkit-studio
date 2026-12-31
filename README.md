# BrandKit Studio

[![CI](https://github.com/Kristikus18/brandkit-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/Kristikus18/brandkit-studio/actions/workflows/ci.yml)

Choose colours and typefaces, build a simple logo, and export a brand book as PDF, logos as SVG and design tokens for code. Everything runs in the browser and works offline.

![Editor with the brand book preview](docs/editor.png)

## Start

Download the [latest release](https://github.com/Kristikus18/brandkit-studio/releases) or clone the repository, then open `index.html`. There is nothing to install.

## What it does

- **Brand book editor.** Eleven pages, from cover to do and don't. Change the text, order and visibility of each page.
- **What you see is what you export.** Preview, SVG and PDF come from the same drawing instructions.
- **PDF** in A4 landscape with embedded fonts, selectable text and bookmarks.
- **SVG logos** as outlines, in full colour, reversed, black and white. No font needed to open them.
- **Palettes** built in OKLCH from one colour, with locks, 11-step scales and a contrast fix that keeps the hue.
- **Typography** with six open typefaces that cover Latin and Cyrillic, and a modular type scale.
- **Design tokens** as CSS variables, a Tailwind CSS 4 theme, or JSON in the [W3C Design Tokens format](https://www.designtokens.org/).
- **Colour vision simulation**, undo and redo, automatic saving in the browser, project files.

![All pages of a brand book](docs/overview.png)

## Limits

- The logo builder combines a basic shape, letters and a name. It does not replace a designer, and it does not check trademarks.
- Colours are sRGB. The PDF has no CMYK or spot colours; ask your printer for a proof.
- Contrast results cover the WCAG text thresholds, not accessibility as a whole.
- The PDF is not tagged for screen readers.
- Fonts contain Latin and Cyrillic. The editor warns about characters it cannot draw.

## Project layout

| Path | Purpose |
|---|---|
| `js/color.js` | Colour maths, palettes, contrast |
| `js/model.js` | Brand document, validation, undo |
| `js/book.js` | Page layout, SVG and PDF output |
| `js/logo.js`, `js/fonts.js`, `js/tokens.js`, `js/zip.js` | Logo shapes, text outlines, tokens, ZIP |
| `js/app.js`, `index.html` | Interface |
| `fonts/`, `tools/build-fonts.py` | Bundled fonts and the script that rebuilds them |
| `vendor/` | jsPDF 4.2.1 and opentype.js 2.0.2, unmodified except for the source map comment |

Files are plain scripts, not modules, because browsers block modules on `file://`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Ideas for next steps: SVG logo import with sanitising, additional brand colours, dark theme tokens, tagged PDF.

See also [NEXORA AI and WebAudit Studio](https://github.com/Kristikus18/nexora-ai-webaudit-studio-brandkit-studio), two tools by the same maintainer. This project is developed with the help of AI coding tools.

[MIT](LICENSE). Bundled libraries are MIT licensed. Typefaces use the SIL Open Font License; the licence files are in `fonts/`.
