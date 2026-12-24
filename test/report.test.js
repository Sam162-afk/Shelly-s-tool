'use strict';
// Assembler tests using synthetic placeholder wording (always run; no real wording needed).
const test = require('node:test');
const assert = require('node:assert');
const { PPScoring, PPReport, PP_LEVEL_SENTENCES } = require('./helpers/load');
const { FIRST_ADULT, answersForAverages } = require('./helpers/builders');
const { fakeTabs } = require('./helpers/fakeContent');

const content = () => PPReport.parseContent(fakeTabs());
// Adult first test averages: O 4.5 -> Very High, C 3.7 -> Medium, E 2.1 -> Very Low, A 4.1 -> High, N 2.8 -> Medium
const MIX = { O: 4.5, C: 3.7, E: 2.1, A: 4.1, N: 2.8 };
const keysFor = (averages, firstName = 'Jordan') => {
  const r = PPScoring.score(answersForAverages(FIRST_ADULT, averages), FIRST_ADULT);
  return { firstName, levels: r.levels, scores: r.scores, mainPairKey: r.mainPairKey,
           secondPairKey: r.secondPairKey, closingKey: r.closingKey };
};

test('parses 15 trait rows, 90 portraits and 15 closings', () => {
  const c = content();
  assert.strictEqual(Object.keys(c.traits).length * 3, 15);
  assert.strictEqual(Object.keys(c.portraits).length, 90);
  assert.strictEqual(Object.keys(c.closings).length, 15);
});

test('the mix really covers Very High, Very Low, High and Medium', () => {
  const k = keysFor(MIX);
  assert.deepStrictEqual(k.levels, { O: 'Very High', C: 'Medium', E: 'Very Low', A: 'High', N: 'Medium' });
});

test('trait sections come in the order O, C, E, A, N with every field from the tab', () => {
  const keys = keysFor(MIX);
  const report = PPReport.assemble(content(), keys);
  assert.deepStrictEqual(report.traits.map((t) => t.code), ['O', 'C', 'E', 'A', 'N']);
  const a = report.traits[3];   // High: plain text, no extra sentence
  assert.deepStrictEqual(a, {
    code: 'A', name: 'TXT|NAME|A', definition: 'TXT|DEF|A', level: 'High', band: 'High',
    score: keys.scores.A, scoreLevel: keys.scores.A + ', High', levelNote: '',
    label: 'TXT|LABEL|A|High', paragraph: 'TXT|PARA|A|High',
    gifts: 'TXT|GIFTS|A|High', growthEdge: 'TXT|EDGE|A|High'
  });
});

test('Very High reads the High text and Very Low reads the Low text', () => {
  const report = PPReport.assemble(content(), keysFor(MIX));
  const o = report.traits[0], e = report.traits[2];
  assert.strictEqual(o.level, 'Very High');
  assert.strictEqual(o.label, 'TXT|LABEL|O|High');
  assert.strictEqual(o.gifts, 'TXT|GIFTS|O|High');
  assert.strictEqual(e.level, 'Very Low');
  assert.strictEqual(e.label, 'TXT|LABEL|E|Low');
  assert.strictEqual(e.growthEdge, 'TXT|EDGE|E|Low');
});

test('Very High and Very Low get Shelly\'s sentence right before the paragraph; no other level does', () => {
  const report = PPReport.assemble(content(), keysFor(MIX));
  const [o, c, e, a, n] = report.traits;
  assert.strictEqual(o.paragraph, PP_LEVEL_SENTENCES['Very High'] + ' TXT|PARA|O|High');
  assert.strictEqual(e.paragraph, PP_LEVEL_SENTENCES['Very Low'] + ' TXT|PARA|E|Low');
  assert.ok(o.paragraph.startsWith('You scored higher than most people on this trait'));
  assert.ok(e.paragraph.startsWith('You scored lower than most people on this trait'));
  for (const t of [c, a, n]) assert.strictEqual(t.paragraph, 'TXT|PARA|' + t.code + '|' + t.level);
});

test('score and level are shown together, e.g. "67, Very High", in the template values', () => {
  const keys = keysFor(MIX);
  const values = PPReport.placeholders(PPReport.assemble(content(), keys), { nameInitial: 'Jordan R.', version: 'v', date: 'd' });
  assert.strictEqual(values['{{O_SCORE_LEVEL}}'], keys.scores.O + ', Very High');
  assert.strictEqual(values['{{E_SCORE_LEVEL}}'], keys.scores.E + ', Very Low');
  assert.strictEqual(values['{{O_SCORE}}'], String(keys.scores.O));
  assert.strictEqual(values['{{O_LEVEL}}'], 'Very High');
});

test('portrait keys treat Very High as H and Very Low as L', () => {
  const keys = keysFor(MIX);
  assert.ok(keys.closingKey === 'O(H)', keys.closingKey);
  const p = PPReport.assemble(content(), keys).portrait;
  assert.strictEqual(p.closing.text, 'TXT|CLOSING|O(H)');
});

test('portrait is exactly opening + main + second + closing, joined by single spaces, nothing else', () => {
  const keys = keysFor(MIX);
  const p = PPReport.assemble(content(), keys).portrait;
  assert.strictEqual(p.opening, "Jordan, here's what makes you, you.");
  assert.strictEqual(p.text, [
    "Jordan, here's what makes you, you.",
    `TXT|PORTRAIT|${keys.mainPairKey}`,
    `TXT|PORTRAIT|${keys.secondPairKey}`,
    `TXT|CLOSING|${keys.closingKey}`
  ].join(' '));
});

test('no added words: after the opening, the portrait is made only of tab tokens', () => {
  const p = PPReport.assemble(content(), keysFor({ O: 3.5, C: 3.0, E: 4.4, A: 3.6, N: 2.4 }, 'Maya')).portrait;
  assert.ok(p.text.startsWith("Maya, here's what makes you, you. "));
  const rest = p.text.slice("Maya, here's what makes you, you. ".length).split(' ');
  assert.strictEqual(rest.length, 3);
  rest.forEach((piece) => assert.match(piece, /^TXT\|(PORTRAIT|CLOSING)\|/));
});

test('pair text is found by the key the scorer writes (O, N, E, A, C order)', () => {
  const keys = keysFor(MIX);
  const p = PPReport.assemble(content(), keys).portrait;
  assert.strictEqual(p.mainPair.text, 'TXT|PORTRAIT|' + keys.mainPairKey);
  assert.strictEqual(p.mainPair.typeName, 'TXT|TYPE|' + keys.mainPairKey);
});

test('a missing first name is an error, never a made-up greeting', () => {
  for (const bad of ['', '   ', undefined, null]) {
    assert.throws(() => PPReport.assemble(content(), { ...keysFor(MIX), firstName: bad }), /First name is missing/);
  }
});

test('an unknown key is an error that names the key', () => {
  const ok = keysFor(MIX);
  assert.throws(() => PPReport.assemble(content(), { ...ok, mainPairKey: 'X(H)+Y(L)' }), /main pair portrait text for key "X\(H\)\+Y\(L\)"/);
  assert.throws(() => PPReport.assemble(content(), { ...ok, secondPairKey: '' }), /second pair portrait/);
  assert.throws(() => PPReport.assemble(content(), { ...ok, closingKey: 'O(X)' }), /closing line text for key "O\(X\)"/);
  assert.throws(() => PPReport.assemble(content(), { ...ok, mainPairKey: 'constructor' }), /main pair portrait/);
});

test('an invalid level or a missing score is an error', () => {
  const ok = keysFor(MIX);
  assert.throws(() => PPReport.assemble(content(), { ...ok, levels: { ...ok.levels, E: 'Mid' } }), /Level for E/);
  assert.throws(() => PPReport.assemble(content(), { ...ok, levels: undefined }), /Level for O/);
  assert.throws(() => PPReport.assemble(content(), { ...ok, scores: { ...ok.scores, C: 'x' } }), /Score for C/);
  assert.throws(() => PPReport.assemble(content(), { ...ok, scores: undefined }), /Score for O/);
});

test('content problems are reported by tab, row and column', () => {
  const missingCol = fakeTabs();
  missingCol.initialTest[0][7] = 'Growth';
  assert.throws(() => PPReport.parseContent(missingCol), /"Initial Test" has no "Growth Edge" column/);

  const dupCol = fakeTabs();
  dupCol.closings[0][1] = 'Level';
  assert.throws(() => PPReport.parseContent(dupCol), /more than one "Level" column/);

  const emptyCell = fakeTabs();
  emptyCell.initialTest[4][6] = '  ';
  assert.throws(() => PPReport.parseContent(emptyCell), /"Initial Test" row 5: "Gifts" is empty/);

  const missingRow = fakeTabs();
  missingRow.portraits.splice(10, 1);
  assert.throws(() => PPReport.parseContent(missingRow), /"Combination Portraits" has no row for/);

  const dupRow = fakeTabs();
  dupRow.portraits[3] = dupRow.portraits[2].slice();
  assert.throws(() => PPReport.parseContent(dupRow), /appears twice/);

  const badLevel = fakeTabs();
  badLevel.closings[2][2] = 'Mid';
  assert.throws(() => PPReport.parseContent(badLevel), /"Level" must be Low, Medium or High/);

  const missingClosing = fakeTabs();
  missingClosing.closings.pop();
  assert.throws(() => PPReport.parseContent(missingClosing), /"Portrait Closings" has no row for/);
});

test('columns are found by header name, so reordered columns still work', () => {
  const tabs = fakeTabs();
  tabs.closings = tabs.closings.map((r) => [r[3], r[0], r[2], r[1]]); // shuffle columns
  const c = PPReport.parseContent(tabs);
  assert.strictEqual(c.closings['O(H)'], 'TXT|CLOSING|O(H)');
});

test('text is kept exactly as written (no trimming or cleanup of the wording)', () => {
  const tabs = fakeTabs();
  tabs.closings[1][3] = 'You  bring   spaces, "quotes" & trailing space. ';
  const c = PPReport.parseContent(tabs);
  assert.strictEqual(c.closings['O(L)'] === undefined, false);
  const exact = Object.values(c.closings).find((t) => t.startsWith('You  bring'));
  assert.strictEqual(exact, 'You  bring   spaces, "quotes" & trailing space. ');
});
