/* ---------- helpers ---------- */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const monday = s => add(s, -((day(s).getDay() + 6) % 7));
const fmt = (s, o) => day(s).toLocaleDateString('en-GB', o);
const now = () => iso(new Date());
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('dailytracker.' + k)); } catch (e) { return null; } },
  del(k) { try { localStorage.removeItem('dailytracker.' + k); } catch (e) { /* storage blocked */ } },
  set(k, v) { try { localStorage.setItem('dailytracker.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
const onDark = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) < 130 ? '#fff' : '#17363d'; };
const paint = k => `--c:${k.color};--t:${onDark(k.color)}`;

const KEY = [{ label: 'Done', color: '#6FAF8B', kind: 'done' }, { label: 'Partly', color: '#F2C14E', kind: 'partly' }, { label: 'Not done', color: '#E07A5F', kind: 'missed' }];
const KIND = { done: 'Counts as done', partly: 'Counts as half', missed: 'Counts as missed', rest: 'Rest day' };
const SWATCH = ['#7FB4C9', '#B79AC8', '#F4B9A1', '#8FA7AD', '#C9D46A'];
const MOODS = [['Great', '#6FAF8B'], ['Good', '#BCD48A'], ['Okay', '#F2C14E'], ['Low', '#F0A57E'], ['Rough', '#E07A5F']];
const IDEAS = ['Gym', '10,000 steps', 'Drink 8 glasses of water', 'Sleep by 11 pm', 'Read 10 pages', 'Meditate', 'No sugar', 'No junk food', 'No-spend day', 'Deep work hour', 'Learn a skill', 'Call family'];

/* ---------- where the data lives ---------- */
/* mode: 'new' (nothing connected), 'live' (a Google Sheet), 'sample' (demo data, saves nothing) */
let conn = store.get('connect'), mode = conn ? 'live' : 'new', connErr = '', trying = false;
const live = () => mode === 'live';
const call = (fn, ops) => sheetCall(conn, fn, ops);

let data = { habits: [], log: {}, url: '' }, loaded = false;
let queue = live() ? store.get('queue') || [] : [], sending = 0, failed = '', serial = 0, fetchedAt = 0, timer = 0, tries = 0;
const ui = { tab: 'today', date: now(), today: now(), month: now().slice(0, 7), year: +now().slice(0, 4), habit: '', brush: 0, q: '', picks: [] };

const entry = d => data.log[d] || (data.log[d] = { v: {} });
/* The one place where a change is made to the copy on screen. */
function apply(op) {
  if (op.t === 'set') { const e = entry(op.date); op.v ? e.v[op.id] = op.v : delete e.v[op.id]; }
  if (op.t === 'day') { const e = entry(op.date); op.v ? e[op.field] = op.v : delete e[op.field]; }
  if (op.t === 'habit') {
    const i = data.habits.findIndex(h => h.id === op.habit.id), map = {};
    op.habit.key.forEach(k => { if (k.was && k.was !== k.label) map[k.was] = k.label; });
    if (Object.keys(map).length) for (const e of Object.values(data.log)) if (Object.hasOwn(map, e.v[op.habit.id])) e.v[op.habit.id] = map[e.v[op.habit.id]];
    const h = { ...op.habit, key: op.habit.key.map(({ label, color, kind }) => ({ label, color, kind })) };
    i < 0 ? data.habits.push(h) : data.habits[i] = h;
  }
  if (op.t === 'order') data.habits.sort((a, b) => op.ids.indexOf(a.id) - op.ids.indexOf(b.id));
}
const slot = o => o.t + '|' + (o.date || '') + '|' + (o.id || o.field || '');
function change(op, wait = 500) {
  apply(op);
  if (!live()) return;
  /* Only the latest value of a square or note needs sending. */
  if (op.t === 'set' || op.t === 'day') queue = queue.filter((o, i) => i < sending || slot(o) !== slot(op));
  queue.push(op); keep(); sync();
  clearTimeout(timer); timer = setTimeout(flush, wait);
}
const keep = () => { store.set('queue', queue); if (loaded) store.set('data', data); };
async function flush() {
  if (!live() || sending || !queue.length) return;
  sending = Math.min(queue.length, 60); serial++; sync();
  try {
    await call('applyOps', queue.slice(0, sending));
    queue.splice(0, sending); failed = ''; tries = 0;
  } catch (e) { failed = 'save'; tries++; }
  sending = 0; serial++; keep(); sync();
  clearTimeout(timer);
  if (queue.length) timer = setTimeout(flush, failed ? Math.min(60000, 3000 * 2 ** tries) : 50);
}
let loading = false;
async function load() {
  if (!live() || loading) return;
  loading = true; sync();
  const at = serial;
  try {
    const fresh = await call('getData');
    /* A save overlapped this read, so the answer may be old: read again. */
    if (at !== serial || sending) { loading = false; setTimeout(load, 1500); return; }
    data = fresh; queue.forEach(apply);
    loaded = true; fetchedAt = Date.now(); if (failed === 'load') failed = '';
    keep(); if (!busy()) render();
  } catch (e) { failed = 'load'; if (!loaded) $('#main').innerHTML = `<div class="card stack"><h2>Could not open your Google Sheet</h2><p>${esc(e.message || e)}</p><button class="btn" data-a="reload">Try again</button></div>`; }
  loading = false; sync(); if (queue.length && !sending) flush();
}
const busy = () => $('#dlg').open || /^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName);
function sync() {
  if (mode === 'new') { $('#sync').innerHTML = ''; return; }
  const s = !live() ? 'Sample data, nothing is saved' : failed === 'save' ? '<span class="bad">Not in your sheet yet, retrying</span>' : failed === 'load' ? '<span class="bad">Could not reach your sheet</span>'
    : queue.length ? 'Saving…' : loading ? 'Checking your sheet…' : 'Saved in your Google Sheet';
  const link = live() && /^https:\/\/docs\.google\.com\//.test(data.url) ? `<a href="${esc(data.url)}" target="_blank" rel="noopener">Open sheet</a>` : '';
  $('#sync').innerHTML = `<span>${s}</span>${live() ? '<button data-a="reload">Refresh</button>' : '<button data-a="leave">Connect my sheet</button>'}${link}`;
}

/* ---------- counting ---------- */
const active = () => data.habits.filter(h => !h.archived);
const val = (h, d) => data.log[d]?.v[h.id] || '';
const opt = (h, d) => { const v = val(h, d); return v ? h.key.find(k => k.label.toLowerCase() === v.toLowerCase()) || { label: v, color: '#8FA7AD', kind: 'rest' } : null; };
const kind = (h, d) => opt(h, d)?.kind || '';
const good = k => k === 'done' || k === 'partly';
function first(h) { let f = h.start || now(); for (const d in data.log) if (d < f && data.log[d].v[h.id]) f = d; return f; }
/* Share of the plan that was done. Today counts only once it is marked. */
function rate(h, from, to) {
  const t = now(), f = first(h); if (from < f) from = f; if (to > t) to = t; if (to === t && !val(h, t)) to = add(t, -1);
  let n = 0, s = 0;
  for (let d = from; d <= to; d = add(d, 1)) { const k = kind(h, d); if (k === 'rest') continue; n++; s += k === 'done' ? 1 : k === 'partly' ? .5 : 0; }
  return n ? Math.min(1, s / (n * h.goal / 7)) : null;
}
/* Daily goal: streak in days. Smaller goal: streak in weeks that reached it. */
function streak(h) {
  const t = now(); let run = 0, best = 0;
  if (h.goal === 7) {
    for (let d = first(h); d <= t; d = add(d, 1)) { const k = kind(h, d); if (good(k)) best = Math.max(best, ++run); else if (k !== 'rest' && !(d === t && !k)) run = 0; }
    return { run, best, unit: 'day', marks: [7, 21, 30, 66, 100, 365] };
  }
  for (let w = monday(first(h)); w <= t; w = add(w, 7)) {
    let n = 0, rest = 0; for (let i = 0; i < 7; i++) { const k = kind(h, add(w, i)); if (good(k)) n++; if (k === 'rest') rest++; }
    if (rest < 7 && n >= Math.min(h.goal, 7 - rest)) best = Math.max(best, ++run); else if (rest < 7 && add(w, 6) >= t) { /* week still open */ } else if (rest < 7) run = 0;
  }
  return { run, best, unit: 'week', marks: [2, 4, 8, 12, 26, 52] };
}
const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const pct = r => r === null ? 'n/a' : Math.round(r * 100) + '%';

/* ---------- screens ---------- */
const TABS = [['today', 'Today'], ['month', 'Month'], ['year', 'Year'], ['journal', 'Journal'], ['habits', 'Habits']];
const hero = (title, sub, right = '', below = '') => { $('#hero').innerHTML = `<div class="hero"><div><h1>${title}</h1><p>${sub}</p></div>${right}</div>${below}`; };
const stepper = (prev, next, lastOne, mid = '') => `<div class="step"><button data-a="${prev}" aria-label="Previous">‹</button>${mid}<button data-a="${next}" aria-label="Next" ${lastOne ? 'disabled' : ''}>›</button></div>`;

const views = {
  today() {
    const d = ui.date, t = now(), hs = active(), e = data.log[d] || { v: {} };
    const n = hs.filter(h => val(h, d)).length, mon = monday(d);
    const rel = d === t ? 'Today' : d === add(t, -1) ? 'Yesterday' : fmt(d, { year: 'numeric' });
    const week = [...Array(7)].map((_, i) => { const x = add(mon, i);
      return `<button data-a="day" data-d="${x}" aria-pressed="${x === d}" aria-label="${fmt(x, { weekday: 'long', day: 'numeric', month: 'long' })}" ${x > t ? 'disabled' : ''}><span>${fmt(x, { weekday: 'short' })}<b>${day(x).getDate()}</b></span><div class="minis">${hs.map(h => { const o = opt(h, x); return `<i ${o ? `style="background:${o.color}"` : ''}></i>`; }).join('')}</div></button>`; }).join('');
    hero(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }), hs.length ? `${rel}. ${n === hs.length ? 'Everything is marked.' : `${n} of ${hs.length} marked.`}` : rel,
      stepper('prevday', 'nextday', d >= t, d !== t ? '<button data-a="now">Today</button>' : ''), hs.length ? `<div class="week">${week}</div>` : '');
    if (!hs.length) return `<div class="card stack"><h2>What do you want to track?</h2><p class="soft">Pick a few to start. You can rename them, add your own and choose colours later.</p>
      <div class="chips">${IDEAS.map(i => `<button class="chip" data-a="pick" data-v="${esc(i)}" aria-pressed="${ui.picks.includes(i)}">${esc(i)}</button>`).join('')}</div>
      <div class="chips"><button class="btn" data-a="addpicks" ${ui.picks.length ? '' : 'disabled'}>Start with ${ui.picks.length ? pl(ui.picks.length, 'habit') : 'these'}</button><button class="btn alt" data-a="new">Write my own</button></div></div>`;
    return `<div class="cols"><section class="card">${hs.map(h => { const s = streak(h), v = opt(h, d);
      return `<div class="row"><div><h3>${esc(h.name)}</h3><div class="soft">${s.run ? pl(s.run, s.unit) + ' in a row' : h.goal < 7 ? h.goal + ' days a week' : 'Every day'}</div></div>
      <div class="chips" role="group" aria-label="${esc(h.name)}">${h.key.map((k, i) => `<button class="chip" style="${paint(k)}" data-a="mark" data-id="${esc(h.id)}" data-i="${i}" aria-pressed="${v?.label === k.label}">${esc(k.label)}</button>`).join('')}</div></div>`; }).join('')}</section>
    <section class="card stack"><h2>How was the day?</h2>
      <div class="chips" role="group" aria-label="Mood">${MOODS.map(([m, c]) => `<button class="chip" style="${paint({ color: c })}" data-a="mood" data-v="${m}" aria-pressed="${e.mood === m}">${m}</button>`).join('')}</div>
      <div><label for="note">Note</label><textarea id="note" maxlength="5000" placeholder="What went well? What got in the way?">${esc(e.note)}</textarea></div></section></div>`;
  },

  month() {
    const [y, m] = ui.month.split('-').map(Number), n = dim(y, m - 1), a = ui.month + '-01', z = ui.month + '-' + n, t = now();
    const hs = active(), res = hs.map(h => [h, rate(h, a, z)]), known = res.filter(r => r[1] !== null);
    const avg = known.length ? known.reduce((s, r) => s + r[1], 0) / known.length : null, days = [...Array(n)].map((_, i) => ui.month + '-' + String(i + 1).padStart(2, '0'));
    hero(fmt(a, { month: 'long', year: 'numeric' }), avg === null ? 'Nothing to count yet.' : `You did ${pct(avg)} of what you planned.`, stepper('prevmonth', 'nextmonth', ui.month >= t.slice(0, 7)));
    const cell = (c, d, label) => `<td class="hd"><button class="cell" style="${c ? 'background:' + c : ''}" data-a="open" data-d="${d}" title="${esc(label)}" aria-label="${esc(label)}" ${d > t ? 'disabled' : ''}></button></td>`;
    return `<div class="stack"><section class="card"><h2>Every habit, every day</h2><p class="soft">Tap a square to open that day.</p><div class="scroll"><table class="mt"><thead><tr><th class="n">Habit</th>${days.map((d, i) => `<th>${i + 1}</th>`).join('')}</tr></thead><tbody>
      ${hs.map(h => `<tr><th class="n">${esc(h.name)}</th>${days.map(d => { const o = opt(h, d); return cell(o?.color, d, `${h.name}, ${fmt(d, { day: 'numeric', month: 'short' })}: ${o ? o.label : 'blank'}`); }).join('')}</tr>`).join('')}
      <tr><th class="n">Mood</th>${days.map(d => { const md = data.log[d]?.mood, c = MOODS.find(x => x[0] === md)?.[1]; return cell(c || (md ? '#8FA7AD' : ''), d, `Mood, ${fmt(d, { day: 'numeric', month: 'short' })}: ${md || 'blank'}`); }).join('')}</tr></tbody></table></div></section>
      <section class="card"><h2>How close you got to each goal</h2>${known.sort((p, q) => q[1] - p[1]).map(([h, r]) => `<div class="res"><span>${esc(h.name)}</span><div class="bar"><i style="width:${r * 100}%"></i></div><b>${pct(r)}</b></div>`).join('') || '<p class="soft">Mark some days first.</p>'}</section></div>`;
  },

  year() {
    const hs = active(), h = hs.find(x => x.id === ui.habit) || hs[0], y = ui.year, t = now();
    if (!h) { hero('Your year', 'Add a habit to start colouring.'); return '<div class="card"><button class="btn" data-a="new">Add a habit</button></div>'; }
    ui.habit = h.id; if (ui.brush >= h.key.length) ui.brush = 0;
    hero('Track my ' + esc(h.name), h.why ? 'Why: ' + esc(h.why) : 'One square a day.',
      `<div class="step"><select id="yh" aria-label="Habit">${hs.map(x => `<option value="${esc(x.id)}" ${x === h ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${stepper('prevyear', 'nextyear', y >= +t.slice(0, 4), `<b>${y}</b>`)}</div>`);
    const tot = Array(12).fill(0); let cells = '';
    for (let r = 1; r <= 31; r++) { cells += `<span class="d">${r}</span>`;
      for (let m = 0; m < 12; m++) { if (r > dim(y, m)) { cells += '<i></i>'; continue; }
        const d = `${y}-${String(m + 1).padStart(2, '0')}-${String(r).padStart(2, '0')}`, o = opt(h, d); if (o && good(o.kind)) tot[m]++;
        const l = `${r} ${MON[m]}: ${o ? o.label : 'blank'}`; cells += `<button data-a="paint" data-d="${d}" ${o ? `style="background:${o.color}"` : ''} class="${d === t ? 'now' : ''}" title="${esc(l)}" aria-label="${esc(l)}" ${d > t ? 'disabled' : ''}></button>`; } }
    const s = streak(h), r = rate(h, y + '-01-01', y + '-12-31'), cnt = k => { let n = 0; for (const d in data.log) if (d.startsWith(y + '-') && opt(h, d)?.label === k.label) n++; return n; };
    return `<div class="cols"><section class="card"><div class="yr"><i></i>${MON.map(m => `<b><abbr title="${m}" style="text-decoration:none">${m[0]}</abbr></b>`).join('')}${cells}<span class="d" title="Days done or partly done" aria-label="Total">Σ</span>${tot.map(n => `<b>${n || ''}</b>`).join('')}</div></section>
    <div class="stack"><section class="card stack"><div><h2>Colour key</h2><p class="soft">Choose a colour, then tap squares. Tap again to clear. The bottom row (Σ) totals the days done or partly done.</p></div>
      ${h.key.map((k, i) => `<div class="head"><button class="chip" style="${paint(k)}" data-a="brush" data-i="${i}" aria-pressed="${ui.brush === i}">${esc(k.label)}</button><span>${pl(cnt(k), 'day')}</span></div>`).join('')}</section>
    <section class="card stack"><div class="nums"><div><div class="big">${s.run}</div><span class="soft">${s.unit}s in a row now</span></div><div><div class="big">${s.best}</div><span class="soft">best ${s.unit} streak</span></div><div><div class="big">${pct(r)}</div><span class="soft">of your ${y} plan done</span></div><div><div class="big">${h.goal}</div><span class="soft">${h.goal === 1 ? 'day' : 'days'} a week is the goal</span></div></div>
      <div><h3>Streak badges, in ${s.unit}s</h3><div class="badges" style="margin-top:8px">${s.marks.map(m => `<span class="${s.best >= m ? 'got' : ''}" title="${s.best >= m ? 'Reached' : 'Not reached yet'}">${m}</span>`).join('')}</div></div>
      ${h.reward ? `<p><b>Reward:</b> ${esc(h.reward)}</p>` : ''}<button class="btn alt" data-a="edit" data-id="${esc(h.id)}">Edit habit</button></section></div></div>`;
  },

  journal() {
    const all = Object.keys(data.log).filter(d => data.log[d].note).sort().reverse();
    hero('Journal', all.length ? pl(all.length, 'day') + ' with a note.' : 'Notes you write on the Today page collect here.');
    return `<div class="card stack"><div><label for="q">Search your notes</label><input id="q" type="search" value="${esc(ui.q)}" placeholder="gym, sleep, rough…"></div><div id="list">${entries()}</div></div>`;
  },

  habits() {
    const hs = active(), old = data.habits.filter(h => h.archived);
    hero('Habits', `${hs.length} active.`, '<button class="btn" style="background:var(--gold);color:#17363d" data-a="new">Add a habit</button>');
    return `<div class="stack"><section class="card">${hs.map((h, i) => `<div class="row"><div><h3>${esc(h.name)}</h3><div class="soft">${h.goal === 7 ? 'Every day' : pl(h.goal, 'day') + ' a week'}. ${h.key.map(k => esc(k.label)).join(', ')}</div></div>
      <div class="chips"><button class="btn alt" data-a="up" data-id="${esc(h.id)}" aria-label="Move ${esc(h.name)} up" ${i ? '' : 'disabled'}>↑</button><button class="btn alt" data-a="down" data-id="${esc(h.id)}" aria-label="Move ${esc(h.name)} down" ${i < hs.length - 1 ? '' : 'disabled'}>↓</button><button class="btn alt" data-a="edit" data-id="${esc(h.id)}">Edit</button></div></div>`).join('') || '<p>No active habits.</p>'}</section>
      ${old.length ? `<section class="card"><h2>Archived</h2><p class="soft">Hidden from your day. Their history is kept in the sheet.</p>${old.map(h => `<div class="row keep"><h3>${esc(h.name)}</h3><button class="btn alt" data-a="restore" data-id="${esc(h.id)}">Restore</button></div>`).join('')}</section>` : ''}
      ${live() ? '<section class="card row keep"><div><h2>Connection</h2><p class="soft">Disconnecting only forgets the sheet on this device. The sheet itself is not touched.</p></div><button class="btn alt" data-a="leave">Disconnect</button></section>' : ''}</div>`;
  }
};
function entries() {
  const q = ui.q.trim().toLowerCase();
  const ds = Object.keys(data.log).filter(d => data.log[d].note && (!q || (data.log[d].note + ' ' + (data.log[d].mood || '') + ' ' + fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })).toLowerCase().includes(q))).sort().reverse();
  return ds.map(d => `<article class="entry"><button class="link" data-a="open" data-d="${d}">${fmt(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</button>${data.log[d].mood ? ` <span class="soft">${esc(data.log[d].mood)}</span>` : ''}<p>${esc(data.log[d].note)}</p></article>`).join('') || `<p class="soft">${q ? 'No note matches that.' : 'No notes yet.'}</p>`;
}
function connectView() {
  hero('Track your days in squares', 'Mark your habits, colour your year, and keep every bit of it in your own Google Sheet.');
  return `<form id="cf" class="card stack connect"><h2>Connect your Google Sheet</h2>
  <div><label for="cu">Web app link</label><input id="cu" type="url" value="${esc(conn?.url)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" spellcheck="false"></div>
  <div><label for="ck">Connection key</label><input id="ck" type="password" value="${esc(conn?.key)}" placeholder="From the Connect tab of your sheet" autocomplete="off"></div>
  <p class="err" role="alert">${esc(connErr)}</p>
  <div class="chips"><button class="btn" ${trying ? 'disabled' : ''}>${trying ? 'Connecting…' : 'Connect'}</button><button type="button" class="btn alt" data-a="demo">Try it with sample data</button></div>
  <p class="soft">Both are kept only in this browser. Your habits go straight between this browser and your own sheet.</p>
  <details><summary>Where do I get these?</summary><ol><li>Make a new Google Sheet and open Extensions, then Apps Script.</li><li>Paste in the file <a href="apps-script/Code.gs" target="_blank" rel="noopener">Code.gs</a> and save.</li><li>Choose <b>setup</b> in the toolbar, press Run, and allow access.</li><li>Press Deploy, New deployment, Web app. Execute as: Me. Who has access: Anyone.</li><li>Copy the web app link. The key is in the sheet's Connect tab.</li></ol></details></form>`;
}
async function connect() {
  const c = { url: $('#cu').value.trim(), key: $('#ck').value.trim() };
  conn = c; connErr = !sheetUrlOk(c.url) ? 'That link should start with https://script.google.com/macros/ and end with /exec.' : !c.key ? 'Enter the key from the Connect tab of your sheet.' : '';
  if (connErr) return render();
  trying = true; render();
  try {
    data = await call('getData'); trying = false; mode = 'live'; loaded = true; queue = []; failed = ''; fetchedAt = Date.now();
    connErr = store.set('connect', c) ? '' : 'x'; keep(); render();
    if (connErr) toast('This browser blocks storage, so you will need to connect again next time.');
  } catch (e) { trying = false; connErr = e.message; render(); }
}
function leave() {
  if (queue.length) return toast('Some changes are not in your sheet yet. Wait until they are saved.');
  ['connect', 'data', 'queue'].forEach(k => store.del(k));
  conn = null; mode = 'new'; loaded = false; data = { habits: [], log: {}, url: '' }; ui.tab = 'today'; render();
}
function render() {
  if (mode === 'new') { $('#nav').innerHTML = ''; $('#main').innerHTML = connectView(); sync(); return; }
  const f = document.activeElement?.dataset, scr = $('.scroll')?.scrollLeft;
  $('#nav').innerHTML = TABS.map(([k, n]) => `<button data-a="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${n}</button>`).join('');
  $('#main').innerHTML = views[ui.tab](); sync();
  if (scr && $('.scroll')) $('.scroll').scrollLeft = scr;
  /* Keep keyboard focus on the same control after redrawing. */
  if (f?.a) $$(`[data-a="${f.a}"]`).find(b => ['id', 'i', 'd', 'v'].every(k => b.dataset[k] === f[k]))?.focus({ preventScroll: true });
}

/* ---------- habit editor ---------- */
let draft;
function edit(h) {
  draft = h ? JSON.parse(JSON.stringify(h)) : { id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: '', goal: 7, key: KEY.map(k => ({ ...k })), why: '', reward: '', start: now(), archived: false, fresh: true };
  if (h) draft.key.forEach(k => k.was = k.label);
  form(); $('#dlg').showModal();
}
function form(msg = '') {
  const h = draft;
  $('#dlg').innerHTML = `<form class="stack" id="hf"><h2 id="dlgt">${h.fresh ? 'Add a habit' : 'Edit habit'}</h2>
  <div><label for="hn">Track my</label><input id="hn" maxlength="60" value="${esc(h.name)}" placeholder="Gym" list="ideas"><datalist id="ideas">${IDEAS.map(i => `<option value="${esc(i)}">`).join('')}</datalist></div>
  <div><label for="hg">Goal</label><select id="hg">${[7, 6, 5, 4, 3, 2, 1].map(n => `<option value="${n}" ${h.goal === n ? 'selected' : ''}>${n === 7 ? 'Every day' : pl(n, 'day') + ' a week'}</option>`).join('')}</select></div>
  <div><h3>Colour key</h3>${h.key.map((k, i) => `<div class="k"><input type="color" id="kc${i}" value="${k.color.toLowerCase()}" aria-label="Colour ${i + 1}"><input id="kl${i}" maxlength="24" value="${esc(k.label)}" aria-label="Meaning ${i + 1}" placeholder="Meaning"><select id="kk${i}" aria-label="How ${i + 1} counts">${Object.entries(KIND).map(([v, l]) => `<option value="${v}" ${k.kind === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button type="button" data-a="delkey" data-i="${i}" aria-label="Remove ${esc(k.label)}" ${h.key.length < 2 ? 'disabled' : ''}>×</button></div>`).join('')}
  ${h.key.length < 5 ? '<button type="button" class="link" data-a="addkey">Add a colour</button>' : ''}</div>
  <div><label for="hw">Why I'm doing this</label><input id="hw" maxlength="200" value="${esc(h.why)}"></div>
  <div><label for="hr">My reward</label><input id="hr" maxlength="200" value="${esc(h.reward)}"></div>
  <p class="err" role="alert">${esc(msg)}</p>
  <div class="head"><div class="chips"><button class="btn">Save habit</button><button type="button" class="btn alt" data-a="close">Cancel</button></div>${h.fresh ? '' : '<button type="button" class="link" data-a="archive">Archive</button>'}</div></form>`;
}
function readForm() {
  const c = s => s.replace(/[|=]/g, '/').trim();
  draft.name = $('#hn').value.trim(); draft.goal = +$('#hg').value; draft.why = $('#hw').value.trim(); draft.reward = $('#hr').value.trim();
  draft.key.forEach((k, i) => { k.color = $('#kc' + i).value.toUpperCase(); k.label = c($('#kl' + i).value); k.kind = $('#kk' + i).value; });
}
function saveForm() {
  readForm(); const ls = draft.key.map(k => k.label.toLowerCase());
  if (!draft.name) return form('Give the habit a name.');
  if (ls.some(l => !l)) return form('Give every colour a meaning, or remove it.');
  if (new Set(ls).size < ls.length) return form('Two colours have the same meaning. Make them different.');
  delete draft.fresh; change({ t: 'habit', habit: draft }, 50); $('#dlg').close(); render();
}

let undo = null, tt = 0;
function toast(msg, back) { undo = back; $('#toast').innerHTML = `<span>${esc(msg)}</span>${back ? '<button data-a="undo">Undo</button>' : ''}`; $('#toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('#toast').hidden = true, 5000); }
const byId = id => data.habits.find(h => h.id === id);
const setMonth = n => { const [y, m] = ui.month.split('-').map(Number); ui.month = iso(new Date(y, m - 1 + n, 1)).slice(0, 7); };
function archive(h, on) { change({ t: 'habit', habit: { ...h, archived: on } }, 50); }

const act = {
  tab: b => { ui.tab = b.dataset.v; scrollTo(0, 0); }, day: b => ui.date = b.dataset.d, now: () => ui.date = now(),
  open: b => { ui.date = b.dataset.d; ui.tab = 'today'; scrollTo(0, 0); },
  prevday: () => ui.date = add(ui.date, -1), nextday: () => { if (ui.date < now()) ui.date = add(ui.date, 1); },
  prevmonth: () => setMonth(-1), nextmonth: () => setMonth(1), prevyear: () => ui.year--, nextyear: () => ui.year++,
  mark: b => { const h = byId(b.dataset.id), l = h.key[b.dataset.i].label; change({ t: 'set', date: ui.date, id: h.id, v: opt(h, ui.date)?.label === l ? '' : l }); },
  mood: b => change({ t: 'day', date: ui.date, field: 'mood', v: data.log[ui.date]?.mood === b.dataset.v ? '' : b.dataset.v }),
  brush: b => ui.brush = +b.dataset.i,
  paint: b => { const h = byId(ui.habit), d = b.dataset.d, was = val(h, d), l = h.key[ui.brush].label, v = opt(h, d)?.label === l ? '' : l;
    change({ t: 'set', date: d, id: h.id, v }); toast(`${fmt(d, { day: 'numeric', month: 'short' })}: ${v || 'cleared'}`, () => change({ t: 'set', date: d, id: h.id, v: was })); },
  pick: b => { const v = b.dataset.v; ui.picks = ui.picks.includes(v) ? ui.picks.filter(x => x !== v) : [...ui.picks, v]; },
  addpicks: () => { ui.picks.forEach((name, i) => change({ t: 'habit', habit: { id: 'h' + Date.now().toString(36) + i, name, goal: 7, key: KEY.map(k => ({ ...k })), why: '', reward: '', start: now(), archived: false } }, 50)); ui.picks = []; },
  up: b => move(b.dataset.id, -1), down: b => move(b.dataset.id, 1),
  restore: b => archive(byId(b.dataset.id), false),
  undo: () => { undo?.(); undo = null; $('#toast').hidden = true; }
};
function move(id, n) { const a = active().map(h => h.id), i = a.indexOf(id), j = i + n; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; change({ t: 'order', ids: [...a, ...data.habits.filter(h => h.archived).map(h => h.id)] }); }
/* These do not redraw the page behind. */
const quiet = {
  new: () => edit(), edit: b => edit(byId(b.dataset.id)), close: () => { $('#dlg').close(); render(); },
  addkey: () => { readForm(); draft.key.push({ label: '', color: SWATCH.find(c => !draft.key.some(k => k.color === c)) || '#8FA7AD', kind: 'rest' }); form(); $('#kl' + (draft.key.length - 1)).focus(); },
  delkey: b => { readForm(); draft.key.splice(+b.dataset.i, 1); form(); },
  archive: () => { const h = byId(draft.id); archive(h, true); $('#dlg').close(); render(); toast(h.name + ' archived', () => archive(byId(h.id), false)); },
  leave, demo: () => { mode = 'sample'; connErr = ''; conn = null; data = sample(); loaded = true; render(); },
  reload: () => { tries = 0; flush(); load(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a; if (quiet[a]) return quiet[a](b); if (act[a]) { act[a](b); render(); } });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'hf') saveForm(); if (e.target.id === 'cf') connect(); });
document.addEventListener('change', e => { if (e.target.id === 'yh') { ui.habit = e.target.value; ui.brush = 0; render(); } });
document.addEventListener('input', e => {
  if (e.target.id === 'note') change({ t: 'day', date: ui.date, field: 'note', v: e.target.value }, 1200);
  if (e.target.id === 'q') { ui.q = e.target.value; $('#list').innerHTML = entries(); }
});
/* Back on the page: move on to the new day, and pick up edits made in the sheet. */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return flush();
  if (ui.today !== now()) { if (ui.date === ui.today) ui.date = now(); ui.today = now(); if (loaded && !busy()) render(); }
  if (Date.now() - fetchedAt > 60000) load();
});
addEventListener('online', () => { tries = 0; flush(); });
addEventListener('beforeunload', e => { if (queue.length) { flush(); e.preventDefault(); } });

/* ---------- start ---------- */
if (live()) {
  const cached = store.get('data');
  if (cached?.habits) { data = cached; loaded = true; render(); } else sync();
  load();
} else render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
