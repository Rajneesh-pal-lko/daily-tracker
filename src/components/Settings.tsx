import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { plural } from '@/lib/constants';
import { connectLink, reminderLink } from '@/lib/share';
import type { Habit, TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import { Screen, paint } from './ui';

export function Settings({ data, now, live, onAdd, onEdit, onLeave }: {
  data: TrackerData; now: string; live: boolean; onAdd: () => void; onEdit: (h: Habit) => void; onLeave: () => void;
}) {
  const [time, setTime] = useState('21:00');
  const active = data.habits.filter(h => !h.archived), archived = data.habits.filter(h => h.archived);

  function move(i: number, by: number) {
    const ids = active.map(h => h.id), a = ids[i], b = ids[i + by];
    if (!a || !b) return;
    ids[i] = b; ids[i + by] = a;
    tracker.change({ t: 'order', ids: [...ids, ...archived.map(h => h.id)] });
  }

  return (
    <Screen title="Settings" text="Your habits, reminder and connection.">
      <div className="cols even">
        <section className="card" aria-label="Active habits">
          <div className="head"><h2>Habits</h2><button type="button" className="btn" onClick={onAdd}>Add a habit</button></div>
          {active.map((h, i) => (
            <div className="line" key={h.id}>
              <div className="named" style={paint(h.key[0]?.color)}><h3>{h.name}</h3><span className="soft">{h.goal === 7 ? 'Every day' : `${plural(h.goal, 'day')} a week`}</span></div>
              <div className="chips nowrap">
                <button type="button" className="btn alt" aria-label={`Move ${h.name} up`} disabled={!i} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="btn alt" aria-label={`Move ${h.name} down`} disabled={i === active.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="btn alt" aria-label={`Edit ${h.name}`} onClick={() => onEdit(h)}>Edit</button>
              </div>
            </div>
          ))}
          {!active.length && <p>No active habits.</p>}
          {archived.length > 0 && <><h2 className="later">Archived</h2><p className="soft">Hidden from your day. Their history is kept.</p>
            {archived.map(h => <div className="line" key={h.id}><h3>{h.name}</h3><button type="button" className="btn alt" onClick={() => tracker.change({ t: 'habit', habit: { ...h, archived: false } }, 50)}>Restore</button></div>)}</>}
        </section>
        <div className="stack">
          <section className="card stack"><div><h2>Daily reminder</h2><p className="soft">Adds a repeating event to your Google Calendar, which then reminds you on your phone. Choose a time when you are always free.</p></div>
            <div className="chips"><input type="time" aria-label="Reminder time" value={time} onChange={e => setTime(e.target.value || '21:00')} /><a className="btn" href={reminderLink(now, time, location.href)} target="_blank" rel="noopener">Add to calendar</a></div></section>
          {live && <OtherDevice />}
          {live && <section className="card stack"><h2>Google Sheet</h2>
            <div className="chips">
              {data.url.startsWith('https://docs.google.com/') && <a className="btn alt" href={data.url} target="_blank" rel="noopener">Open sheet</a>}
              <button type="button" className="btn alt" onClick={() => tracker.retry()}>Refresh</button>
              <button type="button" className="btn alt" onClick={onLeave}>Disconnect</button>
            </div><p className="soft">Everything is saved in your sheet. Disconnecting only forgets it on this device.</p></section>}
        </div>
      </div>
    </Screen>
  );
}

function OtherDevice() {
  const [shown, setShown] = useState(false);
  const path = useMemo(() => {
    const conn = shown && tracker.connection();
    if (!conn) return null;
    const qr = qrcode(0, 'M');
    qr.addData(connectLink(conn, location.href));
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { d, n };
  }, [shown]);

  return (
    <section className="card stack"><div><h2>Use it on your phone</h2><p className="soft">Scan a code with your phone camera and press Connect. No typing.</p></div>
      {path && <><svg className="qr" viewBox={`-4 -4 ${path.n + 8} ${path.n + 8}`} role="img" aria-label="Code to connect another device" shapeRendering="crispEdges"><path d={path.d} /></svg>
        <p className="soft">This code holds your private key. Don&apos;t photograph or share it.</p></>}
      <div className="chips"><button type="button" className="btn alt" onClick={() => setShown(!shown)}>{shown ? 'Hide code' : 'Show code'}</button></div>
    </section>
  );
}
