'use strict';
const { PP_TESTS, PP_NORMS, PPScoring } = require('./load');

const FIRST_ADULT = PP_TESTS.first_test_adult;
const FIRST_STUDENT = PP_TESTS.first_test_student;

/**
 * Raw answers (question 1 first) whose SCORED values add up to the requested sum for each
 * trait. Reverse-keyed questions get 6 - value. Sums must lie between one and five points
 * per question of that trait.
 */
function answersForSums(test, sums) {
  const total = { O: 0, C: 0, E: 0, A: 0, N: 0 };
  test.items.forEach((item) => { total[item.trait] += 1; });
  const used = { O: 0, C: 0, E: 0, A: 0, N: 0 };
  return test.items.map((item) => {
    const n = total[item.trait];
    const base = Math.floor(sums[item.trait] / n);
    const extra = sums[item.trait] % n;
    const scored = base + (used[item.trait] < extra ? 1 : 0);
    used[item.trait] += 1;
    return item.reverse ? 6 - scored : scored;
  });
}

/** The same sum for every trait that has this many questions: n points per question. */
function answersForLevelScores(test, perQuestion) {
  const sums = {};
  const total = { O: 0, C: 0, E: 0, A: 0, N: 0 };
  test.items.forEach((item) => { total[item.trait] += 1; });
  Object.keys(total).forEach((t) => { sums[t] = total[t] * perQuestion; });
  return answersForSums(test, sums);
}

/** Header row as a live form sheet prints it (extra columns around the questions included). */
function masterHeaderRow(test) {
  return [
    'Timestamp',
    'Your first name and last initial (example: Shelly B.)',
    'Birth Month and Year (example: February  2010) - no day needed to protect privacy',
    'Grade',
    'Email Address',
    ' I give Peaceful Pathway permission to contact me in the future (test wording)',
    'Date',
    ...test.items.map((item) => item.text),
    'Would you like to go over your report with your school counselor?'
  ];
}

/** One fake response row aligned with masterHeaderRow(). */
function masterRow(test, name, answers) {
  return ['12/24/2026 10:00:00', name, 'February  2010', 11, 'fake@example.com', 'Yes', '12/24/2026',
          ...answers, 'No'];
}

module.exports = { FIRST_ADULT, FIRST_STUDENT, answersForSums, answersForLevelScores, masterHeaderRow, masterRow };

/** Raw answers whose per-trait AVERAGE is the one asked for (rounded to a whole sum). */
function answersForAverages(test, averages) {
  const total = { O: 0, C: 0, E: 0, A: 0, N: 0 };
  test.items.forEach((item) => { total[item.trait] += 1; });
  const sums = {};
  Object.keys(total).forEach((t) => { sums[t] = Math.round(averages[t] * total[t]); });
  return answersForSums(test, sums);
}
module.exports.answersForAverages = answersForAverages;

/**
 * Raw answers that the scorer turns into exactly these (rounded) scores: for each trait,
 * finds the whole-number answer total whose score rounds to the target. Targets between
 * about 10 and 90 are all reachable (a one-point change in a total moves the score by under 1).
 */
function answersForScores(test, targets) {
  const norms = PP_NORMS[test.normTest][test.normGroup];
  const count = { O: 0, C: 0, E: 0, A: 0, N: 0 };
  test.items.forEach((item) => { count[item.trait] += 1; });
  const sums = {};
  Object.keys(count).forEach((t) => {
    const n = count[t];
    for (let sum = n; sum <= 5 * n; sum++) {
      const score = PPScoring.roundHalfUp(50 + 10 * (sum / n - norms[t].mean) / norms[t].sd);
      if (score === targets[t]) { sums[t] = sum; break; }
    }
    if (sums[t] === undefined) throw new Error('No answer total gives ' + t + ' a score of ' + targets[t]);
  });
  return answersForSums(test, sums);
}

/**
 * Scores that give exactly this level to each trait and this order (first = highest):
 * High 64, 62, ... Medium 54, 52, ... Low 43, 41, ... counted by place in the order.
 */
function scoresForOrder(levels, order) {
  const base = { High: 64, Medium: 54, Low: 43 };
  const scores = {};
  order.forEach((t, i) => { scores[t] = base[levels[t]] - 2 * i; });
  return scores;
}
module.exports.answersForScores = answersForScores;
module.exports.scoresForOrder = scoresForOrder;
