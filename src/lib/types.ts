import type { Plant } from './species';

/** How a colour counts towards the goal. */
export type Kind = 'done' | 'partly' | 'missed' | 'rest';

export interface KeyColor {
  label: string;
  color: string;
  kind: Kind;
  /** The label before an edit, so days already logged can be renamed. */
  was?: string;
}

export interface Habit {
  id: string;
  name: string;
  /** Days per week, 1 to 7. */
  goal: number;
  /** Days per month, for a habit that is not counted per week. Kept in the plan, not with the habit. */
  monthly?: number;
  /** What it is in the garden, when chosen by hand. Kept in the plan too. */
  plant?: Plant;
  key: KeyColor[];
  why: string;
  reward: string;
  /** yyyy-mm-dd */
  start: string;
  archived: boolean;
}

export interface Day {
  /** Habit id to colour label. */
  v: Record<string, string>;
  mood?: string;
  note?: string;
  /** Id of a habit to what was left undone: this day, or the week or month it is in. Worked out by viewOf, never saved. */
  missed?: Map<string, 'day' | 'week' | 'month'>;
}

export interface TrackerData {
  habits: Habit[];
  /** yyyy-mm-dd to what happened that day. */
  log: Record<string, Day>;
  /** Link to the sheet, when there is one. */
  url: string;
  /** Version of the script in the sheet. The first one does not say. */
  script?: number;
}

/** Every change to the tracker is one of these. Applying one twice gives the same result. */
export type Op =
  | { t: 'set'; date: string; id: string; v: string }
  | { t: 'day'; date: string; field: 'mood' | 'note'; v: string }
  | { t: 'habit'; habit: Habit }
  | { t: 'order'; ids: string[] };
