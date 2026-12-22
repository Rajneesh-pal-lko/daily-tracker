import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import vm from 'node:vm';
import { FakeCalendar, at, show } from './fake-calendar';

/* Runs the real apps-script/Code.gs against a small in-memory stand-in for Google Sheets. */
type Cell = string | number | Date;

class FakeTab {
  rows: Cell[][] = [];
  protections: { warningOnly: boolean }[] = [];
  private maxRows = 1000;
  private maxCols = 26;

  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return this.maxCols; }
  insertRowsAfter(_: number, n: number) { this.maxRows += n; }
  insertColumnsAfter(_: number, n: number) { this.maxCols += n; }
  insertRowBefore(r: number) { this.rows.splice(r - 1, 0, []); this.maxRows++; }
  deleteRow(r: number) { this.rows.splice(r - 1, 1); }
  getLastRow() { return this.rows.findLastIndex(r => r?.some(v => v !== '')) + 1; }
  getLastColumn() { return Math.max(0, ...this.rows.map(r => r.findLastIndex(v => v !== '') + 1)); }
  setFrozenRows() {} setFrozenColumns() {} hideColumns() {} hideRows() {} setColumnWidth() {} setConditionalFormatRules() {} hideSheet() {}

  getProtections() { return this.protections; }
  protect() {
    const p = { warningOnly: false, setDescription: () => p, setWarningOnly: (on: boolean) => { p.warningOnly = on; return p; } };
    this.protections.push(p);
    return p;
  }

  getRange(r: number, c: number, h = 1, w = 1) {
    if (r < 1 || c < 1 || h < 1 || w < 1 || r + h - 1 > this.maxRows || c + w - 1 > this.maxCols) throw new Error(`Range out of bounds: ${[r, c, h, w]}`);
    const range = {
      getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => this.rows[r - 1 + i]?.[c - 1 + j] ?? '')),
      getValue: () => range.getValues()[0]![0]!,
      setValues: (v: Cell[][]) => {
        if (v.length !== h || v.some(x => x.length !== w)) throw new Error('Wrong number of values for the range');
        v.forEach((line, i) => line.forEach((cell, j) => {
          if (typeof cell === 'string' && /^[=+]/.test(cell)) throw new Error('Text would run as a formula: ' + cell);
          while (this.rows.length < r + i) this.rows.push([]);
          const row = this.rows[r - 1 + i]!;
          while (row.length < c + j) row.push('');
          row[c - 1 + j] = typeof cell === 'string' && cell.startsWith("'") ? cell.slice(1) : cell;
        }));
        return range;
      },
      setValue: (v: Cell) => range.setValues([[v]]),
      setBackground: () => range, setFontColor: () => range, setFontWeight: () => range,
      setNumberFormat: () => range, setNumberFormats: () => range, setDataValidation: () => range,
    };
    return range;
  }
}

const builder = (): unknown => new Proxy({}, { get: (_, k) => (k === 'build' ? () => ({}) : () => builder()) });

/** With file, another version of the script. */
export function fakeSheet(file = 'apps-script/Code.gs') {
  const calendar = new FakeCalendar();
  const tabs: Record<string, FakeTab> = {};
  const book = {
    getSheetByName: (n: string) => tabs[n] ?? null,
    insertSheet: (n: string) => (tabs[n] = new FakeTab()),
    getSpreadsheetTimeZone: () => 'Asia/Kolkata',
    getUrl: () => 'https://docs.google.com/spreadsheets/d/test',
  };
  const context = vm.createContext({
    SpreadsheetApp: { ProtectionType: { SHEET: 'sheet' }, getActiveSpreadsheet: () => book, flush() {}, newDataValidation: builder, newConditionalFormatRule: builder },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      getUuid: randomUUID,
      parseDate: (s: string) => at(s),
      formatDate: (d: Date, _: string, how: string) => show(d, how),
    },
    CalendarApp: calendar.app(),
    Session: { getScriptTimeZone: () => 'Asia/Kolkata' },
    console: { log() {} },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text: string) => ({ text, setMimeType() { return this; } }) },
  });
  vm.runInContext(readFileSync(join(process.cwd(), file), 'utf8'), context);
  const setup = () => { vm.runInContext('setup()', context); };
  setup();

  const post = (contents: string): string => vm.runInContext('b => doPost({ postData: { contents: b } }).text', context)(contents);
  const key = () => String(tabs.Connect!.rows[0]![1]);
  return {
    post, setup, key, calendar,
    send: (fn: string, ops?: unknown) => JSON.parse(post(JSON.stringify({ key: key(), fn, ops }))),
    protections: () => Object.fromEntries(Object.entries(tabs).map(([name, t]) => [name, t.protections.map(p => p.warningOnly)])),
    habits: () => tabs.Habits!.rows,
    /** Log rows without the header and the hidden ID row. */
    log: () => tabs.Log!.rows.slice(2),
    logHeader: () => tabs.Log!.rows[0]!,
  };
}
