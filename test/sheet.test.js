'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { PPScoring, PP_CONFIG, sheetFns } = require('./helpers/load');
const { FakeSheet } = require('./helpers/fakeSheet');
const { FIRST_ADULT, FIRST_STUDENT, answersForSums, masterHeaderRow, masterRow } = require('./helpers/builders');

const H = PPScoring.OUTPUT_HEADERS;
const T = FIRST_STUDENT;                  // the student first test: 116 questions
const JORDAN = { O: 90, C: 80, E: 60, A: 100, N: 60 };
const MAYA = { O: 70, C: 100, E: 60, A: 80, N: 50 };
const FORM_COLS = 7 + 116 + 1;            // 7 info columns, the questions, then the counselor question
const OUT = H.length;
const answers = (sums) => answersForSums(T, sums);
const expected = (sums) => PPScoring.score(answers(sums), T);

function masterSheet(rows) {
  // A form sheet: no spare grid columns beyond the form's own.
  return new FakeSheet([masterHeaderRow(T), ...rows], FORM_COLS);
}
const row = (name, a) => masterRow(T, name, a);
const col = (cols, header) => cols[H.indexOf(header)];

test('output columns are added after the last used column (right after the form columns), once', () => {
  const sheet = masterSheet([]);
  const cols = sheetFns.ensureOutputColumns(sheet);
  assert.deepStrictEqual(cols, H.map((_, i) => FORM_COLS + 1 + i));
  assert.strictEqual(sheet.getMaxColumns(), FORM_COLS + OUT);
  const again = sheetFns.ensureOutputColumns(sheet);
  assert.deepStrictEqual(again, cols);
  assert.strictEqual(sheet.getLastColumn(), FORM_COLS + OUT); // no duplicates added
});

test('scoring a row fills only the PP columns and leaves every original cell alone', () => {
  const sheet = masterSheet([row('Jordan R.', answers(JORDAN))]);
  const before = sheet.getRange(1, 1, 2, FORM_COLS).getValues();
  const result = sheetFns.scoreRows(sheet, 2, 2);
  assert.deepStrictEqual(result, { scored: 1, errors: 0 });
  assert.deepStrictEqual(sheet.getRange(1, 1, 2, FORM_COLS).getValues(), before);

  const header = sheet.getRange(1, 1, 1, FORM_COLS + OUT).getValues()[0];
  const cells = sheet.getRange(2, 1, 1, FORM_COLS + OUT).getValues()[0];
  const cols = H.map((h) => header.indexOf(h) + 1);
  const at = (h) => cells[col(cols, h) - 1];
  const want = expected(JORDAN);
  assert.strictEqual(at('PP First Name'), 'Jordan');
  assert.strictEqual(at('PP O Sum'), 90);
  assert.strictEqual(at('PP O Avg'), 4.5);
  assert.strictEqual(at('PP O Score'), want.scores.O);
  assert.strictEqual(at('PP A Level'), want.levels.A);
  assert.strictEqual(at('PP Ranking'), want.ranking.join(' > '));
  assert.strictEqual(at('PP Main Pair Key'), want.mainPairKey);
  assert.strictEqual(at('PP Second Pair Key'), want.secondPairKey);
  assert.strictEqual(at('PP Closing Key'), want.closingKey);
  assert.strictEqual(at('PP Test'), 'first_test_student');
  assert.strictEqual(at('PP Scoring Status'), 'OK');
});

test('answers that arrive as text ("3") are scored the same as numbers', () => {
  const sheet = masterSheet([row('Jordan R.', answers(JORDAN).map(String))]);
  assert.deepStrictEqual(sheetFns.scoreRows(sheet, 2, 2), { scored: 1, errors: 0 });
});

test('a bad row gets an error status and nothing else; good rows around it still score', () => {
  const bad = answers(JORDAN); bad[11] = 7;
  const sheet = masterSheet([
    row('Jordan R.', answers(JORDAN)),
    row('Casey T.', bad),
    new Array(FORM_COLS).fill(''),
    row('Maya P.', answers(MAYA))
  ]);
  const result = sheetFns.scoreRows(sheet, 2, 5);
  assert.deepStrictEqual(result, { scored: 2, errors: 1 });
  const header = sheet.getRange(1, 1, 1, FORM_COLS + OUT).getValues()[0];
  const status = header.indexOf('PP Scoring Status') + 1;
  const main = header.indexOf('PP Main Pair Key') + 1;
  const statusOf = (r) => sheet.getRange(r, status, 1, 1).getValues()[0][0];
  assert.strictEqual(statusOf(2), 'OK');
  assert.match(statusOf(3), /^ERROR: .*question 12/);
  assert.strictEqual(sheet.getRange(3, main, 1, 1).getValues()[0][0], '');
  assert.strictEqual(statusOf(4), ''); // blank row stays blank
  assert.strictEqual(statusOf(5), 'OK');
  assert.strictEqual(sheet.getRange(5, main, 1, 1).getValues()[0][0], expected(MAYA).mainPairKey);
});

test('if the form headers no longer match the key, rows are flagged, not guessed', () => {
  const header = masterHeaderRow(T);
  header[7 + 11] = 'I warm up to new people slowly.';
  const sheet = new FakeSheet([header, row('Jordan R.', answers(JORDAN))], FORM_COLS);
  const result = sheetFns.scoreRows(sheet, 2, 2);
  assert.deepStrictEqual(result, { scored: 0, errors: 1 });
  const h = sheet.getRange(1, 1, 1, FORM_COLS + OUT).getValues()[0];
  const status = sheet.getRange(2, h.indexOf('PP Scoring Status') + 1, 1, 1).getValues()[0][0];
  assert.match(status, /^ERROR: .*missing question\(s\): 12/);
});

test('re-scoring is repeatable and picks up corrected answers', () => {
  const bad = answers(JORDAN); bad[11] = 7;
  const sheet = masterSheet([row('Casey T.', bad)]);
  sheetFns.scoreRows(sheet, 2, 2);
  const fixed = answers(JORDAN);
  sheet.getRange(2, 8, 1, 116).setValues([fixed]);
  assert.deepStrictEqual(sheetFns.scoreRows(sheet, 2, 2), { scored: 1, errors: 0 });
  assert.strictEqual(sheet.getLastColumn(), FORM_COLS + OUT);
});

// ---- entry points, with Google services replaced by recording fakes ----

function installFakes(sheet) {
  const log = { alerts: [], locks: [], triggers: [], deleted: [], menu: [] };
  const existing = [{ getHandlerFunction: () => 'handleFormSubmit' }, { getHandlerFunction: () => 'somethingElse' }];
  globalThis.LockService = { getScriptLock: () => ({ waitLock: () => log.locks.push('wait'), releaseLock: () => log.locks.push('release') }) };
  globalThis.ScriptApp = {
    getProjectTriggers: () => existing,
    deleteTrigger: (t) => log.deleted.push(t.getHandlerFunction()),
    newTrigger: (name) => ({
      forSpreadsheet: () => ({ onFormSubmit: () => ({ create: () => log.triggers.push(name) }) })
    })
  };
  const ui = {
    alert: (...a) => log.alerts.push(a.join(' | ')),
    ButtonSet: { OK: 'OK' },
    createMenu: (title) => {
      const m = { addItem: (label, fn) => { log.menu.push([title, label, fn]); return m; }, addSeparator: () => m, addToUi: () => {} };
      return m;
    }
  };
  globalThis.SpreadsheetApp = {
    getUi: () => ui,
    getActive: () => ({ getSheetByName: (n) => (n === PP_CONFIG.SHEET_NAME ? sheet : null) })
  };
  return log;
}

test('form-submit trigger scores just the new row, under a lock', () => {
  const sheet = masterSheet([row('Jordan R.', answers(JORDAN)), row('Maya P.', answers(MAYA))]);
  const log = installFakes(sheet);
  sheetFns.handleFormSubmit({ range: { getRow: () => 3, getSheet: () => sheet } });
  assert.deepStrictEqual(log.locks, ['wait', 'release']);
  const h = sheet.getRange(1, 1, 1, FORM_COLS + OUT).getValues()[0];
  const main = h.indexOf('PP Main Pair Key') + 1;
  assert.strictEqual(sheet.getRange(2, main, 1, 1).getValues()[0][0], '');          // row 2 not touched
  assert.strictEqual(sheet.getRange(3, main, 1, 1).getValues()[0][0], expected(MAYA).mainPairKey); // row 3 scored
});

test('lock is released even when scoring throws', () => {
  const sheet = masterSheet([]);
  const log = installFakes(sheet);
  assert.throws(() => sheetFns.handleFormSubmit({ range: { getRow: () => 2, getSheet: () => null } }));
  assert.deepStrictEqual(log.locks, ['wait', 'release']);
});

test('menu "Re-score all rows" scores every row and reports counts', () => {
  const bad = answers(JORDAN); bad[0] = 9;
  const sheet = masterSheet([row('Jordan R.', answers(JORDAN)), row('Casey T.', bad)]);
  const log = installFakes(sheet);
  sheetFns.rescoreAllRows();
  assert.strictEqual(log.alerts.length, 1);
  assert.match(log.alerts[0], /Scored 1 row\(s\)\. 1 row\(s\) had errors/);
});

test('re-score on an empty sheet says there is nothing to score and adds nothing', () => {
  const sheet = masterSheet([]);
  const log = installFakes(sheet);
  sheetFns.rescoreAllRows();
  assert.match(log.alerts[0], /no responses/);
  assert.strictEqual(sheet.getLastColumn(), FORM_COLS);
});

test('install trigger replaces any old scoring trigger and leaves other triggers alone', () => {
  const log = installFakes(masterSheet([]));
  sheetFns.installTrigger();
  assert.deepStrictEqual(log.deleted, ['handleFormSubmit']);
  assert.deepStrictEqual(log.triggers, ['handleFormSubmit']);
});

test('menu has the three scoring items, then the report items (permission approval first)', () => {
  const log = installFakes(masterSheet([]));
  sheetFns.onOpen();
  assert.deepStrictEqual(log.menu.map((m) => m[2]), ['rescoreAllRows', 'checkSetup', 'installTrigger',
    'approveReportPermissions', 'setUpReports', 'chooseReportTemplate', 'toggleAutoReports', 'generatePendingReports']);
});

test('setup check reports what it finds without changing the sheet', () => {
  const sheet = masterSheet([]);
  const log = installFakes(sheet);
  sheetFns.checkSetup();
  assert.match(log.alerts[0], /Answer columns found: 116 of 116/);
  assert.match(log.alerts[0], /First-name column: found/);
  assert.match(log.alerts[0], new RegExp('Score columns present: 0 of ' + OUT));
  assert.match(log.alerts[0], /Auto-scoring trigger: installed/);
  assert.strictEqual(sheet.getLastColumn(), FORM_COLS);
});

test('no file makes network requests or sends email; only ReportDoc.js may touch Drive, Docs or Slides', () => {
  const fs = require('fs');
  const files = fs.readdirSync(require('path').join(__dirname, '..', 'src')).filter((f) => f.endsWith('.js'));
  assert.deepStrictEqual(files.sort(), ['Key.js', 'Norms.js', 'Report.js', 'ReportDoc.js', 'ReportSheet.js', 'Scoring.js', 'Sheet.js']);
  for (const f of files) {
    const code = fs.readFileSync(require('path').join(__dirname, '..', 'src', f), 'utf8')
      .split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
    const banned = ['UrlFetchApp', 'MailApp', 'GmailApp', 'fetch(', 'XMLHttpRequest'];
    if (f !== 'ReportDoc.js') banned.push('DocumentApp', 'DriveApp', 'SlidesApp');
    for (const word of banned) {
      assert.ok(!code.includes(word), f + ' must not use ' + word);
    }
  }
});
