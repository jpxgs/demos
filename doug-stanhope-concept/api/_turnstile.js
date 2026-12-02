/*
 * Cloudflare Turnstile check. The page gets a one-time token from Cloudflare;
 * the server asks Cloudflare whether that token is real before anything reaches
 * Mailchimp. A bot that skips the page, or replays an old token, is refused here.
 * The leading underscore keeps Vercel from deploying this file as its own endpoint.
 */
"use strict";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const ACTION = "signup";

function readSecret(env) {
  return String((env || {}).TURNSTILE_SECRET_KEY || "").trim();
}

// The site key is public. It comes from the host setting, or data/site.json.
function readSiteKey(env, site) {
  const key = String((env || {}).TURNSTILE_SITE_KEY || (site && site.turnstileSiteKey) || "").trim();
  return /^[0-9A-Za-z_-]{10,100}$/.test(key) ? key : "";
}

function clientIp(req) {
  const forwarded = String((req && req.headers && req.headers["x-forwarded-for"]) || "");
  return forwarded.split(",")[0].trim();
}

async function verify(secret, token, ip) {
  const value = String(token || "");
  if (!secret || !value || value.length > 2048) return false;
  const form = new URLSearchParams({ secret, response: value });
  if (ip) form.set("remoteip", ip);
  const response = await fetch(VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) return false;
  const result = await response.json();
  return Boolean(result && result.success === true && (!result.action || result.action === ACTION));
}

module.exports = { VERIFY_URL, ACTION, readSecret, readSiteKey, clientIp, verify };
