/*
 * Server-side Mailchimp signup, protected by Cloudflare Turnstile.
 *
 * Required environment variables (set in the host, never in the files):
 *   MAILCHIMP_API_KEY
 *   TURNSTILE_SITE_KEY
 *   TURNSTILE_SECRET_KEY
 * Optional:
 *   MAILCHIMP_SERVER_PREFIX       (default: the end of the API key, such as us7)
 *   MAILCHIMP_AUDIENCE_ID         (default: mailchimp.audienceId in data/site.json)
 *   MAILCHIMP_STATUS_IF_NEW       (pending or subscribed; default pending)
 *
 * Order of checks: hidden field, form fields, Turnstile, then Mailchimp.
 * Signups stay off until all three required variables are set, so the list
 * is never open without the bot check.
 */
"use strict";

const mailchimp = require("./_mailchimp");
const turnstile = require("./_turnstile");
const site = require("../data/site.json");

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

function readBody(req) {
  if (!req || req.body == null) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return typeof req.body === "object" ? req.body : {};
}

module.exports = async function handler(req, res) {
  const config = mailchimp.readConfig(process.env, site.mailchimp);
  const secret = turnstile.readSecret(process.env);
  const siteKey = turnstile.readSiteKey(process.env, site);
  const ready = config.configured && Boolean(secret) && Boolean(siteKey);

  if (req.method === "GET") {
    // The page asks this before showing the bot check. Only the public site key is returned.
    return send(res, 200, ready ? { configured: true, provider: "mailchimp", siteKey } : { configured: false });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return send(res, 405, { message: "Method not allowed." });
  }

  if (!ready) {
    return send(res, 503, { message: "The mailing list is not open yet." });
  }

  const body = readBody(req);
  const submission = mailchimp.validateSubmission(body);
  if (submission.honeypot) return send(res, 200, { ok: true, message: "Check your email to confirm the signup." });
  if (submission.error) return send(res, 400, { message: submission.error });

  try {
    const human = await turnstile.verify(secret, body.token, turnstile.clientIp(req));
    if (!human) {
      return send(res, 403, { message: "The signup check did not pass. Please try again." });
    }
  } catch (error) {
    console.error("Turnstile check failed", error && error.name);
    return send(res, 502, { message: "The signup check is temporarily unavailable. Please try again." });
  }

  try {
    const authorization = mailchimp.authorization(config);
    const schema = await fetch(mailchimp.mergeFieldsUrl(config), {
      headers: { Authorization: authorization, Accept: "application/json" },
      signal: AbortSignal.timeout(5000)
    });
    if (!schema.ok) {
      console.error("Mailchimp audience schema request failed", schema.status);
      return send(res, 502, { message: "The mailing list is temporarily unavailable." });
    }
    const mergeFields = mailchimp.resolveMergeFields(await schema.json(), submission.values);
    const upstream = await fetch(mailchimp.memberUrl(config, submission.email), {
      method: "PUT",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(mailchimp.memberBody(config, submission.email, mergeFields)),
      signal: AbortSignal.timeout(10000)
    });
    let payload = {};
    try {
      payload = await upstream.json();
    } catch {
      payload = {};
    }
    if (!upstream.ok) console.error("Mailchimp signup failed", upstream.status, payload && payload.title);
    const result = mailchimp.interpret(upstream.status, payload);
    return send(res, result.status, result.body);
  } catch (error) {
    console.error("Mailchimp signup request failed", error && error.name);
    return send(res, 502, { message: "The mailing list is temporarily unavailable." });
  }
};
