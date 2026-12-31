'use strict';
/* Loads the browser scripts into Node. */
const path = require('node:path');
const at = (f) => require(path.join(__dirname, '..', f));
const B = (globalThis.BrandKit = globalThis.BrandKit || {});
B.opentype = at('vendor/opentype.min.js');
['color', 'model', 'tokens', 'fonts', 'logo', 'book', 'zip'].forEach((f) => at(`js/${f}.js`));
Object.keys(B.model.FONTS).forEach((f) => at(`fonts/${f}.js`));
const { jsPDF } = at('vendor/jspdf.umd.min.js');
const ready = Promise.all(Object.keys(B.model.FONTS).map(B.fonts.load));
module.exports = { B, jsPDF, ready };
