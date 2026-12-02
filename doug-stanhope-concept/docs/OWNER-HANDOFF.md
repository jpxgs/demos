# Site handoff

This is the operating overview for the site owner. Exact editing steps are in [CONTENT-EDITING-GUIDE.md](CONTENT-EDITING-GUIDE.md). Technical detail is in [DEVELOPER-HANDOFF.md](DEVELOPER-HANDOFF.md).

## What the site is

One text-first page. Visitors get, in this order: tour dates, the podcast, the mailing list, a short biography and headshot area, albums and books, press, then an archive of past dates and pointers to the older site. The footer has contact, booking, eBay, and social links. Labels use a monospace face. Body text uses a plain sans. Both are self-hosted.

There is no separate tour page, store page, or admin screen. Older addresses such as `/podcast/` and `/press/` only send people back to the matching part of the front page.

A temporary preview can be on any host. The files themselves are what the team keeps. The public address is `siteUrl` in `data/site.json`. The custom domain is connected only when the team points DNS at the host they choose. See `START-HERE.md` and `docs/OWNERSHIP-TRANSFER.md`.

## What your team can change

Ordinary updates are edits to two files:

| Change | File |
| --- | --- |
| Shows, ticket links, cancellations | The Google Sheet (`docs/EDITING-DATES-IN-A-SHEET.md`), or `doug-stanhope-concept/data/shows.json` |
| Biography, headshots, podcast links, press, footer links | `doug-stanhope-concept/data/content.json` |

Publishing those edits requires write access to the source repository. The hosting project publishes the main branch on its own. A change on any other branch gets a preview address first.

The repository and the hosting project are still in the agency accounts. Until those are transferred, or your team is invited in, your team cannot publish on its own.

## What is deliberately not finished

- No upcoming shows are listed. None were confirmed, and none were invented. The dates section says no dates are announced and points to the mailing list.
- The mailing-list form is on the page in preview mode. It sends signups through `api/subscribe.js`, which checks Cloudflare Turnstile before Mailchimp. It opens once the Mailchimp API key, the Turnstile keys and the `REGION` field are in place. See `docs/MAILING-LIST.md`.
- No headshot is published. The biography has a place for approved photos. Nothing is shown until a file is added.
- Contact and booking details are not published. The footer says they have not been supplied.
- Copies of the old site that could be saved are in `archive/`. The pages, capture dates, and anything that failed are listed in `docs/OLD-SITE.md`. The archive section links to them.

## Accounts your team will need

| Access | Who needs it | Why |
| --- | --- | --- |
| Source repository, write access | Whoever updates shows and text | Editing and merging into the main branch is what publishes the site |
| Hosting project | Whoever sets the mailing list up, checks previews, or rolls back | Environment variables, preview addresses, and rollback live here |
| Mailing-list account | Whoever owns the list | A region text field has to be created there. An API key is only for the optional server function |
| Domain registrar | Whoever approves the finished site | The custom domain should be connected only after that approval |

A developer is needed for the mailing-list environment variables if nobody on the team has the hosting project, for domain and DNS changes, for layout or code changes, and for a deployment that fails. Day-to-day show and text edits do not need a developer once repository access exists.

## Security

Do not put API keys, passwords, or private tokens in the repository, in a page, or in chat. The mailing-list key belongs only in the hosting project's environment variables.
