/*
 * Turns a Google Sheet, published to the web as CSV, into show records.
 * One row is one show. Column names are matched loosely ("Ticket link",
 * "ticket url" and "Tickets" all work). Rows without a date are skipped.
 * The leading underscore keeps Vercel from deploying this file as its own endpoint.
 */
"use strict";

const ZONES = {
  eastern: "America/New_York",
  central: "America/Chicago",
  mountain: "America/Denver",
  arizona: "America/Phoenix",
  pacific: "America/Los_Angeles",
  alaska: "America/Anchorage",
  hawaii: "Pacific/Honolulu",
  atlantic: "America/Halifax",
  newfoundland: "America/St_Johns",
  uk: "Europe/London",
  ireland: "Europe/Dublin",
  "central europe": "Europe/Berlin",
  sydney: "Australia/Sydney",
  melbourne: "Australia/Melbourne",
  brisbane: "Australia/Brisbane",
  adelaide: "Australia/Adelaide",
  perth: "Australia/Perth",
  "new zealand": "Pacific/Auckland"
};

const COLUMNS = {
  date: ["date", "show date", "start date"],
  endDate: ["end date", "last date"],
  displayDate: ["display date", "date shown"],
  startTime: ["time", "start time", "show time"],
  endTime: ["end time"],
  timezone: ["timezone", "time zone", "zone"],
  name: ["name", "show name", "billing"],
  venue: ["venue"],
  city: ["city"],
  region: ["state", "region", "state or region", "province"],
  country: ["country"],
  address: ["address", "street address"],
  postalCode: ["postal code", "zip", "zip code", "postcode"],
  ticketUrl: ["ticket link", "ticket url", "tickets", "ticket"],
  status: ["status"],
  notes: ["notes", "note"],
  id: ["id"]
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const input = String(text || "").replace(/^﻿/, "");
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === "\"" && input[i + 1] === "\"") { field += "\""; i += 1; }
      else if (ch === "\"") quoted = false;
      else field += ch;
    } else if (ch === "\"") quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function isoDate(value) {
  const text = String(value || "").trim();
  let m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  return "";
}

function time24(value) {
  const text = String(value || "").trim().toLowerCase().replace(/\s+/g, "");
  if (!text) return "";
  const m = text.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?(am|pm|a\.m\.|p\.m\.)?$/);
  if (!m) return "";
  let hour = Number(m[1]);
  const minute = m[2] || "00";
  const half = m[3] ? m[3][0] : "";
  if (half === "p" && hour < 12) hour += 12;
  if (half === "a" && hour === 12) hour = 0;
  if (hour > 23 || Number(minute) > 59) return "";
  return `${String(hour).padStart(2, "0")}:${minute}`;
}

function zone(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  const named = ZONES[text.toLowerCase().replace(/\s+time$/, "")];
  return named || text;
}

function slug(value) {
  return String(value || "").normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function headerMap(header) {
  const map = {};
  header.forEach((name, index) => {
    const key = String(name || "").trim().toLowerCase().replace(/\s+/g, " ").replace(/[?:*]/g, "");
    for (const [field, names] of Object.entries(COLUMNS)) {
      if (names.includes(key) && map[field] === undefined) map[field] = index;
    }
  });
  return map;
}

function rowsToShows(csvText) {
  const rows = parseCsv(csvText).filter((row) => row.some((cell) => String(cell).trim()));
  if (rows.length < 2) return [];
  const map = headerMap(rows[0]);
  if (map.date === undefined) throw new Error("The sheet needs a Date column");
  const get = (row, field) => (map[field] === undefined ? "" : String(row[map[field]] || "").trim());
  const seen = new Set();
  const shows = [];
  for (const row of rows.slice(1)) {
    const date = isoDate(get(row, "date"));
    if (!date) continue;
    const city = get(row, "city");
    let id = slug(get(row, "id")) || slug(`${date}-${city || get(row, "venue") || "show"}`);
    if (seen.has(id)) id = slug(`${id}-${get(row, "venue")}`) || `${id}-2`;
    seen.add(id);
    const status = get(row, "status").toLowerCase();
    shows.push({
      id: id.slice(0, 80),
      name: get(row, "name") || "Doug Stanhope",
      date,
      endDate: isoDate(get(row, "endDate")),
      displayDate: get(row, "displayDate"),
      startTime: time24(get(row, "startTime")),
      endTime: time24(get(row, "endTime")),
      timezone: zone(get(row, "timezone")),
      venue: get(row, "venue"),
      city,
      region: get(row, "region"),
      country: get(row, "country"),
      address: get(row, "address"),
      postalCode: get(row, "postalCode"),
      ticketUrl: get(row, "ticketUrl"),
      status: status || "scheduled",
      notes: get(row, "notes")
    });
  }
  return shows;
}

function sheetUrlOk(url) {
  try {
    const parsed = new URL(String(url || ""));
    return parsed.protocol === "https:" && parsed.hostname === "docs.google.com" && /output=csv/.test(parsed.search);
  } catch {
    return false;
  }
}

function merge(fileShows, sheetShows) {
  const byId = new Map(fileShows.map((show) => [show.id, show]));
  for (const show of sheetShows) byId.set(show.id, show);
  return [...byId.values()];
}

module.exports = { parseCsv, isoDate, time24, zone, rowsToShows, sheetUrlOk, merge, ZONES };
