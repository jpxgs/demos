/*
 * Signup helpers shared by the page and the tests.
 * The form no longer posts to Mailchimp from the browser. It sends to
 * /api/subscribe, which checks Cloudflare Turnstile before Mailchimp sees it.
 * The Mailchimp ids are kept only for the hosted signup page linked for
 * visitors without JavaScript. That page has Mailchimp's own reCAPTCHA.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.MailchimpForm = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  const ENDPOINT = "api/subscribe/";

  function configOk(config) {
    return Boolean(
      config &&
      /^[a-z0-9]{2,10}$/.test(config.server || "") &&
      /^[a-zA-Z0-9]+$/.test(config.userId || "") &&
      /^[a-zA-Z0-9]+$/.test(config.audienceId || "")
    );
  }

  function hostedPage(config) {
    if (!configOk(config)) return "";
    return "https://" + config.server + ".list-manage.com/subscribe?u=" +
      config.userId + "&id=" + config.audienceId;
  }

  function siteKey(site) {
    const key = String((site && site.turnstileSiteKey) || "").trim();
    return /^[0-9A-Za-z_-]{10,100}$/.test(key) ? key : "";
  }

  const MODE_STATUS = {
    preview: "Preview copy: signup is not sent. On the live site this goes to the mailing list.",
    off: "Signups are turned off on this copy."
  };
  const CHECK_MISSING = "The signup check has not loaded. Please wait a moment and try again.";
  const NOT_OPEN = "The mailing list opens soon. Please check back.";

  function signupMode(site) {
    const mode = site && site.signupMode;
    return mode === "preview" || mode === "off" ? mode : "live";
  }

  function requestBody(fields, token) {
    return {
      email: String(fields.email || "").trim(),
      firstName: String(fields.firstName || "").trim(),
      lastName: String(fields.lastName || "").trim(),
      city: String(fields.city || "").trim(),
      state: String(fields.state || "").trim(),
      postalCode: String(fields.postalCode || "").trim(),
      country: String(fields.country || "").trim(),
      consent: fields.consent === true,
      website: String(fields.website || ""),
      token: String(token || "")
    };
  }

  function plainMessage(value) {
    return String(value || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }

  function visitorMessage(status, data) {
    const text = plainMessage(data && data.message);
    if (status >= 200 && status < 300) return text || "Check your email to confirm the signup.";
    return text || "The mailing list did not accept the signup. Please try again.";
  }

  return {
    TURNSTILE_SCRIPT,
    ENDPOINT,
    configOk,
    hostedPage,
    siteKey,
    signupMode,
    requestBody,
    visitorMessage,
    MODE_STATUS,
    CHECK_MISSING,
    NOT_OPEN
  };
});
