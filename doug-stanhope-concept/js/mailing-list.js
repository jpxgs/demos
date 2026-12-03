/*
 * Mailing-list form.
 * 1. When a visitor first touches the form, load Cloudflare Turnstile. For most
 *    people it runs unseen and shows nothing. It asks for a click only if the
 *    visitor looks like a bot.
 * 2. On submit, send the fields and the Turnstile token to /api/subscribe.
 *    The server checks the token with Cloudflare before Mailchimp is contacted.
 */
(() => {
  "use strict";

  const form = document.querySelector("#mailing-list-form");
  const status = document.querySelector("#signup-status");
  const check = document.querySelector("#signup-check");
  const helper = window.MailchimpForm;
  if (!form || !status || !helper) return;

  const submitButton = form.querySelector('button[type="submit"]');
  let site = null;
  let widgetId = null;
  let token = "";
  let loading = null;

  const siteReady = fetch("data/site.json", { headers: { Accept: "application/json" }, cache: "no-cache" })
    .then((response) => (response.ok ? response.json() : {}))
    .catch(() => ({}))
    .then((data) => {
      site = data || {};
      return site;
    });

  // Asks the server whether signups are set up. The answer carries the public bot-check key.
  let serverState = null;
  function serverReady() {
    if (!serverState) {
      serverState = fetch(helper.ENDPOINT, { headers: { Accept: "application/json" }, cache: "no-store" })
        .then((response) => (response.ok ? response.json() : {}))
        .catch(() => ({}));
    }
    return serverState;
  }

  function loadTurnstile() {
    if (loading) return loading;
    loading = siteReady.then(async (data) => {
      if (helper.signupMode(data) !== "live" || !check) return null;
      const state = await serverReady();
      const key = helper.siteKey({ turnstileSiteKey: state && state.siteKey }) || helper.siteKey(data);
      if (!state || !state.configured || !key) return null;
      return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = helper.TURNSTILE_SCRIPT;
        script.async = true;
        script.onload = () => {
          widgetId = window.turnstile.render(check, {
            sitekey: key,
            action: "signup",
            appearance: "interaction-only",
            "refresh-expired": "auto",
            callback: (value) => { token = value; },
            "expired-callback": () => { token = ""; },
            "error-callback": () => { token = ""; }
          });
          resolve(widgetId);
        };
        script.onerror = () => reject(new Error("Turnstile did not load"));
        document.head.appendChild(script);
      });
    }).catch(() => null);
    return loading;
  }

  function waitForToken(ms) {
    return new Promise((resolve) => {
      const started = Date.now();
      (function poll() {
        if (token || Date.now() - started > ms) return resolve(token);
        window.setTimeout(poll, 150);
      })();
    });
  }

  form.addEventListener("focusin", loadTurnstile, { once: true });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "";
    if (!form.reportValidity()) return;

    const data = await siteReady;
    const mode = helper.signupMode(data);
    if (mode !== "live") {
      status.textContent = helper.MODE_STATUS[mode];
      return;
    }

    const state = await serverReady();
    if (!state || !state.configured) {
      status.textContent = helper.NOT_OPEN;
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Sending";
    try {
      await loadTurnstile();
      const value = await waitForToken(10000);
      if (!value) {
        status.textContent = helper.CHECK_MISSING;
        return;
      }
      const fields = new FormData(form);
      const body = helper.requestBody({
        email: fields.get("email"),
        firstName: fields.get("firstName"),
        lastName: fields.get("lastName"),
        city: fields.get("city"),
        state: fields.get("state"),
        postalCode: fields.get("postalCode"),
        country: fields.get("country"),
        consent: form.querySelector("#signup-consent").checked,
        website: fields.get("website")
      }, value);
      const response = await fetch(helper.ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body)
      });
      let result = {};
      try {
        result = await response.json();
      } catch {
        result = {};
      }
      status.textContent = helper.visitorMessage(response.status, result);
      if (response.ok) form.reset();
    } catch {
      status.textContent = "The mailing list could not be reached. Please try again.";
    } finally {
      token = "";
      if (widgetId !== null && window.turnstile) window.turnstile.reset(widgetId);
      submitButton.disabled = false;
      submitButton.textContent = "Sign up";
    }
  });
})();
