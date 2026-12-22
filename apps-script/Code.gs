/**
 * MY DAILY TRACKER: the Google Sheet side.
 *
 * 1. Paste this file into Extensions > Apps Script of a Google Sheet and save.
 * 2. Choose "setup" in the toolbar, press Run, and allow access.
 * 3. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * 4. Give the website the web app link and the key from the Connect tab.
 *
 * To update it later: paste the new code, save, run "setup" again and allow access. Then
 * Deploy > Manage deployments > Edit > Version: New version > Deploy. The link stays the same.
 *
 * "Anyone" lets the website reach this script. Every request must carry the key,
 * so keep the key private. To change it, clear the key in the Connect tab and run setup again.
 *
 * Habits tab: one row per habit. Log tab: one row per day, one column per habit.
 * Make changes on the website. Editing a tab by hand shows a warning first.
 *
 * Google Calendar: every plan made on the website gets an event in your own calendar, with its reminders.
 * This script changes and deletes only the events it made. It reads the others to show them on the website.
 */

var HABIT_HEAD = ['ID', 'Habit', 'Goal days/week', 'Colour key', 'Why', 'Reward', 'Start date', 'Status'];
var DEFAULT_KEY = 'Done = #6FAF8B = done | Partly = #F2C14E = partly | Not done = #E07A5F = missed';
var KINDS = ['done', 'partly', 'missed', 'rest'];
var FIXED = 3; // Date, Mood, Note columns before the habit columns in Log
var TOP = 2;   // header row + hidden ID row in Log
var VERSION = 2; // 2: Google Calendar
var PLANS_FROM = '1960-01-01', PLANS_TO = '1980-01-01'; // the days in Log whose notes hold plans
var CALENDAR_DAYS = 190, MOST_EVENTS = 600;

/** Run once from the editor: creates the tabs and the connection key. */
function setup() {
  locked_(function () {
    var ss = book_(), sh = ss.getSheetByName('Connect') || ss.insertSheet('Connect');
    if (!text_(sh.getRange(1, 2).getValue())) {
      var key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
      sh.getRange(1, 1).setValue('Connection key');
      sh.getRange(1, 2).setNumberFormat('@').setValue(key);
      sh.setColumnWidth(1, 140); sh.setColumnWidth(2, 540);
    }
    sh.getRange(2, 1, 1, 2).setValues([['Keep it private', 'Anyone with this key and your web app link can read and change your tracker, and see your Google Calendar.']]);
    guard_(ss);
    // Plans from before this script could reach the calendar.
    try { sendPlans_(ss, savedPlans_(ss)); } catch (err) { console.log('Google Calendar is not connected: ' + err.message); }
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
    else if (req.fn === 'calendar') out = calendar_();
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
    return { habits: readHabits_(ss), log: readLog_(ss), url: ss.getUrl(), script: VERSION };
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
    // Everything is saved by now. A calendar that refuses must not make the website send it all again.
    try {
      sendPlans_(ss, ops.filter(function (op) { return op.t === 'day' && op.field === 'note' && op.date >= PLANS_FROM && op.date < PLANS_TO; })
        .map(function (op) { return op.v; }));
    } catch (err) { console.log('Google Calendar: ' + err.message); }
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
  ['Habits', 'Log', 'Connect', 'Calendar'].forEach(function (name) {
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

/* ---------- Google Calendar ---------- */

/**
 * The website keeps each plan as text in the note of an old day, with JSON at the end:
 * {"plan": ..., "event": what the calendar should show} or {"removed": its ID}.
 */
function savedPlans_(ss) {
  var log = readLog_(ss);
  return Object.keys(log).filter(function (d) { return d >= PLANS_FROM && d < PLANS_TO && log[d].note; }).map(function (d) { return log[d].note; });
}

/** Which event belongs to which plan. One row per plan. */
function sentTab_(ss) {
  var sh = ss.getSheetByName('Calendar');
  if (!sh) {
    sh = ss.insertSheet('Calendar');
    sh.getRange(1, 1, 1, 3).setValues([['Plan ID', 'Event ID', 'Sent to Google Calendar']]);
    head_(sh.getRange(1, 1, 1, 3));
    sh.hideSheet();
  }
  return sh;
}

function sentRows_(sh) {
  var last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, 3).getValues().map(function (r) { return r.map(text_); });
}

/** Makes the calendar match these notes. Safe to repeat. */
function sendPlans_(ss, notes) {
  var latest = {};
  notes.forEach(function (note) {
    var row = {};
    try { row = JSON.parse(note.slice(note.indexOf('{'))); } catch (err) { return; }
    if (row.event && row.event.id) latest[row.event.id] = row.event;
    else if (row.removed) latest[row.removed] = null;
  });
  var ids = Object.keys(latest), failed = null;
  if (!ids.length) return;
  var cal = CalendarApp.getDefaultCalendar(), sh = sentTab_(ss);
  ids.forEach(function (id) { try { sendPlan_(cal, sh, id, latest[id]); } catch (err) { failed = err; } });
  if (failed) throw failed;
}

function sendPlan_(cal, sh, id, plan) {
  var rows = sentRows_(sh), at = rows.map(function (r) { return r[0]; }).indexOf(id);
  var eventId = at < 0 ? '' : rows[at][1], sent = at < 0 ? '' : rows[at][2], now = plan ? JSON.stringify(plan) : '';
  if (plan ? now === sent : at < 0) return;
  var was = sent ? JSON.parse(sent) : {}, event = eventId ? cal.getEventById(eventId) : null;
  if (event && !stands_(cal, event)) event = null; // deleted in Google Calendar

  if (event && plan && !was.yearly && !plan.yearly) {
    // Only what changed here, so anything else that was changed in Google Calendar stays.
    if (was.title !== plan.title) event.setTitle(plan.title);
    if (was.place !== plan.place) event.setLocation(plan.place);
    if (was.text !== plan.text) event.setDescription(plan.text);
    if (was.start !== plan.start || was.end !== plan.end || was.time !== plan.time) {
      if (plan.time) event.setTime(moment_(cal, plan, 0), moment_(cal, plan, 60));
      else event.setAllDayDates(day_(plan.start), day_(plan.end));
    }
    if (String(was.remind) !== String(plan.remind)) remind_(event, plan);
  } else {
    if (event && was.yearly) event.getEventSeries().deleteEventSeries();
    else if (event) event.deleteEvent();
    if (!plan) { sh.deleteRow(at + 2); return; }
    event = create_(cal, plan);
  }
  var row = at < 0 ? Math.max(sh.getLastRow(), 1) + 1 : at + 2;
  room_(sh, row, 3);
  sh.getRange(row, 1, 1, 3).setNumberFormat('@').setValues([[id, event.getId(), now]]);
}

/** An event that was deleted can still be found by its ID, but not by its time. */
function stands_(cal, event) {
  var id = event.getId();
  return cal.getEvents(event.getStartTime(), event.getEndTime()).some(function (e) { return e.getId() === id; });
}

function create_(cal, plan) {
  var more = { description: plan.text, location: plan.place }, event;
  if (plan.yearly) {
    var rule = CalendarApp.newRecurrence().addYearlyRule();
    event = plan.time ? cal.createEventSeries(plan.title, moment_(cal, plan, 0), moment_(cal, plan, 60), rule, more)
      : cal.createAllDayEventSeries(plan.title, day_(plan.start), rule, more);
  } else {
    event = plan.time ? cal.createEvent(plan.title, moment_(cal, plan, 0), moment_(cal, plan, 60), more)
      : cal.createAllDayEvent(plan.title, day_(plan.start), day_(plan.end), more);
  }
  remind_(event, plan);
  return event;
}

function remind_(event, plan) {
  event.removeAllReminders();
  (plan.remind || []).slice(0, 5).forEach(function (minutes) { event.addPopupReminder(Math.min(40320, Math.max(5, minutes))); });
}

/** Days are counted in the time zone of the script, and hours in that of the calendar. */
function day_(date) { return Utilities.parseDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function moment_(cal, plan, minutes) { return new Date(Utilities.parseDate(plan.start + ' ' + plan.time, cal.getTimeZone(), 'yyyy-MM-dd HH:mm').getTime() + minutes * 60000); }

/** The next months of the calendar, and which plans are in it. */
function calendar_() {
  try {
    var cal = CalendarApp.getDefaultCalendar(), sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Calendar');
    var from = new Date(Date.now() - 7 * 86400000), to = new Date(Date.now() + CALENDAR_DAYS * 86400000), plans = {}, sent = {};
    (sh ? sentRows_(sh) : []).forEach(function (r) { plans[r[1]] = r[0]; sent[r[0]] = r[2]; });
    var tz = cal.getTimeZone(), own = Session.getScriptTimeZone(), iso = 'yyyy-MM-dd';
    var events = cal.getEvents(from, to).filter(function (e) { return e.getMyStatus() !== CalendarApp.GuestStatus.NO; }).slice(0, MOST_EVENTS).map(function (e) {
      var whole = e.isAllDayEvent(), start = whole ? e.getAllDayStartDate() : e.getStartTime(), end = whole ? e.getAllDayEndDate() : e.getEndTime(), zone = whole ? own : tz;
      return {
        title: e.getTitle(), start: Utilities.formatDate(start, zone, iso),
        // It ends when the next day begins, so a moment earlier is its last day.
        end: Utilities.formatDate(new Date(Math.max(start.getTime(), end.getTime() - 60000)), zone, iso),
        time: whole ? '' : Utilities.formatDate(start, tz, 'HH:mm'), place: e.getLocation(), repeats: e.isRecurringEvent(), plan: plans[e.getId()] || ''
      };
    });
    return { on: true, from: Utilities.formatDate(from, tz, iso), to: Utilities.formatDate(to, tz, iso), events: events, sent: sent };
  } catch (err) {
    return { on: false, reason: err.message };
  }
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
