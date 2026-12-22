import type { CalendarInfo } from '../calendar';
import type { Op, TrackerData } from '../types';

/**
 * Where a tracker is kept. The screens know nothing beyond this interface, so a new
 * home for the data (for example a database with user accounts) is one new class.
 */
export interface TrackerStorage {
  load(): Promise<TrackerData>;
  /** Must be safe to repeat: after a lost connection the same changes are sent again. */
  save(ops: Op[]): Promise<void>;
  /** The person's calendar, when this store can reach one. */
  calendar?(): Promise<CalendarInfo>;
}
