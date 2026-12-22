import { useState, type FormEvent } from 'react';
import { isSheetUrl } from '@/lib/storage/sheet';
import { tracker } from '@/lib/use-tracker';
import type { Notify } from './App';
import { Hero, Screen } from './ui';

const CODE = 'https://github.com/Rajneesh-pal-lko/daily-tracker/blob/main/apps-script/Code.gs';

export function Connect({ notify }: { notify: Notify }) {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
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
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <Screen hero={<Hero title="Track your days in squares" text="Mark your habits, colour your year, and keep every bit of it in your own Google Sheet." />}>
      <form className="card stack connect" onSubmit={submit} noValidate>
        <h2>Connect your Google Sheet</h2>
        <div><label htmlFor="url">Web app link</label><input id="url" type="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" autoComplete="off" spellCheck={false} /></div>
        <div><label htmlFor="key">Connection key</label><input id="key" type="password" value={key} onChange={e => setKey(e.target.value)} placeholder="From the Connect tab of your sheet" autoComplete="off" /></div>
        <p className="err" role="alert">{error}</p>
        <div className="chips">
          <button className="btn" disabled={busy}>{busy ? 'Connecting…' : 'Connect'}</button>
          <button type="button" className="btn alt" onClick={() => tracker.sample()}>Try it with sample data</button>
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
    </Screen>
  );
}
