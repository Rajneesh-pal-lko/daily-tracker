import { useState } from 'react';
import { CALENDAR_SCRIPT, type CalendarInfo } from '@/lib/calendar';
import type { TrackerData } from '@/lib/types';
import { tracker } from '@/lib/use-tracker';

const SCRIPT = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/code.gs`;

/** Says whether plans go to Google Calendar by themselves, and how to get there. */
export function GoogleCalendar({ data, calendar, events, onEvents }: { data: TrackerData; calendar: CalendarInfo | null; events: boolean; onEvents: (on: boolean) => void }) {
  const old = (data.script ?? 1) < CALENDAR_SCRIPT;
  return (
    <section className="card stack" id="google-calendar"><div><h2>Google Calendar</h2>
      {old ? <p className="soft">Your plans can go to Google Calendar by themselves and remind you on your phone. Move a plan there and it moves here, and your other events show here too. This needs the new script in your sheet, once. Until then, every plan has an “Add to Google Calendar” button.</p>
        : calendar?.on ? <p className="soft">Connected. Every plan goes to your Google Calendar with its reminders. Move or rename it there and it changes here too.</p>
          : calendar ? <p className="soft">Your sheet has the new script, but Google Calendar is not allowed yet. Run <b>setup</b> once more in the script and allow the calendar.{calendar.reason && <> Google says: {calendar.reason}</>}</p>
            : <p className="soft">Asking your sheet…</p>}</div>
      {!old && calendar?.on && <label className="tick"><input type="checkbox" checked={events} onChange={e => onEvents(e.target.checked)} /><span>Show my other Google events here</span></label>}
      {old ? <Steps url={data.url} /> : !calendar?.on && <div className="chips"><button type="button" className="btn alt" onClick={() => tracker.retry()}>Check again</button></div>}
    </section>
  );
}

function Steps({ url }: { url: string }) {
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  /* Fetched when the steps open, because some browsers only copy right after a press. */
  const load = () => { if (!code) fetch(SCRIPT, { cache: 'no-store' }).then(r => (r.ok ? r.text() : '')).then(setCode, () => {}); };
  const copy = () => navigator.clipboard.writeText(code).then(() => setCopied(true), () => open(SCRIPT, '_blank', 'noopener'));
  return (
    <details onToggle={e => { if (e.currentTarget.open) load(); }}><summary>Show me how, it takes 3 minutes</summary><ol>
      <li>{url.startsWith('https://docs.google.com/') ? <a href={url} target="_blank" rel="noopener">Open your sheet</a> : 'Open your sheet'}, then Extensions, Apps Script.</li>
      <li><button type="button" className="btn alt" disabled={!code} onClick={copy}>{copied ? 'Copied' : 'Copy the new script'}</button> Select everything in Code.gs, paste over it and save.</li>
      <li>Choose <b>setup</b> in the toolbar, press Run, and allow Google Calendar. If Google says it has not verified the app, press Advanced and go on: it is your own script.</li>
      <li>Press Deploy, Manage deployments, the pencil. Under Version choose <b>New version</b>, then Deploy. Your link and key stay the same.</li>
      <li><button type="button" className="btn alt" onClick={() => tracker.retry()}>Check it</button> This card then says “Connected”.</li>
    </ol><p className="soft">Anyone who has both your link and your key can then see your calendar events too, so keep the key private.</p></details>
  );
}
