import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { connectLink, reminderLink } from '@/lib/share';
import { THEMES, savedTheme, setTheme } from '@/lib/theme';
import type { TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';
import type { CalendarInfo } from '@/lib/calendar';
import { GoogleCalendar } from './GoogleCalendar';
import { Screen } from './ui';

export function Settings({ data, now, live, calendar, events, onEvents, onLeave }: {
  data: TrackerData; now: string; live: boolean; calendar: CalendarInfo | null; events: boolean; onEvents: (on: boolean) => void; onLeave: () => void;
}) {
  const [time, setTime] = useState('21:00');
  const [theme, pick] = useState(savedTheme);

  return (
    <Screen title="Settings" text="Theme, reminder and connection.">
      <div className="cols even">
        <section className="card"><h2>Theme</h2><p className="soft">Saved on this device, so your phone can have a different one.</p>
          <div className="themes" role="group" aria-label="Theme">{THEMES.map(t => (
            <button type="button" key={t.id} aria-pressed={t.id === theme} onClick={() => { setTheme(t.id); pick(t.id); }}>
              <span className="swatch" data-theme={t.id} aria-hidden="true"><i /><i><i /><i /><i /></i></span><b>{t.name}</b><span className="soft">{t.about}</span>
            </button>))}</div></section>
        <div className="stack">
          <section className="card stack"><div><h2>Daily reminder</h2><p className="soft">Adds a repeating event to your Google Calendar, which then reminds you on your phone. Choose a time when you are always free.</p></div>
            <div className="chips"><input type="time" aria-label="Reminder time" value={time} onChange={e => setTime(e.target.value || '21:00')} /><a className="btn" href={reminderLink(now, time, location.href)} target="_blank" rel="noopener">Add to calendar</a></div></section>
          {live && <GoogleCalendar data={data} calendar={calendar} events={events} onEvents={onEvents} />}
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
