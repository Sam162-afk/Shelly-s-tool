'use strict';
// Loads the Apps Script source files into this process the way Apps Script does:
// as plain scripts sharing one global scope, in this order.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FILES = ['Key.js', 'Norms.js', 'Scoring.js', 'Report.js', 'ReportDoc.js', 'ReportSheet.js', 'Sheet.js'];

for (const file of FILES) {
  const full = path.join(__dirname, '..', '..', 'src', file);
  vm.runInThisContext(fs.readFileSync(full, 'utf8'), { filename: full });
}

module.exports = {
  PPScoring: globalThis.PPScoring,
  PPReport: globalThis.PPReport,
  PP_REPORT: globalThis.PP_REPORT,
  PP_TESTS: globalThis.PP_TESTS,
  PP_NORMS: globalThis.PP_NORMS,
  PP_LEVEL_SENTENCES: globalThis.PP_LEVEL_SENTENCES,
  PP_CONFIG: globalThis.PP_CONFIG,
  sheetFns: {
    ensureOutputColumns: globalThis.ppEnsureOutputColumns_,
    scoreRows: globalThis.ppScoreRows_,
    setupReport: globalThis.ppSetupReport_,
    handleFormSubmit: globalThis.handleFormSubmit,
    rescoreAllRows: globalThis.rescoreAllRows,
    checkSetup: globalThis.checkSetup,
    installTrigger: globalThis.installTrigger,
    onOpen: globalThis.onOpen,
    setUpReports: globalThis.setUpReports,
    approveReportPermissions: globalThis.approveReportPermissions,
    chooseReportTemplate: globalThis.chooseReportTemplate,
    toggleAutoReports: globalThis.toggleAutoReports,
    generatePendingReports: globalThis.generatePendingReports,
    generateReports: globalThis.ppGenerateReports_,
    markReportsPending: globalThis.ppMarkReportsPending_,
    reportSettings: globalThis.ppReportSettings_
  }
};
