/**
 * MY DAILY TRACKER: the Google Sheet side.
 *
 * 1. Paste this file into Extensions > Apps Script of a Google Sheet and save.
 * 2. Choose "setup" in the toolbar, press Run, and allow access.
 * 3. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * 4. Give the website the web app link and the key from the Connect tab.
 *
 * "Anyone" lets the website reach this script. Every request must carry the key,
 * so keep the key private. To change it, clear the key in the Connect tab and run setup again.
 *
 * Habits tab: one row per habit. Log tab: one row per day, one column per habit.
 * Make changes on the website. Editing a tab by hand shows a warning first.
 */

var HABIT_HEAD = ['ID', 'Habit', 'Goal days/week', 'Colour key', 'Why', 'Reward', 'Start date', 'Status'];
var DEFAULT_KEY = 'Done = #6FAF8B = done | Partly = #F2C14E = partly | Not done = #E07A5F = missed';
var KINDS = ['done', 'partly', 'missed', 'rest'];
var FIXED = 3; // Date, Mood, Note columns before the habit columns in Log
var TOP = 2;   // header row + hidden ID row in Log

/** Run once from the editor: creates the tabs and the connection key. */
function setup() {
  locked_(function () {
    var ss = book_(), sh = ss.getSheetByName('Connect') || ss.insertSheet('Connect');
    if (!text_(sh.getRange(1, 2).getValue())) {
      var key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
      sh.getRange(1, 1, 2, 2).setNumberFormat('@').setValues([
        ['Connection key', key],
        ['Keep it private', 'Anyone with this key and your web app link can read and change your tracker.']
      ]);
      sh.setColumnWidth(1, 140); sh.setColumnWidth(2, 540);
    }
    guard_(ss);
  });
}

/** Opening the web app link in a browser only shows that it is running. */
function doGet() {
  return ContentService.createTextOutput('The tracker script is running. Paste this page\'s link into your tracker website.');
}

/** Every request from the website: {key, fn, ops}. */
function doPost(e) {
  var out;
  try {
    var req = JSON.parse(e.postData.contents), sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Connect');
    var key = sh ? text_(sh.getRange(1, 2).getValue()).trim() : '';
    if (!key) out = { error: 'Run setup in the Apps Script editor first.' };
    else if (req.key !== key) out = { error: 'The connection key is not right. Copy it from the Connect tab of your sheet.' };
    else if (req.fn === 'getData') out = getData_();
    else if (req.fn === 'applyOps') out = applyOps_(req.ops);
    else out = { error: 'Unknown request.' };
  } catch (err) {
    out = { error: 'The sheet could not do that: ' + err.message };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Everything in the sheet. */
function getData_() {
  return locked_(function () {
    var ss = book_();
    return { habits: readHabits_(ss), log: readLog_(ss), url: ss.getUrl() };
  });
}

/** Apply a list of changes in order. Safe to repeat. */
function applyOps_(ops) {
  return locked_(function () {
    var ss = book_();
    ops.forEach(function (op) {
      if (op.t === 'set') setCell_(ss, op.date, op.id, op.v);
      else if (op.t === 'day') setCell_(ss, op.date, op.field, op.v);
      else if (op.t === 'habit') saveHabit_(ss, op.habit);
      else if (op.t === 'order') orderHabits_(ss, op.ids);
    });
    SpreadsheetApp.flush();
    return { ok: true };
  });
}

function locked_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ---------- sheet setup ---------- */

function book_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var h = ss.getSheetByName('Habits');
  if (!h) {
    h = ss.insertSheet('Habits');
    h.getRange(1, 1, 1, HABIT_HEAD.length).setValues([HABIT_HEAD]);
    head_(h.getRange(1, 1, 1, HABIT_HEAD.length));
    h.setFrozenRows(1);
    h.hideColumns(1);
    [90, 200, 120, 420, 240, 200, 110, 90].forEach(function (w, i) { h.setColumnWidth(i + 1, w); });
  }
  var l = ss.getSheetByName('Log');
  if (!l) {
    l = ss.insertSheet('Log');
    l.getRange(1, 1, 2, FIXED).setValues([['Date', 'Mood', 'Note'], ['date', 'mood', 'note']]);
    head_(l.getRange(1, 1, 1, FIXED));
    l.setFrozenRows(TOP);
    l.setFrozenColumns(1);
    l.hideRows(2);
    l.setColumnWidth(1, 100); l.setColumnWidth(2, 80); l.setColumnWidth(3, 260);
  }
  return ss;
}

/**
 * Asks "are you sure?" before a hand edit in any tracker tab. Google never lets a sheet
 * lock out its own owner, so a warning is the strongest guard there is. The website is not affected.
 */
function guard_(ss) {
  ['Habits', 'Log', 'Connect'].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (sh && !sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) {
      sh.protect().setDescription('Change this on the tracker website').setWarningOnly(true);
    }
  });
}

function head_(range) {
  range.setBackground('#1F4B54').setFontColor('#FFF4E0').setFontWeight('bold');
}

/* ---------- habits ---------- */

function readHabits_(ss) {
  var sh = ss.getSheetByName('Habits'), last = sh.getLastRow(), out = [], fixed = false;
  if (last < 2) return out;
  var tz = ss.getSpreadsheetTimeZone();
  sh.getRange(2, 1, last - 1, HABIT_HEAD.length).getValues().forEach(function (r, i) {
    var name = text_(r[1]).trim();
    if (!name) return;
    var id = text_(r[0]);
    if (!id) { // a habit typed straight into the sheet
      id = 'h' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
      if (!text_(r[3])) r[3] = DEFAULT_KEY;
      if (!r[2]) r[2] = 7;
      if (!r[6]) r[6] = Utilities.parseDate(Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), tz, 'yyyy-MM-dd');
      if (!r[7]) r[7] = 'Active';
      r[0] = id;
      sh.getRange(i + 2, 1, 1, r.length).setValues([r]);
      fixed = true;
    }
    out.push({
      id: id, name: name,
      goal: Math.min(7, Math.max(1, Math.round(Number(r[2])) || 7)),
      key: parseKey_(text_(r[3])),
      why: text_(r[4]), reward: text_(r[5]),
      start: iso_(r[6], tz),
      archived: text_(r[7]).toLowerCase() === 'archived'
    });
  });
  if (fixed || headersStale_(ss, out)) syncColumns_(ss, out);
  return out;
}

function parseKey_(s) {
  var key = [];
  s.split('|').forEach(function (part) {
    var p = part.split('=').map(function (x) { return x.trim(); });
    if (!p[0]) return;
    key.push({
      label: p[0],
      color: /^#[0-9a-f]{6}$/i.test(p[1] || '') ? p[1] : '#8FA7AD',
      kind: KINDS.indexOf((p[2] || '').toLowerCase()) >= 0 ? p[2].toLowerCase() : 'done'
    });
  });
  return key.length ? key : parseKey_(DEFAULT_KEY);
}

function keyText_(key) {
  return key.map(function (k) { return k.label + ' = ' + k.color + ' = ' + k.kind; }).join(' | ');
}

function saveHabit_(ss, h) {
  var sh = ss.getSheetByName('Habits'), last = sh.getLastRow(), row = 0, oldKey = '';
  if (last > 1) {
    sh.getRange(2, 1, last - 1, 4).getValues().forEach(function (r, i) {
      if (text_(r[0]) === h.id) { row = i + 2; oldKey = text_(r[3]); }
    });
  }
  if (!row) row = last + 1;
  room_(sh, row, HABIT_HEAD.length);
  var key = keyText_(h.key), tz = ss.getSpreadsheetTimeZone();
  sh.getRange(row, 1, 1, 8).setNumberFormats([['@', '@', '0', '@', '@', '@', 'yyyy-mm-dd', '@']]);
  sh.getRange(row, 1, 1, 8).setValues([[
    h.id, safe_(h.name), h.goal, key, safe_(h.why), safe_(h.reward),
    h.start ? Utilities.parseDate(h.start, tz, 'yyyy-MM-dd') : '', h.archived ? 'Archived' : 'Active'
  ]]);
  // If a colour was renamed, rename it on every day already logged.
  // Skipped when the key is unchanged, so a repeated save is harmless.
  if (oldKey && oldKey !== key) {
    var map = {}, any = false;
    h.key.forEach(function (k) { if (k.was && k.was !== k.label) { map[k.was] = k.label; any = true; } });
    if (any) renameValues_(ss, h.id, map);
  }
  syncColumns_(ss, readHabits_(ss));
}

function orderHabits_(ss, ids) {
  var sh = ss.getSheetByName('Habits'), last = sh.getLastRow();
  if (last < 3) return;
  var range = sh.getRange(2, 1, last - 1, HABIT_HEAD.length), rows = range.getValues();
  var at = function (r) { var i = ids.indexOf(text_(r[0])); return i < 0 ? 9999 : i; };
  rows = rows.map(function (r, i) { return [r, i]; })
    .sort(function (a, b) { return at(a[0]) - at(b[0]) || a[1] - b[1]; })
    .map(function (x) { return x[0].map(function (v) { return typeof v === 'string' ? safe_(v) : v; }); });
  range.setValues(rows);
}

/* ---------- log ---------- */

function ids_(log) {
  return log.getRange(2, 1, 1, log.getLastColumn()).getValues()[0].map(text_);
}

function headersStale_(ss, habits) {
  var log = ss.getSheetByName('Log'), ids = ids_(log);
  var names = log.getRange(1, 1, 1, ids.length).getValues()[0].map(text_);
  return habits.some(function (h) { var c = ids.indexOf(h.id); return c < 0 || names[c] !== h.name; });
}

/** One Log column per habit, with the name, dropdown and colours of its key. */
function syncColumns_(ss, habits) {
  var log = ss.getSheetByName('Log'), ids = ids_(log), rules = [];
  habits.forEach(function (h) {
    var c = ids.indexOf(h.id) + 1;
    if (!c) { ids.push(h.id); c = ids.length; room_(log, TOP, c); log.setColumnWidth(c, 110); }
    log.getRange(1, c, 2, 1).setNumberFormat('@').setValues([[safe_(h.name)], [h.id]]);
    head_(log.getRange(1, c));
    // Start at the hidden row so rows inserted at the top of the log stay covered.
    var col = log.getRange(TOP, c, log.getMaxRows() - TOP + 1, 1);
    col.setNumberFormat('@');
    col.setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(h.key.map(function (k) { return k.label; }), true).setAllowInvalid(true).build());
    h.key.forEach(function (k) {
      rules.push(SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo(k.label).setBackground(k.color).setRanges([col]).build());
    });
  });
  log.setConditionalFormatRules(rules);
}

function readLog_(ss) {
  var log = ss.getSheetByName('Log'), last = log.getLastRow(), out = {};
  if (last <= TOP) return out;
  var ids = ids_(log), tz = ss.getSpreadsheetTimeZone();
  log.getRange(TOP + 1, 1, last - TOP, ids.length).getValues().forEach(function (r) {
    var date = iso_(r[0], tz);
    if (!date) return;
    var day = out[date] || (out[date] = { v: {} });
    ids.forEach(function (id, c) {
      var v = text_(r[c]);
      if (c === 0 || !id || v === '') return;
      if (id === 'mood' || id === 'note') { if (!day[id]) day[id] = v; }
      else if (!day.v[id]) day.v[id] = v.trim();
    });
  });
  return out;
}

function setCell_(ss, date, id, value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Bad date ' + date);
  var log = ss.getSheetByName('Log'), c = ids_(log).indexOf(id) + 1;
  if (!c) return; // its column was deleted in the sheet
  var row = rowFor_(ss, log, date, value !== '');
  if (row) log.getRange(row, c).setNumberFormat('@').setValue(safe_(value));
}

/** Row of a date. Missing days are added in date order. */
function rowFor_(ss, log, date, create) {
  var tz = ss.getSpreadsheetTimeZone(), last = log.getLastRow(), row = 0, before = 0;
  if (last > TOP) {
    var col = log.getRange(TOP + 1, 1, last - TOP, 1).getValues();
    for (var i = 0; i < col.length; i++) {
      var d = iso_(col[i][0], tz);
      if (d === date) { row = i + TOP + 1; break; }
      if (d && d > date && !before) before = i + TOP + 1;
    }
  }
  if (row || !create) return row;
  if (before) { log.insertRowBefore(before); row = before; }
  else { row = Math.max(last, TOP) + 1; room_(log, row, 1); }
  log.getRange(row, 1).setNumberFormat('yyyy-mm-dd').setValue(Utilities.parseDate(date, tz, 'yyyy-MM-dd'));
  return row;
}

function renameValues_(ss, id, map) {
  var log = ss.getSheetByName('Log'), c = ids_(log).indexOf(id) + 1, last = log.getLastRow();
  if (!c || last <= TOP) return;
  var range = log.getRange(TOP + 1, c, last - TOP, 1);
  range.setValues(range.getValues().map(function (r) {
    var v = text_(r[0]).trim();
    return [safe_(Object.prototype.hasOwnProperty.call(map, v) ? map[v] : v)];
  }));
}

/* ---------- small helpers ---------- */

function room_(sh, row, col) {
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), row - sh.getMaxRows() + 200);
  if (col > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), col - sh.getMaxColumns());
}

function iso_(v, tz) {
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v) ? '' : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  var m = /^\s*'?(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(v == null ? '' : v));
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
}

/** Text starting with = or + would run as a formula, so it is stored with a leading apostrophe. */
function safe_(v) {
  v = v == null ? '' : String(v);
  return /^[=+\-@']/.test(v) ? "'" + v : v;
}

function text_(v) {
  v = v == null ? '' : String(v);
  return /^'[=+\-@']/.test(v) ? v.slice(1) : v;
}
