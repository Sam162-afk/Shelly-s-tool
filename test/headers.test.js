'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { PPScoring } = require('./helpers/load');
const { FIRST_ADULT, FIRST_STUDENT, masterHeaderRow } = require('./helpers/builders');

test('recognises the adult first test and finds every question in the real layout', () => {
  const layout = PPScoring.detectTest(masterHeaderRow(FIRST_ADULT));
  assert.strictEqual(layout.test.id, 'first_test_adult');
  assert.deepStrictEqual(layout.missing, []);
  assert.deepStrictEqual(layout.duplicates, []);
  assert.strictEqual(layout.columns[0], 7);     // question 1 -> column 8 (after 7 info columns)
  assert.strictEqual(layout.columns[119], 126);
});

test('recognises the student first test, and never mistakes it for the adult one', () => {
  const layout = PPScoring.detectTest(masterHeaderRow(FIRST_STUDENT));
  assert.strictEqual(layout.test.id, 'first_test_student');
  assert.deepStrictEqual(layout.missing, []);
  assert.strictEqual(layout.columns.length, 116);
});

test('an adult sheet with one mistyped question is reported, not quietly scored as student', () => {
  const header = masterHeaderRow(FIRST_ADULT);
  header[7 + 27] = 'I tend to vote for liberal candidates.'; // question 28 (Liberalism) reworded
  const layout = PPScoring.detectTest(header);
  assert.strictEqual(layout.test.id, 'first_test_adult');
  assert.deepStrictEqual(layout.missing, [28]);
});

test('finds questions wherever they are: order of columns does not matter', () => {
  const header = masterHeaderRow(FIRST_STUDENT);
  const items = header.slice(7, 7 + 116).reverse();
  const shuffled = [...header.slice(0, 7), ...items, ...header.slice(7 + 116)];
  const layout = PPScoring.detectTest(shuffled);
  assert.deepStrictEqual(layout.missing, []);
  assert.strictEqual(layout.columns[0], 7 + 115);
});

test('extra columns (counselor question, PP columns) are ignored', () => {
  const header = [...masterHeaderRow(FIRST_STUDENT), ...PPScoring.OUTPUT_HEADERS];
  const layout = PPScoring.detectTest(header);
  assert.deepStrictEqual(layout.missing, []);
  assert.ok(layout.columns.every((c) => c >= 7 && c < 7 + 116));
});

test('a missing or reworded question header is reported by question number', () => {
  const header = masterHeaderRow(FIRST_STUDENT);
  header[7 + 11] = 'I warm up to new people slowly.'; // question 12 reworded
  header[7 + 49] = '';                                // question 50 blank
  assert.deepStrictEqual(PPScoring.detectTest(header).missing, [12, 50]);
});

test('a duplicated question header is reported', () => {
  const header = masterHeaderRow(FIRST_STUDENT);
  header.push(header[7]);
  assert.deepStrictEqual(PPScoring.detectTest(header).duplicates, [1]);
});

test('curly apostrophes and extra spaces do not break matching', () => {
  const header = masterHeaderRow(FIRST_ADULT).map((h) => h.replace(/'/g, '’').replace(/ /g, '  '));
  assert.deepStrictEqual(PPScoring.detectTest(header).missing, []);
});

test('a sheet with no recognisable questions reports every question missing', () => {
  const layout = PPScoring.detectTest(['Timestamp', 'Name', 'Something else']);
  assert.strictEqual(layout.missing.length, layout.test.items.length);
});
