'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { today } from './dates';
import { occasionOp, removeOccasionOp, type Occasion } from './occasions';
import { padOp } from './pads';
import { extrasOp, goalOp, readPlan, removeGoalOp, type Goal } from './plan';
import { Tracker } from './tracker';
import type { Habit } from './types';
import { readWishes, wishOp, withTask, type Wish } from './wishes';

export const tracker = new Tracker();

/* Each of these starts from the newest copy of what it changes. */
export function saveOccasion(o: Occasion, again?: number) {
  const { data } = tracker.getState(), wish = readWishes(data).find(w => w.id === o.id);
  tracker.change(wish ? wishOp(data, withTask(wish, o), again) : occasionOp(data, o, again), 50);
}
/** Puts it in Google Calendar once more, for when it was deleted there. */
export const sendAgain = (o: Occasion) => saveOccasion(o, Date.now());
export const removeOccasion = (id: string) => tracker.change(removeOccasionOp(tracker.getState().data, id), 50);
export const saveWish = (w: Wish) => tracker.change(wishOp(tracker.getState().data, w), 50);
/** Its row is one of a plan. */
export const removeWish = removeOccasion;
/** Called for every letter, so it waits for a pause before it goes to the sheet. */
export const savePad = (id: string, text: string) => tracker.change(padOp(tracker.getState().data, id, text), 1200);
export const saveGoal = (goal: Goal) => tracker.change(goalOp(tracker.getState().data, goal), 50);
export const removeGoal = (id: string) => tracker.change(removeGoalOp(tracker.getState().data, id), 50);
export const saveExtras = (habit: string, extras: Pick<Habit, 'monthly' | 'plant'>) => tracker.change(extrasOp(tracker.getState().data, habit, extras), 50);
export function editGoal(id: string, fn: (g: Goal) => Goal) {
  const goal = readPlan(tracker.getState().data).goals.find(g => g.id === id);
  if (goal) saveGoal(fn(goal));
}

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
