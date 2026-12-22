import type { TrackerState } from '@/lib/tracker';
import { tracker } from '@/lib/use-tracker';

export function SyncStatus({ state, onLeave }: { state: TrackerState; onLeave: () => void }) {
  const { mode, failed, waiting, loading, data } = state;
  if (mode === 'boot' || mode === 'new') return null;
  if (mode === 'sample') return <div id="sync"><span>Sample data, nothing is saved</span><button type="button" onClick={onLeave}>Connect my sheet</button></div>;
  const text = failed === 'save' ? 'Not in your sheet yet, retrying' : failed === 'load' ? 'Could not reach your sheet'
    : waiting ? 'Saving…' : loading ? 'Checking your sheet…' : 'Saved in your Google Sheet';
  return (
    <div id="sync">
      <span role="status" className={failed ? 'bad' : undefined}>{text}</span>
      <button type="button" onClick={() => tracker.retry()}>Refresh</button>
      {data.url.startsWith('https://docs.google.com/') && <a href={data.url} target="_blank" rel="noopener">Open sheet</a>}
    </div>
  );
}
