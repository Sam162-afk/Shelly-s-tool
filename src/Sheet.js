/**
 * Google Sheets glue for the Peaceful Pathway scorer (bound Apps Script).
 *
 * What it does: when a new form response arrives (or when "Re-score all rows"
 * is chosen), it scores the row and writes the keys, scores and levels into
 * columns at the end of the same tab. It only ever writes into its own
 * "PP ..." columns. It never edits answers or any other column, never sends
 * email, and makes no network requests. Documents and Drive are touched only by
 * ReportDoc.js, and only if the optional report step has been set up.
 *
 * Nothing here runs until someone chooses "Install auto-scoring trigger" from
 * the Peaceful Pathway menu in the sheet.
 */
var PP_CONFIG = {
  SHEET_NAME: 'Form Responses 1',
  MENU_TITLE: 'Peaceful Pathway',
  NAME_HEADER_PREFIX: 'your first name',
  TRIGGER_HANDLER: 'handleFormSubmit'
};

/* ---------- helpers (trailing underscore = private in Apps Script) ---------- */

function ppReadHeader_(sheet) {
  var lastCol = sheet.getLastColumn();
  return lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
}

function ppFindNameColumn_(header) {
  for (var c = 0; c < header.length; c++) {
    if (PPScoring.normalizeText(header[c]).toLowerCase().indexOf(PP_CONFIG.NAME_HEADER_PREFIX) === 0) {
      return c;
    }
  }
  return -1;
}

/** The adult form's "Age Group" column (0-based), or -1 (the student form has none). */
function ppFindAgeGroupColumn_(header) {
  for (var c = 0; c < header.length; c++) {
    if (PPScoring.normalizeText(header[c]).toLowerCase() === 'age group') { return c; }
  }
  return -1;
}

/** Question numbers for a message: the first few, then "and N more". */
function ppNumberList_(numbers) {
  var shown = numbers.slice(0, 8).join(', ');
  return numbers.length > 8 ? shown + ', and ' + (numbers.length - 8) + ' more' : shown;
}

/** Plain-language description of a header problem, or '' when the headers are fine. */
function ppSetupProblem_(layout) {
  var parts = [];
  if (layout.missing.length === layout.test.items.length) {
    parts.push('none of the form\'s question headers match a Peaceful Pathway test');
  } else if (layout.missing.length > 0) {
    parts.push('form headers do not match the question list for "' + layout.test.label +
               '"; missing question(s): ' + ppNumberList_(layout.missing));
  }
  if (layout.duplicates.length > 0) {
    parts.push('duplicate header(s) for question(s): ' + ppNumberList_(layout.duplicates));
  }
  return parts.join('; ');
}

/**
 * Make sure every wanted header exists, adding any that are missing after the
 * last used column. Returns the 1-based column number of each header, in the
 * order given. Safe to call repeatedly.
 */
function ppEnsureColumns_(sheet, wanted) {
  var lastCol = sheet.getLastColumn();
  var header = ppReadHeader_(sheet);
  var cols = [];
  var missing = [];
  wanted.forEach(function (h) {
    var idx = header.indexOf(h);
    if (idx < 0) { missing.push(h); }
    cols.push(idx < 0 ? null : idx + 1);
  });
  if (missing.length === 0) { return cols; }

  var firstNew = lastCol + 1;
  var lastNeeded = lastCol + missing.length;
  var maxCols = sheet.getMaxColumns();
  if (lastNeeded > maxCols) {
    sheet.insertColumnsAfter(maxCols, lastNeeded - maxCols);
  }
  sheet.getRange(1, firstNew, 1, missing.length).setValues([missing]);
  var k = 0;
  for (var i = 0; i < cols.length; i++) {
    if (cols[i] === null) { cols[i] = firstNew + k; k++; }
  }
  return cols;
}

/** The scorer's "PP ..." output columns (see PPScoring.OUTPUT_HEADERS). */
function ppEnsureOutputColumns_(sheet) {
  return ppEnsureColumns_(sheet, PPScoring.OUTPUT_HEADERS);
}

/** Write rows of values into the given (1-based) columns, one block per run of adjacent columns. */
function ppWriteColumns_(sheet, firstRow, cols, rows) {
  var i = 0;
  while (i < cols.length) {
    var j = i;
    while (j + 1 < cols.length && cols[j + 1] === cols[j] + 1) { j++; }
    var block = rows.map(function (r) { return r.slice(i, j + 1); });
    sheet.getRange(firstRow, cols[i], rows.length, j - i + 1).setValues(block);
    i = j + 1;
  }
}

function ppIsBlankRow_(row) {
  for (var c = 0; c < row.length; c++) {
    if (row[c] !== '' && row[c] !== null && row[c] !== undefined) { return false; }
  }
  return true;
}

/**
 * Score rows firstRow..lastRow (1-based, header is row 1) and write the results.
 * A row that cannot be scored gets "ERROR: ..." in its status column.
 * Returns { scored, errors }.
 */
function ppScoreRows_(sheet, firstRow, lastRow) {
  if (firstRow < 2) { firstRow = 2; }
  if (lastRow < firstRow) { return { scored: 0, errors: 0 }; }

  var outCols = ppEnsureOutputColumns_(sheet);
  // Adult form only: a PP Cohort column (YA or A) from the Age Group answer.
  var cohortCol = 0;
  if (ppFindAgeGroupColumn_(ppReadHeader_(sheet)) >= 0) {
    cohortCol = ppEnsureColumns_(sheet, [PPScoring.COHORT_HEADER])[0];
  }
  var lastCol = sheet.getLastColumn();
  var header = ppReadHeader_(sheet);
  var ageCol = ppFindAgeGroupColumn_(header);
  var layout = PPScoring.detectTest(header);
  var problem = ppSetupProblem_(layout);
  var nameCol = ppFindNameColumn_(header);

  var count = lastRow - firstRow + 1;
  var data = sheet.getRange(firstRow, 1, count, lastCol).getValues();
  var out = [];
  var cohorts = [];
  var scored = 0;
  var errors = 0;

  data.forEach(function (row) {
    cohorts.push([cohortCol > 0 && ageCol >= 0 && !ppIsBlankRow_(row) ? PPScoring.cohortFrom(row[ageCol]) : '']);
    if (ppIsBlankRow_(row)) {
      out.push(PPScoring.OUTPUT_HEADERS.map(function () { return ''; }));
      return;
    }
    var firstName = nameCol >= 0 ? PPScoring.firstNameFrom(row[nameCol]) : '';
    if (problem !== '') {
      out.push(PPScoring.errorValues(firstName, problem));
      errors++;
      return;
    }
    try {
      var answers = layout.columns.map(function (c) { return row[c]; });
      out.push(PPScoring.outputValues(PPScoring.score(answers, layout.test), firstName));
      scored++;
    } catch (err) {
      out.push(PPScoring.errorValues(firstName, err.message));
      errors++;
    }
  });

  ppWriteColumns_(sheet, firstRow, outCols, out);
  if (cohortCol > 0) { ppWriteColumns_(sheet, firstRow, [cohortCol], cohorts); }
  return { scored: scored, errors: errors };
}

function ppGetResponsesSheet_() {
  var sheet = SpreadsheetApp.getActive().getSheetByName(PP_CONFIG.SHEET_NAME);
  if (!sheet) {
    throw new Error('Could not find a tab named "' + PP_CONFIG.SHEET_NAME + '".');
  }
  return sheet;
}

/** Text for the "Check setup" dialog. Does not change the sheet. */
function ppSetupReport_(header, triggerInstalled, reports) {
  var layout = PPScoring.detectTest(header);
  var total = layout.test.items.length;
  var found = PPScoring.OUTPUT_HEADERS.filter(function (h) { return header.indexOf(h) >= 0; }).length;
  var lines = [];
  lines.push('Test recognised: ' + layout.test.label);
  lines.push('Answer columns found: ' + (total - layout.missing.length) + ' of ' + total);
  if (layout.missing.length > 0) { lines.push('  Missing questions: ' + ppNumberList_(layout.missing)); }
  if (layout.duplicates.length > 0) { lines.push('  Duplicate questions: ' + ppNumberList_(layout.duplicates)); }
  lines.push('First-name column: ' + (ppFindNameColumn_(header) >= 0 ? 'found' : 'NOT found'));
  lines.push('Score columns present: ' + found + ' of ' + PPScoring.OUTPUT_HEADERS.length +
             (found === 0 ? ' (they are added on the first scoring run)' : ''));
  if (ppFindAgeGroupColumn_(header) >= 0) {
    lines.push('Age Group column: found (adds "' + PPScoring.COHORT_HEADER + '": YA or A)');
  }
  lines.push('Auto-scoring trigger: ' + (triggerInstalled ? 'installed' : 'NOT installed'));
  if (reports) {
    lines.push('Report folder and template: ' + (reports.configured ? 'set up' : 'NOT set up (optional)'));
    if (reports.configured) {
      lines.push('Automatic reports: ' + (reports.auto ? 'ON' : 'off'));
    }
  }
  return lines.join('\n');
}

/* ---------- entry points ---------- */

/**
 * Optional report steps (ReportSheet.js). The scorer works without them, and they must
 * never stop or undo scoring, so every failure here is logged and swallowed.
 */
function ppReportsMarkPendingSafe_(sheet, firstRow, lastRow) {
  if (typeof ppReportsMarkPending_ !== 'function') { return; }
  try {
    ppReportsMarkPending_(sheet, firstRow, lastRow);
  } catch (err) {
    console.error('Report step (mark pending) failed: ' + err.message);
  }
}

function ppReportsGenerateSafe_(sheet, firstRow, lastRow) {
  if (typeof ppReportsGenerate_ !== 'function') { return null; }
  try {
    return ppReportsGenerate_(sheet, firstRow, lastRow);
  } catch (err) {
    console.error('Report step (generate) failed: ' + err.message);
    return null;
  }
}

/**
 * Installable trigger: runs once for every new form submission. Scoring happens
 * under the lock; making the PDF happens after it is released, so a slow report
 * can never make a later student's scoring wait or time out.
 */
function handleFormSubmit(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var row;
  var sheet;
  try {
    row = e.range.getRow();
    sheet = e.range.getSheet();
    ppScoreRows_(sheet, row, row);
    ppReportsMarkPendingSafe_(sheet, row, row);
  } finally {
    lock.releaseLock();
  }
  ppReportsGenerateSafe_(sheet, row, row);
}

/** Menu: score every response row again (safe to run any time). */
function rescoreAllRows() {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var sheet;
  var lastRow;
  var message;
  try {
    sheet = ppGetResponsesSheet_();
    lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      ui.alert('There are no responses to score yet.');
      return;
    }
    var result = ppScoreRows_(sheet, 2, lastRow);
    ppReportsMarkPendingSafe_(sheet, 2, lastRow);
    message = 'Scored ' + result.scored + ' row(s). ' + result.errors +
              ' row(s) had errors (see the "PP Scoring Status" column).';
  } finally {
    lock.releaseLock();
  }
  var reports = ppReportsGenerateSafe_(sheet, 2, lastRow);
  if (reports) { message += ' ' + ppReportSummary_(reports); }
  ui.alert(message);
}

/** Menu: report on the sheet's setup without changing anything. */
function checkSetup() {
  var ui = SpreadsheetApp.getUi();
  var sheet = ppGetResponsesSheet_();
  var installed = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === PP_CONFIG.TRIGGER_HANDLER;
  });
  var reports = typeof ppReportSettings_ === 'function' ? ppReportSettings_() : null;
  ui.alert('Peaceful Pathway setup check', ppSetupReport_(ppReadHeader_(sheet), installed, reports), ui.ButtonSet.OK);
}

/**
 * Menu: turn on automatic scoring. The trigger belongs to whoever runs this,
 * so after a change of sheet owner the new owner should run it again.
 */
function installTrigger() {
  var ui = SpreadsheetApp.getUi();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === PP_CONFIG.TRIGGER_HANDLER) { ScriptApp.deleteTrigger(t); }
  });
  ScriptApp.newTrigger(PP_CONFIG.TRIGGER_HANDLER)
    .forSpreadsheet(SpreadsheetApp.getActive())
    .onFormSubmit()
    .create();
  ui.alert('Automatic scoring is now on. New form responses will be scored as they arrive.');
}

/** Adds the menu when the sheet opens. */
function onOpen() {
  var menu = SpreadsheetApp.getUi()
    .createMenu(PP_CONFIG.MENU_TITLE)
    .addItem('Re-score all rows', 'rescoreAllRows')
    .addItem('Check setup', 'checkSetup')
    .addItem('Install auto-scoring trigger', 'installTrigger');
  if (typeof setUpReports === 'function') {
    menu.addSeparator()
      .addItem('Approve permissions (run once)', 'approveReportPermissions')
      .addItem('Set up report folder and template', 'setUpReports')
      .addItem('Use a different report template', 'chooseReportTemplate')
      .addItem('Turn automatic reports on or off', 'toggleAutoReports')
      .addItem('Generate pending reports', 'generatePendingReports');
  }
  menu.addToUi();
}
