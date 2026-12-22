import { useState, type FormEvent } from 'react';
import { readConnectLink } from '@/lib/share';
import { isSheetUrl } from '@/lib/storage/sheet';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { Mark, Screen } from './ui';

const CODE = 'https://github.com/Rajneesh-pal-lko/daily-tracker/blob/main/apps-script/Code.gs';

export function Connect({ notify }: { notify: Notify }) {
  /* Filled in when this page was opened from another device's code. */
  const [given] = useState(() => readConnectLink(location.hash));
  const [url, setUrl] = useState(given?.url ?? '');
  const [key, setKey] = useState(given?.key ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const conn = { url: url.trim(), key: key.trim() };
    if (!isSheetUrl(conn.url)) return setError('That link should start with https://script.google.com/macros/ and end with /exec.');
    if (!conn.key) return setError('Enter the key from the Connect tab of your sheet.');
    setBusy(true); setError('');
    try {
      if (!(await tracker.connect(conn))) notify('This browser blocks storage, so you will need to connect again next time.');
      scrollTo(0, 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <Screen title="One square a day." text="Pick a few habits, colour a square when you do them, and watch your year fill up." band={<Mosaic />}>
      <div className="cols even">
      <section className="card stack">
        <h2>See how it works</h2>
        <p>Open a tracker with a year of made-up data. Tap anything you like, nothing is saved.</p>
        <div className="chips"><button type="button" className="btn" onClick={() => tracker.sample()}>Try it with sample data</button></div>
        <ul className="points"><li>One tap a day for each habit</li><li>One missed day does not break your streak</li><li>Your data stays in your own Google Sheet</li></ul>
      </section>
      <form className={given ? 'card stack given' : 'card stack'} onSubmit={submit} noValidate>
        <h2>{given ? 'Connect this device' : 'Connect your Google Sheet'}</h2>
        {given && <p>The details came from your other device. Press Connect only if you scanned your own code.</p>}
        <div><label htmlFor="url">Web app link</label><input id="url" type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" autoComplete="off" spellCheck={false} /></div>
        <div><label htmlFor="key">Connection key</label><input id="key" type="password" value={key} onChange={e => setKey(e.target.value)} placeholder="From the Connect tab of your sheet" autoComplete="off" /></div>
        <p className="err" role="alert">{error}</p>
        <div className="chips">
          <button className="btn" disabled={busy}>{busy ? 'Connecting…' : 'Connect'}</button>
        </div>
        <p className="soft">Both are kept only in this browser. Your habits go straight between this browser and your own sheet.</p>
        <details><summary>Where do I get these?</summary><ol>
          <li>Make a new Google Sheet and open Extensions, then Apps Script.</li>
          <li>Paste in the code from <a href={CODE} target="_blank" rel="noopener">Code.gs</a> and save.</li>
          <li>Choose <b>setup</b> in the toolbar, press Run, and allow access.</li>
          <li>Press Deploy, New deployment, Web app. Execute as: Me. Who has access: Anyone.</li>
          <li>Copy the web app link. The key is in the sheet&apos;s Connect tab.</li>
        </ol></details>
      </form>
      </div>
    </Screen>
  );
}

/* A made-up stretch of days, with the four marks: done, partly, missed and rest. */
const ROWS = [
  { color: '#FF7A59', days: 'DDDPDDRDDDDDDMDDRDDDPD' }, { color: '#4DB2FF', days: 'DPDDDDDDMDDDDDDDPDDDDD' }, { color: '#3CCB7F', days: 'MDDDPDDDDDRDDDDDDDDD' },
  { color: '#A78BFA', days: 'DDMDDDPDDDDDDPDDDDRD' }, { color: '#FF7EB6', days: 'PDDDDDDDDMDDDPDDDDDDD' },
];
const KINDS = { D: 'done', P: 'partly', M: 'missed', R: 'rest' } as const;

function Mosaic() {
  return <div className="mosaic" aria-hidden="true">{ROWS.flatMap(r => Array.from({ length: 24 }, (_, i) => {
    const kind = KINDS[r.days[i] as keyof typeof KINDS];
    return <Mark key={r.color + i} mark={kind && { label: '', color: r.color, kind }} />;
  }))}</div>;
}
