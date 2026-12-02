# Draft note to send

This is a draft for the agency to send. It was not sent.

---

The site is at https://demostanhope.vercel.app/

It is one plain page: tour dates, the podcast, the mailing list, a short biography, press, and an archive of past dates. No sample shows were added. The mailing-list form is on the page, including the region field. Signups go through a Cloudflare Turnstile bot check and then the Mailchimp API, and open once those keys are set. Headshots are not on the page. Recovered pages from the old site are linked from the archive section.

Please send the following so the remaining pieces can be turned on without guessing.

1. Confirmed shows, or a reply that there are none right now. For each show: the public name, date, start time, timezone, venue, street address, city, state or region, postal code, country, the direct ticket URL for that performance, and whether it is scheduled, sold out, canceled, or postponed.

2. A text field on the existing Mailchimp audience, tagged exactly `REGION`. The public form already uses the audience id `e2b49520e8` on `us7`. Please confirm that audience is the right one. No API key is needed for the form. A key is only for an optional server-side signup, which this site does not use. Until the `REGION` field exists, the form stays visible and tells the visitor the list rejected the region.

3. Approved headshots, with a short description of each photo for alt text and a photo credit. Please do not send images that are not cleared for the site.

4. A yes or no on the editing workflow. Shows, ticket links, the biography, podcast links, and press links are edited in two data files in the site repository. Preview links are created for a branch before it is published. A separate login-based editor was not added. Say if that file workflow is acceptable.

5. Any public contact or booking address that should appear in the footer. Nothing is shown there until you supply it.

6. Nothing further on the Herald essay. It is linked from the press section.

The custom domain has not been connected. That should wait until you have looked at this version and the hosting access is agreed.

---
