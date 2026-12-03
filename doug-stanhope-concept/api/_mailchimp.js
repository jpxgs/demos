/*
 * Mailchimp Marketing API helpers. The API key never leaves the server.
 * Members are upserted with PUT so a second signup updates the supplied fields
 * instead of failing as a duplicate.
 */
"use strict";

const crypto = require("crypto");

const COUNTRY_VALUES = new Set(require("../data/signup-countries.json"));

/* Numeric IDs are from the existing audience's hosted signup (MERGE1 etc.).
 * The API uses editable tags, so resolve the current tags by ID, never guess them.
 */
const FIELD_MAP = Object.freeze({
  firstName: { id: 2, max: 100, label: "First name", required: false },
  lastName: { id: 1, max: 100, label: "Last name", required: false },
  city: { id: 5, max: 100, label: "City", required: true },
  state: { id: 6, max: 100, label: "State or province", required: true },
  postalCode: { id: 3, max: 40, label: "ZIP or postal code", required: true },
  country: { id: 4, max: 100, label: "Country", required: true }
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readConfig(env, defaults) {
  const source = env || {};
  const fallback = defaults || {};
  const apiKey = String(source.MAILCHIMP_API_KEY || "").trim();
  // The key ends in its data center, such as "-us7", so the prefix only needs setting when it differs.
  const keySuffix = ((apiKey.match(/-([a-z0-9]+)$/i) || [])[1] || "").toLowerCase();
  const server = String(source.MAILCHIMP_SERVER_PREFIX || keySuffix).trim().toLowerCase();
  // The audience id is public and already in data/site.json; the variable overrides it.
  const audienceId = String(source.MAILCHIMP_AUDIENCE_ID || fallback.audienceId || "").trim();
  const statusIfNew = String(source.MAILCHIMP_STATUS_IF_NEW || "pending").trim().toLowerCase();
  const serverOk = /^[a-z0-9]{2,10}$/.test(server);
  const audienceOk = /^[A-Za-z0-9]+$/.test(audienceId);
  const statusOk = statusIfNew === "pending" || statusIfNew === "subscribed";
  const suffixOk = Boolean(apiKey) && keySuffix === server;
  const configured = Boolean(apiKey && serverOk && audienceOk && statusOk && suffixOk);
  return {
    apiKey,
    server,
    audienceId,
    statusIfNew,
    configured,
    serverOk,
    audienceOk,
    statusOk,
    suffixOk
  };
}

function subscriberHash(email) {
  return crypto.createHash("md5").update(email).digest("hex");
}

function memberUrl(config, email) {
  return "https://" + config.server + ".api.mailchimp.com/3.0/lists/" +
    config.audienceId + "/members/" + subscriberHash(email);
}

function authorization(config) {
  return "Basic " + Buffer.from("anystring:" + config.apiKey).toString("base64");
}

function mergeFieldsUrl(config) {
  return "https://" + config.server + ".api.mailchimp.com/3.0/lists/" +
    config.audienceId + "/merge-fields?count=100&fields=merge_fields.merge_id,merge_fields.tag,merge_fields.type,merge_fields.options";
}

function resolveMergeFields(payload, values) {
  const definitions = Array.isArray(payload && payload.merge_fields) ? payload.merge_fields : [];
  const entries = [];
  const tags = new Set();
  for (const [key, spec] of Object.entries(FIELD_MAP)) {
    const matches = definitions.filter((field) => field && field.merge_id === spec.id);
    const field = matches[0];
    const allowedTypes = key === "country" ? ["text", "dropdown", "radio"] :
      key === "postalCode" ? ["text", "zip"] : ["text"];
    if (matches.length !== 1 || typeof field.tag !== "string" ||
        !/^[A-Z0-9_]{1,10}$/i.test(field.tag) || tags.has(field.tag.toUpperCase()) ||
        !allowedTypes.includes(field.type)) {
      throw new Error("Mailchimp audience fields do not match the hosted form");
    }
    tags.add(field.tag.toUpperCase());
    const value = values[key];
    if (key === "country" && field.type !== "text" &&
        !(Array.isArray(field.options && field.options.choices) && field.options.choices.includes(value))) {
      throw new Error("Mailchimp audience no longer accepts this country option");
    }
    if (value) entries.push([field.tag, value]);
  }
  return Object.fromEntries(entries);
}

function memberBody(config, email, mergeFields) {
  return {
    email_address: email,
    status_if_new: config.statusIfNew,
    merge_fields: mergeFields
  };
}

function validateSubmission(body) {
  const source = body && typeof body === "object" ? body : {};
  if (String(source.website || "").trim()) return { honeypot: true };
  const email = typeof source.email === "string" ? source.email.trim().toLowerCase() : "";
  if (!EMAIL.test(email) || email.length > 254) return { error: "Enter a valid email address." };
  const values = {};
  for (const [key, spec] of Object.entries(FIELD_MAP)) {
    if (source[key] != null && typeof source[key] !== "string") return { error: "Check the signup fields and try again." };
    const value = (source[key] || "").trim();
    if (spec.required && !value) return { error: "Enter your " + spec.label.toLowerCase() + "." };
    if (value.length > spec.max) return { error: spec.label + " is too long." };
    values[key] = value;
  }
  if (!COUNTRY_VALUES.has(values.country)) return { error: "Choose a country from the list." };
  if (source.consent !== true) return { error: "Consent is required to subscribe." };
  return { email, values };
}

function interpret(status, payload) {
  const data = payload && typeof payload === "object" ? payload : {};
  const detail = String(data.title || "") + " " + String(data.detail || "");
  if (status === 200) {
    if (data.status === "pending") {
      return { status: 200, body: { ok: true, message: "Check your email to confirm the signup." } };
    }
    if (data.status === "subscribed") {
      return { status: 200, body: { ok: true, message: "You're on the list." } };
    }
    if (data.status === "unsubscribed" || data.status === "cleaned" || data.status === "archived") {
      return {
        status: 409,
        body: { message: "This address was not subscribed. It may have been removed from the list." }
      };
    }
    return { status: 200, body: { ok: true, message: "The signup was accepted." } };
  }
  if (status === 400 && /merge field|invalid resource/i.test(detail)) {
    return {
      status: 502,
      body: { message: "The mailing list could not accept those details. Please try again later." }
    };
  }
  if (status === 401 || status === 403) {
    return { status: 502, body: { message: "The mailing list credentials were rejected." } };
  }
  return { status: 502, body: { message: "The mailing list did not accept the signup." } };
}

module.exports = {
  FIELD_MAP,
  mergeFieldsUrl,
  resolveMergeFields,
  readConfig,
  subscriberHash,
  memberUrl,
  authorization,
  memberBody,
  validateSubmission,
  interpret
};
