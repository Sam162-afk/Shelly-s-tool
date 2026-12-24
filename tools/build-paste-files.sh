#!/bin/sh
# Rebuild the two paste-into-Apps-Script files from src/. Edit src/, never these outputs.
#   rehearsal/PP_1_SCORER_ONLY_no_reports.txt          scoring only (use with appsscript.json)
#   rehearsal/PP_2_SCORER_PLUS_PDF_REPORTS.txt  scoring + PDF reports (use with appsscript.reports.json)
set -eu
cd "$(dirname "$0")/.."
build() { # output, label, files...
  out=$1; label=$2; shift 2
  { echo "/* Peaceful Pathway scorer: ALL-IN-ONE paste file ($label). Source of truth: src/. */"
    for f in "$@"; do echo; echo "/* ---------------- $f ---------------- */"; cat "src/$f"; done; } > "$out"
}
build rehearsal/PP_1_SCORER_ONLY_no_reports.txt "scoring only" Key.js Norms.js Scoring.js Sheet.js
build rehearsal/PP_2_SCORER_PLUS_PDF_REPORTS.txt "scoring + PDF reports" Key.js Norms.js Scoring.js Report.js ReportDoc.js ReportSheet.js Sheet.js
wc -c rehearsal/PP_1_SCORER_ONLY_no_reports.txt rehearsal/PP_2_SCORER_PLUS_PDF_REPORTS.txt
