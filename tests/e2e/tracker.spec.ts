import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { fakeSheet } from '../support/fake-sheet';

const LINK = 'https://script.google.com/macros/s/AB_c-1/exec';

async function open(context: BrowserContext, sheet: ReturnType<typeof fakeSheet>) {
  const net = { down: false };
  await context.route('https://script.google.com/**', r => (net.down ? r.abort() : r.fulfill({
    headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: sheet.post(r.request().postData() ?? ''),
  })));
  return net;
}
async function connect(page: Page, key: string) {
  await page.goto('./');
  await page.getByLabel('Web app link').fill(LINK);
  await page.getByLabel('Connection key').fill(key);
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
}
const saved = (page: Page) => expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 15_000 });
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name }).click();
const goals = async (page: Page) => { await tab(page, 'Habits'); await page.getByRole('group', { name: 'Habits or goals' }).getByRole('button', { name: 'Goals' }).click(); };
const settings = (page: Page) => page.getByRole('button', { name: 'Settings', exact: true }).click();
const tap = (page: Page, habit: string) => page.getByRole('button', { name: `Mark ${habit}: ` }).click();
async function choose(page: Page, habit: string, name: string) {
  await page.getByRole('button', { name: `Other choices for ${habit}` }).click();
  await page.getByRole('group', { name: `Choices for ${habit}` }).getByRole('button', { name, exact: true }).click();
}

test.beforeEach(({ page }) => { page.on('pageerror', e => { throw e; }); });

test('a year of habits: connect, mark, edit, lose the connection, read back', async ({ page, context }) => {
  const sheet = fakeSheet(), net = await open(context, sheet);

  await connect(page, 'wrong');
  await expect(page.getByText('key is not right')).toBeVisible();
  await page.getByLabel('Connection key').fill(sheet.key());
  await page.getByRole('button', { name: 'Connect', exact: true }).click();

  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'No sugar', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 2 habits' }).click();
  await tap(page, 'Gym');
  await page.getByRole('group', { name: 'Mood' }).getByRole('button', { name: 'Good', exact: true }).click();
  await page.getByLabel('One line about it').fill('=1+1 <b>hi</b>');
  await saved(page);
  expect(sheet.habits().slice(1).map(r => r[1])).toEqual(['Gym', 'No sugar']);
  expect(sheet.log()[0]!.slice(1, 4)).toEqual(['Good', '=1+1 <b>hi</b>', 'Done']);

  net.down = true;
  await page.getByRole('button', { name: 'Previous week' }).click();
  await choose(page, 'No sugar', 'Partly');
  await expect(page.getByText('Not saved yet, retrying')).toBeVisible();
  net.down = false;
  await saved(page);
  expect(sheet.log()).toHaveLength(2);
  expect(sheet.log()[0]![4]).toBe('Partly');

  await tab(page, 'Habits');
  await page.getByRole('button', { name: 'Edit Gym' }).click();
  await page.getByLabel('Meaning 1').fill('Partly');
  await page.getByRole('button', { name: 'Save habit' }).click();
  await expect(page.getByText('same meaning')).toBeVisible();
  await page.getByLabel('Meaning 1').fill('Full workout');
  await page.getByRole('button', { name: 'Save habit' }).click();
  await page.getByRole('button', { name: 'Move Gym down' }).click();
  await saved(page);
  expect(sheet.log()[1]![3]).toBe('Full workout');
  expect(sheet.habits()[1]![1]).toBe('No sugar');

  await tab(page, 'Year');
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'No sugar' }).click();
  await page.locator('.grid .now').click();
  await saved(page);
  expect(sheet.log()[1]![4]).toBe('Done');
  await page.getByRole('button', { name: 'Undo' }).click();
  await saved(page);
  expect(sheet.log()[1]![4]).toBe('');

  sheet.log()[1]![4] = 'not done';
  await settings(page);
  await page.getByRole('button', { name: 'Refresh' }).click();
  await saved(page);
  await page.goBack();
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'No sugar' }).click();
  await expect(page.locator('.grid .now')).toHaveAttribute('aria-label', /Not done/);

  await page.reload();
  await saved(page);
  await tab(page, 'Today');
  await expect(page.getByLabel('One line about it')).toHaveValue('=1+1 <b>hi</b>');

  await settings(page);
  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByLabel('Connection key')).toHaveValue('');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('opens without internet after one visit, and saves once it is back', async ({ page, context }) => {
  const sheet = fakeSheet(), net = await open(context, sheet);
  await connect(page, sheet.key());
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 1 habit' }).click();
  await saved(page);
  await page.evaluate(() => navigator.serviceWorker.ready);

  net.down = true;
  await context.setOffline(true);
  await page.reload();
  await tap(page, 'Gym');
  await expect(page.getByText('Not saved yet, retrying')).toBeVisible();
  net.down = false;
  await context.setOffline(false);
  await saved(page);
  expect(sheet.log()[0]![3]).toBe('Done');
});

test('sample data: every screen works and nothing is wider than the page', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample data' }).click();
  for (const name of ['Today', 'Habits', 'Next', 'Plans', 'Garden', 'Month', 'Year', 'Progress', 'Journal']) {
    await tab(page, name);
    await expect(page.getByRole('navigation').getByRole('button', { name })).toHaveAttribute('aria-current', 'page');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
  }
  await settings(page);
  await expect(page.getByRole('link', { name: 'Add to calendar' })).toHaveAttribute('href', /^https:\/\/calendar\.google\.com\//);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: test.info().outputPath('Settings.png') });
  await tab(page, 'Year');
  await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Gym' }).click();
  await page.screenshot({ path: test.info().outputPath('Habit.png'), fullPage: true });
  await tab(page, 'Journal');
  await page.getByLabel('Search your notes').fill('squats');
  await expect(page.locator('.entry').first()).toContainText('squats');
  expect(problems).toEqual([]);
});

test('month: each tap on a square moves to the next colour, and undo takes it back', async ({ page, context }) => {
  const sheet = fakeSheet();
  await open(context, sheet);
  await connect(page, sheet.key());
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 1 habit' }).click();
  await tab(page, 'Month');
  const square = page.getByRole('button', { name: /^Gym, 1 / });
  for (const label of ['Done', 'Partly', 'Not done', 'blank', 'Done']) {
    await square.click();
    await expect(square).toHaveAccessibleName(new RegExp(`: ${label}$`));
  }
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(square).toHaveAccessibleName(/: blank$/);
  await square.click();
  await saved(page);
  expect(sheet.log()[0]![3]).toBe('Done');
});

test('start date: an empty day turns into not done after two days, and a habit can start later', async ({ page, context }) => {
  const sheet = fakeSheet();
  await withGym(page, context, sheet);
  const start = page.getByLabel('Start date'), dialog = page.getByRole('dialog');
  await tab(page, 'Habits');
  await page.getByRole('button', { name: 'Edit Gym' }).click();
  await expect(start).toHaveValue('2026-12-22');
  await start.fill('');
  await dialog.getByRole('button', { name: 'Save habit' }).click();
  await expect(dialog.getByText('Choose the day it starts.')).toBeVisible();
  await start.fill('2026-12-18');
  await dialog.getByRole('button', { name: 'Save habit' }).click();

  /* It is the 22nd: the 21st is still open, the 20th is not. */
  await tab(page, 'Today');
  await expect(page.getByText('One square is still blank from yesterday. Tomorrow it counts as not done.')).toBeVisible();
  await tab(page, 'Month');
  const square = (d: number) => page.getByRole('button', { name: new RegExp(`^Gym, ${d} Dec`) });
  for (const [d, text] of [[17, 'blank'], [18, 'Not done, left empty'], [20, 'Not done, left empty'], [21, 'blank']] as const) await expect(square(d)).toHaveAccessibleName(new RegExp(`: ${text}$`));
  for (const text of ['Done', 'Partly', 'Not done', 'Done']) { await square(19).click(); await expect(square(19)).toHaveAccessibleName(new RegExp(`: ${text}$`)); }
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(square(19)).toHaveAccessibleName(/: Not done$/);

  await page.getByRole('button', { name: /^20 December, 0% done/ }).click();
  const tile = page.getByRole('article', { name: 'Gym' });
  await expect(tile).toContainText('Not done, left empty');
  await tap(page, 'Gym');
  await expect(tile).toContainText('Done');
  await saved(page);
  /* Only what was marked by hand is in the sheet. */
  expect(sheet.log().map(r => r[3])).toEqual(['Not done', 'Done']);
  expect(sheet.habits()[1]![6]).toBeTruthy();

  await tab(page, 'Habits');
  await page.getByRole('button', { name: 'Add a habit' }).click();
  await dialog.getByLabel('Track my').fill('Run');
  await start.fill('2027-01-01');
  await dialog.getByRole('button', { name: 'Save habit' }).click();
  await expect(page.getByRole('article', { name: 'Run' })).toContainText('Every day, from Fri 1 January 2027');
  await tab(page, 'Today');
  await page.getByRole('button', { name: 'Back to today' }).click();
  await expect(page.getByText('Starting later: Run on Fri 1 January 2027.')).toBeVisible();
  await expect(page.getByText('0 of 1 coloured in')).toBeVisible();
  await saved(page);

  await page.clock.setFixedTime('2027-01-03T10:00:00');
  await page.reload();
  await expect(page.getByRole('article', { name: 'Run' })).toBeVisible();
  await expect(page.getByText('Starting later')).toHaveCount(0);
  await tab(page, 'Month');
  await expect(page.getByRole('button', { name: /^Run, 1 Jan/ })).toHaveAccessibleName(/: Not done, left empty$/);
});

test('weeks and months: one below its number can be filled in the next day, and then counts as not done', async ({ page, context }) => {
  const sheet = fakeSheet(), dialog = page.getByRole('dialog');
  await withGym(page, context, sheet);
  await tab(page, 'Habits');
  await page.getByRole('button', { name: 'Edit Gym' }).click();
  await dialog.getByRole('button', { name: 'Weekly' }).click();
  await dialog.getByLabel('Start date').fill('2026-12-14');
  await expect(dialog.getByText('A week below its number turns into “Not done” after 2 days, so on Tuesday.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Save habit' }).click();
  const gym = page.getByRole('article', { name: 'Gym' });
  await expect(gym.getByRole('img', { name: 'The last 8 weeks, 1 not done' })).toBeVisible();
  await tab(page, 'Today');
  await tap(page, 'Gym');
  await saved(page);

  /* Monday: the week of the 21st is over with 1 of 3, and can still be filled in. */
  await page.clock.setFixedTime('2026-12-28T10:00:00');
  await page.reload();
  await expect(page.getByText('Gym: 1 of 3 last week. Tomorrow that counts as not done.')).toBeVisible();
  await page.getByRole('button', { name: 'Fill in what you forgot' }).click();
  await expect(gym).toContainText('1 of 3 this week');
  await expect(gym).not.toContainText('not done');

  await page.clock.setFixedTime('2026-12-29T10:00:00');
  await page.reload();
  await expect(page.getByText('last week. Tomorrow')).toHaveCount(0);
  await tab(page, 'Month');
  const square = (d: number) => page.getByRole('button', { name: new RegExp(`^Gym, ${d} Dec`) });
  await expect(square(26)).toHaveAccessibleName(/: blank$/);
  await expect(square(27)).toHaveAccessibleName(/: Not done this week$/);
  await page.getByRole('button', { name: /^26 December/ }).click();
  await expect(gym).toContainText('1 of 3 this week, not done');
  await tap(page, 'Gym');
  await page.getByRole('button', { name: /^Friday 25 December/ }).click();
  await tap(page, 'Gym');
  await expect(gym).toContainText('Done');
  await saved(page);
  expect(sheet.log().map(r => r[3])).toEqual(['Done', 'Done', 'Done']);
  await tab(page, 'Month');
  await expect(square(27)).toHaveAccessibleName(/: blank$/);
});

test('goals: planted, watered by a habit and a task, kept in the sheet', async ({ page, context }) => {
  const sheet = fakeSheet();
  await open(context, sheet);
  await connect(page, sheet.key());
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 1 habit' }).click();
  await goals(page);
  await page.getByRole('button', { name: 'Plant a goal' }).click();
  await page.getByRole('group', { name: 'What kind of goal' }).getByRole('button', { name: 'My own dates' }).click();
  await page.getByLabel('I want to').fill('Run 10 km');
  await page.getByRole('group', { name: 'Habits that water it' }).getByRole('button', { name: 'Gym' }).click();
  await page.getByRole('button', { name: 'Add a task' }).click();
  await page.getByRole('textbox', { name: 'Task 1' }).fill('Buy shoes');
  await page.getByRole('group', { name: 'How long' }).getByRole('button', { name: '30 days' }).click();
  await page.getByRole('group', { name: 'Plant' }).getByRole('button', { name: 'Banyan' }).click();
  await page.getByRole('button', { name: 'Plant it' }).click();
  const card = page.getByRole('article', { name: 'Run 10 km' });
  await expect(card).toContainText('0 of 29 waterings');

  await tab(page, 'Today');
  await tap(page, 'Gym');
  await expect(page.getByText('Watered: Run 10 km, 3% grown')).toBeVisible();
  await goals(page);
  await card.getByLabel('Buy shoes').check();
  await expect(card).toContainText('4 of 29 waterings');

  await page.getByRole('group', { name: 'Habits or goals' }).getByRole('button', { name: 'Habits' }).click();
  await page.getByRole('button', { name: 'Edit Gym' }).click();
  await page.getByRole('group', { name: 'How often' }).getByRole('button', { name: 'Monthly' }).click();
  await page.getByLabel('Days a month').selectOption('10');
  await page.getByRole('group', { name: 'Plant' }).getByRole('button', { name: 'Maple' }).click();
  await page.getByRole('button', { name: 'Save habit' }).click();
  await expect(page.getByText('1 of 10 this month')).toBeVisible();
  await saved(page);

  await page.evaluate(() => localStorage.removeItem('dailytracker.data'));
  await page.reload();
  await expect(page.getByRole('region', { name: 'Monthly' })).toContainText('1 of 10 this month');
  await page.getByRole('button', { name: 'Edit Gym' }).click();
  await expect(page.getByRole('button', { name: 'Maple' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await goals(page);
  await expect(card).toContainText('4 of');
  await tab(page, 'Journal');
  await expect(page.getByText('No notes yet.')).toBeVisible();
});

test('a daily goal is ticked on Today, and starts again the next morning', async ({ page, context }) => {
  const sheet = fakeSheet();
  await open(context, sheet);
  await page.clock.setFixedTime('2027-03-05T10:00:00');
  await connect(page, sheet.key());
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 1 habit' }).click();
  await goals(page);
  await page.getByRole('region', { name: 'Daily' }).getByRole('button', { name: 'Finish one important task' }).click();
  await page.getByRole('button', { name: 'Plant it' }).click();
  await tab(page, 'Today');
  const goal = page.getByRole('article', { name: 'Finish one important task' });
  await expect(goal).toContainText('1 to go today.');
  await goal.getByRole('checkbox').check();
  await expect(goal).toContainText('Done for today.');
  await saved(page);

  await page.clock.setFixedTime('2027-03-06T07:00:00');
  await page.reload();
  await expect(goal).toContainText('1 to go today.');
  await expect(goal.getByRole('checkbox')).not.toBeChecked();
  await tab(page, 'Garden');
  await expect(page.getByRole('button', { name: /^Finish one important task: 0%, reached 1×/ })).toBeVisible();
});

/** A tracker with one habit, on 22 December 2026 at ten in the morning. */
async function withGym(page: Page, context: BrowserContext, sheet: ReturnType<typeof fakeSheet>) {
  const net = await open(context, sheet);
  await page.clock.setFixedTime('2026-12-22T10:00:00');
  await connect(page, sheet.key());
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 1 habit' }).click();
  await saved(page);
  return net;
}

test('plans: a trip and a task show on their days, count down, and are kept by the first script too', async ({ page, context }) => {
  const sheet = fakeSheet('tests/support/old/Code-1.gs');
  await withGym(page, context, sheet);
  await tab(page, 'Plans');
  await page.getByRole('region', { name: 'Start with' }).getByRole('button', { name: /^Trip/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save plan' }).click();
  await expect(dialog.getByText('Give it a name.')).toBeVisible();
  await dialog.getByLabel('What is it?').fill('Trip to Goa');
  await dialog.getByLabel('First day').fill('2026-12-30');
  await expect(dialog.getByLabel('Last day')).toHaveValue('2026-12-30');
  await dialog.getByLabel('Last day').fill('2027-01-03');
  await dialog.getByRole('button', { name: '+ Pack bags' }).click();
  await dialog.getByRole('button', { name: 'Save plan' }).click();

  const trip = page.getByRole('article', { name: 'Trip to Goa' });
  await expect(trip).toContainText('Wed 30 December to Sun 3 January 2027');
  await expect(trip).toContainText('in 8 days');
  await expect(trip.getByRole('link', { name: 'Add to Google Calendar' })).toHaveAttribute('href', /dates=20261230%2F20270104/);
  await trip.getByLabel('Pack bags').check();

  await page.getByRole('button', { name: 'Next month' }).click();
  await page.getByRole('button', { name: 'Saturday 2 January, 1 plan' }).click();
  await expect(page.getByRole('region', { name: 'Calendar' }).getByRole('listitem')).toHaveText('Trip to Goa');
  await page.getByRole('button', { name: 'Tuesday 5 January' }).click();
  await page.getByRole('button', { name: 'Add a plan for this day' }).click();
  await dialog.getByRole('button', { name: 'Task' }).click();
  await dialog.getByLabel('What do you have to do?').fill('Pay the fee');
  await expect(dialog.getByLabel('Date')).toHaveValue('2027-01-05');
  await dialog.getByRole('button', { name: 'Save plan' }).click();
  await saved(page);

  await page.clock.setFixedTime('2027-01-02T09:00:00');
  await page.evaluate(() => localStorage.removeItem('dailytracker.data'));
  await page.reload();
  await tab(page, 'Today');
  await expect(page.getByRole('region', { name: 'Plans for this day' }).getByRole('article')).toContainText('Day 4 of 5');
  await expect(page.getByRole('region', { name: 'Tasks' }).getByRole('article')).toContainText('Pay the fee');
  await tab(page, 'Month');
  await expect(page.getByRole('button', { name: '2 January, nothing marked, Trip to Goa' })).toBeVisible();

  await page.clock.setFixedTime('2027-01-07T09:00:00');
  await page.reload();
  await tab(page, 'Today');
  const fee = page.getByRole('article', { name: 'Pay the fee' });
  await expect(fee).toContainText('2 days late');
  await fee.getByRole('checkbox', { name: 'Pay the fee is done' }).check();
  await expect(fee).toContainText('Done');
  await tab(page, 'Plans');
  await page.getByText('Earlier (1)').click();
  await expect(trip.getByLabel('Pack bags')).toBeChecked();
  await trip.getByRole('button', { name: 'Edit Trip to Goa' }).click();
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(trip).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await saved(page);
  await expect(page.getByText('Earlier (1)')).toBeVisible();
  expect(sheet.calendar.events).toEqual([]);
});

test('Google Calendar: plans go there with reminders, and changes and events come back', async ({ page, context }) => {
  const sheet = fakeSheet(), day = (n: number) => new Date(Date.now() + 19_800_000 + n * 864e5).toISOString().slice(0, 10);
  const at = (d: string, time = '00:00') => new Date(`${d}T${time}:00+05:30`);
  sheet.calendar.createEvent('Dentist', at(day(2), '10:00'), at(day(2), '11:00'));
  await open(context, sheet);
  await connect(page, sheet.key());
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 1 habit' }).click();
  await tab(page, 'Plans');
  await expect(page.getByRole('article', { name: 'Dentist' })).toContainText('From Google Calendar');
  await page.getByRole('button', { name: 'Add a plan', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Function' }).click();
  await dialog.getByLabel('What is it?').fill('Wedding');
  await dialog.getByLabel('First day').fill(day(5));
  await dialog.getByLabel('Time').fill('18:30');
  await dialog.getByRole('group', { name: 'Remind me' }).getByRole('button', { name: 'The evening before' }).click();
  await dialog.getByRole('button', { name: 'Save plan' }).click();
  const wedding = page.getByRole('article', { name: /^Wedding/ });
  await expect(wedding).toContainText('In Google Calendar');
  const event = sheet.calendar.events[1]!;
  expect(event).toMatchObject({ title: 'Wedding', start: at(day(5), '18:30'), reminders: [60] });

  event.setTime(at(day(6), '20:00'), at(day(6), '21:00'));
  await settings(page);
  await page.getByRole('button', { name: 'Refresh' }).click();
  await tab(page, 'Plans');
  await expect(wedding).toContainText('8 pm');
  await expect(wedding).toContainText('in 6 days');

  event.deleteEvent();
  await settings(page);
  await page.getByRole('button', { name: 'Refresh' }).click();
  await tab(page, 'Plans');
  await wedding.getByRole('button', { name: 'Add it now' }).click();
  await expect(wedding).toContainText('In Google Calendar', { timeout: 10_000 });
  await expect(wedding.getByRole('button', { name: 'Add it now' })).toHaveCount(0);
  expect(sheet.calendar.events).toHaveLength(2);

  await settings(page);
  await page.getByLabel('Show my other Google events here').uncheck();
  await tab(page, 'Plans');
  await expect(page.getByRole('article', { name: 'Dentist' })).toHaveCount(0);
  await wedding.getByRole('button', { name: 'Edit Wedding' }).click();
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await saved(page);
  await expect.poll(() => sheet.calendar.events.map(e => e.title)).toEqual(['Dentist']);
});

test('Google Calendar: the steps for a sheet with the first script, and what to do when it is not allowed', async ({ page, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const old = fakeSheet('tests/support/old/Code-1.gs');
  await withGym(page, context, old);
  await settings(page);
  await page.getByText('Show me how').click();
  await page.getByRole('button', { name: 'Copy the new script' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('function calendar_()');

  /* The same sheet, now with the new script, but without permission for the calendar. */
  const next = fakeSheet();
  next.calendar.allowed = false;
  await open(context, next);
  await page.evaluate(k => localStorage.setItem('dailytracker.connect', JSON.stringify({ url: 'https://script.google.com/macros/s/AB_c-1/exec', key: k })), next.key());
  await page.reload();
  await expect(page.getByText('Google Calendar is not allowed yet')).toBeVisible();
  next.calendar.allowed = true;
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByText('Connected. Every plan goes to your Google Calendar')).toBeVisible();
});

test('next: a list is added at once, gets dates, and turns into a goal and a habit', async ({ page, context }) => {
  const sheet = fakeSheet('tests/support/old/Code-1.gs');
  await withGym(page, context, sheet);
  await tab(page, 'Next');
  const add = page.getByLabel('Add something for later'), dialog = page.getByRole('dialog'), someday = page.getByRole('region', { name: 'Someday' });
  const card = (name: string) => page.getByRole('article', { name, exact: true });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What’s next'); // Today has the same field
  await add.evaluate((el, list) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text', list);
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  }, '1- Finish the cloud course\n2- Learn how to add payments\n3- 15 min workout');
  await expect(page.getByText('3 things added')).toBeVisible();
  await expect(someday.getByRole('heading', { level: 4 })).toHaveText(['Finish the cloud course', 'Learn how to add payments', '15 min workout']);

  await page.getByRole('group', { name: 'By when' }).getByRole('button', { name: /^This week/ }).click();
  await add.fill('Send the form');
  await add.press('Enter');
  await expect(add).toHaveValue('');
  await expect(page.getByRole('region', { name: 'Next 7 days' }).getByRole('article')).toContainText('To do, by Sun 27 December');
  await expect(card('Send the form')).toContainText('5 days left');

  /* A date and small steps for something that had none. */
  await card('Learn how to add payments').getByRole('button', { name: 'Edit' }).click();
  await dialog.getByRole('button', { name: 'My own date' }).click();
  await dialog.getByLabel('Last day').fill('');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Choose a date, or pick Someday.')).toBeVisible();
  await dialog.getByLabel('Last day').fill('2027-02-10');
  await dialog.getByRole('button', { name: '+ Add a step' }).click();
  await dialog.getByLabel('To do 1', { exact: true }).fill('Make a test account');
  await dialog.getByRole('button', { name: '+ Add a step' }).click();
  await dialog.getByLabel('To do 2', { exact: true }).fill('Take one test payment');
  await dialog.getByLabel('Note').fill('Read https://example.com/docs first');
  await dialog.getByRole('button', { name: 'Save' }).click();
  const payments = card('Learn how to add payments');
  await expect(payments).toContainText('To learn, by Wed 10 February 2027');
  await expect(payments.getByRole('link', { name: 'example.com/docs' })).toHaveAttribute('href', 'https://example.com/docs');
  await expect(payments.getByRole('link', { name: 'Add to Google Calendar' })).toHaveAttribute('href', /dates=20270210%2F20270211/);
  await payments.getByLabel('Make a test account').check();

  /* It becomes a goal, with everything that was known. */
  await payments.getByRole('button', { name: 'Start Learn how to add payments' }).click();
  await payments.getByRole('button', { name: /^A goal/ }).click();
  await expect(dialog.getByLabel('I want to')).toHaveValue('Learn how to add payments');
  await expect(dialog.getByLabel('Finish')).toHaveValue('2027-02-10');
  await expect(dialog.getByRole('textbox', { name: 'Task 2' })).toHaveValue('Take one test payment');
  await dialog.getByRole('button', { name: 'Plant it' }).click();
  await expect(page.getByText('It is under Goals now.')).toBeVisible();
  const started = page.getByRole('region', { name: 'Started' });
  await expect(started.getByRole('article')).toContainText('A goal now, 50% grown');

  /* And the workout a habit. */
  await card('15 min workout').getByRole('button', { name: 'Start 15 min workout' }).click();
  await expect(card('15 min workout').getByRole('group').getByRole('button').first()).toContainText('A habit');
  await card('15 min workout').getByRole('button', { name: /^A habit/ }).click();
  await expect(dialog.getByLabel('Track my')).toHaveValue('15 min workout');
  await dialog.getByRole('button', { name: 'Save habit' }).click();
  await expect(started.getByRole('article')).toHaveCount(2);
  await saved(page);

  /* The star brings something to Today, next to what has a date soon. */
  await card('Finish the cloud course').getByRole('button', { name: 'Do Finish the cloud course first' }).click();
  await tab(page, 'Today');
  const next = page.getByRole('region', { name: 'What’s next' });
  await expect(page.getByRole('region', { name: 'Tasks' }).getByRole('article').first()).toContainText('By Sun 27 December');
  await expect(page.getByRole('article', { name: '15 min workout' })).toBeVisible();
  await next.getByLabel('Finish the cloud course').click();
  await expect(next.getByText('Finish the cloud course')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(next.getByText('Finish the cloud course')).toBeVisible();
  await next.getByLabel('Add something for later').fill('Buy a desk lamp');
  await next.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(next.getByRole('button', { name: 'See the list (3)' })).toBeVisible();
  await saved(page);

  /* Late, on another device: read back from the sheet, and finished among the plans. */
  await page.clock.setFixedTime('2026-12-29T09:00:00');
  await page.evaluate(() => localStorage.removeItem('dailytracker.data'));
  await page.reload();
  await expect(page.getByRole('region', { name: 'Tasks' }).getByRole('article')).toContainText('2 days late');
  await tab(page, 'Plans');
  await card('Send the form').getByRole('checkbox').check();
  await expect(card('Send the form')).toContainText('Done');
  await tab(page, 'Next');
  await expect(someday.getByRole('article', { name: 'Buy a desk lamp' })).toContainText('To get');
  await page.getByText('Done (1)').click();
  await expect(card('Send the form')).toContainText('done on Tue 29 December');

  /* Without the goal it is back on the list, with its date. */
  await started.getByRole('button', { name: 'Open Learn how to add payments' }).click();
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(payments).toContainText('43 days left');
  await payments.getByRole('button', { name: 'Edit' }).click();
  await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(payments).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(payments).toBeVisible();
  await saved(page);
  await tab(page, 'Journal');
  await expect(page.getByText('No notes yet.')).toBeVisible();
});

test('next: with a date it is in Google Calendar until it is done, and a trip becomes a plan', async ({ page, context }) => {
  const sheet = fakeSheet(), day = (n: number) => new Date(Date.now() + 19_800_000 + n * 864e5).toISOString().slice(0, 10), titles = () => sheet.calendar.events.map(e => e.title);
  await open(context, sheet);
  await connect(page, sheet.key());
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 1 habit' }).click();
  await tab(page, 'Next');
  const dialog = page.getByRole('dialog'), card = (name: string) => page.getByRole('article', { name, exact: true });
  await page.getByRole('region', { name: 'Ideas' }).getByRole('button', { name: 'See the mountains' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await page.getByLabel('Add something for later').fill('Call the bank');
  await page.getByRole('button', { name: 'More choices' }).click();
  await expect(dialog.getByLabel('What is it?')).toHaveValue('Call the bank');
  await dialog.getByRole('button', { name: 'My own date' }).click();
  await dialog.getByRole('button', { name: 'Do it on' }).click();
  await dialog.getByLabel('Day', { exact: true }).fill(day(4));
  await dialog.getByLabel('Time').fill('11:00');
  await dialog.getByRole('group', { name: 'Remind me' }).getByRole('button', { name: '1 hour before' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(card('Call the bank')).toContainText('11 am');
  await expect(card('Call the bank')).toContainText('In Google Calendar', { timeout: 15_000 });
  expect(sheet.calendar.events[0]).toMatchObject({ title: 'Call the bank', reminders: [1020, 60] });

  const event = sheet.calendar.events[0]!;
  event.setTime(new Date(`${day(6)}T15:00:00+05:30`), new Date(`${day(6)}T16:00:00+05:30`));
  await settings(page);
  await page.getByRole('button', { name: 'Refresh' }).click();
  await tab(page, 'Next');
  await expect(card('Call the bank')).toContainText('3 pm');
  await expect(card('Call the bank')).toContainText('in 6 days');
  await card('Call the bank').getByRole('checkbox', { name: 'Call the bank is done' }).click();
  await expect.poll(titles).toEqual([]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(titles).toEqual(['Call the bank']);

  await card('See the mountains').getByRole('button', { name: 'Start See the mountains' }).click();
  await card('See the mountains').getByRole('button', { name: /^A plan/ }).click();
  await expect(dialog.getByLabel('What is it?')).toHaveValue('See the mountains');
  await dialog.getByLabel('First day').fill(day(9));
  await dialog.getByLabel('Last day').fill(day(12));
  await dialog.getByRole('button', { name: 'Save plan' }).click();
  await expect(page.getByRole('region', { name: 'Started' }).getByRole('article')).toContainText('in 9 days');
  await expect.poll(titles).toEqual(['Call the bank', 'See the mountains']);
});

test('tasks: added for today and other days, ticked off, late the next day, and kept in the sheet', async ({ page, context }) => {
  const sheet = fakeSheet('tests/support/old/Code-1.gs');
  await withGym(page, context, sheet);
  const tasks = page.getByRole('region', { name: 'Tasks', exact: true }), add = tasks.getByLabel('Add a task'), dialog = page.getByRole('dialog');
  const row = (name: string) => tasks.getByRole('article', { name, exact: true }), days = tasks.getByRole('group', { name: 'Day of the task' });
  await expect(tasks).toContainText('Nothing for today yet');
  await add.fill('Pay the bill');
  await add.press('Enter');
  await page.clock.setFixedTime('2026-12-22T10:05:00'); // the order comes from when each was added
  await add.fill('Call the bank');
  await tasks.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(tasks.getByRole('article')).toHaveText([/Pay the bill/, /Call the bank/]);
  await expect(tasks).toContainText('2 to do');
  await row('Pay the bill').getByRole('checkbox').check();
  await expect(tasks).toContainText('1 to do');
  await expect(row('Pay the bill')).toContainText('Done');

  await days.getByRole('button', { name: /^Tomorrow/ }).click();
  await add.fill('Buy milk');
  await add.press('Enter');
  await expect(page.getByText('Task added for Wed 23 December')).toBeVisible();
  await expect(row('Buy milk')).toContainText('Wed 23 December');
  await days.getByRole('button', { name: 'Another day' }).click();
  await tasks.getByLabel('Which day').fill('');
  await add.fill('Send the papers');
  await add.press('Enter');
  await expect(tasks.getByText('Choose a day first.')).toBeVisible();
  await tasks.getByLabel('Which day').fill('2027-02-10');
  await add.press('Enter');
  await expect(page.getByText('Task added for Wed 10 February 2027')).toBeVisible();
  await days.getByRole('button', { name: /^Today/ }).click();
  await add.fill('Meet Ravi');
  await tasks.getByRole('button', { name: 'Time, place and steps' }).click();
  await expect(dialog.getByLabel('What do you have to do?')).toHaveValue('Meet Ravi');
  await dialog.getByLabel('Time').fill('17:30');
  await dialog.getByRole('button', { name: 'Save plan' }).click();
  await expect(row('Meet Ravi')).toContainText('5:30 pm');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await saved(page);

  await page.clock.setFixedTime('2026-12-23T09:00:00');
  await page.evaluate(() => localStorage.removeItem('dailytracker.data'));
  await page.reload();
  await expect(row('Call the bank')).toContainText('1 day late');
  await expect(row('Buy milk')).toBeVisible();
  await expect(row('Pay the bill')).toHaveCount(0);
  await tab(page, 'Plans');
  await expect(page.getByRole('article', { name: 'Send the papers' })).toContainText('Wed 10 February 2027');
});

test('workpad: written on a wish, kept in the sheet, and still there on the goal it becomes', async ({ page, context }) => {
  const sheet = fakeSheet('tests/support/old/Code-1.gs'), net = await open(context, sheet);
  await connect(page, sheet.key());
  await page.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'Start with 1 habit' }).click();
  await tab(page, 'Next');
  const dialog = page.getByRole('dialog'), card = page.getByRole('article', { name: 'Learn payments' }), pad = dialog.getByRole('textbox', { name: 'Workpad' });
  await page.getByLabel('Add something for later').fill('Learn payments');
  await page.getByLabel('Add something for later').press('Enter');
  await card.getByRole('button', { name: 'Workpad for Learn payments' }).click();
  await dialog.getByRole('button', { name: '+ My strategy' }).click();
  await expect(pad).toBeFocused();
  await page.keyboard.type('One hour "each" evening\n=1+1 {x}, see https://example.com/docs');
  await expect(pad).toHaveValue('My strategy:\nOne hour "each" evening\n=1+1 {x}, see https://example.com/docs');
  await page.keyboard.press('Escape');
  await expect(card.getByRole('link', { name: 'example.com/docs' })).toBeVisible();
  await saved(page);

  /* Undo brings back what was there before it was opened. */
  await card.getByRole('button', { name: 'Workpad for Learn payments' }).click();
  await pad.fill('');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(card).not.toContainText('One hour');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card).toContainText('One hour "each" evening');

  await card.getByRole('button', { name: 'Start Learn payments' }).click();
  await card.getByRole('button', { name: /^A goal/ }).click();
  await dialog.getByRole('button', { name: 'Plant it' }).click();
  await expect(page.getByRole('region', { name: 'Started' })).toContainText('One hour "each" evening');
  await saved(page);

  /* Another device, and written without internet. */
  await page.evaluate(() => localStorage.removeItem('dailytracker.data'));
  await page.reload();
  await goals(page);
  await expect(card).toContainText('=1+1 {x}');
  net.down = true;
  await card.getByRole('button', { name: 'Workpad for Learn payments' }).click();
  await pad.press('End');
  await pad.pressSequentially('!');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Not saved yet, retrying')).toBeVisible();
  net.down = false;
  await saved(page);
  expect(sheet.log().filter(r => String(r[2]).startsWith('Workpad'))).toHaveLength(1);
  expect(sheet.log().some(r => String(r[2]).includes('example.com/docs!'))).toBe(true);
  await tab(page, 'Journal');
  await expect(page.getByText('No notes yet.')).toBeVisible();
});

test('garden: habits and goals grow in one place, can be watered there, and go back in time', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-22T10:00:00'); // on a Sunday the gym habit rests
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample data' }).click();
  await tab(page, 'Garden');
  const plants = page.locator('.spot'), show = page.getByRole('group', { name: 'Show in the garden' });
  await expect(plants).toHaveCount(11);
  await expect(page.getByRole('slider')).toBeInViewport();
  await expect(page.getByText('In the garden now:')).toBeVisible();
  await show.getByRole('button', { name: 'Goals' }).click();
  await expect(plants).toHaveCount(5);
  await show.getByRole('button', { name: 'Everything' }).click();
  await expect(page.getByText('3 habits done today')).toBeVisible();
  await page.getByRole('button', { name: /^Sleep by 11 pm: / }).press('Enter');
  await page.getByRole('button', { name: 'I did it today' }).click();
  await expect(page.getByText(/^Sleep by 11 pm done\./)).toBeVisible();
  await expect(page.getByText('4 habits done today')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('3 habits done today')).toBeVisible();

  await page.getByRole('slider').fill('10');
  await expect(plants).toHaveCount(6);
  await page.getByRole('button', { name: 'Watch it grow' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(plants).toHaveCount(11, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Watch it grow' })).toBeVisible();
});

test('garden: names are hidden or shown, one shows when you point at it, and it can stand in rows', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample data' }).click();
  await tab(page, 'Garden');
  const shown = page.locator('.spot.shown'), read = page.getByRole('button', { name: /^Read 10 pages: / });
  await expect(page.locator('.spot')).toHaveCount(11);
  await expect(shown).toHaveCount(0);
  await read.focus();
  await expect(read.locator('.tag')).toHaveCSS('opacity', '1');
  await expect(page.locator('.spot:not(.shown) .tag').first()).toHaveCSS('opacity', '0');
  await page.getByRole('button', { name: 'Show names' }).click();
  await expect(shown).toHaveCount(11);
  await page.getByRole('button', { name: 'Hide names' }).click();
  await expect(shown).toHaveCount(0);

  await page.getByRole('button', { name: 'In rows' }).click();
  await expect(page.getByRole('heading', { name: /^Great trees/ })).toBeVisible();
  await expect(shown).toHaveCount(11);
  await page.reload();
  await page.getByRole('button', { name: 'Try it with sample data' }).click();
  await tab(page, 'Garden');
  await expect(page.getByRole('button', { name: 'In rows' })).toHaveAttribute('aria-pressed', 'true');
});

/** The moving layer of the garden as one number, or 0 when nothing is drawn. */
const picture = (page: Page) => page.evaluate(() => {
  const c = document.querySelectorAll<HTMLCanvasElement>('.land canvas')[1]!, { data } = c.getContext('2d')!.getImageData(0, 0, c.width, Math.min(c.height, 1200));
  let sum = 0;
  for (let i = 0; i < data.length; i += 44) sum = (sum * 31 + data[i]!) % 1_000_000_007;
  return sum;
});

test('garden: it is drawn and moves', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample data' }).click();
  await tab(page, 'Garden');
  await expect.poll(() => picture(page)).not.toBe(0);
  const before = await picture(page);
  await expect.poll(() => picture(page)).not.toBe(before);
  await page.getByRole('button', { name: 'Stop the movement' }).click();
  const still = await picture(page);
  await page.waitForTimeout(400);
  expect(await picture(page)).toBe(still);
});

test('garden: it is drawn but stands still for people who want less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample data' }).click();
  await expect.poll(() => picture(page)).not.toBe(0);
  await tab(page, 'Garden');
  await expect(page.locator('.spot')).toHaveCount(11);
  await expect.poll(() => picture(page)).not.toBe(0);
  const still = await picture(page);
  await page.waitForTimeout(400);
  expect(await picture(page)).toBe(still);
});

test('garden: 20 small flowers join into 4 big ones, and Undo splits them again', async ({ page, context }) => {
  (await open(context, fakeSheet())).down = true;
  await page.goto('./');
  await page.clock.setFixedTime('2027-03-21T10:00:00');
  await page.evaluate(() => {
    const key = [{ label: 'Done', color: '#6FAF8B', kind: 'done' }], log: Record<string, unknown> = {};
    for (let d = 2; d <= 20; d++) log[`2027-03-${String(d).padStart(2, '0')}`] = { v: { h: 'Done' } };
    localStorage.setItem('dailytracker.connect', JSON.stringify({ url: 'https://script.google.com/macros/s/x/exec', key: 'k' }));
    localStorage.setItem('dailytracker.data', JSON.stringify({ habits: [{ id: 'h', name: 'Walk', goal: 7, why: '', reward: '', key, start: '2027-03-01', archived: false }], log, url: '' }));
  });
  await page.reload();
  await tab(page, 'Garden');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your garden'); // Today has a button for the same plant
  const walk = page.getByRole('button', { name: /^Walk: / }), dialog = page.getByRole('dialog');
  await walk.press('Enter');
  await expect(dialog).toContainText('19 small flowers. 1 more');
  await dialog.getByRole('button', { name: 'I did it today' }).click();
  await expect(page.getByText('20 small flowers joined into 4 big ones.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await walk.press('Enter');
  await expect(dialog).toContainText('19 small flowers. 1 more');
});

test('themes: each one works, and the choice is there before the page is drawn', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Try it with sample data' }).click();
  await settings(page);
  const colors = new Set<string>();
  for (const name of ['Sunshine', 'Midnight', 'Lagoon', 'Blossom', 'Forest', 'Paper']) {
    await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name }).click();
    colors.add(await page.evaluate(() => getComputedStyle(document.querySelector('.band')!).backgroundColor));
  }
  expect(colors.size).toBe(6);
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('paper');
  await expect(page.getByRole('heading', { name: 'One square a day.' })).toBeVisible();
});

test('a second device connects from the code of the first, and the key leaves the address', async ({ page, context }) => {
  const sheet = fakeSheet();
  await open(context, sheet);
  const code = encodeURIComponent(btoa(JSON.stringify([LINK, sheet.key()])));
  await page.goto(`./#connect=${code}`);
  await expect(page.getByLabel('Connection key')).toHaveValue(sheet.key());
  expect(page.url()).not.toContain('connect=');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await page.screenshot({ path: test.info().outputPath('Connect.png') });
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'What do you want to track?' })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('First.png') });
  await settings(page);
  await page.getByRole('button', { name: 'Show code' }).click();
  await expect(page.getByRole('img', { name: 'Code to connect another device' })).toBeVisible();
});
