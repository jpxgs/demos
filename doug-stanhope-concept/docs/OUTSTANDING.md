# Still needed from the team

Nothing below was invented to fill a gap. Each item stays open until the team supplies it.

- [ ] Confirmed upcoming shows, entered in the Google Sheet (`docs/EDITING-DATES-IN-A-SHEET.md`) or sent by email. For each show: name, date, start time, IANA timezone, venue, street address, city, state or region, postal code, country, direct ticket URL, and status (`scheduled`, `sold out`, `canceled`, or `postponed`).
- [ ] A `REGION` text field on the Mailchimp audience, tag exactly `REGION`, and double opt-in on.
- [ ] A Mailchimp API key and the two Cloudflare Turnstile keys, stored in the host's settings (`docs/MAILING-LIST.md`). Then one internal test signup that shows the region on the member.
- [ ] Approved headshots, with descriptions and photo credits. Files go in `assets/press/`.
- [ ] Doug's review of the biography wording.
- [ ] A public contact or booking address, if the footer should show one.
- [ ] If the team uses the Google Sheet of dates: its published CSV link in the host setting `SHOWS_SHEET_CSV_URL`.
- [ ] The host the team will use for the long term, and DNS access that does not disturb email.
- [ ] Confirmation that the audience ids in `data/site.json` are the list they want.

`signupMode` is `live`. The form opens by itself once the three host settings exist; until then it says the list opens soon. `siteUrl` is already `https://www.dougstanhope.com`.
