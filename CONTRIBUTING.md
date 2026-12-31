# Contributing

```sh
npm install
npm test                            # colour, layout, tokens, PDF and ZIP
npx playwright install chromium
npm run test:e2e                    # browser tests
```

The PDF and ZIP tests use `pdftotext`, `pdfinfo`, `pdffonts` and `unzip`, and are skipped when these are missing.

## Rules of the code

- The app must work when `index.html` is opened from disk. No build step, no `fetch`, no modules.
- Draw book pages only through the methods of `Page` in `js/book.js`, so that preview, SVG and PDF stay the same.
- New fields need a default and a check in `normalise()` in `js/model.js`.
- New typefaces need an open licence without a reserved font name, because the files are subsets.

Be respectful in issues and reviews. Do not include client material you may not share.
