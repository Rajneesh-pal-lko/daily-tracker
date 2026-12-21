# My daily tracker

A daily habit tracker and journal. The website is plain HTML, CSS and JavaScript with no build step. All data lives in your own Google Sheet.

| Path | What it is |
|---|---|
| `index.html`, `css/`, `js/` | The website |
| `js/app.js` | Screens, streaks, saving and retrying |
| `js/sheet.js` | Requests to the Google Sheet |
| `js/sample.js` | Demo data for "Try it with sample data" |
| `apps-script/Code.gs` | The script you paste into your Google Sheet |
| `sw.js`, `manifest.webmanifest`, `icons/` | Home screen install and offline opening |

## 1. Set up the Google Sheet

1. Open <https://sheets.new> and name the sheet.
2. Go to **Extensions > Apps Script**, delete the code there, paste in `apps-script/Code.gs` and save.
3. Choose **setup** in the toolbar, press **Run**, and allow access. This adds the Habits, Log and Connect tabs.
4. Press **Deploy > New deployment**, the gear icon, then **Web app**. Set **Execute as: Me** and **Who has access: Anyone**, then press **Deploy**.
5. Copy the web app link. It ends in `/exec`.

## 2. Publish the website with GitHub Pages

1. Create a repository on GitHub and push this folder to it.
2. In the repository, open **Settings > Pages**. Under "Build and deployment", choose **Deploy from a branch**, then **main** and **/ (root)**, and save.
3. After a minute or two the site is at `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`.

## 3. Connect them

Open the site, paste the web app link, and paste the key from the sheet's **Connect** tab. Do this once on each device.

## Privacy

- The website holds no data and no key. A visitor sees only the connect screen and the demo.
- The link and key are kept in the browser where you typed them. **Never put your key in this repository.**
- Anyone with both the link and the key can read and change your tracker. To replace the key, clear it in the Connect tab, run `setup` again, and reconnect your devices.

## Try it on your computer

Run `python3 -m http.server 8000` in this folder and open <http://localhost:8000>.

## Update the script later

Paste the new `Code.gs`, then **Deploy > Manage deployments > Edit > New version > Deploy**. The link stays the same.
