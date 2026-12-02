# Tests

From the site folder, with Node installed:

```bash
npm ci
npm test
```

`npm test` runs `node --test tests/*.test.js`. It does not need a host, a browser, or a mailing-list key.

| File | What it checks |
| --- | --- |
| `tests/site.test.js` | Dates, ticket links, sold out, canceled, postponed, missing tickets, timezones, and event data. Fixtures are not real shows. |
| `tests/content.test.js` | Biography, albums, books, press, podcast episodes, and that unsafe HTML is escaped. |
| `tests/quality.test.js` | The public address matches `data/site.json`, the form matches `signupMode`, fonts are woff2, the day and night colors are present, and the license text is present. |
| `tests/subscribe.test.js` | `api/subscribe.js`, including the Turnstile check. One test is skipped when no API key is set. That skip means no live request was made. |
| `tests/podcast-feed.test.js` | The live podcast endpoint and the RSS parser. |
| `tests/sheet.test.js` | The Google Sheet reader and the shows endpoint. |
| `tests/archive-pages.test.js` | The saved old-site pages, including that none of them has a form. |
| `tests/archive-search.test.js` | The past-date search. |

Browser checks:

```bash
npx playwright install --with-deps chromium
npm run test:browser
```

Those open the page in Chromium at desktop and phone sizes. They check the section order, keyboard order, the form state, fonts, and an accessibility scan. Screenshots land in `test-results/screenshots/`.

Do not delete a failing test to make the run green. Fix the cause, or leave the failure visible.

The same commands run in `.github/workflows/doug-stanhope-checks.yml` when the files are in the preview repository.
