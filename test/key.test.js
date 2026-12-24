'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { PP_TESTS } = require('./helpers/load');

const ADULT = PP_TESTS.first_test_adult;
const STUDENT = PP_TESTS.first_test_student;

test('each test lists its questions numbered 1..n in order', () => {
  for (const t of [ADULT, STUDENT]) t.items.forEach((item, i) => assert.strictEqual(item.n, i + 1));
});

test('question counts per trait: adult 24 each; student 24 each except Openness 20', () => {
  const count = (t, c) => t.items.filter((i) => i.trait === c).length;
  for (const c of 'OCEAN') assert.strictEqual(count(ADULT, c), 24, 'adult ' + c);
  for (const c of 'CEAN') assert.strictEqual(count(STUDENT, c), 24, 'student ' + c);
  assert.strictEqual(count(STUDENT, 'O'), 20);
});

test('Openness is half reverse-keyed in both first tests', () => {
  const rev = (t, c) => t.items.filter((i) => i.trait === c && i.reverse).length;
  assert.strictEqual(rev(ADULT, 'O'), 12);
  assert.strictEqual(rev(STUDENT, 'O'), 10);
});

test('question texts are unique within a test, and every text is non-empty', () => {
  for (const t of [ADULT, STUDENT]) {
    assert.strictEqual(new Set(t.items.map((i) => i.text)).size, t.items.length);
    assert.ok(t.items.every((i) => i.text.trim() !== ''));
  }
});

test('norm lookup names exist for each test in the norms file', () => {
  const { PP_NORMS } = require('./helpers/load');
  for (const t of [ADULT, STUDENT]) {
    for (const c of 'OCEAN') assert.ok(PP_NORMS[t.normTest][t.normGroup][c].sd > 0, t.id + ' ' + c);
  }
});

test('spot checks against the package question files', () => {
  const item = (t, n) => t.items[n - 1];
  assert.deepStrictEqual([item(ADULT, 1).trait, item(ADULT, 1).reverse, item(ADULT, 1).text], ['N', false, 'I worry about things.']);
  assert.deepStrictEqual([item(ADULT, 9).trait, item(ADULT, 9).reverse], ['A', true]);
  assert.strictEqual(item(ADULT, 28).facet, 'Liberalism');
});
