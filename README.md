# My daily tracker

A daily habit tracker and journal. Mark each habit, colour your year square by square, and keep all of it in your own Google Sheet.

**Live site:** <https://daily-tracker-beta-five.vercel.app/> (also at <https://rajneesh-pal-lko.github.io/daily-tracker/>)

## Tech stack

| Part | Tool |
|---|---|
| Website | Next.js, React and TypeScript, exported as static files |
| Data | Google Sheets, through Google Apps Script |
| Tests | Vitest (rules and saving) and Playwright (the real site, on phone and desktop sizes) |
| Hosting | Vercel, and GitHub Pages through GitHub Actions |

## How the code is organised

| Path | What it is |
|---|---|
| `src/components/` | One file per screen: Today, Habits, Next, Plans, Garden, Month, Year, Progress, Journal, Settings |
| `src/lib/tracker.ts` | Keeps the screen and the saved data in step: instant changes, a waiting list, retries |
| `src/lib/stats.ts` | Streaks, goal percentages and patterns |
| `src/lib/palette.ts` | Gives each habit its own marker colour |
| `src/lib/plan.ts`, `rounds.ts`, `growth.ts` | Goals: how they are saved, when they start again, and how far each has grown |
| `src/lib/occasions.ts`, `agenda.ts` | Plans for a date, such as a trip or a birthday, and how they are sorted. The code calls them occasions, because a `Plan` was already the list of goals |
| `src/lib/wishes.ts` | The Next list: things to learn, do or get, with or without a date, and what each can become |
| `src/lib/pads.ts` | The workpad of a goal, a plan or something on the Next list |
| `src/lib/calendar.ts` | Google Calendar: the "Add" link, and putting what changed there together with the plans here |
| `src/lib/notes.ts` | How goals, plans and the Next list are kept as text in the sheet |
| `src/lib/garden.ts`, `species.ts` | What stands in the garden, how many flowers a habit has, and how its plants grow |
| `src/lib/layout.ts` | Where each plant stands, scattered or in rows |
| `src/components/plants/` | The drawings: 22 plants, each drawn from a seed number and how far it has grown |
| `src/components/garden/` | The living garden: `world.ts` draws it, `wind.ts` is the wind, `animals.ts` how animals look and `life.ts` what they do |
| `src/lib/theme.ts` | The themes. Their colours are at the top of `src/app/globals.css` |
| `src/lib/share.ts` | The link behind the "Use it on your phone" code, and the daily reminder |
| `src/lib/storage/` | Where the data lives. `types.ts` is the interface and `sheet.ts` is the Google Sheets version |
| `apps-script/Code.gs` | The script you paste into your Google Sheet. The site also offers it at `/code.gs`, for the copy button in Settings |
| `tests/` | Unit tests, browser tests, and an in-memory sheet that runs the real `Code.gs` |
| `.github/workflows/site.yml` | Checks every change, then publishes `main` |

Screens only use the `TrackerStorage` interface. To add another home for the data, such as a database with user accounts, write one new class in `src/lib/storage/`.

## How it counts

- The shape of a square says how it counts: full is done, half is partly, a dot is missed, a ring is a rest day.
- A habit counts from its start date, which can be in the past or the future. One that starts later waits under the others on Today.
- An empty day of a daily habit is open until the day after. From the second day on it counts as not done, and one tap still changes it. This is worked out each time and not written to the sheet, so a mark from a phone that was offline is never lost and the start date can be moved.
- For a weekly habit the week as a whole counts: one that ends below its number can be filled in on Monday and counts as not done from Tuesday. A month can be filled in on the 1st and counts from the 2nd. In Month and Year that is one mark, on the last empty day. A first week or month that the start date cut short is not judged.
- One tap on Today marks a habit with the first colour of its key. The other colours are behind the three dots.
- A daily streak forgives one missed day a week. The missed day is not counted, and a second miss within the week starts the streak again.
- A habit with a smaller goal, such as 3 days a week, has a streak in weeks that reached the goal.
- A goal is a plant. Each day a linked habit is done waters it once (half for partly), and a finished one-time task waters it three times, or once on a goal for a day or a week. A daily habit may miss one day in seven, so a day off a week is fine. On a goal for one day, every habit counts once. It gets thirsty after some dry days, but never dies or shrinks.
- A goal is for a day, a week, a month, a year or its own dates. It can start again each time, and then every round that was reached leaves a plant.
- In the garden, each day a habit is done opens one flower. 20 small flowers join into 4 big ones, 20 big ones into 4 very big ones, and 20 of those into 4 giants, so a year fits in: day 365 is 12 very big, 12 big and 5 small flowers. This is counted from the log each time and never saved, so Undo splits them again.
- Weekly habits also have a bush, monthly ones a small tree, and goals for a year are great trees. A second and third bush or tree join after months of keeping it up.
- The animals, the wind and the birds are different every time the garden is opened. They do not mean anything, except that every habit done today brings one more butterfly, and all of them a rainbow.
- Each goal, monthly habit and chosen plant is saved as text in the Note of its own day before 2000-01-02 in the Log tab, so an older `Code.gs` keeps them too, and two devices do not overwrite each other's goals. Leave those rows alone.
- A plan is a trip, a function, a birthday, a task or anything else with a date. It can have a to-do list, and it counts down to its first day. A task stays until it is done, and says how late it is. A plan never counts for streaks or goals.
- Today has a list of tasks for the day, separate from habits and goals. A task can be for today, tomorrow or any other day, and one that is not done stays on the list as late. It is a plan of the kind "task", so it is also under Plans, on the calendar and in Google Calendar.
- Plans are saved the same way as goals, in rows dated 1960 to 1979.
- The Next list holds what you want to learn, do or get. Nothing on it needs a date. It can also have a last day ("by 31 January") or be for one day, and then it shows as a task among the plans, on Today and in Google Calendar until it is done.
- When you start something from the list it becomes a goal, a habit or a plan, and the list shows how that is going. If you remove that goal, habit or plan later, it is back on the list. Paste several lines at once to add them all.
- The Next list is saved in the same rows as the plans, so no other script is needed.
- Every goal, plan and thing on the Next list has a workpad for your strategy and ideas, up to 20,000 letters. It is kept as you write, in a row of its own next to the goals in the Log tab, and works with any version of the script. It stays with something from the Next list when that becomes a goal, a habit or a plan, and it is never sent to Google Calendar.
- Rest days never count against you.

## Connect your Google Sheet

1. Open <https://sheets.new> and name the sheet.
2. Go to **Extensions > Apps Script**, delete the code there, paste in [`apps-script/Code.gs`](apps-script/Code.gs) and save.
3. Choose **setup** in the toolbar, press **Run**, and allow access. This adds the Habits, Log and Connect tabs, and a warning before anyone edits them by hand.
4. Press **Deploy > New deployment**, the gear icon, then **Web app**. Set **Execute as: Me** and **Who has access: Anyone**, then press **Deploy**.
5. Copy the link ending in `/exec`. On the website, paste that link and the key from the sheet's **Connect** tab. For your phone, open **Settings > Use it on your phone** and scan the code.

To update the script later, paste the new code, run **setup** again and allow anything new it asks for, then **Deploy > Manage deployments > Edit > New version > Deploy**. The link and the key stay the same.

## Google Calendar

Every plan has an **Add to Google Calendar** link that works with any version of the script. With the script from this version, plans go there by themselves:

- A plan becomes one event with the reminders you chose. Changing or removing the plan changes or removes the event.
- Move or rename the event in Google Calendar and the plan here follows. If you delete the event there, the plan stays here and offers to add it again.
- Your other events are shown next to your plans. This can be switched off in Settings.
- The script keeps which plan belongs to which event in a hidden **Calendar** tab. If Google Calendar is not allowed or does not answer, habits and plans are still saved.

If your sheet has an older script, update it as described above. **Run setup before you deploy the new version**, because that is when Google asks for permission to use the calendar.

## Privacy

- The website holds no data and no key. A visitor sees only the connect screen and the demo.
- The link and key stay in the browser where you typed them. **Never put your key in this repository.**
- The "Use it on your phone" code contains your link and key, so treat it like a password. They sit after the `#` in the address, which browsers do not send to any server.
- Anyone with both the link and the key can read and change your tracker. If you allowed Google Calendar, they can also see your events from the last 7 to the next 190 days. To replace the key, clear it in the Connect tab, run `setup` again, and reconnect your devices.

## Work on the code

You need Node.js 22 or newer.

```
npm install
npm run dev        # http://localhost:3000
npm run check      # code style, types and unit tests
npm run build      # makes the site in out/
npm run test:e2e   # browser tests on the built site
```

Every push to `main` is checked, and GitHub Pages is updated only if the checks pass. Vercel updates on every push to `main` without waiting for them, so run the checks on a branch first.
