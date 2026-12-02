# Editing tour dates in a Google Sheet

Upcoming dates can live in a Google Sheet. Edit the sheet, and the site shows the change within about five minutes. No files, no publishing, no developer.

Past dates stay in `data/shows.json`. The page shows the sheet's rows and the file's rows together, and a date moves from Tour dates to the Archive by itself once it has passed.

## Set it up, once

1. In Google Sheets, choose **File**, **Import**, **Upload**, and pick `docs/templates/tour-dates-sheet.csv` from this package. Choose **Replace spreadsheet**.
2. Delete the example row (the one dated 2099). Keep the first row of column names.
3. Choose **File**, **Share**, **Publish to web**. Under **Link**, pick the tab with the dates and **Comma-separated values (.csv)**. Choose **Publish**.
4. Copy the link it shows. It starts with `https://docs.google.com/spreadsheets/d/e/` and ends with `output=csv`.
5. In Vercel, open the site's project, then **Settings**, then **Environment Variables**. Add one named `SHOWS_SHEET_CSV_URL` and paste the link as its value. Save.
6. Open **Deployments**, choose the newest one's menu (the three dots), and choose **Redeploy**. Settings only take effect on a new deployment.
7. After a minute, open the site. Your dates are under Tour dates.

That is the only setup. After that, nobody touches the site for dates. Editing the sheet is enough.

Publishing to the web makes the sheet's contents public, which is fine for tour dates. Do not put anything else in that sheet. Editing rights stay with the people you share the sheet with.

## One row per show

| Column | What to type | Example |
| --- | --- | --- |
| Date | The show date | `3/18/2027` or `2027-03-18` |
| Time | Local start time, or leave blank | `8:00 PM` |
| Time zone | The venue's zone | `Eastern`, `Central`, `Mountain`, `Arizona`, `Pacific`, `Alaska`, `Hawaii`, `UK`, `Ireland`, `Sydney`, `Melbourne`, `Brisbane`, `Adelaide`, `Perth`, `New Zealand`, or a full name such as `Europe/Oslo` |
| Venue | Club or theatre | `Comedy Works` |
| City | | `Denver` |
| State | State, province or region | `CO` |
| Country | | `US` |
| Address | Street address, if you have it | `1226 15th St` |
| Postal code | | `80202` |
| Ticket link | The ticket page itself, starting with `https://` | |
| Status | Blank means scheduled. Otherwise `sold out`, `canceled`, or `postponed` | `sold out` |
| Notes | One short public line, or blank | `Late show added` |

Rules of thumb:

- One row per night. Two shows on one night at the same venue can be one row with a note.
- To cancel, set Status to `canceled` and leave the row, so people see it was canceled. Delete the row only if the date should disappear.
- A row without a readable date is skipped. A row with a status other than the four above is skipped.
- Fill in Time, Time zone, Venue, City and Country when you know them. Google can then list the show in search results.

## When something does not show up

Wait five minutes and reload. If no sheet dates show at all, check that `SHOWS_SHEET_CSV_URL` is the link ending in `output=csv` (not the sheet's normal edit link) and that you redeployed after saving it. If it is still missing, check the date and the status in that row. Rows that were skipped are counted in the `X-Shows-Skipped` header of `/api/shows/`, which a developer can read. If the sheet cannot be reached at all, the site keeps working and shows only the past dates in the file.

## If you would rather not use a sheet

Send dates by email in any form. The maintainer adds them to `data/shows.json`. See `docs/SHOWS.md`.
