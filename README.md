# My daily tracker

A daily habit tracker and journal. Mark each habit, colour your year square by square, and keep all of it in your own Google Sheet.

**Live site:** <https://rajneesh-pal-lko.github.io/daily-tracker/>

## Tech stack

| Part | Tool |
|---|---|
| Website | Next.js, React and TypeScript, exported as static files |
| Data | Google Sheets, through Google Apps Script |
| Tests | Vitest (rules and saving) and Playwright (the real site, on phone and desktop sizes) |
| Hosting | GitHub Pages, published by GitHub Actions |

## How the code is organised

| Path | What it is |
|---|---|
| `src/components/` | One file per screen: Today, Month, Year, Journal, Habits |
| `src/lib/tracker.ts` | Keeps the screen and the saved data in step: instant changes, a waiting list, retries |
| `src/lib/stats.ts` | Streaks and goal percentages |
| `src/lib/storage/` | Where the data lives. `types.ts` is the interface and `sheet.ts` is the Google Sheets version |
| `apps-script/Code.gs` | The script you paste into your Google Sheet |
| `tests/` | Unit tests, browser tests, and an in-memory sheet that runs the real `Code.gs` |
| `.github/workflows/site.yml` | Checks every change, then publishes `main` |

Screens only use the `TrackerStorage` interface. To add another home for the data, such as a database with user accounts, write one new class in `src/lib/storage/`.

## Connect your Google Sheet

1. Open <https://sheets.new> and name the sheet.
2. Go to **Extensions > Apps Script**, delete the code there, paste in [`apps-script/Code.gs`](apps-script/Code.gs) and save.
3. Choose **setup** in the toolbar, press **Run**, and allow access. This adds the Habits, Log and Connect tabs, and a warning before anyone edits them by hand.
4. Press **Deploy > New deployment**, the gear icon, then **Web app**. Set **Execute as: Me** and **Who has access: Anyone**, then press **Deploy**.
5. Copy the link ending in `/exec`. On the website, paste that link and the key from the sheet's **Connect** tab. Do this once on each device.

To update the script later, paste the new code, then **Deploy > Manage deployments > Edit > New version > Deploy**. The link stays the same.

## Privacy

- The website holds no data and no key. A visitor sees only the connect screen and the demo.
- The link and key stay in the browser where you typed them. **Never put your key in this repository.**
- Anyone with both the link and the key can read and change your tracker. To replace the key, clear it in the Connect tab, run `setup` again, and reconnect your devices.

## Work on the code

You need Node.js 22 or newer.

```
npm install
npm run dev        # http://localhost:3000
npm run check      # code style, types and unit tests
npm run build      # makes the site in out/
npm run test:e2e   # browser tests on the built site
```

Every push to `main` is checked and then published. If a check fails, the live site stays as it was.
