# Peaceful Pathway scorer

> **2026-12-24: rebuilt for Shelly's new tests. Read this section first; where the older sections below mention the 100-item test, 20 items per trait, Low/Medium/High cutoffs or sums, they are out of date.**
>
> **What changed (from her Dec 23 update package, "START HERE Sams instructions.pdf"):**
> - New questions (original IPIP wording). Built so far: **First test, adult (120 questions)** and **First test, student (116 questions, no Liberalism)**. The Deep Dives (14 tests in all) are not built yet; their question files are in the package.
> - Score per trait = 50 + 10 x (average - mean) / SD, using the mean and SD for that test and group from her `norms.csv`, rounded to a whole number (.5 up) **before** the level is chosen. Levels: below 35 Very Low, 35-44 Low, 45-55 Medium, 56-65 High, above 65 Very High. The sheet gets `PP <trait> Score` and `PP <trait> Level` columns, plus `PP Test`.
> - Traits are ranked by the rounded score (ties: O, C, E, A, N). The wording tabs only have three levels, so Very Low uses the Low text and Very High the High text (also for portrait keys such as `E(H)`). Very High and Very Low also get one extra sentence in front of the trait paragraph.
> - The scorer works out which test a sheet holds from its question headers (adult vs student). The old key and 3-level cutoffs are gone.
> - **Norms and the extra sentences are never typed into code.** `tools/build-data.py` reads her package files and writes `src/Key.js` (the tests) and `src/Norms.js` (norms and sentences). To use new norms, replace `norms.csv` in the package folder and run `python3 tools/build-data.py`, then `sh tools/build-paste-files.sh` and `npm test`.
> - The package lives in `data/shelly-update-2026-12-23/`, which is **gitignored on purpose** (her files stay out of GitHub). Without it, only the eight test-case checks are skipped; everything else runs.
> - Reports: student tests are Ride Your Wave! (blue `#014D86`), adult tests Peaceful Pathway (green `#1F5C3E`); the PDF name and the page-1 label follow the test. The Slides template was redesigned: one bell curve per trait with a separate dot the script moves to (score - 20) / 60 across it (clamped inside the curve; 50 is the middle), five bar segments, "score, level" labels (for example "67, Very High"), five curve labels, and the line "A score of 50 is average. Scores are provisional while we gather more data." Rebuild the decks with `tools/slides-template/make_template.py` (see its header) and upload them as Google Slides. **The old templates in Drive will not work** (they lack the `pp:dot:` shapes and five-level bars).
> - **Checked against all 8 of her test cases?** Five of the eight (the first-test cases) pass exactly: counts, sums, averages, scores and levels. The three Deep Dive cases are skipped until those tests are built.
> - **Not done by code (form side, Shelly or Sam in Google Forms):** the student counselor statement and Yes/No (it appears at the top of the student form; the answer is saved with the results), the student word definitions (Google Forms has no hover tips; put them in each question's description), no shuffling of question order, and "required" on every question. Not yet run in real Google.
> - **Open choice to confirm with Shelly:** ranking uses the rounded score, and the second pair's "biggest gap" uses the three-level band (Very High counts as High, Very Low as Low).
> - Her sequence before anyone else is invited: Shelly, Sam and the two friends retake the first test, and she reviews those reports.

Scores the Peaceful Pathway Self-Discovery Assessment (see above for the current tests) **inside the Google Sheet that receives the form responses**. When a response arrives, it writes the trait scores, levels, ranking and report **keys** into columns at the end of the same row.

It produces keys only. It contains no feedback text and generates none. A later step (not built yet) turns keys into reports using Shelly's approved wording.

Owner: Peaceful Pathway, L.L.C. (per the developer handoff).

---

## Where we are (as of 2026-12-13)

**Built, pushed, and proven on practice copies in real Google (including PDF reports). Not yet connected to Shelly's real form.**

| Piece | Status |
|---|---|
| Scoring logic and answer key | Done. Tests pass (`npm test`). |
| Matches Shelly's own scoring workbook | Done. 1,610 test respondents (every possible score 20 to 100 for each trait, plus random and extreme patterns) run through her `PP_Scoring_Template_v3` formulas and compared to this code: 8,050 trait results, **0 differences**. (Recalculated in LibreOffice; the test files are not in the repo.) |
| Pair and closing keys | Reproduce all five Worked Examples in her handoff, and every possible result is a valid lookup key (1,620 distinct reports). |
| Runs in real Google Sheets | Done. 10 fake rows pasted into a practice copy, menu *Re-score all rows*: all 10 matched the expected answers, and the deliberately broken row was flagged `ERROR`. |
| Automatic trigger | Done on a practice copy. A fake response submitted through a copy of the student form was scored automatically within seconds and matched the expected keys. |
| Installed on Shelly's real form/sheet | **Not done.** Needs Shelly's account (see "Going live"). |
| Report assembler (`src/Report.js`) | Done and tested. Turns the scorer's keys into the report pieces using only Shelly's wording. Matches all five Worked Examples word for word; all 1,620 possible results resolve. |
| PDF report generation (`src/ReportDoc.js`, `src/ReportSheet.js`) | **Built, tested on fakes, and rehearsed in real Google** on the practice sheet `PLAYGROUND - fake data only`: nine fake rows gave nine PDFs (about 4 to 5 seconds each), each linked in `PP Report Link`. Placeholder template only; styling comes later. |
| PDFs checked against her wording | Done (2026-12-09, by script, no code changed). All nine PDFs (Jordan, Maya, Sam, Alex, Riley, Edge, Tie, Fives, Ones) are word for word what the assembler builds from her workbook; the four with Worked Examples (Jordan, Maya, Alex, Riley) and Sam match her portrait text exactly. Fives and Ones assume all-5 and all-1 answer rows. |
| Designed Slides report (`src/ReportDoc.js`, `tools/slides-template/`) | **Built, tested on fakes, and run in real Google (2026-12-13) on the adult practice sheet `ADULT`: one fake Emerging Adult row was scored and made a PDF in the designed Peaceful Pathway layout, which Sam judged good. Only that one row and the Peaceful Pathway template have been run there.** The report template is now a Google Slides deck with `{{...}}` text and tagged shapes. The script copies it, keeps only the curve and bar shapes for each trait's level, sizes the portrait box to its text, fills the text, exports a PDF. A Doc template still works. Local checks: 703 real scored reports (all 243 level combinations, 400 random, 60 ties) rendered in LibreOffice with her fonts: 0 overflows. Placeholder decks for both brands are in Sam's Drive. After a real round trip through Google, all 34 tagged shapes and 40 tokens survived. See "Slides template". |
| Full automatic chain (submit, score, PDF) in one sheet | **Not yet run.** The practice sheet has no form linked (rows were pasted); `TRIGGER TEST - fake data` is linked to `TRIGGER TEST form - fake data` but only has the scorer. See "Next rehearsal". |
| Adult form | **Scoring ready, form not yet verified.** Same 100 items and key as students (checked against her adult scoring template and adult item bank: 0 differences). Adds a `PP Cohort` column (see "Adult version"). The adult form copy still has to be checked for a duplicate question before it can score. |
| Deep Dives (60-item tests) | Out of scope for now. |

Nothing in this repo touches any real form or student data. All testing used fake data.

**Still unverified in real Google:** Poppins rendering and the green headings in the PDF, page layout and page breaks with long text (styling is deliberately postponed until Shelly's layout), the daily document and run-time limits, and the permission prompt on Shelly's own account.

---

## Where we are going

### 1. Go live with Shelly (next)

The scorer must be installed from the **Peaceful Pathway account**, because the trigger runs as whoever installs it, and the handoff says real student data stays in the school's or Peaceful Pathway's Google account.

Meeting checklist:
1. Shelly links her student form to a **new restricted sheet** in her account (Form → Responses → Link to Sheets). Do this once only. Linking twice creates a second tab ("Form Responses 2").
2. Click once in the table, then **Format → Revert to unformatted data** (the purple table style that Google adds). Do **not** click *Delete table*; that deletes data.
3. Extensions → Apps Script. Paste `rehearsal/PP_1_SCORER_ONLY_no_reports.txt` into `Code.gs`. Show the manifest (Project Settings) and replace `appsscript.json` with the one in this repo.
4. Reload the sheet. *Peaceful Pathway → Check setup* (expect 100 of 100 answer columns). Approve the permissions (Advanced → Go to … (unsafe) → Allow; this is normal for your own unverified script).
5. *Install auto-scoring trigger*. Submit one fake test response through the form, confirm the scored columns fill in, then delete that test row.
6. If the nonprofit uses Google Workspace, an administrator may need to allow Apps Script or unverified apps.

Security for the live sheet (do before real responses arrive):
- Sharing set to **Restricted**, named people only; turn off "Editors can change permissions and share"; turn off viewer download/print/copy; never publish to the web.
- 2-Step Verification on every account with access, ideally passkeys or security keys. Each person uses their own account; no shared logins.
- Keep the form's collaborator list short (form editors can see responses). Keep the sheet out of any folder shared by link. (Some existing Peaceful Pathway Drive files, including a parent folder, are currently "anyone with the link can view"; the live sheet must not live in one.)
- Decide what to collect: the sheet holds names, emails, grade and birth month/year for minors. Ask the school about data rules (FERPA, state law) and set a retention and deletion plan.
- Never paste real student responses into AI tools or third-party services (handoff privacy rule).

### 2. Report generation (practice copy first)

**Decisions made (Sam, 2026-11-27):** the only delivery is the PDF **link in a column next to the row** (no email, no sharing logic); the PDF is named with the sheet's name field (e.g. `Jordan R. - Peaceful Pathway Report.pdf`); **re-scoring a row replaces its report** (new PDF, link updated, old PDF to the trash); a plain **placeholder template** ships now and Shelly's designed template drops in later; reports are made **automatically after scoring** with an on/off switch.

How it works (all in the sheet's own Google account; built, not yet proven in real Google):
- The wording is in three **content tabs copied from Shelly's workbook** into the same sheet, under her tab names: `Initial Test`, `Combination Portraits`, `Portrait Closings`. Edit wording there, never in code. The code only assembles it by her rules (Read Me, Steps 3 and 4) and adds no wording: the opening line pattern is hers, and the only static words in the placeholder template are her column names "Gifts" and "Growth Edge".
- Menu **Set up report folder and template** creates one private folder and a plain green Poppins template Doc (five trait blocks in O, C, E, A, N order, then the portrait). **Use a different report template** switches to a designed Doc (paste its link; it is checked for typos first).
- A template may use only these placeholders: `{{FIRST_NAME}}` `{{OPENING}}` `{{MAIN_PAIR_TEXT}}` `{{SECOND_PAIR_TEXT}}` `{{CLOSING}}` `{{PORTRAIT}}` (opening + main + second + closing, exactly as in her Worked Examples) and, for each trait letter X in O, C, E, A, N: `{{X_NAME}}` `{{X_DEFINITION}}` `{{X_LEVEL}}` `{{X_LABEL}}` `{{X_PARAGRAPH}}` `{{X_GIFTS}}` `{{X_GROWTH_EDGE}}`. An unknown `{{...}}` stops the run before any PDF is made; a report that would still contain a `{{...}}` is never produced.
- **Status flow** (column `PP Report Status`, link in `PP Report Link`): `PENDING` (scored, report due) to `MAKING` (claimed) to `OK`, or `ERROR: reason`; rows that did not score show `SKIPPED: scoring error`. Re-scoring sets rows back to `PENDING`.
- **Scoring is never held up by reports.** Scoring runs under the lock as before; the PDF is made afterwards, row by row. A failure (Drive error, missing content tab, template typo, lock timeout) is written into the row's status and the score stands. A run stops starting new reports after about 4.5 minutes (Apps Script's limit is 6); the rest stay `PENDING` for **Generate pending reports**, which also retries `ERROR` rows and makes reports for rows scored before setup.
- Menu **Turn automatic reports on or off**: off by default after setup. Reports go only to the person who took the test, by someone with access to the folder; nothing is shared or emailed by the code.
- Branding: student reports green (`#1F5C3E`), Poppins (adult blue `#014D86` later).

**Permissions (a real change from the scorer-only build).** Making Docs and PDFs needs the `documents` and `drive` scopes. Apps Script's Drive service has no narrower option (`drive.file` is not accepted by `DriveApp`), so this build can see the whole Drive of the account that approves it. The permission is a grant, not a limit: the code only touches the report folder, its template and PDFs (and trashes an old PDF only if it is a PDF inside that folder), but anyone who can edit the sheet can edit the script and use the same grant, so keep the sheet's editor list short. A narrower design exists (the Advanced Drive service with `drive.file`, folder and template created by the script) but is more work and untested. Use `appsscript.reports.json` and `rehearsal/PP_2_SCORER_PLUS_PDF_REPORTS.txt` for it; the scorer-only manifest and paste file are unchanged and still need no Drive access.

**Not yet verified in real Google** (only fake services in tests): Poppins rendering in the exported PDF, `replaceText` keeping the template's formatting, PDF page layout with long texts, the daily document and run-time limits, `moveTo`/`makeCopy` behavior, and the permission prompt. Rehearse on a practice copy with fake rows: paste the report build, copy the three content tabs in, run *Set up report folder and template*, submit fake responses, open the PDFs and compare to the five Worked Examples.

**Rehearsal results (2026-12-09).** In the practice sheet: menu *Set up report folder and template* worked, *Generate pending reports* made nine PDFs with no errors, each named `First name + last initial - Peaceful Pathway Report.pdf`, all private, in the folder `Peaceful Pathway Reports`. Two content tabs had a leading space in their names (` Initial Test`, ` Portrait Closings`); they must be named exactly as in her workbook. Deployment is not needed (container-bound script); menu items must be chosen separately (the *Check setup* dialog does nothing else).

**Next rehearsal (full chain).** Either install the reports build in `TRIGGER TEST - fake data` (paste `rehearsal/PP_2_SCORER_PLUS_PDF_REPORTS.txt`, use `appsscript.reports.json`, copy the three content tabs in, run *Set up report folder and template*, turn automatic reports on), then submit one fake response through `TRIGGER TEST form - fake data` and watch the link appear; or link a form to the practice sheet (form's Responses tab, *Link to Sheets*, *Select existing spreadsheet*; this adds a new tab such as `Form Responses 2`, which must be renamed so it is the one called `Form Responses 1`). The first route is cleaner. To open a linked form from its sheet: Tools, Manage form, Edit form or Go to live form. Do not reorder or edit the 100 questions.

**Drive permission recommendation.** For real data, use a **dedicated Google account** that holds only this project (the form, the sheet, the report folder), with 2-Step Verification (passkeys or security keys preferred), a short editor list, restricted sharing, and as little data collected as possible. Because the `drive` scope is a grant to whoever can edit the script, isolating the account limits what it can reach. The narrower `drive.file` design stays an option only if forced.

**Security conclusions (website and form).** If the form is embedded or linked from a website, responses still go straight to the nonprofit's Google account, not to the website host; the host choice does not change where data is stored. The real risk from a hacked site is that someone swaps the form link, so: 2-Step Verification with security keys on the host, registrar, email accounts and any repository; keep the page static; periodically check the form link; ideally share the direct Google Form link through the school's channel. Sheets *Tools, Notification settings* can email on changes or new form submissions; there is no built-in alert for edits to the form itself.

**Handing PDFs to students** is manual for now (Shelly or a teacher, from the folder or the link column); the code never emails or shares. Privacy rule from the handoff: share a report only with the person who took the test, keep data in the school or Peaceful Pathway Google account, and use no outside AI services or third-party tools on responses without Shelly's written approval.

### 3. Adult version (in progress)

- **Same code, separate sheet and form.** No new repo. Paste the same reports build into the adult response sheet's own script (each sheet has its own copy).
- **Scoring and wording are the same as students.** Her handoff ("Audiences") says the same text is used for students, adults and staff; the adult key matches the student key item for item. Only the brand colour differs (adult blue `#014D86`); a designed template carries its own colours.
- **Cutoffs are consistent.** Her adult template's instructions word them as 1.00 to 2.60, 2.61 to 3.40, 3.41 to 5.00; the handoff says below 2.65, 2.65 up to below 3.45, 3.45 and up. A trait average of 20 items moves in steps of 0.05, so both give the same level for every possible score (a test proves it). The code follows the handoff.
- **Age groups.** Her adult form has an Age Group question (Emerging Adult 18 to 25, Adult 26 and older); both groups take the same form and get the same report. The scorer adds one column, `PP Cohort`: `YA` for Emerging Adult, `A` for Adult. A blank answer leaves it blank; an unrecognised one shows `CHECK: <answer>` and is never guessed. It appears only when the sheet has an `Age Group` column, so the student sheet is unchanged. It never affects scores or reports.
- **Known form problem to fix before scoring.** The older adult response sheet (`PP Master OCEAN Adult`) lists "I often misjudge situations." twice (items 10 and 11), has "I warm up to new people quickly." at the end, and 101 question columns. The scorer refuses to guess and would mark every row `ERROR: duplicate header(s) for item(s): 10`. Fix: in a copy of the form, delete the duplicate so there are exactly 100 questions, then link the copy once.
**Adult setup, step by step** (do the code and menu steps on a computer; the form, linking, testing and checking can be done on a phone). Use fake data only until the go-live checklist is done.

1. **Fix the form (on a copy).** Open `PP Adult OCEAN test` (owned by Shelly, so view it, then make a copy: three-dot menu, *Make a copy*). In the copy, make sure "I often misjudge situations." appears **once** and "I warm up to new people quickly." appears **once**, so there are exactly **100** scored questions. Do not reorder or reword the questions (keep the form's *Shuffle question order* OFF).
2. **Link it once.** In the copy's *Responses* tab, click the green Sheets icon, *Create a new spreadsheet*. Every link makes a **new tab** (Google never reuses one), so link only once. If a second tab appears (`Form Responses 2`), delete the unused one and rename the live one to exactly `Form Responses 1` (the menu items look for that name).
3. **Remove the purple table style.** Click once inside the table, then *Format, Revert to unformatted data*. Never *Delete table*. (If the option is missing, you clicked outside the table.)
4. **Install the code.** *Extensions, Apps Script*. Paste all of `rehearsal/PP_2_SCORER_PLUS_PDF_REPORTS.txt` into `Code.gs` (replace what is there). In *Project Settings* turn on *Show "appsscript.json"* and replace its contents with `appsscript.reports.json`. Save. Reload the sheet. (No *Deploy* step is needed; the script is bound to the sheet.)
5. **Copy in the wording.** Copy the three content tabs from the handoff workbook into the adult sheet, named **exactly** `Initial Test`, `Combination Portraits`, `Portrait Closings` (no leading or trailing spaces). Edit wording there, never in code.
6. **Check setup.** Menu *Peaceful Pathway, Check setup*. Expect: `Answer columns found: 100 of 100`, first-name column found, an `Age Group column: found` line. Fix anything else before continuing. Approve the permission prompt when asked (*Advanced, Go to ... (unsafe), Allow*; normal for your own unverified script).
7. **Turn on auto-scoring.** *Peaceful Pathway, Install auto-scoring trigger*. Confirm in *Extensions, Apps Script, Triggers* that a form-submit trigger is listed.
8. **Set up reports.** *Peaceful Pathway, Set up report folder and template*, then *Turn automatic reports on or off* (it is off after setup; the menu says which state you switched to).
9. **Test with fake responses** through the form's link (use *Preview*): at least one all-5s, one all-1s, one Emerging Adult and one Adult. Within about 10 seconds the new row gets `PP` columns, scores, `PP Cohort` (`YA` or `A`) and, within a minute, a `PP Report Link`. Open the PDFs and compare with the expected scores. If nothing appears, check *Apps Script, Executions* for an error. Re-score all rows only works on the tab named `Form Responses 1`.
10. **Clean up.** Delete the test rows and PDFs, and turn off *Accepting responses* on practice forms.
11. **Apply Shelly's designed template** when she supplies it (see below), rehearse on fake rows, then switch with *Use a different report template*.
12. **Before real responses:** the go-live security checklist in section 1 (2-Step Verification or passkeys, dedicated account, restricted sharing, short editor list, collect less, retention plan, school data rules).
- **Her designed template** (to be uploaded) is a mapping job: match each design area to a placeholder, build a Google Doc with the tags, rehearse on fake rows, then switch with the menu item.

### 4. Later (not planned yet)

Deep Dives, and percentile reporting once enough responses exist.

---

## Open questions for Shelly

- Is there a reason for the stray `Column 106` header and Birth Month appended at the end of the old master sheet? A freshly linked copy of the form does not produce either, so it looks like a leftover in that sheet, not a form problem. (The scorer ignores both.)
- Her chat suggested 8 to 10 reverse-keyed Openness items; the key has 7 (O7 C8 E8 A9 N8). The key governs scoring and was not changed. Confirm that is intended.
- Keep email and birth month in the sheet? Is the form final (freeze it once live)?
- Which student fields to collect, retention and deletion plan, and any school data rules (FERPA, state law).
- Who hands PDFs to students, and how.
- Report layout: visual design only (the Read Me, Step 3, already lists the fields: trait name, definition, level, label, paragraph, Gifts, Growth Edge). Does she have a designed template?
- Sign-off on unusual portrait cases her five examples do not cover (three-way ties, all one level, large gaps). A one-page review sheet for her to confirm is a good idea.

---

## What it writes

Scored columns are added after the last used column. Each header is found by name, so their position can change.

| Column | Example |
|---|---|
| `PP First Name` | Jordan |
| `PP O Sum`, `PP O Avg`, `PP O Level` (then C, E, A, N) | 84, 4.2, High |
| `PP Ranking` | O > A > C > N > E |
| `PP Main Pair Key` | `O(H)+A(H)` |
| `PP Second Pair Key` | `O(H)+E(L)` |
| `PP Closing Key` | `O(H)` |
| `PP Scoring Status` | `OK`, or `ERROR: ...` with the reason |
| `PP Cohort` | `YA` or `A` (adult form only; from the Age Group answer) |
| `PP Report Link` | Link to the report PDF (only once reports are set up) |
| `PP Report Status` | `PENDING`, `MAKING`, `OK`, `ERROR: ...` or `SKIPPED: scoring error` (only once reports are set up) |

Keys match the **Lookup Key** column of the handoff workbook's *Combination Portraits* tab. The two traits in a pair key are always listed in the order **O, N, E, A, C**, which is how that tab is organized. The closing key is the top trait and its level (for example `O(H)`); the *Portrait Closings* tab has trait and level columns rather than a key, so that format is ours.

## Rules (from the developer handoff and PP_Scoring_Template_v3)

- Responses are whole numbers 1 to 5. Reverse-keyed items score 6 minus the response.
- Trait score = average of its 20 items. The code works with the exact integer sum: Low is a sum of 52 or less, Medium is 53 to 68, High is 69 or more. This equals the handoff's cutoffs (Low below 2.65, Medium 2.65 up to below 3.45, High 3.45 and up) for every possible score and avoids rounding errors.
- Ranking is highest score first; ties break in the order O, C, E, A, N.
- Main pair is ranks 1 and 2. Second pair is the top trait plus whichever of ranks 3 to 5 has the biggest level gap from it (ties go to the higher-ranked trait; if no gaps, rank 3). Closing is the top trait at its level.
- The 100 answer columns are found by matching the question text, not by position. The code tolerates the form's known quirks (stray spaces in items 77 and 80, the "others's" typo in item 64).

## Safety behavior

- If a header does not match the key, or an answer is not a whole number 1 to 5, the row is marked `ERROR` with the reason. Nothing is guessed.
- It only writes into its own `PP ...` columns and never edits answers or any other column.
- No network requests and no email, in any file (a test enforces it). The scorer-only build touches no Drive or Docs and its manifest requests only the narrow spreadsheet, menu and trigger permissions (this worked in real Google Sheets). Only `src/ReportDoc.js` may touch Drive and Docs (another test enforces that), and only the reports build asks for those permissions.
- A report problem never changes or blocks a score.
- No student data lives in this repo. `.gitignore` blocks `*.xlsx` and `*.csv`.

## Files

| File | Purpose |
|---|---|
| `src/Key.js` | The 100-item answer key, generated from the workbook's *Key Reference* tab |
| `src/Scoring.js` | Pure scoring logic |
| `src/Report.js` | Pure report assembler: reads the content tabs, looks up text by key, adds no wording; defines the template placeholders |
| `src/ReportDoc.js` | The only file that touches Drive and Docs: folder, placeholder template, fill template, export PDF, trash old PDF |
| `src/ReportSheet.js` | Report status flow in the sheet, settings, content-tab loading, report menu actions |
| `src/Sheet.js` | Google Sheets glue: trigger, menu, column handling; calls the report steps if present |
| `tools/make-fixture.py` | Converts the handoff workbook into `test/fixtures/handoff.json` (her wording; gitignored) for the real-wording tests |
| `appsscript.json` | Apps Script manifest for the scorer-only build (narrow scopes) |
| `appsscript.reports.json` | Manifest for the reports build: adds the `documents` and `drive` scopes |
| `rehearsal/PP_1_SCORER_ONLY_no_reports.txt` | Scorer only: `Key.js`, `Scoring.js`, `Sheet.js` joined for pasting into one `Code.gs` (or attaching to email; Gmail blocks `.js`) |
| `rehearsal/PP_2_SCORER_PLUS_PDF_REPORTS.txt` | Scorer plus PDF reports: all six `src/` files joined in load order |
| `tools/build-paste-files.sh` | Rebuilds both paste files from `src/` |
| `test/` | 95 tests, run with `npm test` (Node 22 or later, no dependencies). The real-wording tests (`report.handoff.test.js`) are skipped, loudly, unless `test/fixtures/handoff.json` exists |

The paste files are **generated from `src/`; edit `src/`, not those files.** To rebuild both:

```bash
tools/build-paste-files.sh
```

## Tests

`npm test` covers: the key (100 items, 20 per trait, reverse counts O7 C8 E8 A9 N8); reverse scoring; every cutoff edge; ties; the five Worked Examples from the handoff; an exhaustive run proving every possible result is a valid key and that there are exactly **1,620** distinct reports; the header matching; and the sheet layer against a fake sheet laid out like the real master. For reports: the assembler against synthetic wording (proving no added words) and against her real wording (five Worked Examples word for word, all 1,620 results, every piece an exact string from her tabs); the report layer on fake Google services (status flow, replace-on-rescore, every failure mode leaving the score intact, template typos, the `$` and `{{...}}` guards, old-PDF cleanup limited to PDFs inside the report folder); and a check that the scorer-only build still works alone. The fakes mimic Google's services closely enough to test our logic, but they are not Google: see "Not yet verified in real Google".

## Known gotchas

- **Tab name.** The menu items (*Check setup*, *Re-score all rows*) look for a tab named exactly `Form Responses 1`. The automatic trigger does not care. If a form is linked twice, Google adds `Form Responses 2`; delete the unused tab and rename the real one to `Form Responses 1`. A planned improvement is to find the responses tab by its question headings instead of its name (requires re-pasting the code).
- **Trigger ownership.** The trigger belongs to the account that installed it. If the sheet changes owner, the new owner runs *Install auto-scoring trigger* again.
- **Form changes.** Keep the form frozen once live. Nothing breaks if a question is added, since columns are found by name, but the 100 answer headings must stay unchanged.
- **First name** is the text before the first space ("Mary Anne K." gives "Mary").
- **Table styling.** Google applies a purple "table" style to a newly linked sheet. Use *Revert to unformatted data*, never *Delete table*. Hiding the 100 answer columns makes the scored columns easier to read; hidden columns still score.
- **Practice artifacts** in Drive (fake data only; trash when finished): `PLAYGROUND - fake data only`, `TRIGGER TEST - fake data`, and the copied test form (turn off "Accepting responses").

## Where we left off (2026-12-13)

- Practice sheet `PLAYGROUND - fake data only`: old tab renamed `OLD`, the live linked tab is `Form Responses 1` (purple table style still to be reverted). Whether its trigger and automatic reports are on, and whether the full submit-to-PDF chain has run in one sheet, are **not confirmed**. `TRIGGER TEST - fake data` has the scorer only.
- Adult: the form copy still needs its duplicate question removed; nothing adult has been run in real Google. The `PP Cohort` column is built and tested on fakes only.
- Shelly's designed report has arrived (2026-12-13) and it changes the plan. See "Open problem: the final report design" below. Nothing for it has been built.

## Open problem: the final report design (2026-12-13)

**Problem.** Shelly's final design (a "Sam Build Package": `BRIEF_FOR_SAM.md`, two sample PDFs, logos, fonts, and `reference/build.py` with dummy "Jordan M." text) is a graphic 4-page report, not flowing text. The current PDF step (copy a Google Doc template, replace `{{...}}`, export) cannot reproduce it, and the goal is that the sheet generates the report **automatically and exactly** ("all one thing").

**What the design is.**
- Two brands, same layout: Peaceful Pathway (`#1F5C3E` / `#3F86C7`, peacefulpathway.us) and Ride Your Wave! (`#014D86` / `#6B3FA0`, rideyourwave.us). Three version labels on page 1: `Students (Grades 11 and 12)`, `Emerging Adults (18-25)`, `Adults (26+)`.
- Letter size, always 4 pages. Page 1: logo, title, "Prepared for First L. | label | date", gradient rule, Welcome box, How to Read This, a three-segment bar per trait. Pages 2 to 4: two traits per page (Neuroticism alone on page 4), each with a coloured left bar, level pill, italic essence line, bell curve with a dot (dot x = 118/280/430 of 560 for Low/Medium/High), level headline, paragraph, Your Gifts (tinted box) and Growth Edge (outlined box). Page 4 ends with the "What Makes You, You" portrait box, "This is Just the Beginning" and one note line. Footer on every page: name, brand report name, site, Page X of 4.
- Fonts: Comfortaa (headings), Didact Gothic (body), Delius (portrait only), embedded. Never "Emotional Sensitivity"; always Neuroticism. No counselor, therapy or trusted-adult sentence.
- Her reference renders HTML with headless Chromium (Playwright `page.pdf`). Her brief says to run locally or on a private system, never log names or scores, keep data out of the repo, and keep the Google Sheet as master.

**Text mapping (no new wording needed).** Essence line = `X_DEFINITION`, level headline = `X_LABEL`, paragraph = `X_PARAGRAPH`, boxes = `X_GIFTS` and `X_GROWTH_EDGE`, portrait = `PORTRAIT`, Welcome name = `FIRST_NAME`. Her cutoffs (Low up to 2.60, Medium 2.61 to 3.40, High 3.41 and up) give the same levels as the code's (<2.65, <3.45) for every possible 20-item average, so nothing changes there.

**Options considered.**
1. *Google Doc template (current method)*: stays in the sheet and automatic, but cannot do the bell curves with a dot, rounded pills and boxes, the three-segment bars or fit control. An approximation only; rejected because it must be exact.
2. *Google Slides template filled by the script* (recommended first): free, automatic, data stays in Google. Fixed pages, shapes, images, Google Fonts, dot moved per level, exported to PDF by the existing pipeline. Very close but not guaranteed identical (default corner radius only, no auto-flow so text size would be set by length, and rendering can only be checked in a real Google account by comparing the PDF with her samples). Shelly has Slides files in her Drive (`Sam - Feedback sheet`, `*PP Color Palette & Logos`) that may be design drafts; not opened.
3. *Separate local renderer (B)*: a command-line tool built from her reference. Exact, free, but manual (export the scored sheet and the three wording tabs as CSV, run it, upload the PDFs) and student data leaves Google for a private computer, which Shelly would need to approve.
4. *Small hosted service called by the sheet*: exact and automatic, but needs a Google Cloud project with billing, and a privacy review. Ruled out unless paid hosting is accepted.

**Decision so far.** Paid hosting is off the table. Build option 2 first and compare it against her samples; add option 3 only if Shelly needs pixel-exact final copies. Choosing 2 does not block 3.

**Questions to answer before building.**
1. Which brand goes with which audience? (Assumed: Peaceful Pathway for students, Ride Your Wave! for adults, from the adult blue.) Her brief lists two brands and three versions without pairing them.
2. Is `Students (Grades 11 and 12)` the only student label, or do other grades need their own?
3. Report date: when the PDF is made, or when the form was submitted?
4. File name: her pattern is `FirstName LastInitial - [Brand] Self-Discovery Report.pdf`; the current code names it `... - Peaceful Pathway Report.pdf`. Switch to hers?

## Slides template (decided 2026-12-13, built, run once in real Google)

Chosen route: option 2 (Google Slides filled by the script). `tools/slides-template/make_template.py <pp|ryw> <Sam Build Package> out.pptx` builds the placeholder deck from Shelly's reference layout (upload it to Drive; it converts to Slides); `make_curves.js` renders her bell curves (dot in place) as pictures. Brand = which template the sheet points to (adult sheet uses the Ride Your Wave! deck).
- **Tags.** Shapes the code moves or deletes carry Alt text Description tags: `pp:curve:<trait>:<level>`, `pp:seg:<trait>:<level>` (15 each), `pp:portrait:box`, `pp:end:title`, `pp:end:text`, `pp:end:note`. A missing tag stops the run with a clear message. Extra tokens: `{{NAME_INITIAL}}`, `{{VERSION}}` (Students (Grades 11 and 12) / Emerging Adults (18-25) / Adults (26+), by `PP Cohort`), `{{DATE}}` (day the PDF is made).
- **Portrait box** height = estimate from text length (58 characters a line), measured generous: never below the real need for all 703 test portraits; the blocks below move with it. File name now `Name - Peaceful Pathway Self-Discovery Report.pdf`.
- **Permissions.** The reports manifest adds the `presentations` scope.
- **Known limits.** Fixed boxes (sized for her longest text; short text leaves empty tint, mostly the Gifts box); Slides may wrap lines a little differently than Chromium; Ride Your Wave! file-name suffix is still the Peaceful Pathway one. Assumptions flagged: Peaceful Pathway for students, Ride Your Wave! for adults, date = day made.
- **Lessons from the first real run.** The sheet must point at the *placeholder* deck (`PP report template (placeholders)`), not the finished-looking sample deck, or every tag is reported missing. Google may not re-ask for a new permission once a script is approved; removing the script at `myaccount.google.com/connections` forces a fresh prompt. A `ScriptApp.requireAllScopes` pre-check was tried and removed: it failed with an empty "Missing permissions" message.
- **Open:** which brand adults get (Peaceful Pathway turtle vs Ride Your Wave! logo) is still Shelly's call; the sheet currently uses the Peaceful Pathway deck. Still to run: more fake rows (all levels, both age groups, long names), the Student sheet, and the portrait box on a very long and a very short portrait.
- **Original next step (done for one row):** install the reports build in a practice sheet, paste the Slides link in *Use a different report template*, run fake rows, open the PDFs (zoom in; the Slides editor preview looks softer than the PDF), compare with her samples.

## How to resume

1. Read this file, then run `npm test` (should show 95 passing; build the fixture first with `tools/make-fixture.py` so none are skipped).
2. The sources of truth are Shelly's handoff workbook (`PP_Feedback_Content_Developer_Handoff`: Read Me rules, Combination Portraits, Portrait Closings, Initial Test, Worked Examples) and `PP_Scoring_Template_v3` (Key Reference). Neither is in this repo.
3. Next task: decide the report design route (see "Open problem: the final report design"), then run the full-chain rehearsal (see "Next rehearsal"), get Shelly's layout decisions and sign-off on the untested portrait cases (three-way score ties, all-High or all-Low profiles), then the go-live checklist. Decide the Drive-permission question (full `drive` scope vs the narrower Advanced Drive design) before installing the reports build on real data.
