# Clear Builders USA status page

A public page that shows if the website, login, database and email work. It runs on GitHub, not on our hosting, so it stays up when the website is down.

- `check.mjs` checks the live site from outside and writes `site/data.json`. A failure counts only if a second try 20 seconds later also fails.
- `.github/workflows/check.yml` runs it and publishes `site/`. It asks for every 10 minutes, but GitHub really runs it only every few hours. This fills the history.
- `site/index.html` is the page. It asks the website, login, database and email itself when someone opens it, and every 2 minutes after that. The app allows this only for `https://status.clearbuildersusa.com` (`next.config.ts` there).

**Add a note to a problem:** open `site/data.json`, find it under `incidents`, and write the text in `note`.

**Test:** `node --test check.test.mjs`
