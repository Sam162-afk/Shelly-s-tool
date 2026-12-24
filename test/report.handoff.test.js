'use strict';
// Assembler tests against Shelly's REAL wording (test/fixtures/handoff.json, gitignored).
// Build the fixture with: python3 -I tools/make-fixture.py <handoff workbook .xlsx>
// Without the fixture these tests are skipped (loudly), not silently passed.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { PPScoring, PPReport } = require('./helpers/load');
const { FIRST_ADULT, answersForScores, scoresForOrder, masterHeaderRow, masterRow } = require('./helpers/builders');
const { FakeSheet } = require('./helpers/fakeSheet');
const { FakeGoogle } = require('./helpers/fakeGoogle');
const { sheetFns } = require('./helpers/load');

const FIXTURE = path.join(__dirname, 'fixtures', 'handoff.json');
const have = fs.existsSync(FIXTURE);
const opts = have ? {} : { skip: 'test/fixtures/handoff.json not found (see tools/make-fixture.py)' };
const fixture = have ? JSON.parse(fs.readFileSync(FIXTURE, 'utf8')) : null;
const content = () => PPReport.parseContent({
  initialTest: fixture['Initial Test'],
  portraits: fixture['Combination Portraits'],
  closings: fixture['Portrait Closings']
});

// Her workbook's Worked Examples were written for the old three-level scoring. Their wording
// only depends on each trait's level and the order of the traits, so each example is rebuilt
// as scores that give the same levels and the same order under the new scoring.
function scoresForExample(scoresText) {
  const avg = {}, levels = {};
  for (const m of scoresText.matchAll(/([OCEAN]) (\d\.\d) \((Low|Medium|High)\)/g)) {
    avg[m[1]] = parseFloat(m[2]); levels[m[1]] = m[3];
  }
  const order = ['O', 'C', 'E', 'A', 'N'].sort((a, b) => avg[b] - avg[a]);
  return { levels, scores: scoresForOrder(levels, order) };
}

function resultFor(scores) {
  const r = PPScoring.score(answersForScores(FIRST_ADULT, scores), FIRST_ADULT);
  return { levels: r.levels, scores: r.scores, mainPairKey: r.mainPairKey, secondPairKey: r.secondPairKey, closingKey: r.closingKey };
}

test('her workbook parses: 15 trait rows, 90 portraits, 15 closings', opts, () => {
  const c = content();
  assert.strictEqual(Object.keys(c.traits).length, 5);
  assert.strictEqual(Object.keys(c.portraits).length, 90);
  assert.strictEqual(Object.keys(c.closings).length, 15);
});

test('the five Worked Examples match word for word, including both pair type names', opts, () => {
  const c = content();
  const rows = fixture['Worked Examples'].slice(1);
  assert.strictEqual(rows.length, 5);
  for (const [name, scores, mainType, secondType, expected] of rows) {
    const ex = scoresForExample(scores);
    assert.strictEqual(Object.keys(ex.levels).length, 5, name);
    const keys = resultFor(ex.scores);
    assert.deepStrictEqual(keys.levels, ex.levels, name + ' levels');
    const report = PPReport.assemble(c, { firstName: name, ...keys });
    assert.strictEqual(report.portrait.mainPair.typeName, mainType, name + ' main pair type');
    assert.strictEqual(report.portrait.secondPair.typeName, secondType, name + ' second pair type');
    assert.strictEqual(report.portrait.text, expected, name + ' full portrait');
  }
});

test('every possible result finds all its text, and every piece is her exact wording', opts, () => {
  const c = content();
  const portraitTexts = new Set(Object.values(c.portraits).map((p) => p.text));
  const closingTexts = new Set(Object.values(c.closings));
  const traitTexts = new Set();
  for (const t of Object.values(c.traits)) {
    traitTexts.add(t.name); traitTexts.add(t.definition);
    for (const l of Object.values(t.levels)) Object.values(l).forEach((s) => traitTexts.add(s));
  }

  const perms = (arr) => arr.length <= 1 ? [arr] :
    arr.flatMap((x, i) => perms([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p]));
  const order = { Low: 0, Medium: 1, High: 2 };
  const lv5 = (() => { const out = []; const go = (acc) => acc.length === 5 ? out.push(acc) : ['Low', 'Medium', 'High'].forEach((l) => go([...acc, l])); go([]); return out; })();

  const seen = new Set();
  const opening = PPReport.OPENING_SUFFIX;
  for (const lv of lv5) {
    const levels = { O: lv[0], C: lv[1], E: lv[2], A: lv[3], N: lv[4] };
    for (const perm of perms(['O', 'C', 'E', 'A', 'N'])) {
      if (perm.some((t, i) => i < 4 && order[levels[t]] < order[levels[perm[i + 1]]])) continue;
      const keys = resultFor(scoresForOrder(levels, perm));
      const report = PPReport.assemble(c, { firstName: 'Sam', ...keys });
      const p = report.portrait;

      // portrait = "Sam" + opening + main text + second text + closing, nothing between or after
      assert.ok(portraitTexts.has(p.mainPair.text) && portraitTexts.has(p.secondPair.text));
      assert.ok(closingTexts.has(p.closing.text));
      assert.strictEqual(p.text, `Sam${opening} ${p.mainPair.text} ${p.secondPair.text} ${p.closing.text}`);
      assert.notStrictEqual(p.mainPair.key, p.secondPair.key);

      // trait sections: every string is a cell from the Initial Test tab
      assert.strictEqual(report.traits.length, 5);
      for (const t of report.traits) {
        for (const s of [t.name, t.definition, t.label, t.paragraph, t.gifts, t.growthEdge]) {
          assert.ok(traitTexts.has(s), 'not from her tab: ' + s);
        }
      }
      seen.add([lv.join(','), keys.mainPairKey, keys.secondPairKey, keys.closingKey].join('|'));
    }
  }
  assert.strictEqual(seen.size, 1620);
});

test('end to end: each Worked Example submitted as a form response yields a PDF whose portrait is her exact output', opts, () => {
  const examples = fixture['Worked Examples'].slice(1);
  const rows = examples.map(([name, scores]) => {
    return masterRow(FIRST_ADULT, name + ' X.', answersForScores(FIRST_ADULT, scoresForExample(scores).scores));
  });
  const sheet = new FakeSheet([masterHeaderRow(FIRST_ADULT), ...rows], 128);
  const g = new FakeGoogle().install(sheet);
  g.tabs = {
    'Initial Test': new FakeSheet(fixture['Initial Test']),
    'Combination Portraits': new FakeSheet(fixture['Combination Portraits']),
    'Portrait Closings': new FakeSheet(fixture['Portrait Closings'])
  };
  sheetFns.setUpReports();
  g.props.PP_REPORT_AUTO = 'on';
  rows.forEach((_, i) => sheetFns.handleFormSubmit({ range: { getRow: () => i + 2, getSheet: () => sheet } }));

  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const linkCol = header.indexOf('PP Report Link') + 1;
  const statusCol = header.indexOf('PP Report Status') + 1;
  examples.forEach(([name, , , , expected], i) => {
    assert.strictEqual(sheet.getRange(i + 2, statusCol, 1, 1).getValues()[0][0], 'OK', name);
    const url = sheet.getRange(i + 2, linkCol, 1, 1).getValues()[0][0];
    const pdf = g.files.get(/\/d\/([^/]+)/.exec(url)[1]);
    const lines = pdf.text.split('\n');
    assert.strictEqual(lines[lines.length - 1], expected, name + ' portrait');
    assert.ok(!pdf.text.includes('{{'), name);
    assert.strictEqual(pdf.name, name + ' X. - Peaceful Pathway Self-Discovery Report.pdf');
    // trait sections come first, in O, C, E, A, N order, with her wording
    assert.strictEqual(lines[0], 'Openness to Experience');
    assert.strictEqual(lines[9], 'Conscientiousness');
    assert.strictEqual(lines[36], 'Neuroticism');
  });
});
