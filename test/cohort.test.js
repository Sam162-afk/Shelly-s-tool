'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { PPScoring, PP_ITEMS, sheetFns } = require('./helpers/load');
const { FakeSheet } = require('./helpers/fakeSheet');
const { answersForSums, masterHeaderRow, masterRow } = require('./helpers/builders');

const SUMS = { O: 84, C: 62, E: 46, A: 80, N: 60 };

/** Adult form layout (Shelly's adult guide): name, birth, current age, age group, email, consent, date, 100 items. */
function adultHeader() {
  return ['Timestamp', 'Your first name and last initial (example: Shelly B.)',
    'Birth Month and Year (example: February  2010) - no day needed to protect privacy',
    'Current Age', 'Age Group', 'Email Address', 'I give Peaceful Pathway permission to contact me (test wording)',
    'Date', ...PP_ITEMS.map((i) => i.text)];
}
function adultRow(name, ageGroup, answers) {
  return ['12/12/2026 10:00:00', name, 'March  1985', 31, ageGroup, 'fake@example.com', 'Yes', '12/12/2026', ...answers];
}
function cohortOf(sheet, row) {
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const c = header.indexOf('PP Cohort') + 1;
  return c === 0 ? null : sheet.getRange(row, c, 1, 1).getValues()[0][0];
}

test('cohortFrom: Emerging Adult is YA, Adult is A, nothing is guessed', () => {
  assert.strictEqual(PPScoring.cohortFrom('Emerging Adult (ages 18-25)'), 'YA');
  assert.strictEqual(PPScoring.cohortFrom('Emerging Adult (18-25)'), 'YA');
  assert.strictEqual(PPScoring.cohortFrom('  emerging   adult '), 'YA');
  assert.strictEqual(PPScoring.cohortFrom('Adult (ages 26 and older)'), 'A');
  assert.strictEqual(PPScoring.cohortFrom('Adult (26+)'), 'A');
  assert.strictEqual(PPScoring.cohortFrom(''), '');
  assert.strictEqual(PPScoring.cohortFrom(null), '');
  assert.strictEqual(PPScoring.cohortFrom('Teen'), 'CHECK: Teen');
  assert.strictEqual(PPScoring.cohortFrom('Adulthood'), 'CHECK: Adulthood');
});

test('adult sheet: PP Cohort is added and filled from Age Group; scores are unchanged', () => {
  const a = answersForSums(SUMS);
  const sheet = new FakeSheet([adultHeader(),
    adultRow('Jordan R.', 'Emerging Adult (ages 18-25)', a),
    adultRow('Maya P.', 'Adult (ages 26 and older)', a),
    adultRow('Sam T.', 'Teenager', a),
    adultRow('Lee K.', '', a)], 108);
  const before = sheet.getRange(1, 1, 5, 108).getValues();
  const result = sheetFns.scoreRows(sheet, 2, 5);
  assert.deepStrictEqual(result, { scored: 4, errors: 0 });
  assert.deepStrictEqual(sheet.getRange(1, 1, 5, 108).getValues(), before); // originals untouched
  assert.strictEqual(cohortOf(sheet, 2), 'YA');
  assert.strictEqual(cohortOf(sheet, 3), 'A');
  assert.strictEqual(cohortOf(sheet, 4), 'CHECK: Teenager');
  assert.strictEqual(cohortOf(sheet, 5), '');
  // the cohort never changes the score
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const main = header.indexOf('PP Main Pair Key') + 1;
  assert.strictEqual(sheet.getRange(2, main, 1, 1).getValues()[0][0], 'O(H)+A(H)');
  assert.strictEqual(sheet.getRange(3, main, 1, 1).getValues()[0][0], 'O(H)+A(H)');
});

test('adult sheet: cohort is written even when the row cannot be scored, and re-scoring adds no second column', () => {
  const bad = answersForSums(SUMS); bad[3] = 9;
  const sheet = new FakeSheet([adultHeader(), adultRow('Jordan R.', 'Adult (ages 26 and older)', bad)], 108);
  const r1 = sheetFns.scoreRows(sheet, 2, 2);
  assert.deepStrictEqual(r1, { scored: 0, errors: 1 });
  assert.strictEqual(cohortOf(sheet, 2), 'A');
  const width = sheet.getLastColumn();
  sheetFns.scoreRows(sheet, 2, 2);
  assert.strictEqual(sheet.getLastColumn(), width);
});

test('student sheet (no Age Group column) gets no PP Cohort column', () => {
  const sheet = new FakeSheet([masterHeaderRow(), masterRow('Jordan R.', answersForSums(SUMS))], 108);
  sheetFns.scoreRows(sheet, 2, 2);
  assert.strictEqual(cohortOf(sheet, 2), null);
  assert.strictEqual(sheet.getLastColumn(), 108 + PPScoring.OUTPUT_HEADERS.length);
});

test('levels: the handoff cutoffs and the adult template wording agree on every possible score', () => {
  for (let sum = 20; sum <= 100; sum++) {
    const avg = sum / 20;
    const handoff = avg < 2.65 ? 'Low' : avg < 3.45 ? 'Medium' : 'High';
    const adultTemplate = avg <= 2.6 ? 'Low' : avg <= 3.4 ? 'Medium' : 'High'; // 1.00-2.60 / 2.61-3.40 / 3.41-5.00
    assert.strictEqual(handoff, adultTemplate, 'sum ' + sum);
    assert.strictEqual(PPScoring.levelForSum(sum), handoff, 'sum ' + sum);
  }
});
