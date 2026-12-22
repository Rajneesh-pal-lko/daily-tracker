import type { TrackerState } from '@/lib/tracker';
import { tracker } from '@/lib/use-tracker';

export function SyncStatus({ state, onLeave }: { state: TrackerState; onLeave: () => void }) {
  const { mode, failed, waiting, loading } = state;
  if (mode === 'boot' || mode === 'new') return null;
  if (mode === 'sample') return <div className="sync"><span>Sample data</span><button type="button" onClick={onLeave}>Connect my sheet</button></div>;
  const text = failed === 'save' ? 'Not saved yet, retrying' : failed === 'load' ? 'Could not reach your sheet' : waiting ? 'Saving…' : loading ? 'Checking…' : 'Saved';
  return (
    <div className={failed ? 'sync bad' : 'sync'}>
      <span role="status">{text}</span>
      {failed && <button type="button" onClick={() => tracker.retry()}>Try now</button>}
    </div>
  );
}
