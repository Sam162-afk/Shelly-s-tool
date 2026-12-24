'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { PPScoring, PP_TESTS, PP_NORMS } = require('./helpers/load');
const { FIRST_ADULT, FIRST_STUDENT, answersForSums } = require('./helpers/builders');

const PACKAGE = path.join(__dirname, '..', 'data', 'shelly-update-2026-12-23');
const TRAIT_NAME = { O: 'Openness', C: 'Conscientiousness', E: 'Extraversion', A: 'Agreeableness', N: 'Neuroticism' };

/* ---------- Shelly's eight made-up people (data/.../test_cases.json) ---------- */

// data/ is gitignored (Shelly's package stays out of GitHub), so without the file these are skipped loudly.
const CASES_FILE = path.join(PACKAGE, 'test_cases.json');
const HAVE_CASES = fs.existsSync(CASES_FILE);
const CASES = HAVE_CASES ? JSON.parse(fs.readFileSync(CASES_FILE, 'utf8')) : [];
if (!HAVE_CASES) test('Shelly test cases', { skip: CASES_FILE + ' not found (copy her update package into data/)' }, () => {});
const SCORABLE = {
  first_test_adult: PP_TESTS.first_test_adult,
  first_test_student: PP_TESTS.first_test_student
};

for (const c of CASES) {
  const testObj = SCORABLE[c.questions];
  test('Shelly test case: ' + c.name, { skip: testObj ? false : 'Deep Dive tests are not built yet' }, () => {
    const r = PPScoring.score(c.answers, testObj);
    for (const t of PPScoring.TRAITS) {
      const e = c.expected[TRAIT_NAME[t]];
      assert.strictEqual(r.counts[t], e.items, t + ' question count');
      assert.strictEqual(r.sums[t], e.sum, t + ' sum');
      assert.strictEqual(r.scores[t], e.score, t + ' score');
      assert.strictEqual(r.levels[t], e.level, t + ' level');
      assert.ok(Math.abs(r.averages[t] - e.average) < 0.0001, t + ' average');
    }
  });
}

test('Shelly\'s two named examples: all 3s and all 5s on the adult first test', () => {
  const threes = PPScoring.score(new Array(120).fill(3), FIRST_ADULT);
  assert.deepStrictEqual(threes.scores, { O: 42, C: 37, E: 43, A: 36, N: 53 });
  assert.deepStrictEqual(threes.levels, { O: 'Low', C: 'Low', E: 'Low', A: 'Low', N: 'Medium' });
  const fives = PPScoring.score(new Array(120).fill(5), FIRST_ADULT);
  assert.deepStrictEqual(fives.scores, { O: 42, C: 35, E: 60, A: 19, N: 66 });
  assert.deepStrictEqual(fives.levels, { O: 'Low', C: 'Low', E: 'High', A: 'Very Low', N: 'Very High' });
});

test('her worked example: Extraversion average 4.4167, mean 3.4225, SD 0.59 gives 67, Very High', () => {
  // 24 questions, 106 points = 4.4167 average.
  const r = PPScoring.score(answersForSums(FIRST_ADULT, { O: 72, C: 72, E: 106, A: 72, N: 72 }), FIRST_ADULT);
  assert.strictEqual(r.scores.E, 67);
  assert.strictEqual(r.levels.E, 'Very High');
});

/* ---------- the tests and their key ---------- */

test('question counts: adult 120, student 116, and the student test has no Liberalism', () => {
  assert.strictEqual(FIRST_ADULT.items.length, 120);
  assert.strictEqual(FIRST_STUDENT.items.length, 116);
  assert.strictEqual(FIRST_ADULT.items.filter((i) => i.facet === 'Liberalism').length, 4);
  assert.strictEqual(FIRST_STUDENT.items.filter((i) => i.facet === 'Liberalism').length, 0);
  const count = (items, t) => items.filter((i) => i.trait === t).length;
  for (const t of 'CEAN') assert.strictEqual(count(FIRST_STUDENT.items, t), 24);
  assert.strictEqual(count(FIRST_STUDENT.items, 'O'), 20);
  assert.strictEqual(count(FIRST_ADULT.items, 'O'), 24);
});

test('the student test is the adult test minus Liberalism, in the same order', () => {
  const adultTexts = FIRST_ADULT.items.filter((i) => i.facet !== 'Liberalism').map((i) => i.text);
  assert.deepStrictEqual(FIRST_STUDENT.items.map((i) => i.text), adultTexts);
});

test('reverse-keyed question scores 6 minus the answer; a regular one scores as answered', () => {
  const rev = FIRST_ADULT.items.findIndex((i) => i.trait === 'O' && i.reverse);
  const reg = FIRST_ADULT.items.findIndex((i) => i.trait === 'O' && !i.reverse);
  const base = new Array(120).fill(3);
  const a = base.slice(); a[rev] = 5;
  assert.strictEqual(PPScoring.score(a, FIRST_ADULT).sums.O, 23 * 3 + 1);
  a[rev] = 1;
  assert.strictEqual(PPScoring.score(a, FIRST_ADULT).sums.O, 23 * 3 + 5);
  const b = base.slice(); b[reg] = 5;
  assert.strictEqual(PPScoring.score(b, FIRST_ADULT).sums.O, 23 * 3 + 5);
});

/* ---------- rounding and levels ---------- */

test('rounding: .5 rounds up, and the level comes from the rounded score', () => {
  assert.strictEqual(PPScoring.roundHalfUp(54.5), 55);
  assert.strictEqual(PPScoring.roundHalfUp(54.4999), 54);
  assert.strictEqual(PPScoring.roundHalfUp(44.5), 45);
  assert.strictEqual(PPScoring.roundHalfUp(34.5), 35);
  assert.strictEqual(PPScoring.roundHalfUp(65.5), 66);
  assert.strictEqual(PPScoring.roundHalfUp(66), 66);
  assert.strictEqual(PPScoring.roundHalfUp(3.45 * 10 + 20), 55);   // 54.5 up to floating-point error
  assert.strictEqual(PPScoring.roundHalfUp(50 + 10 * (3.55 - 3)), 56); // 55.4999999... in floating point
});

test('level edges: below 35 Very Low, 35-44 Low, 45-55 Medium, 56-65 High, above 65 Very High', () => {
  const cases = [[10, 'Very Low'], [34, 'Very Low'], [35, 'Low'], [44, 'Low'], [45, 'Medium'], [55, 'Medium'],
                 [56, 'High'], [65, 'High'], [66, 'Very High'], [90, 'Very High']];
  for (const [score, level] of cases) assert.strictEqual(PPScoring.levelForScore(score), level, 'score ' + score);
});

test('half-points round up before the level: 54.5 shows 55 (Medium), 55.5 shows 56 (High)', () => {
  // Fake test with mean 3 and SD 1, so score = 50 + 10 x (average - 3); 20 questions per trait.
  const { fake, answers } = makeFake({ O: 3.45, C: 3.55, E: 3.5, A: 3, N: 3 });
  const r = PPScoring.score(answers, fake);
  assert.strictEqual(r.scores.O, 55);
  assert.strictEqual(r.levels.O, 'Medium');
  assert.strictEqual(r.scores.C, 56);
  assert.strictEqual(r.levels.C, 'High');
  assert.strictEqual(r.scores.E, 55);
});

/** A small fake test, 20 questions per trait, with mean 3 and SD 1 (so scores are easy to predict). */
function makeFake(averages) {
  const items = [];
  PPScoring.TRAITS.forEach((t) => {
    for (let k = 0; k < 20; k++) items.push({ n: items.length + 1, trait: t, facet: 'x', reverse: false, text: 'q' + items.length });
  });
  PP_NORMS.fake = { group: {} };
  PPScoring.TRAITS.forEach((t) => { PP_NORMS.fake.group[t] = { mean: 3, sd: 1 }; });
  const fake = { id: 'fake', items, normTest: 'fake', normGroup: 'group' };
  // average x 20 = sum; spread the points so the sum is exact
  const answers = [];
  PPScoring.TRAITS.forEach((t) => {
    const sum = Math.round(averages[t] * 20);
    const base = Math.floor(sum / 20);
    const extra = sum - base * 20;
    for (let k = 0; k < 20; k++) answers.push(base + (k < extra ? 1 : 0));
  });
  return { fake, answers };
}

/* ---------- ranking and keys ---------- */

test('ranking is by the rounded score; equal scores break ties in the order O, C, E, A, N', () => {
  // averages 3.5 -> score 55 for O, E, N; 3.0 -> 50 for C and A
  const { fake, answers } = makeFake({ O: 3.5, C: 3, E: 3.5, A: 3, N: 3.5 });
  const r = PPScoring.score(answers, fake);
  assert.deepStrictEqual(r.scores, { O: 55, C: 50, E: 55, A: 50, N: 55 });
  assert.deepStrictEqual(r.ranking, ['O', 'E', 'N', 'C', 'A']);
});

test('all-3s adult first test ranks by score: N, E, O, C, A', () => {
  const r = PPScoring.score(new Array(120).fill(3), FIRST_ADULT);
  assert.deepStrictEqual(r.ranking, ['N', 'E', 'O', 'C', 'A']);
});

test('keys use three bands: Very High looks up H and Very Low looks up L', () => {
  // E averages 4.8 (score 68, Very High) and A averages 1.2 (score 32, Very Low)
  const { fake, answers } = makeFake({ O: 3, C: 3, E: 4.8, A: 1.2, N: 3 });
  const r = PPScoring.score(answers, fake);
  assert.strictEqual(r.levels.E, 'Very High');
  assert.strictEqual(r.levels.A, 'Very Low');
  assert.strictEqual(r.bands.E, 'High');
  assert.strictEqual(r.bands.A, 'Low');
  assert.deepStrictEqual(r.ranking, ['E', 'O', 'C', 'N', 'A']);
  assert.strictEqual(r.mainPairKey, 'O(M)+E(H)');
  assert.strictEqual(r.closingKey, 'E(H)');
  // second pair: E is High (2); candidates O, C, N Medium (1), A Low (0) -> A has the biggest gap
  assert.strictEqual(r.secondPairKey, 'E(H)+A(L)');
});

test('second pair: when no later trait differs by more than rank 3, rank 3 is the partner', () => {
  const { fake, answers } = makeFake({ O: 3, C: 3, E: 3, A: 3, N: 3 });
  const r = PPScoring.score(answers, fake);
  assert.deepStrictEqual(r.ranking, ['O', 'C', 'E', 'A', 'N']);
  assert.strictEqual(r.secondPairKey, 'O(M)+E(M)');
});

test('pair keys list traits in the order O, N, E, A, C', () => {
  const { fake, answers } = makeFake({ O: 3, C: 4, E: 3, A: 3, N: 3 });
  const r = PPScoring.score(answers, fake);
  assert.strictEqual(r.ranking[0], 'C');
  assert.ok(/^O\(.\)\+C\(.\)$/.test(r.mainPairKey), r.mainPairKey);
});

/* ---------- input checks ---------- */

test('wrong number of answers is refused with the expected count', () => {
  assert.throws(() => PPScoring.score(new Array(100).fill(3), FIRST_ADULT), /Expected 120 answers, got 100/);
  assert.throws(() => PPScoring.score(new Array(120).fill(3), FIRST_STUDENT), /Expected 116 answers, got 120/);
  assert.throws(() => PPScoring.score(null, FIRST_ADULT), /Expected 120 answers, got 0/);
});

test('blank, out-of-range, decimal or text answers are refused, never guessed', () => {
  for (const bad of ['', null, 0, 6, 2.5, 'abc', '3.5', undefined]) {
    const a = new Array(120).fill(3);
    a[10] = bad;
    assert.throws(() => PPScoring.score(a, FIRST_ADULT), /whole numbers 1-5.*question 11/, 'value ' + String(bad));
  }
});

test('answers given as digit strings (as a sheet may hold them) are accepted', () => {
  const r = PPScoring.score(new Array(120).fill('3'), FIRST_ADULT);
  assert.deepStrictEqual(r.scores, { O: 42, C: 37, E: 43, A: 36, N: 53 });
});

test('norms come from Norms.js, not from the scoring code', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'Scoring.js'), 'utf8');
  for (const n of ['3.4275', '0.515', '3.7375', '0.585', '2.775', '0.665', '3.774', '0.5231']) {
    assert.ok(!src.includes(n), 'Scoring.js must not contain the norm ' + n);
  }
  assert.strictEqual(PP_NORMS.first_test.adult.E.mean, 3.4225);
});

test('output headers and values line up, with a score and a level for every trait', () => {
  const r = PPScoring.score(new Array(120).fill(3), FIRST_ADULT);
  const values = PPScoring.outputValues(r, 'Sam');
  assert.strictEqual(values.length, PPScoring.OUTPUT_HEADERS.length);
  const at = (h) => values[PPScoring.OUTPUT_HEADERS.indexOf(h)];
  assert.strictEqual(at('PP First Name'), 'Sam');
  assert.strictEqual(at('PP E Score'), 43);
  assert.strictEqual(at('PP E Level'), 'Low');
  assert.strictEqual(at('PP N Score'), 53);
  assert.strictEqual(at('PP Test'), 'first_test_adult');
  assert.strictEqual(at('PP Ranking'), 'N > E > O > C > A');
  assert.strictEqual(at('PP Scoring Status'), 'OK');
  const err = PPScoring.errorValues('Sam', 'boom');
  assert.strictEqual(err.length, PPScoring.OUTPUT_HEADERS.length);
  assert.strictEqual(err[err.length - 1], 'ERROR: boom');
});
