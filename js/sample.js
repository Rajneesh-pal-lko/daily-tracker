/* Demo data for the "Try it with sample data" button. Nothing here is saved. */
function sample() {
  const data = { habits: [], log: {}, url: '' }, entry = d => data.log[d] || (data.log[d] = { v: {} });
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, t = now(), y = +t.slice(0, 4), from = add(t, -355);
  const mk = (id, name, goal, why, reward, key = KEY) => ({ id, name, goal, why, reward, key: key.map(k => ({ ...k })), start: from, archived: false });
  data.habits = [
    mk('s1', 'Gym', 5, 'More energy through the day', 'New running shoes', [{ label: 'Full workout', color: '#6FAF8B', kind: 'done' }, { label: 'Short', color: '#F2C14E', kind: 'partly' }, { label: 'Skipped', color: '#E07A5F', kind: 'missed' }, { label: 'Rest', color: '#7FB4C9', kind: 'rest' }]),
    mk('s2', 'Drink 8 glasses of water', 7, '', ''), mk('s3', 'Read 10 pages', 7, 'Finish 12 books this year', 'A new bookshelf'), mk('s4', 'Sleep by 11 pm', 7, '', ''), mk('s5', 'No sugar', 6, '', 'Dinner out'), mk('s6', 'Side project', 4, '', '')];
  const p = [.68, .8, .74, .55, .7, .5], notes = ['Good session at the gym, felt strong on squats.', 'Slept late and it showed. Phone goes in the other room tonight.', 'Finished another book. Starting the next one tomorrow.', 'Busy day but kept the water going.', 'Long walk with family after dinner.', 'Skipped sugar even with cake in the office.'];
  let i = 0;
  for (let d = from; d <= t; d = add(d, 1), i++) { const e = entry(d), up = .12 * i / 355 - .04;
    data.habits.forEach((h, j) => { if (d === t && j > 2) return; const r = rnd(), q = p[j] + up, k = h.key; if (j === 0 && day(d).getDay() === 0) { e.v[h.id] = 'Rest'; return; } if (r > .985) return; e.v[h.id] = r < q ? k[0].label : r < q + .15 ? k[1].label : k[2].label; });
    if (d < t) { e.mood = MOODS[Math.min(4, Math.floor(rnd() * rnd() * 6))][0]; if (i % 9 === 4) e.note = notes[Math.floor(i / 9) % notes.length]; } }
  return data;
}
