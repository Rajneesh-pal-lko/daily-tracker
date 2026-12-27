import { GOALS_FROM, noteOp, parseNote, text, type Json } from './notes';
import { ownerOf } from './plan';
import type { Op, TrackerData } from './types';
import type { Wish } from './wishes';

/*
 * The workpad of a goal, a plan or something on the Next list: as much as you like about how to get there.
 * It has a row of its own next to the goals (see notes.ts). A device with an older version of the website, which
 * saves only the fields it knows, can then change the goal without losing what was written.
 */

/** A cell in Google Sheets holds 50,000 letters, and a line break or a quote takes two of them. */
export const MOST_IN_PAD = 20_000;

const rowId = (id: string) => `pad-${id}`;

/** Id of what it belongs to, and what was written. */
export function readPads(data: TrackerData): Record<string, string> {
  const pads: Record<string, string> = {};
  for (const date in data.log) {
    if (date < GOALS_FROM || date >= '2000-01-01') continue;
    const pad = (parseNote(data.log[date]?.note).pad ?? {}) as Json;
    if (text(pad.id) && text(pad.text)) pads[text(pad.id)] = text(pad.text);
  }
  return pads;
}

/** "removed" makes an older version of the website see that the day is taken, as with a wish. An empty pad keeps its day. */
export const padOp = (data: TrackerData, id: string, written: string): Op =>
  noteOp(data, rowId(id), 'Workpad', { pad: { id, text: written.slice(0, MOST_IN_PAD) }, removed: rowId(id) }, GOALS_FROM, ownerOf);

/** Something from the Next list keeps its workpad when it becomes a goal, a habit or a plan, and when it comes back. */
export const padIdOf = (wishes: Wish[], id: string) => wishes.find(w => w.grew?.id === id)?.id ?? id;

/** Headings to start from. */
export const PROMPTS = ['Why I want this', 'My strategy', 'First steps', 'What could stop me'];
export const withPrompt = (written: string, prompt: string) => `${written.trimEnd()}${written.trim() ? '\n\n' : ''}${prompt}:\n`.trimStart();
