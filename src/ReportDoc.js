/**
 * Google Docs / Drive layer for the report PDFs (bound Apps Script).
 *
 * This is the ONLY file that touches Drive or Docs. It makes no network requests and
 * sends no email. Per report it: copies a template Doc, swaps each {{PLACEHOLDER}} for
 * the exact text from PPReport, exports the copy as a PDF into one folder, and trashes
 * the working copy. It adds no wording: the only static text it ever writes is in the
 * placeholder template below ("Gifts" and "Growth Edge", Shelly's own column names).
 *
 * A template may be a Google Doc (plain flowing text) or a Google Slides deck (the designed
 * 4-page report). A Slides template carries the same {{PLACEHOLDER}} text plus a few tagged
 * shapes (see "Slides template" below); the code only swaps text, deletes the curve and
 * bar shapes that do not match each level, and resizes the portrait box. It adds no wording.
 *
 * Needs the broader Drive, Docs and Slides permissions listed in appsscript.reports.json.
 */
var PP_REPORT = {
  LINK_HEADER: 'PP Report Link',
  STATUS_HEADER: 'PP Report Status',
  PROP_FOLDER: 'PP_REPORT_FOLDER_ID',
  PROP_TEMPLATE: 'PP_REPORT_TEMPLATE_ID',
  PROP_AUTO: 'PP_REPORT_AUTO',
  FOLDER_NAME: 'Peaceful Pathway Reports',
  TEMPLATE_NAME: 'PP Report Template (placeholders)',
  // Student tests are Ride Your Wave! (blue); adult tests are Peaceful Pathway (green).
  BRANDS: {
    student: { name: 'Ride Your Wave!', color: '#014D86', pdfSuffix: ' - Ride Your Wave! Self-Discovery Report' },
    adult: { name: 'Peaceful Pathway', color: '#1F5C3E', pdfSuffix: ' - Peaceful Pathway Self-Discovery Report' }
  },
  // Version label printed on page 1 of a designed template (Shelly's brief). Adult sheets
  // pick by the PP Cohort column (YA / A); sheets without one use the student label.
  VERSION_LABELS: { STUDENT: 'Students (Grades 11 and 12)', ADULT: 'Adults', YA: 'Emerging Adults (18-25)', A: 'Adults (26+)' },
  // Stop starting new reports after this long so one run stays inside Apps Script's
  // 6-minute limit; anything left stays PENDING for "Generate pending reports".
  TIME_BUDGET_MS: 270000,
  GREEN: '#1F5C3E',    // student materials (Read Me, Brand)
  FONT: 'Poppins',
  // Content tabs, copied from Shelly's workbook into the same sheet under her tab names.
  CONTENT_TABS: {
    initialTest: 'Initial Test',
    portraits: 'Combination Portraits',
    closings: 'Portrait Closings'
  },
  // The only static words in the placeholder template: her own column names.
  LABEL_GIFTS: 'Gifts',
  LABEL_GROWTH_EDGE: 'Growth Edge'
};

function ppEscapeRegex_(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replace every occurrence of a placeholder with the given text, keeping the
 * placeholder's formatting. Refuses text containing "$" or "\" because replaceText
 * treats those as special; it fails loudly rather than mangle her wording.
 */
function ppReplaceLiteral_(body, token, value) {
  var text = String(value);
  if (/[$\\]/.test(text)) {
    throw new Error('The text for ' + token + ' contains a "$" or "\\" character, which the ' +
                    'template filler cannot place safely');
  }
  body.replaceText(ppEscapeRegex_(token), text);
}

/* ---------- folder and placeholder template ---------- */

/** Create the (private) report folder in the signed-in account's My Drive. */
function ppCreateFolder_(name) {
  var folder = DriveApp.createFolder(name);
  return { id: folder.getId(), url: folder.getUrl() };
}

function ppTemplateStyles_() {
  var A = DocumentApp.Attribute;
  function style(size, bold, italic, color) {
    var s = {};
    s[A.FONT_FAMILY] = PP_REPORT.FONT;
    s[A.FONT_SIZE] = size;
    s[A.BOLD] = bold;
    s[A.ITALIC] = italic;
    s[A.FOREGROUND_COLOR] = color;
    return s;
  }
  return {
    traitName: style(18, true, false, PP_REPORT.GREEN),
    definition: style(10, false, true, '#555555'),
    level: style(12, true, false, PP_REPORT.GREEN),
    label: style(12, true, false, '#222222'),
    subheading: style(11, true, false, PP_REPORT.GREEN),
    body: style(11, false, false, '#222222')
  };
}

/** The placeholder template: five trait blocks in O, C, E, A, N order, then the portrait. */
function ppTemplateParagraphs_() {
  var paragraphs = [];
  PPScoring.TRAITS.forEach(function (code) {
    var p = function (field) { return '{{' + code + '_' + field + '}}'; };
    paragraphs.push([p('NAME'), 'traitName']);
    paragraphs.push([p('DEFINITION'), 'definition']);
    paragraphs.push([p('SCORE_LEVEL'), 'level']);
    paragraphs.push([p('LABEL'), 'label']);
    paragraphs.push([p('PARAGRAPH'), 'body']);
    paragraphs.push([PP_REPORT.LABEL_GIFTS, 'subheading']);
    paragraphs.push([p('GIFTS'), 'body']);
    paragraphs.push([PP_REPORT.LABEL_GROWTH_EDGE, 'subheading']);
    paragraphs.push([p('GROWTH_EDGE'), 'body']);
  });
  paragraphs.push(['{{PORTRAIT}}', 'body']);
  return paragraphs;
}

/**
 * Build the plain placeholder template (green, Poppins) in the report folder and return
 * its id. Shelly's designed template can replace it later with no code change.
 */
function ppBuildTemplate_(folderId) {
  var doc = DocumentApp.create(PP_REPORT.TEMPLATE_NAME);
  var body = doc.getBody();
  var styles = ppTemplateStyles_();
  body.clear();
  ppTemplateParagraphs_().forEach(function (entry) {
    body.appendParagraph(entry[0]).setAttributes(styles[entry[1]]);
  });
  doc.saveAndClose();
  var id = doc.getId();
  DriveApp.getFileById(id).moveTo(DriveApp.getFolderById(folderId));
  return id;
}

/* ---------- Slides template ---------- */

// Shapes the code moves or deletes are found by their Alt text "Description" (Slide: right
// click the shape, Alt text, Description), which must read exactly one of these tags.
//   pp:curve:<O|C|E|A|N>                     the bell-curve picture (no dot in it)
//   pp:dot:<O|C|E|A|N>                       the dot; the code moves it to (score - 20) / 60 across the curve
//   pp:seg:<O|C|E|A|N>:<Very Low|Low|Medium|High|Very High>   the coloured segment of the page-1 bar
//   pp:portrait:box                          the tinted "What Makes You, You" box
//   pp:end:title, pp:end:text, pp:end:note   the three blocks under it (they move with the box)
// For each trait only the bar segment matching its level is kept.
var PP_SLIDES = {
  MIME: 'application/vnd.google-apps.presentation',
  TAG: 'pp:',
  PT_PER_IN: 72,
  // Portrait box height is estimated from the text length (Apps Script cannot measure text):
  // generous on purpose, so the box is never too small. Tested against every real portrait.
  CHARS_PER_LINE: 58,
  LINE_IN: 0.275,
  PAD_IN: 0.92,
  MIN_IN: 1.7,
  // The bell curve is drawn in a 560 x 64 box (tools/slides-template/make_curves.js). The dot
  // follows the curve's own outline so it always sits on the line, never floats above it.
  CURVE_W: 560,
  CURVE_H: 64,
  DOT_DROP: 0,       // the dot's centre sits on the line (raise or lower it here)
  SCORE_AT_LEFT: 20, // a score of 20 or less sits at the left end of the curve
  SCORE_SPAN: 60,    // ... and 80 or more at the right end; 50 is the middle
  CURVE_START: [[0, 60], [50, 60], [80, 55], [130, 45], [180, 31], [200, 10], [280, 8]]
};

/** Share (0 to 1) of the way across the curve for a score. Clamped, so 20 or less is 0 and 80 or more is 1. */
function ppDotFraction_(score) {
  var f = (Number(score) - PP_SLIDES.SCORE_AT_LEFT) / PP_SLIDES.SCORE_SPAN;
  return Math.min(1, Math.max(0, f));
}

/** Height of the curve's outline (in its 560 x 64 box, measured from the top) at a horizontal position. */
function ppCurveY_(x) {
  var w = PP_SLIDES.CURVE_W;
  var px = x > w / 2 ? w - x : x;   // the curve is symmetric
  var c = PP_SLIDES.CURVE_START;
  var segments = [[c[0], c[1], c[2], c[3]], [c[3], c[4], c[5], c[6]]];
  for (var s = 0; s < segments.length; s++) {
    var b = segments[s];
    if (px >= b[0][0] && px <= b[3][0]) {
      var lo = 0, hi = 1;
      for (var i = 0; i < 40; i++) {
        var t = (lo + hi) / 2;
        var u = 1 - t;
        var bx = u * u * u * b[0][0] + 3 * u * u * t * b[1][0] + 3 * u * t * t * b[2][0] + t * t * t * b[3][0];
        if (bx < px) { lo = t; } else { hi = t; }
      }
      var t2 = (lo + hi) / 2, u2 = 1 - t2;
      return u2 * u2 * u2 * b[0][1] + 3 * u2 * u2 * t2 * b[1][1] + 3 * u2 * t2 * t2 * b[2][1] + t2 * t2 * t2 * b[3][1];
    }
  }
  return c[0][1];
}

/**
 * Where to put a dot (its centre) on a curve picture, in points. The dot stays fully inside
 * the curve: its centre is kept one radius in from each end.
 */
function ppDotCentre_(score, curve, dotWidth) {
  var r = dotWidth / 2;
  var f = ppDotFraction_(score);
  var x = curve.left + r + f * (curve.width - 2 * r);
  var along = (x - curve.left) / curve.width * PP_SLIDES.CURVE_W;
  var rUnits = r / curve.width * PP_SLIDES.CURVE_W;   // the dot's radius in curve units
  var yUnits = Math.min(ppCurveY_(along) + PP_SLIDES.DOT_DROP, PP_SLIDES.CURVE_H - rUnits);
  var y = yUnits / PP_SLIDES.CURVE_H * curve.height;
  return { x: x, y: curve.top + y };
}

function ppIsSlides_(fileId) {
  return DriveApp.getFileById(fileId).getMimeType() === PP_SLIDES.MIME;
}

function ppRequiredTags_() {
  var tags = ['pp:portrait:box', 'pp:end:title', 'pp:end:text', 'pp:end:note'];
  PPScoring.TRAITS.forEach(function (t) {
    tags.push('pp:curve:' + t, 'pp:dot:' + t);
    PPScoring.SCORE_LEVELS.forEach(function (l) { tags.push('pp:seg:' + t + ':' + l); });
  });
  return tags;
}

/** Every page element of the deck, with its tag (or ''), in one list. */
function ppSlidesElements_(pres) {
  var out = [];
  pres.getSlides().forEach(function (slide) {
    slide.getPageElements().forEach(function (el) {
      var d = String(el.getDescription() || '').trim();
      out.push({ el: el, tag: d.indexOf(PP_SLIDES.TAG) === 0 ? d : '' });
    });
  });
  return out;
}

function ppSlidesText_(pres) {
  var text = [];
  ppSlidesElements_(pres).forEach(function (item) {
    if (item.el.getPageElementType() === SlidesApp.PageElementType.SHAPE) {
      text.push(item.el.asShape().getText().asString());
    }
  });
  return text.join('\n');
}

/** Box height in points for a portrait of this length. */
function ppPortraitHeightPoints_(text) {
  var lines = Math.max(1, Math.ceil(String(text).length / PP_SLIDES.CHARS_PER_LINE));
  var inches = Math.max(PP_SLIDES.MIN_IN, PP_SLIDES.PAD_IN + lines * PP_SLIDES.LINE_IN);
  return inches * PP_SLIDES.PT_PER_IN;
}

/** Problems in a template Doc or Slides deck: unknown {{tokens}} and (Slides) missing tagged shapes. */
function ppTemplateProblems_(templateId) {
  if (!ppIsSlides_(templateId)) {
    var doc = DocumentApp.openById(templateId);
    return PPReport.unknownPlaceholders(doc.getBody().getText());
  }
  var pres = SlidesApp.openById(templateId);
  var problems = PPReport.unknownPlaceholders(ppSlidesText_(pres));
  var have = {};
  ppSlidesElements_(pres).forEach(function (item) { if (item.tag) { have[item.tag] = true; } });
  ppRequiredTags_().forEach(function (tag) { if (!have[tag]) { problems.push('missing shape "' + tag + '"'); } });
  return problems;
}

/* ---------- rendering ---------- */

/**
 * Make one PDF: copy the template, fill it from the assembled report, export to PDF in
 * the folder, trash the working copy. Returns { id, url }. Throws (and leaves nothing
 * behind but a trashed copy) if anything goes wrong or a placeholder is left unfilled.
 */
function ppRenderPdf_(report, pdfName, templateId, folderId, extras) {
  var folder = DriveApp.getFolderById(folderId);
  var slides = ppIsSlides_(templateId);
  var copy = DriveApp.getFileById(templateId).makeCopy('PP working copy - delete me', folder);
  var copyId = copy.getId();
  try {
    var values = PPReport.placeholders(report, extras);
    if (slides) {
      ppFillSlides_(SlidesApp.openById(copyId), report, values);
    } else {
      var doc = DocumentApp.openById(copyId);
      var body = doc.getBody();
      Object.keys(values).forEach(function (token) { ppReplaceLiteral_(body, token, values[token]); });
      var leftover = PPReport.findPlaceholders(body.getText());
      if (leftover.length > 0) {
        throw new Error('The template still has unfilled placeholder(s): ' + leftover.slice(0, 5).join(', '));
      }
      doc.saveAndClose();
    }
    var blob = DriveApp.getFileById(copyId).getAs('application/pdf').setName(pdfName + '.pdf');
    var file = folder.createFile(blob);
    return { id: file.getId(), url: file.getUrl() };
  } finally {
    try { DriveApp.getFileById(copyId).setTrashed(true); } catch (ignore) { /* already gone */ }
  }
}

/**
 * Fill one Slides copy: keep only the curve and bar shapes for each trait's level, size the
 * portrait box to its text, swap every placeholder for its text, refuse if any {{token}}
 * is left. Pure text swaps: wording is passed through unchanged.
 */
function ppFillSlides_(pres, report, values) {
  var items = ppSlidesElements_(pres);
  var level = {};
  report.traits.forEach(function (t) { level[t.code] = t.level; });
  var seen = {};
  items.forEach(function (item) {
    var m = /^pp:seg:([OCEAN]):(Very Low|Low|Medium|High|Very High)$/.exec(item.tag);
    if (m) {
      seen[item.tag] = true;
      if (level[m[1]] !== m[2]) { item.el.remove(); }
    }
  });
  var missing = ppRequiredTags_().filter(function (tag) {
    return /^pp:seg:/.test(tag) ? !seen[tag] : !items.some(function (i) { return i.tag === tag; });
  });
  if (missing.length > 0) {
    throw new Error('The template is missing tagged shape(s): ' + missing.slice(0, 5).join(', '));
  }
  var byTag = {};
  items.forEach(function (i) { if (i.tag) { byTag[i.tag] = i.el; } });
  report.traits.forEach(function (t) {   // dots: move each to its score
    var curve = byTag['pp:curve:' + t.code];
    var dot = byTag['pp:dot:' + t.code];
    var c = ppDotCentre_(t.score,
      { left: curve.getLeft(), top: curve.getTop(), width: curve.getWidth(), height: curve.getHeight() },
      dot.getWidth());
    dot.setLeft(c.x - dot.getWidth() / 2);
    dot.setTop(c.y - dot.getHeight() / 2);
  });
  var box = byTag['pp:portrait:box'];
  var oldHeight = box.getHeight();
  var newHeight = ppPortraitHeightPoints_(report.portrait.text);
  box.setHeight(newHeight);
  ['pp:end:title', 'pp:end:text', 'pp:end:note'].forEach(function (tag) {
    byTag[tag].setTop(byTag[tag].getTop() + (newHeight - oldHeight));
  });
  Object.keys(values).forEach(function (token) { pres.replaceAllText(token, String(values[token]), true); });
  var leftover = PPReport.findPlaceholders(ppSlidesText_(pres));
  if (leftover.length > 0) {
    throw new Error('The template still has unfilled placeholder(s): ' + leftover.slice(0, 5).join(', '));
  }
  pres.saveAndClose();
}

/**
 * Move the old report PDF behind a stored link to the trash. Never throws. The link is
 * only a cell anyone with edit access can change, so this trashes the file ONLY if it is
 * a PDF sitting directly in the report folder; anything else is left alone.
 */
function ppTrashByUrl_(url, folderId) {
  var match = /\/d\/([A-Za-z0-9_-]+)/.exec(String(url));
  if (!match) { return false; }
  try {
    var file = DriveApp.getFileById(match[1]);
    if (file.getMimeType() !== 'application/pdf') { return false; }
    var inFolder = false;
    var parents = file.getParents();
    while (parents.hasNext()) {
      if (parents.next().getId() === folderId) { inFolder = true; }
    }
    if (!inFolder) { return false; }
    file.setTrashed(true);
    return true;
  } catch (ignore) {
    return false;
  }
}
