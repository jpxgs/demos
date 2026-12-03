# Mailing list

The form sends first name, last name, email, city, state/province, ZIP/postal code, and country to `api/subscribe.js` on the site's own host. That function checks Cloudflare Turnstile first, then adds the person to Mailchimp with a secret API key. The browser never talks to Mailchimp, and the page does not contain the address bots used to post straight into the list.

The host has to run Node functions. Vercel does. A plain static host does not, and the form will not sign anyone up there.

## Why it works this way

The old form posted from the visitor's browser to Mailchimp's public signup address. Its only bot defense was a hidden field. A bot that read the page could post to that address as often as it liked.

Now there are four checks, in this order:

1. The hidden field. Simple bots fill every field. If it has text, the server answers as if the signup worked and sends nothing to Mailchimp.
2. The form fields. A valid email, the required location details, and consent. First and last names are optional, as on the hosted form.
3. Cloudflare Turnstile. When someone starts filling in the form, Turnstile runs in the background. Most people never see it. If it is unsure, it shows one checkbox. It gives the page a one-time token, and the server asks Cloudflare whether that token is real. A bot posting straight to the server has no valid token and is refused.
4. Double opt-in in Mailchimp. New people are added as pending. They only join the list after clicking the confirmation email. An address a bot typed in never gets confirmed.

Signups stay off until every required setting below is in place, so the list is never open without the Turnstile check.

## The form mode

`data/site.json` has `signupMode`. It is `live`, and nothing in the files needs to change to open signups: the form opens by itself once the three host settings below exist. Until then a visitor who submits sees "The mailing list opens soon. Please check back."

- `live` (default) sends the form to `api/subscribe.js` once the host is set up.
- `preview` shows the form and sends nothing, for a copy that must never sign anyone up.
- `off` hides the form.

After you change `signupMode`, run `node scripts/apply-site-config.js`.

## Setup, once

Three values go into the host's environment variables. In Vercel: the project, then **Settings**, then **Environment Variables**. Then redeploy. Never put them in the site files.

| Name | Where it comes from |
| --- | --- |
| `MAILCHIMP_API_KEY` | Mailchimp: profile menu, **Profile**, **Extras**, **API keys**, **Create A Key**. |
| `TURNSTILE_SITE_KEY` | Cloudflare Turnstile: see below. Public. |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile: see below. Not public. |

Optional: `MAILCHIMP_SERVER_PREFIX` (default: the end of the API key, such as `us7`), `MAILCHIMP_AUDIENCE_ID` (default: `audienceId` in `data/site.json`, `e2b49520e8` today), and `MAILCHIMP_STATUS_IF_NEW` (default `pending`: every new signup gets a confirmation email, whatever the audience's own opt-in setting, which only applies to Mailchimp's own forms).

### Cloudflare Turnstile

Turnstile is free. It needs a Cloudflare account, but the domain does not have to use Cloudflare.

1. Sign in at dash.cloudflare.com, or create an account.
2. Open **Turnstile**, then **Add widget**.
3. Name it `dougstanhope.com`. Add the hostnames `dougstanhope.com` and `demostanhope.vercel.app` (a hostname covers its subdomains, so `www` is included).
4. Widget mode: **Managed**.
5. Create. Cloudflare shows a **site key** and a **secret key**.
6. Put the site key in the host as `TURNSTILE_SITE_KEY` and the secret key as `TURNSTILE_SECRET_KEY`. Redeploy.

To check the setup, open `/api/subscribe/` on the site. It shows `"configured":true` and the public site key when all three values are present, or `{"configured":false}` when any is missing. It never shows the API key or the secret.

## City-based mailing

Use Doug's existing audience, `e2b49520e8` on `us7`. Do not create a new audience or location field for this release. The protected form uses the same existing fields as [the hosted Mailchimp form](https://dougstanhope.us7.list-manage.com/subscribe?u=99a44c5b158aed2fa397e1429&id=e2b49520e8).

| Signup field | Existing Mailchimp field ID |
| --- | --- |
| Email | Main member email (not a merge field) |
| First name | 2 |
| Last name | 1 |
| City | 5 |
| State / province | 6 |
| ZIP / postal code | 3 |
| Country | 4 |

The server resolves the current merge tags from those IDs before submitting. It refuses the signup if the schema does not match; it does not create fields or guess tags. City stays in the existing city field used by your segments. Country choices mirror the hosted form. If you migrate to a different audience or change the fields, verify and update the IDs and country options before enabling signup.

## Mailchimp's own form

Mailchimp still has its own hosted signup page and embedded-form address for this audience. The site only links the hosted page for visitors without JavaScript. Mailchimp requires its reCAPTCHA on that hosted page. For the embedded-form address, turn on **Enable reCAPTCHA** in Mailchimp's embedded form settings. With double opt-in on, Mailchimp then asks for the reCAPTCHA after the confirmation link is clicked. That covers bots that skip this site and go straight to Mailchimp. It does not affect this site's form, which uses the API.

## Confirm a test signup

1. With everything above in place, open the site.
2. Use an internal inbox you can read. Enter the location details, select a country, check the consent box, and submit.
3. The page should say "Check your email to confirm the signup."
4. In Mailchimp the address is pending, with city, state/province, postal code, and country in the existing fields, plus the first and last names if entered. Click the confirmation email. It becomes subscribed.
5. Submit the same address again. It is updated, not added twice.

## What visitors may see

| What they see | What it means |
| --- | --- |
| Check your email to confirm the signup. | Accepted. Waiting on the confirmation email. |
| You're on the list. | The address was already subscribed. |
| This address was not subscribed. It may have been removed from the list. | The address unsubscribed or was cleaned earlier. Mailchimp does not let a form re-add it. |
| The signup check did not pass. Please try again. | Turnstile refused the token. A real person can try again. |
| The signup check has not loaded. Please wait a moment and try again. | Turnstile did not finish loading, often a blocked script or a very slow connection. |
| The mailing list is temporarily unavailable. | Check that the credentials target Doug’s audience and that the existing field IDs and types still match the table. |
| The mailing list opens soon. Please check back. | One of the three host settings is missing, or the site was not redeployed after adding them. |
| Preview copy: signup is not sent | `signupMode` is `preview`. |
| The mailing list form is turned off on this copy | `signupMode` is `off`. |

## Consent

The consent box is required, on the page and on the server. Do not buy addresses or paste a spreadsheet into the audience. The form is the permission path.
