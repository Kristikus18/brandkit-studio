/* Minimal ZIP writer (stored, UTF-8 names). */
(function (B) {
  'use strict';
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function record(sig, fields, ...tail) {
    const size = fields.reduce((a, [w]) => a + w, 4), v = new DataView(new ArrayBuffer(size)); v.setUint32(0, sig, true); let at = 4;
    for (const [w, x] of fields) { if (w === 2) v.setUint16(at, x, true); else v.setUint32(at, x, true); at += w; }
    return [new Uint8Array(v.buffer), ...tail];
  }
  B.zip = function (files, date = new Date()) {
    const enc = new TextEncoder(), out = [], dir = []; let offset = 0;
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1), day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    for (const [name, data] of files) {
      const n = enc.encode(name), b = typeof data === 'string' ? enc.encode(data) : new Uint8Array(data);
      const common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, day], [4, crc(b)], [4, b.length], [4, b.length], [2, n.length], [2, 0]];
      out.push(...record(0x04034b50, common, n, b)); dir.push(...record(0x02014b50, [[2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]], n)); offset += 30 + n.length + b.length;
    }
    const size = dir.reduce((a, x) => a + x.length, 0);
    return new Blob([...out, ...dir, ...record(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]])], { type: 'application/zip' });
  };
})((globalThis.BrandKit = globalThis.BrandKit || {}));
