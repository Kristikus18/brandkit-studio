# Changelog

## 0.2.0 (2026-12-31)

### Added
- Brand book editor with eleven pages
- PDF export with embedded fonts, SVG export of logos and pages, ZIP with all files
- Logo builder with five shapes
- Six bundled typefaces with Latin and Cyrillic, and a type scale
- W3C design tokens and a Tailwind CSS 4 theme next to CSS
- Editable and lockable colours, colour scales, contrast fix, colour vision simulation
- Undo and redo, automatic saving, project files, phone layout

### Changed
- Palettes are calculated in OKLCH instead of HSL
- Token JSON follows the W3C format. Files from 0.1 can be opened

### Fixed
- Long texts and large spacing no longer overlap on the pages Spacing and corners, Story and voice, Colours and Type scale. Text that cannot fit ends with an ellipsis, and the editor names the page
- A line break in the name or tagline of a project file made PDF and SVG differ
- Very long words without spaces froze the editor
- A grey primary colour produced a coloured palette
- With the complementary harmony, secondary and accent had the same hue
- Typefaces depended on the fonts installed on each computer

## 0.1.0
- Prototype: five generated colours, contrast check, CSS and JSON
