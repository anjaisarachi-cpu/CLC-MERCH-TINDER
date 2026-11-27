// CLC merch swipe: Google Sheet backend.
// Paste into Extensions > Apps Script of a new Google Sheet, then Deploy > New deployment > Web app
// (Execute as: Me, Who has access: Anyone). Put the /exec URL in config.js.

const RESPONSES = "Responses"; // one row per submission (latest per name wins)
const SWIPES = "Swipes";       // one row per item per submission, easy to pivot

function sheet_(name, header) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(header); sh.setFrozenRows(1); }
  return sh;
}

function clean_(v, max) { return String(v == null ? "" : v).replace(/^[=+\-@]/, "'$&").slice(0, max); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    const name = clean_(d.name, 60).trim();
    if (!name) return out_({ ok: false });
    const answers = (d.answers || []).slice(0, 50).map(function (a) {
      return { id: clean_(a.id, 60), item: clean_(a.item, 120), choice: clean_(a.choice, 10), colours: (a.colours || []).slice(0, 12).map(function (c) { return clean_(c, 40); }) };
    });
    const now = new Date();
    sheet_(RESPONSES, ["Time", "Name", "Size", "Comment", "Liked", "Data"])
      .appendRow([now, name, clean_(d.size, 6), clean_(d.comment, 400),
        answers.filter(function (a) { return a.choice === "yes"; }).map(function (a) { return a.item + " (" + a.colours.join("/") + ")"; }).join("; "),
        JSON.stringify(answers)]);
    const sw = sheet_(SWIPES, ["Time", "Name", "Size", "Item", "Choice", "OK colours"]);
    const rows = answers.map(function (a) { return [now, name, clean_(d.size, 6), a.item, a.choice, a.colours.join(", ")]; });
    if (rows.length) sw.getRange(sw.getLastRow() + 1, 1, rows.length, 6).setValues(rows);
    return out_({ ok: true });
  } finally { lock.releaseLock(); }
}

function doGet() {
  const sh = sheet_(RESPONSES, ["Time", "Name", "Size", "Comment", "Liked", "Data"]);
  const vals = sh.getDataRange().getValues().slice(1);
  const latest = {};
  vals.forEach(function (r) {
    const key = String(r[1]).trim().toLowerCase();
    if (!key) return;
    let answers = [];
    try { answers = JSON.parse(r[5]); } catch (err) {}
    latest[key] = { name: String(r[1]).trim(), answers: answers };
  });
  return out_(Object.keys(latest).map(function (k) { return latest[k]; }));
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
