'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { today } from './dates';
import { planOp, readPlan, type Plan } from './plan';
import { Tracker } from './tracker';

export const tracker = new Tracker();

/** Changes goals or monthly habits, starting from the newest saved plan. */
export const changePlan = (fn: (p: Plan) => Plan) => tracker.change(planOp(fn(readPlan(tracker.getState().data))), 50);

export function useTracker() {
  const state = useSyncExternalStore(tracker.subscribe, tracker.getState, Tracker.bootState);

  useEffect(() => {
    tracker.start();
    /* Back on the page: send what is waiting, and pick up edits made in the sheet. */
    const visible = () => { if (document.hidden) void tracker.flush(); else tracker.refreshIfOlder(60_000); };
    const online = () => tracker.retry();
    const leaving = (e: BeforeUnloadEvent) => { if (tracker.getState().waiting) { void tracker.flush(); e.preventDefault(); } };
    document.addEventListener('visibilitychange', visible);
    addEventListener('online', online);
    addEventListener('beforeunload', leaving);
    return () => {
      document.removeEventListener('visibilitychange', visible);
      removeEventListener('online', online);
      removeEventListener('beforeunload', leaving);
    };
  }, []);

  return state;
}

/** Today's date, moving on when the page is opened again after midnight. */
export function useToday() {
  const [now, setNow] = useState(today);
  useEffect(() => {
    const check = () => setNow(today());
    document.addEventListener('visibilitychange', check);
    const id = setInterval(check, 60_000);
    return () => { document.removeEventListener('visibilitychange', check); clearInterval(id); };
  }, []);
  return now;
}

/** The part of the address after #, so the Back button moves between screens. */
export function useHash() {
  return useSyncExternalStore(onHash, () => location.hash, () => '');
}
function onHash(fn: () => void) {
  addEventListener('hashchange', fn);
  return () => removeEventListener('hashchange', fn);
}
