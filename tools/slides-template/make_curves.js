// Renders the bell-curve pictures (no dot: the script moves a separate dot shape) from
// Shelly's own curve path in reference/build.py. Needs Playwright (require('playwright')).
// No student data involved. The curve path is also in src/ReportDoc.js (PP_SLIDES.CURVE_START):
// keep the two in step if the shape ever changes.
const { chromium } = require('playwright');
const BRANDS = { pp: ['#1F5C3E', '#3F86C7'], ryw: ['#014D86', '#6B3FA0'] };
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 4, viewport: { width: 560, height: 64 } });
  for (const [brand, cols] of Object.entries(BRANDS)) {
    for (const [ci, c] of cols.entries()) {
      await p.setContent(`<html><body style="margin:0;background:transparent"><svg width="560" height="64" viewBox="0 0 560 64" xmlns="http://www.w3.org/2000/svg"><path d="M0,60 C50,60 80,55 130,45 C180,31 200,10 280,8 C360,10 380,31 430,45 C480,55 510,60 560,60 Z" fill="${c}22" stroke="${c}" stroke-width="2"/></svg></body></html>`);
      await p.screenshot({ path: `${out}/curve_${brand}_c${ci + 1}.png`, omitBackground: true });
    }
  }
  await b.close();
})();
