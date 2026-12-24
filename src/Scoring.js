/**
 * Peaceful Pathway scoring core. Pure logic: no spreadsheet or network access.
 *
 * Rules implemented here come from Shelly's update package (Dec 23, 2026), "Sam's
 * instructions for the new Peaceful Pathway tests", section "Scoring":
 *   - answers are whole numbers 1-5; reverse-keyed questions score 6 - answer
 *   - average each trait's answers (not rounded)
 *   - score = 50 + 10 x (average - mean) / SD, with the mean and SD for that test, group
 *     and trait read from Norms.js (never typed in here)
 *   - round the score to a whole number, .5 rounds up, BEFORE choosing the level
 *   - five levels from the rounded score: below 35 Very Low, 35-44 Low, 45-55 Medium,
 *     56-65 High, above 65 Very High
 *   - rank the traits by the rounded score, highest first, ties broken O, C, E, A, N
 *   - the report wording and portraits are written for three levels, so for every lookup
 *     key Very Low counts as Low and Very High counts as High ("band")
 *   - main pair = ranks 1 and 2; second pair = top trait plus the one of ranks 3-5 whose
 *     band is furthest from it (ties go to the higher-ranked trait; if no gaps, rank 3);
 *     closing = top trait at its band
 *
 * This module produces KEYS, scores and levels only. It never contains or generates
 * feedback text.
 */
var PPScoring = (function () {
  'use strict';

  var TRAITS = ['O', 'C', 'E', 'A', 'N'];      // report order and tie-break order
  var PAIR_ORDER = ['O', 'N', 'E', 'A', 'C'];  // order used inside pair lookup keys
  var SCORE_LEVELS = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];
  var BANDS = ['Low', 'Medium', 'High'];       // the three levels the wording tabs have

  /** Round half up (so 54.5 becomes 55). The tiny nudge cancels floating-point error. */
  function roundHalfUp(x) {
    return Math.floor(x + 0.5 + 1e-9);
  }

  /** Level for a ROUNDED score. */
  function levelForScore(score) {
    if (score < 35) return 'Very Low';
    if (score <= 44) return 'Low';
    if (score <= 55) return 'Medium';
    if (score <= 65) return 'High';
    return 'Very High';
  }

  /** Very Low counts as Low and Very High counts as High wherever the wording is looked up. */
  function bandFor(level) {
    if (level === 'Very Low') return 'Low';
    if (level === 'Very High') return 'High';
    return level;
  }

  function levelLetter(level) {
    return bandFor(level).charAt(0); // Low -> L, Medium -> M, High -> H
  }

  function bandRank(level) {
    return BANDS.indexOf(bandFor(level)); // Low 0, Medium 1, High 2
  }

  /** Make a form header or key text comparable (spaces, curly quotes). */
  function normalizeText(text) {
    return String(text === null || text === undefined ? '' : text)
      .replace(/[‘’ʼ]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function testById(id) {
    return Object.prototype.hasOwnProperty.call(PP_TESTS, id) ? PP_TESTS[id] : null;
  }

  function allTests() {
    return Object.keys(PP_TESTS).map(function (id) { return PP_TESTS[id]; });
  }

  /** Find each question of one test in a header row (see detectTest). */
  function locateColumns(headerRow, test, byText) {
    var columns = [];
    var missing = [];
    var duplicates = [];
    for (var i = 0; i < test.items.length; i++) {
      var found = byText[normalizeText(test.items[i].text)] || [];
      if (found.length === 0) {
        missing.push(test.items[i].n);
        columns.push(-1);
      } else if (found.length > 1) {
        duplicates.push(test.items[i].n);
        columns.push(found[0]);
      } else {
        columns.push(found[0]);
      }
    }
    return { columns: columns, missing: missing, duplicates: duplicates };
  }

  /**
   * Work out which test a sheet holds by matching the form's question headers, and find
   * the answer column of every question. The student first test is the adult one minus
   * four questions, so a test is ruled out if the sheet also has a question that only a
   * different test has (a student sheet never scores as adult, and an adult sheet with one
   * mistyped header never quietly scores as student).
   * Returns { test, columns: [0-based index per question], missing: [question numbers],
   * duplicates: [question numbers] }. Columns not in the key (name, email, birth month,
   * counselor question, scored columns) are ignored.
   */
  function detectTest(headerRow) {
    var byText = {};
    for (var c = 0; c < headerRow.length; c++) {
      var key = normalizeText(headerRow[c]);
      if (key === '') continue;
      (byText[key] = byText[key] || []).push(c);
    }
    var tests = allTests();
    var candidates = tests.map(function (test) {
      var own = {};
      test.items.forEach(function (item) { own[normalizeText(item.text)] = true; });
      var extra = 0;
      var seen = {};
      tests.forEach(function (other) {
        if (other === test) return;
        other.items.forEach(function (item) {
          var text = normalizeText(item.text);
          if (!own[text] && !seen[text] && byText[text]) { seen[text] = true; extra++; }
        });
      });
      var located = locateColumns(headerRow, test, byText);
      return { test: test, located: located, extra: extra };
    });
    var open = candidates.filter(function (cand) { return cand.extra === 0; });
    if (open.length === 0) open = candidates;
    open.sort(function (a, b) {
      return a.located.missing.length - b.located.missing.length ||
             b.test.items.length - a.test.items.length;
    });
    var best = open[0];
    return {
      test: best.test,
      columns: best.located.columns,
      missing: best.located.missing,
      duplicates: best.located.duplicates
    };
  }

  /** A response must be a whole number 1-5 (a number or a digit string). */
  function parseAnswer(value) {
    if (typeof value === 'number') {
      return value === Math.floor(value) && value >= 1 && value <= 5 ? value : null;
    }
    if (typeof value === 'string' && /^\s*[1-5]\s*$/.test(value)) {
      return parseInt(value, 10);
    }
    return null;
  }

  function pairKey(a, b, bands) {
    var first = PAIR_ORDER.indexOf(a) < PAIR_ORDER.indexOf(b) ? a : b;
    var second = first === a ? b : a;
    return first + '(' + levelLetter(bands[first]) + ')+' +
           second + '(' + levelLetter(bands[second]) + ')';
  }

  function closingKey(trait, bands) {
    return trait + '(' + levelLetter(bands[trait]) + ')';
  }

  /** Mean and SD for one trait of a test. Throws if the norms file has no row for it. */
  function normFor(test, trait) {
    var group = PP_NORMS[test.normTest] && PP_NORMS[test.normTest][test.normGroup];
    var norm = group && group[trait];
    if (!norm || !(norm.sd > 0)) {
      throw new Error('No norms for ' + test.normTest + ' / ' + test.normGroup + ' / ' + trait);
    }
    return norm;
  }

  /**
   * Score one person's answers to a test (question 1 first). Throws an Error naming the
   * problem if the input is not exactly one whole number from 1 to 5 per question; it
   * never guesses.
   */
  function score(answers, test) {
    var items = test.items;
    if (!answers || answers.length !== items.length) {
      throw new Error('Expected ' + items.length + ' answers, got ' + (answers ? answers.length : 0));
    }
    var sums = { O: 0, C: 0, E: 0, A: 0, N: 0 };
    var counts = { O: 0, C: 0, E: 0, A: 0, N: 0 };
    var bad = [];
    for (var i = 0; i < items.length; i++) {
      var value = parseAnswer(answers[i]);
      if (value === null) {
        bad.push('question ' + items[i].n + ' ("' + answers[i] + '")');
        continue;
      }
      sums[items[i].trait] += items[i].reverse ? 6 - value : value;
      counts[items[i].trait] += 1;
    }
    if (bad.length > 0) {
      throw new Error('Answers must be whole numbers 1-5. Problem with: ' +
                      bad.slice(0, 5).join(', ') + (bad.length > 5 ? ', and ' + (bad.length - 5) + ' more' : ''));
    }

    var averages = {};
    var scores = {};
    var levels = {};
    var bands = {};
    TRAITS.forEach(function (t) {
      var average = sums[t] / counts[t];
      var norm = normFor(test, t);
      averages[t] = Math.round(average * 10000) / 10000;
      scores[t] = roundHalfUp(50 + 10 * (average - norm.mean) / norm.sd);
      levels[t] = levelForScore(scores[t]);
      bands[t] = bandFor(levels[t]);
    });

    var ranking = TRAITS.slice().sort(function (a, b) {
      return scores[b] - scores[a] || TRAITS.indexOf(a) - TRAITS.indexOf(b);
    });

    var top = ranking[0];
    var partner = ranking[2];
    var bestGap = Math.abs(bandRank(bands[top]) - bandRank(bands[partner]));
    for (var r = 3; r < ranking.length; r++) {
      var gap = Math.abs(bandRank(bands[top]) - bandRank(bands[ranking[r]]));
      if (gap > bestGap) { // strictly greater: ties keep the higher-ranked trait
        bestGap = gap;
        partner = ranking[r];
      }
    }

    return {
      test: test.id,
      sums: sums,
      counts: counts,
      averages: averages,
      scores: scores,
      levels: levels,
      bands: bands,
      ranking: ranking,
      mainPairKey: pairKey(ranking[0], ranking[1], bands),
      secondPairKey: pairKey(top, partner, bands),
      closingKey: closingKey(top, bands)
    };
  }

  /** First name = text before the first space in "first name and last initial". */
  function firstNameFrom(value) {
    var text = String(value === null || value === undefined ? '' : value)
      .replace(/\s+/g, ' ').trim();
    return text === '' ? '' : text.split(' ')[0];
  }

  /**
   * Adult cohort from the form's "Age Group" answer: "YA" (Emerging Adult, 18-25) or "A"
   * (Adult, 26 and older). Anything else is not guessed: a blank answer gives '' and an
   * unrecognised one gives 'CHECK: <answer>'.
   */
  var COHORT_HEADER = 'PP Cohort';
  function cohortFrom(value) {
    var text = normalizeText(value).toLowerCase();
    if (text === '') return '';
    if (/^emerging\b/.test(text)) return 'YA';
    if (/^adult\b/.test(text)) return 'A';
    return 'CHECK: ' + normalizeText(value);
  }

  /** Column headers written to the sheet, in order. */
  var OUTPUT_HEADERS = (function () {
    var headers = ['PP First Name'];
    TRAITS.forEach(function (t) {
      headers.push('PP ' + t + ' Sum', 'PP ' + t + ' Avg', 'PP ' + t + ' Score', 'PP ' + t + ' Level');
    });
    headers.push('PP Ranking', 'PP Main Pair Key', 'PP Second Pair Key',
                 'PP Closing Key', 'PP Test', 'PP Scoring Status');
    return headers;
  })();

  /** Values matching OUTPUT_HEADERS for a successful score. */
  function outputValues(result, firstName) {
    var values = [firstName];
    TRAITS.forEach(function (t) {
      values.push(result.sums[t], result.averages[t], result.scores[t], result.levels[t]);
    });
    values.push(result.ranking.join(' > '), result.mainPairKey, result.secondPairKey,
                result.closingKey, result.test, 'OK');
    return values;
  }

  /** Values matching OUTPUT_HEADERS for a row that could not be scored. */
  function errorValues(firstName, message) {
    var values = [firstName];
    for (var i = 1; i < OUTPUT_HEADERS.length - 1; i++) values.push('');
    values.push('ERROR: ' + message);
    return values;
  }

  return {
    TRAITS: TRAITS,
    PAIR_ORDER: PAIR_ORDER,
    SCORE_LEVELS: SCORE_LEVELS,
    BANDS: BANDS,
    OUTPUT_HEADERS: OUTPUT_HEADERS,
    COHORT_HEADER: COHORT_HEADER,
    cohortFrom: cohortFrom,
    roundHalfUp: roundHalfUp,
    levelForScore: levelForScore,
    bandFor: bandFor,
    normalizeText: normalizeText,
    testById: testById,
    allTests: allTests,
    detectTest: detectTest,
    parseAnswer: parseAnswer,
    score: score,
    firstNameFrom: firstNameFrom,
    outputValues: outputValues,
    errorValues: errorValues
  };
})();
