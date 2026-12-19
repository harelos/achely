#!/usr/bin/env node
// Achely 3.0: Google Play phone screenshots (1080x1920 PNG, opaque), made from the REAL app in this folder,
// served at its own address (https://harelos.github.io/achely/) from disk. Nothing goes online: every other
// request is refused; Play Billing is stubbed only to show the Pro screens.
//
// Play set (lead = the migraine-safe 5-second logger):
//   01-log-in-5-seconds.png    low-glare logger: severity 7/10, "Left" tapped, Log attack ready
//   02-triggers-and-meds.png   step 2 right after logging: Poor Sleep + Screen + Ibuprofen, one tap each
//   03-doctor-report.png       Pro: the doctor report screen (90 days, name, page previews)
//   04-pdf-for-your-doctor.png the PDF's page 1 itself, drawn by the app's own report engine (report.js)
//   05-triggers-that-matter.png Pro: trigger matrix + medication response
// No ratings, reviews or badges on the images (Google Play preview-asset guidelines).
//
// Usage:   node scripts/generate-store-shots.js [outDir]        (default: store/screenshots)
// Needs:   playwright or playwright-core (NODE_PATH or PW_MODULE=<path>), and Chromium (CHROME=<path>).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'store', 'screenshots'));
const HOST = 'https://harelos.github.io/achely/';
const FONT = process.env.SHOT_FONT || path.join(ROOT, 'scripts', 'inter-latin.woff2');
const TZ = 'America/New_York';
const NOW = new Date('2027-01-18T15:00:00-05:00').getTime();
const H = 3600000, DAY = 86400000;

function loadPlaywright() {
  const tries = [process.env.PW_MODULE, 'playwright', 'playwright-core'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) { /* next */ } }
  throw new Error('Playwright not found: npm i -D playwright-core, or set PW_MODULE=/path/to/playwright-core');
}

// ---- the seeded diary: 31 attacks over 90 days (same pattern as qa/achely_v3.py) ----
function diary() {
  const LOCS = ['Left', 'Right', 'Forehead', 'Whole Head', 'Neck'], out = [];
  let idx = 0;
  for (let d = 1; d < 89; d += 3, idx++) {
    const t = NOW - d * DAY - ((idx % 5) + 1) * H;
    const i = [3, 5, 7, 8, 4, 6, 9, 2, 6, 7][idx % 10];
    const trigs = [['Poor Sleep', idx % 2 === 0], ['Stress', idx % 3 === 0], ['Screen', idx % 5 === 0], ['Dehydration', idx % 7 === 0]].filter((x) => x[1]).map((x) => x[0]);
    const meds = i >= 5 ? [idx % 2 ? 'Ibuprofen' : 'Triptan'] : [];
    const e = { t, i, loc: LOCS[idx % 5], trigs, meds, note: idx === 4 ? 'Bright office lights all afternoon, then nausea' : '' };
    if (meds.length && idx !== 9) e.help = { v: meds[0] === 'Triptan' ? '60' : (idx % 4 === 1 ? '120' : 'no'), at: t + 2 * H };
    out.push(e);
  }
  out.push({ t: NOW - DAY - 9 * H, i: 4, loc: 'Neck', trigs: ['Stress'], meds: [], note: '' });
  return out.sort((a, b) => b.t - a.t);
}

const PLAY = (pro) => `window.getDigitalGoodsService = async () => ({
  getDetails: async ids => ids.filter(i => i === 'pro_yearly').map(i => ({ itemId: i, price: { currency: 'USD', value: '19.99' } })),
  listPurchases: async () => ${pro ? "[{ itemId: 'pro_yearly', purchaseToken: 'store-shot' }]" : '[]'} });
  navigator.canShare = () => true; navigator.share = async () => {};`;

const SHOTS = [
  {
    file: '01-log-in-5-seconds.png', pro: false,
    title: 'Log a migraine <b>in 5 seconds</b>', sub: 'Slide, tap where it hurts, done. A low-glare dark screen made for your worst days.',
    async prep(page) { await page.fill('#sev', '7'); await page.click('[data-loc=Left]'); },
    async expect(page) { return (await page.textContent('#sevNum')) === '7' && !(await page.isDisabled('#logBtn')); },
  },
  {
    file: '02-triggers-and-meds.png', pro: false,
    title: 'Triggers and meds, <b>one tap each</b>', sub: 'Poor sleep, stress, screens, and what you took. Later, one tap tells Achely if it helped.',
    async prep(page) {
      await page.fill('#sev', '7'); await page.click('[data-loc=Left]'); await page.click('#logBtn');
      await page.click('[data-trig="Poor Sleep"]'); await page.click('[data-trig=Screen]'); await page.click('[data-med=Ibuprofen]');
    },
    async expect(page) { return (await page.locator('#trigs [aria-pressed=true]').count()) === 2 && (await page.locator('#meds [aria-pressed=true]').count()) === 1; },
  },
  {
    file: '03-doctor-report.png', pro: true,
    title: 'Your doctor report, <b>ready in one tap</b>', sub: 'Pick 30, 60 or 90 days. A clean PDF, made on your phone.',
    async prep(page) { await page.click('#reportBtn'); await page.fill('#pName', 'Dana Levi'); await page.clock.runFor(400); },
    async expect(page) { return /31 attacks · 30 headache days · 2 pages/.test(await page.textContent('#repFacts')); },
  },
  {
    file: '04-pdf-for-your-doctor.png', pro: true, doc: true,
    title: 'Hand your neurologist <b>real data</b>', sub: 'Headache days, a 90-day severity calendar, top triggers and which medication helped.',
    async prep() {},
    async expect() { return true; },
  },
  {
    file: '05-triggers-that-matter.png', pro: true,
    title: 'See your triggers. <b>See what helps.</b>', sub: 'Pro: the full trigger matrix and how fast each medication works for you.',
    async prep(page) { await page.evaluate(() => { const c = document.getElementById('trigCard'); window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 12); }); },
    async expect(page) { return (await page.locator('#matrix tr').count()) >= 4 && /Fastest/.test(await page.textContent('#medBody')); },
  },
];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

async function main() {
  const { chromium } = loadPlaywright();
  fs.mkdirSync(OUT, { recursive: true });
  const raw = fs.mkdtempSync(path.join(os.tmpdir(), 'achely-shots-'));
  const font = 'data:font/woff2;base64,' + fs.readFileSync(FONT).toString('base64');
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--headless=new'] });
  const report = [];
  let docSvg = null;
  try {
    for (const shot of SHOTS) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: TZ, serviceWorkers: 'block', colorScheme: 'dark' });
      await ctx.route('**/*', (route) => {
        const u = new URL(route.request().url());
        if (!u.href.startsWith(HOST)) return route.abort();
        const rel = decodeURIComponent(u.pathname.slice(new URL(HOST).pathname.length)) || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
        return route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.clock.install({ time: NOW });
      await page.addInitScript(PLAY(!!shot.pro));
      await page.goto(HOST);
      await page.evaluate((d) => {
        localStorage.clear();
        localStorage.setItem('ac_entries', JSON.stringify(d));
        localStorage.setItem('tbg_achely_review', JSON.stringify('done'));
      }, diary());
      await page.reload();
      // Android draws Roboto; the server has none, so Inter (same family of shapes) stands in.
      await page.addStyleTag({ content: `@font-face{font-family:ShotSans;src:url(${font}) format('woff2');font-weight:400 800}body,button,input,textarea{font-family:ShotSans,sans-serif!important}` });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      if (shot.pro && !(await page.evaluate(() => window.Billing.isPro()))) throw new Error(shot.file + ': Pro did not switch on');
      await page.clock.runFor(300);
      await shot.prep(page);
      await page.clock.runFor(300);
      if (!(await shot.expect(page))) throw new Error(shot.file + ': the screen is not in the expected state');
      if (await page.evaluate(() => !!document.querySelector('.pw-ov.open'))) throw new Error(shot.file + ': the paywall is open');
      if (errors.length) throw new Error(shot.file + ': page error ' + errors[0]);
      if (shot.doc) {
        // page 1 of the real report, drawn by report.js from the seeded diary (same layout as the PDF file)
        docSvg = await page.evaluate(() => {
          const R = window.AchelyReport; const S = R.stats(JSON.parse(localStorage.getItem('ac_entries')), 90, Date.now());
          return R.svg(R.layout(S, { name: 'Dana Levi' })[0], { paper: '#ECE6DC' });
        });
      } else {
        await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
        await page.screenshot({ path: path.join(raw, shot.file) });
      }
      report.push({ file: shot.file });
      await ctx.close();
    }
    const css = `@font-face{font-family:I;src:url(${font}) format('woff2');font-weight:400 800}
html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:radial-gradient(900px 640px at 50% -6%,rgba(201,151,79,.16),rgba(12,11,14,0) 70%),radial-gradient(800px 600px at 100% 100%,rgba(143,166,138,.12),rgba(12,11,14,0) 70%),#0C0B0E}
.cap{position:absolute;left:70px;right:70px;top:104px;text-align:center}
h1{margin:0;font:800 70px/1.08 I,sans-serif;letter-spacing:-.025em;color:#D9D0C3}
h1 b{font-weight:800;color:#C9974F}
p{margin:24px auto 0;max-width:900px;font:500 34px/1.4 I,sans-serif;color:#A0968A}
.ph{position:absolute;left:180px;top:420px;width:720px;height:1440px;border-radius:56px;overflow:hidden;border:2px solid rgba(143,166,138,.22);box-shadow:0 40px 120px rgba(0,0,0,.7)}
.ph img{display:block;width:720px;height:1440px}
.doc{position:absolute;left:66px;top:410px;width:948px;transform:rotate(-1deg);border-radius:10px;overflow:hidden;box-shadow:0 50px 140px rgba(0,0,0,.8)}
.doc svg{display:block;width:948px;height:auto}
.note{position:absolute;left:70px;right:70px;top:1720px;text-align:center;font:600 34px/1.3 I,sans-serif;color:#8FA68A}`;
    const frame = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    const fp = await frame.newPage();
    for (const shot of SHOTS) {
      const body = shot.doc ? `<div class="doc">${docSvg}</div><div class="note">A real PDF, made on your phone. Nothing is uploaded.</div>`
        : `<div class="ph"><img src="data:image/png;base64,${fs.readFileSync(path.join(raw, shot.file)).toString('base64')}"></div>`;
      await fp.setContent(`<!doctype html><html><head><style>${css}</style></head><body><div class="cap"><h1>${shot.title}</h1><p>${shot.sub}</p></div>${body}</body></html>`);
      await fp.evaluate(() => document.fonts.ready);
      await fp.waitForTimeout(150);
      await fp.screenshot({ path: path.join(OUT, shot.file) });
    }
    await frame.close();
  } finally {
    await browser.close();
    fs.rmSync(raw, { recursive: true, force: true });
  }
  console.log(JSON.stringify({ out: OUT, shots: report.map((r) => r.file) }, null, 1));
}

main().catch((e) => { console.error(e); process.exit(1); });
