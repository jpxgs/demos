# Who does what

## No developer needed

- Add, edit, cancel, postpone, sell out, or remove a show in the Google Sheet, once it is set up (`docs/EDITING-DATES-IN-A-SHEET.md`).
- Change a ticket link.
- Edit the biography, albums, books, screen credits, press links, and footer links in `data/content.json`.
- Add a source line in `data/sources.json`.
- Add a headshot file and a `headshots` entry.
- Change `siteUrl` and run `node scripts/apply-site-config.js`, or follow the manual list.
- Upload the folder to the host you already use.

## A developer, or someone comfortable with DNS

- Point the domain without touching mail records, if nobody on the team has done DNS before.
- Decide whether to move nameservers. That can break email if mail records are not copied.
- Change the region choices. They have to match in `index.html` and `api/_mailchimp.js`.
- Put the Mailchimp and Turnstile keys in the host's settings and switch `signupMode` to `live` (`docs/MAILING-LIST.md`).
- Connect the Google Sheet of dates (`showsSheetCsv` in `data/site.json`).
- Change layout, type, or the scripts.
- A publish that fails, or a page that loads with no style after the files are in the right place.
