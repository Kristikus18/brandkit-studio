'use strict';
/* Browser tests: node test/e2e.js [--shots]. Needs Playwright with Chromium. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), shots = process.argv.includes('--shots');

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: shots ? 2 : 1 }), page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const step = async (name, fn) => { await fn(); console.log('ok   ' + name); };
    const axe = async (label) => { await page.evaluate(fs.readFileSync(require.resolve('axe-core'), 'utf8')); assert.deepEqual(await page.evaluate(() => axe.run({ exclude: ['#sheets'] }, { preload: false }).then((r) => r.violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(' ')}`))), [], label); };
    const title = (t) => page.waitForFunction((x) => document.querySelector('#sheets title')?.textContent.startsWith(x), t);
    const save = async (sel) => { const [d] = await Promise.all([page.waitForEvent('download'), page.click(sel)]); return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) }; };
    const url = pathToFileURL(path.join(ROOT, 'index.html')).href;

    await step('opens from a file and draws eleven pages', async () => { await page.goto(url); await title('Forma Studio'); assert.equal(await page.locator('.sheet').count(), 11); if (shots) await page.screenshot({ path: path.join(ROOT, 'docs/editor.png') }); });
    await step('every tab is accessible', async () => { for (const t of ['brand', 'color', 'type', 'book', 'tokens']) { await page.click('#tab-' + t); await axe(t); } });
    await step('name change, undo by keyboard, redo', async () => {
      await page.click('#tab-brand'); await page.fill('#name', 'Кава Львів'); await title('Кава Львів'); await page.keyboard.press('Control+z'); await title('Forma'); await page.keyboard.press('Control+Shift+z'); await title('Кава'); assert.equal(await page.inputValue('#name'), 'Кава Львів');
    });
    await step('unsupported characters are reported', async () => { await page.fill('#tagline', '漢'); await page.waitForSelector('#glyphs:not([hidden])'); await page.fill('#tagline', 'Обсмажуємо щовівторка'); await page.waitForSelector('#glyphs', { state: 'hidden' }); });
    await step('invalid hex is refused, contrast can be fixed, locks hold', async () => {
      await page.click('#tab-color'); await page.fill('#h-primary', 'zzz'); assert.equal(await page.getAttribute('#h-primary', 'aria-invalid'), 'true');
      await page.fill('#h-primary', '#e3a857'); await page.waitForSelector('[aria-label="Fix Primary on Surface"]'); await page.click('[aria-label="Fix Primary on Surface"]'); await page.waitForSelector('[aria-label="Fix Primary on Surface"]', { state: 'detached' });
      await page.fill('#h-accent', '#123456'); await page.check('#l-accent'); await page.selectOption('#harmony', 'triadic'); await page.waitForTimeout(150); assert.equal(await page.inputValue('#h-accent'), '#123456');
    });
    await step('text that does not fit is reported', async () => {
      await page.click('#tab-book'); const id = await page.evaluate(() => document.querySelector('[data-path="book.dos"]').id), old = await page.inputValue('#' + id);
      await page.fill('#' + id, 'x\n'.repeat(300)); await page.waitForSelector('#cut:not([hidden])'); assert.match(await page.innerText('#cut'), /Do and don/); await axe('cut'); await page.fill('#' + id, old); await page.waitForSelector('#cut', { state: 'hidden' });
    });
    await step('type settings and number limits', async () => { await page.click('#tab-type'); await page.selectOption('#heading', 'unbounded'); await page.fill('#base', '99'); assert.equal(await page.getAttribute('#base', 'aria-invalid'), 'true'); await page.fill('#base', '18'); await page.waitForTimeout(400); });
    await step('pages can be moved and hidden', async () => { await page.click('#tab-book'); await page.click('[aria-label="Move Logo up"]'); await page.waitForFunction(() => document.querySelectorAll('#sheets title')[1].textContent.endsWith('Logo')); await page.uncheck('#pages li:nth-child(4) input'); await page.waitForFunction(() => document.querySelectorAll('.sheet').length === 10); });
    let project;
    await step('downloads: PDF, ZIP, logo, page, tokens, project', async () => {
      const pdf = await save('#pdf'); assert.equal(pdf.name, 'kava-lviv-brand-book.pdf'); assert.equal(pdf.data.subarray(0, 5).toString(), '%PDF-');
      const zip = await save('#zip'); assert.equal(zip.data.readUInt32LE(0), 0x04034b50);
      assert.match((await save('.sheet:first-child button')).data.toString(), /^<svg/); await page.click('#tab-brand'); assert.match((await save('#logo-svg')).data.toString(), /^<svg/);
      await page.click('#tab-tokens'); assert.match((await save('#tokens-save')).data.toString(), /--color-accent: #123456/); await page.selectOption('#format', 'json'); JSON.parse((await save('#tokens-save')).data);
      project = await save('#save');
    });
    await step('work survives a reload; New can be undone; project opens again', async () => {
      await page.reload(); await title('Кава'); await page.click('#new'); await title('Forma'); await page.click('#undo'); await title('Кава'); await page.click('#new'); await title('Forma');
      await page.setInputFiles('#file', { name: 'p.json', mimeType: 'application/json', buffer: project.data }); await title('Кава');
      await page.setInputFiles('#file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await page.waitForSelector('#status.error');
    });
    await step('colour vision filter and overview', async () => { await page.selectOption('#vision', 'deutan'); assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('#sheets')).filter), /deutan/); await page.click('#overview'); if (shots) { await page.selectOption('#vision', ''); await page.screenshot({ path: path.join(ROOT, 'docs/overview.png') }); } });
    await step('phone layout', async () => { await page.setViewportSize({ width: 375, height: 800 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await axe('phone'); });
    assert.deepEqual(errors, []); console.log('All browser tests passed');
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL ' + e.stack); process.exit(1); });
