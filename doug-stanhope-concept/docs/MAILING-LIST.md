# Mailing list

The form sends email and region to `api/subscribe.js` on the site's own host. That function checks Cloudflare Turnstile first, then adds the person to Mailchimp with a secret API key. The browser never talks to Mailchimp, and the page does not contain the address bots used to post straight into the list.

The host has to run Node functions. Vercel does. A plain static host does not, and the form will not sign anyone up there.

## Why it works this way

The old form posted from the visitor's browser to Mailchimp's public signup address. Its only bot defense was a hidden field. A bot that read the page could post to that address as often as it liked.

Now there are four checks, in this order:

1. The hidden field. Simple bots fill every field. If it has text, the server answers as if the signup worked and sends nothing to Mailchimp.
2. The form fields. A real-looking email, one of the six regions, and the consent box.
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

Optional: `MAILCHIMP_SERVER_PREFIX` (default: the end of the API key, such as `us7`), `MAILCHIMP_AUDIENCE_ID` (default: `audienceId` in `data/site.json`, `e2b49520e8` today), `MAILCHIMP_REGION_MERGE_FIELD` (default `REGION`) and `MAILCHIMP_STATUS_IF_NEW` (default `pending`: every new signup gets a confirmation email, whatever the audience's own opt-in setting, which only applies to Mailchimp's own forms).

### Cloudflare Turnstile

Turnstile is free. It needs a Cloudflare account, but the domain does not have to use Cloudflare.

1. Sign in at dash.cloudflare.com, or create an account.
2. Open **Turnstile**, then **Add widget**.
3. Name it `dougstanhope.com`. Add the hostnames `dougstanhope.com` and `demostanhope.vercel.app` (a hostname covers its subdomains, so `www` is included).
4. Widget mode: **Managed**.
5. Create. Cloudflare shows a **site key** and a **secret key**.
6. Put the site key in the host as `TURNSTILE_SITE_KEY` and the secret key as `TURNSTILE_SECRET_KEY`. Redeploy.

To check the setup, open `/api/subscribe/` on the site. It shows `"configured":true` and the public site key when all three values are present, or `{"configured":false}` when any is missing. It never shows the API key or the secret.

## Create the REGION field in Mailchimp

The form sends the region under the merge tag `REGION`. The audience must have a text field with that exact tag.

1. Sign in to Mailchimp.
2. Open **Audience**. If there is more than one, open the one whose id is `MAILCHIMP_AUDIENCE_ID`.
3. Open **Settings**, then **Audience fields and *|MERGE|* tags**.
4. Choose **Add A Field**, then **Text**.
5. Set the label to `Region` and the merge tag to `REGION`. Mailchimp suggests something like `MMERGE6`. Replace it with `REGION`.
6. Save.

The form sends one of these strings exactly: North America, UK and Ireland, Europe, Australia and New Zealand, Asia, Other.

## Mailchimp's own form

Mailchimp still has its own hosted signup page and embedded-form address for this audience. The site only links the hosted page for visitors without JavaScript. Mailchimp requires its reCAPTCHA on that hosted page. For the embedded-form address, turn on **Enable reCAPTCHA** in Mailchimp's embedded form settings. With double opt-in on, Mailchimp then asks for the reCAPTCHA after the confirmation link is clicked. That covers bots that skip this site and go straight to Mailchimp. It does not affect this site's form, which uses the API.

## Confirm a test signup

1. With everything above in place, open the site.
2. Use an inbox you can read. Choose a region. Check the consent box. Submit.
3. The page should say "Check your email to confirm the signup."
4. In Mailchimp the address is pending, with the region filled in. Click the confirmation email. It becomes subscribed.
5. Submit the same address again. It is updated, not added twice.

## What visitors may see

| What they see | What it means |
| --- | --- |
| Check your email to confirm the signup. | Accepted. Waiting on the confirmation email. |
| You're on the list. | The address was already subscribed. |
| This address was not subscribed. It may have been removed from the list. | The address unsubscribed or was cleaned earlier. Mailchimp does not let a form re-add it. |
| The signup check did not pass. Please try again. | Turnstile refused the token. A real person can try again. |
| The signup check has not loaded. Please wait a moment and try again. | Turnstile did not finish loading, often a blocked script or a very slow connection. |
| That signup did not go through. The mailing list does not have a region field yet | The `REGION` tag is missing or spelled differently. |
| The mailing list opens soon. Please check back. | One of the three host settings is missing, or the site was not redeployed after adding them. |
| Preview copy: signup is not sent | `signupMode` is `preview`. |
| The mailing list form is turned off on this copy | `signupMode` is `off`. |

## Consent

The consent box is required, on the page and on the server. Do not buy addresses or paste a spreadsheet into the audience. The form is the permission path.
