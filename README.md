# Clear Builders USA status page

A public page that shows if the website, login, database and email work. It runs on GitHub, not on our hosting, so it stays up when the website is down.

- `check.mjs` checks the live site from outside and writes `site/data.json`. A failure counts only if a second try 20 seconds later also fails.
- `.github/workflows/check.yml` runs it about every 10 minutes and publishes `site/`.
- `site/index.html` is the page. If the last check is over 1 hour old it says so and does not show green.

**Add a note to a problem:** open `site/data.json`, find it under `incidents`, and write the text in `note`.

**Test:** `node --test check.test.mjs`
