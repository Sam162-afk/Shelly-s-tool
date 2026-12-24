'use strict';
// The designed Slides template: text swaps, tagged shapes kept or deleted by level, portrait
// box sized to its text, every failure mode. Fake Google services, synthetic wording.
const test = require('node:test');
const assert = require('node:assert');
const { PPScoring, PPReport, PP_REPORT, PP_LEVEL_SENTENCES, sheetFns } = require('./helpers/load');
const { FakeSheet } = require('./helpers/fakeSheet');
const { FakeGoogle } = require('./helpers/fakeGoogle');
const { fakeTabs } = require('./helpers/fakeContent');
const { FIRST_ADULT, FIRST_STUDENT, answersForScores, masterHeaderRow, masterRow } = require('./helpers/builders');

// Jordan: O Very High, C Medium, E Very Low, A High, N Medium
const JORDAN = { O: 70, C: 50, E: 30, A: 60, N: 52 };
const stuAnswers = () => answersForScores(FIRST_STUDENT, JORDAN);
const keysOf = () => PPScoring.score(stuAnswers(), FIRST_STUDENT);
const CURVE = { left: 100, top: 300, width: 560, height: 64 };   // every curve picture in the fake deck
const DOT = 16;
const FIELDS = ['NAME', 'DEFINITION', 'SCORE_LEVEL', 'SCORE', 'LEVEL', 'LABEL', 'PARAGRAPH', 'GIFTS', 'GROWTH_EDGE'];
const PORTRAIT_TOP = 400, PORTRAIT_H = 185, END_TOPS = [600, 630, 700];

/** A Slides deck laid out like the designed template: tokens in text, tagged shapes for the rest. */
function slidesTemplate({ skipTag, extraText } = {}) {
  const els = [];
  const text = (t) => els.push({ text: t, top: 0, height: 20 });
  ['{{NAME_INITIAL}}', '{{VERSION}}', '{{DATE}}', '{{FIRST_NAME}}', '{{PORTRAIT}}'].forEach(text);
  for (const t of PPScoring.TRAITS) {
    FIELDS.forEach((f) => text('{{' + t + '_' + f + '}}'));
    els.push({ tag: `pp:curve:${t}`, ...CURVE });
    els.push({ tag: `pp:dot:${t}`, left: 0, top: 0, width: DOT, height: DOT });
    for (const l of PPScoring.SCORE_LEVELS) {
      els.push({ tag: `pp:seg:${t}:${l}`, text: '', top: 0, height: 14 });
    }
  }
  els.push({ tag: 'pp:portrait:box', text: '', top: PORTRAIT_TOP, height: PORTRAIT_H });
  els.push({ tag: 'pp:end:title', text: 'This is Just the Beginning', top: END_TOPS[0], height: 20 });
  els.push({ tag: 'pp:end:text', text: 'static closing text', top: END_TOPS[1], height: 60 });
  els.push({ tag: 'pp:end:note', text: 'static note', top: END_TOPS[2], height: 20 });
  if (extraText) text(extraText);
  return skipTag ? els.filter((e) => e.tag !== skipTag) : els;
}

function setup({ rows, header, template = {}, cohortSheet = false } = {}) {
  const data = rows || [masterRow(FIRST_STUDENT, 'Jordan R.', stuAnswers())];
  const sheet = new FakeSheet([header || masterHeaderRow(FIRST_STUDENT), ...data], header ? header.length : 124);
  const g = new FakeGoogle().install(sheet);
  g.setContent(fakeTabs());
  sheetFns.setUpReports();
  const folder = g.live('folder')[0];
  const id = g.id('sld');
  g.add({ id, name: 'report template', kind: 'slides', els: slidesTemplate(template), parent: folder.id, trashed: false });
  g.props.PP_REPORT_TEMPLATE_ID = id;
  g.props.PP_REPORT_AUTO = 'on';
  g.alerts.length = 0;
  return { sheet, g, id };
}
const submit = (sheet, row) => sheetFns.handleFormSubmit({ range: { getRow: () => row, getSheet: () => sheet } });
const colOf = (sheet, header) => sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf(header) + 1;
const cell = (sheet, row, header) => sheet.getRange(row, colOf(sheet, header), 1, 1).getValues()[0][0];
const copies = (g) => [...g.files.values()].filter((f) => f.kind === 'slides' && f.name === 'PP working copy - delete me');
const fileIn = (g, url) => g.files.get(/\/d\/([^/]+)/.exec(url)[1]);

test('slides: a response makes a PDF with the exact text, the right bars, moved dots, and a sized portrait box', () => {
  const { sheet, g } = setup();
  submit(sheet, 2);
  assert.strictEqual(cell(sheet, 2, 'PP Report Status'), 'OK');
  const k = keysOf();
  const pdf = fileIn(g, cell(sheet, 2, 'PP Report Link'));
  assert.strictEqual(pdf.name, 'Jordan R. - Ride Your Wave! Self-Discovery Report.pdf');   // student test = Ride Your Wave!
  assert.ok(!pdf.text.includes('{{'));
  assert.match(pdf.text, /^Jordan R\.\nStudents \(Grades 11 and 12\)\nDecember 9, 2026\nJordan\n/);
  assert.ok(pdf.text.includes(k.scores.O + ', Very High') && pdf.text.includes(k.scores.E + ', Very Low'));
  assert.ok(pdf.text.includes('TXT|EDGE|N|Medium'));
  assert.ok(pdf.text.includes(PP_LEVEL_SENTENCES['Very High'] + ' TXT|PARA|O|High'));
  const portrait = `Jordan, here's what makes you, you. TXT|PORTRAIT|${k.mainPairKey} TXT|PORTRAIT|${k.secondPairKey} TXT|CLOSING|${k.closingKey}`;
  assert.ok(pdf.text.includes(portrait));

  const copy = copies(g)[0];            // the working copy (trashed, but still inspectable)
  assert.ok(copy.trashed);
  const live = copy.els.filter((e) => !e.removed);
  for (const t of PPScoring.TRAITS) {
    const kept = live.filter((e) => e.tag && e.tag.startsWith(`pp:seg:${t}:`)).map((e) => e.tag);
    assert.deepStrictEqual(kept, [`pp:seg:${t}:${k.levels[t]}`]);
    // one curve and one dot per trait; the dot sits at (score - 20) / 60 across the curve
    assert.strictEqual(live.filter((e) => e.tag === `pp:curve:${t}`).length, 1);
    const dot = live.find((e) => e.tag === `pp:dot:${t}`);
    const f = Math.min(1, Math.max(0, (k.scores[t] - 20) / 60));
    const centre = dot.left + DOT / 2;
    assert.ok(Math.abs(centre - (CURVE.left + DOT / 2 + f * (CURVE.width - DOT))) < 1e-6, t + ' dot position');
    assert.ok(dot.top + DOT / 2 >= CURVE.top && dot.top + DOT / 2 <= CURVE.top + CURVE.height, t + ' dot on the curve');
  }
  // box sized from the text; the three blocks under it move by exactly the change
  const box = live.find((e) => e.tag === 'pp:portrait:box');
  const expected = Math.max(1.7, 0.92 + Math.ceil(portrait.length / 58) * 0.275) * 72;
  assert.ok(Math.abs(box.height - expected) < 1e-9);
  ['pp:end:title', 'pp:end:text', 'pp:end:note'].forEach((tag, i) => {
    assert.ok(Math.abs(live.find((e) => e.tag === tag).top - (END_TOPS[i] + expected - PORTRAIT_H)) < 1e-9);
  });
  assert.strictEqual(box.top, PORTRAIT_TOP);   // the box itself does not move
});

test('slides: a score of 50 puts the dot in the middle; the ends are clamped inside the curve', () => {
  const at = (score) => globalThis.ppDotCentre_(score, CURVE, DOT);
  const mid = at(50);
  assert.ok(Math.abs(mid.x - (CURVE.left + CURVE.width / 2)) < 1e-9);
  assert.ok(Math.abs(at(20).x - (CURVE.left + DOT / 2)) < 1e-9);
  assert.strictEqual(at(5).x, at(20).x);
  assert.strictEqual(at(95).x, at(80).x);
  assert.ok(Math.abs(at(80).x - (CURVE.left + CURVE.width - DOT / 2)) < 1e-9);
  // symmetric about the middle, and higher in the middle than at the ends
  assert.ok(Math.abs((at(40).x + at(60).x) / 2 - mid.x) < 1e-9);
  assert.ok(Math.abs(at(40).y - at(60).y) < 1e-6);
  assert.ok(mid.y < at(35).y && at(35).y < at(20).y);
  for (const sc of [0, 10, 20, 35, 50, 65, 80, 95, 100]) {
    const c = at(sc);
    assert.ok(c.x - DOT / 2 >= CURVE.left - 1e-9 && c.x + DOT / 2 <= CURVE.left + CURVE.width + 1e-9, 'inside, score ' + sc);
    assert.ok(c.y + DOT / 2 <= CURVE.top + CURVE.height + 1e-9, 'inside bottom, score ' + sc);
  }
  assert.strictEqual(globalThis.ppDotFraction_(20), 0);
  assert.strictEqual(globalThis.ppDotFraction_(50), 0.5);
  assert.strictEqual(globalThis.ppDotFraction_(80), 1);
});

test('slides: a longer portrait makes a taller box, never a shorter one', () => {
  const heights = [10, 100, 283, 400, 443, 600].map((n) => sheetFns && globalThis.ppPortraitHeightPoints_('x'.repeat(n)));
  for (let i = 1; i < heights.length; i++) assert.ok(heights[i] >= heights[i - 1]);
  assert.ok(globalThis.ppPortraitHeightPoints_('') >= 1.7 * 72);
});

test('slides: a template missing a tagged shape is refused before any PDF is made', () => {
  const { sheet, g } = setup({ template: { skipTag: 'pp:dot:A' } });
  submit(sheet, 2);
  assert.match(cell(sheet, 2, 'PP Report Status'), /^ERROR: .*missing shape "pp:dot:A"/);
  assert.strictEqual(g.live('pdf').length, 0);
  assert.strictEqual(cell(sheet, 2, 'PP Scoring Status'), 'OK');   // the score stands
});

test('slides: a typo placeholder stops the run, and a leftover token is never produced', () => {
  const typo = setup({ template: { extraText: '{{O_GIFT}}' } });
  submit(typo.sheet, 2);
  assert.match(cell(typo.sheet, 2, 'PP Report Status'), /not recognised: \{\{O_GIFT\}\}/);
  assert.strictEqual(typo.g.live('pdf').length, 0);
});

test('slides: Slides failing mid-run leaves the row ERROR, scoring intact, and no PDF', () => {
  const { sheet, g } = setup();
  g.failSlidesReplace = true;
  submit(sheet, 2);
  assert.match(cell(sheet, 2, 'PP Report Status'), /^ERROR: Service error: Slides/);
  assert.strictEqual(g.live('pdf').length, 0);
  assert.strictEqual(cell(sheet, 2, 'PP Scoring Status'), 'OK');
});

test('slides: switching to a Slides template checks tags and tokens first and changes nothing if wrong', () => {
  const { g, id } = setup();
  const folder = g.live('folder')[0];
  const bad = g.id('sld');
  g.add({ id: bad, name: 'bad', kind: 'slides', els: slidesTemplate({ skipTag: 'pp:seg:O:Very High' }), parent: folder.id, trashed: false });
  g.promptAnswer = 'https://docs.google.com/presentation/d/' + bad + '/edit';
  sheetFns.chooseReportTemplate();
  assert.match(g.alerts.pop(), /missing shape "pp:seg:O:Very High"/);
  assert.strictEqual(g.props.PP_REPORT_TEMPLATE_ID, id);
  const good = g.id('sld');
  g.add({ id: good, name: 'good', kind: 'slides', els: slidesTemplate(), parent: folder.id, trashed: false });
  g.promptAnswer = 'https://docs.google.com/presentation/d/' + good + '/edit';
  sheetFns.chooseReportTemplate();
  assert.strictEqual(g.props.PP_REPORT_TEMPLATE_ID, good);
});

/** Adult form layout, as in cohort.test.js. */
const adultHeader = () => ['Timestamp', 'Your first name and last initial (example: Shelly B.)',
  'Birth Month and Year (example: February  2010) - no day needed to protect privacy', 'Current Age', 'Age Group',
  'Email Address', 'I give Peaceful Pathway permission to contact me (test wording)', 'Date', ...FIRST_ADULT.items.map((i) => i.text)];
const adultRow = (name, ageGroup) => ['12/12/2026 10:00:00', name, 'March  1985', 31, ageGroup, 'fake@example.com', 'Yes', '12/12/2026', ...answersForScores(FIRST_ADULT, JORDAN)];

test('slides: adult tests use the Peaceful Pathway name; the version label follows Age Group; an unrecognised group is never guessed', () => {
  const rows = [adultRow('Pat L.', 'Emerging Adult (ages 18-25)'), adultRow('Lee K.', 'Adult (ages 26 and older)'), adultRow('Sky T.', 'Teen')];
  const { sheet, g } = setup({ rows, header: adultHeader() });
  sheetFns.rescoreAllRows();
  sheetFns.generatePendingReports();
  const text = (r) => fileIn(g, cell(sheet, r, 'PP Report Link')).text;
  assert.match(text(2), /Emerging Adults \(18-25\)/);
  assert.match(text(3), /Adults \(26\+\)/);
  assert.strictEqual(fileIn(g, cell(sheet, 2, 'PP Report Link')).name, 'Pat L. - Peaceful Pathway Self-Discovery Report.pdf');
  assert.match(cell(sheet, 4, 'PP Report Status'), /^ERROR: Age group not recognised/);
});

test('the approve-permissions menu item asks Google for every permission, and only that item does', () => {
  const { g } = setup();
  const asked = [];
  globalThis.ScriptApp = { AuthMode: { FULL: 'FULL' }, requireAllScopes: (m) => asked.push(m) };
  try {
    sheetFns.approveReportPermissions();
    assert.deepStrictEqual(asked, ['FULL']);
    assert.match(g.alerts.pop(), /Permissions approved/);
    g.promptAnswer = null;
    sheetFns.chooseReportTemplate(); sheetFns.generatePendingReports(); sheetFns.setUpReports();
    assert.deepStrictEqual(asked, ['FULL']);   // the other items never ask
  } finally { delete globalThis.ScriptApp; }
});
