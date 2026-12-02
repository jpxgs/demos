"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sheet = require("../api/_sheet");
const shows = require("../js/shows.js");

const csv = [
  "Date,Time,Time zone,Venue,City,State,Country,Address,Postal code,Ticket link,Status,Notes",
  "3/18/2099,8:00 PM,Pacific,\"The Room, Upstairs\",Example City,CA,US,123 Main Street,90000,https://tickets.example.com/a,,\"Two \"\"shows\"\"\"",
  "2099-03-19,7pm,America/Chicago,Club,Other Town,IL,US,,,https://tickets.example.com/b,Sold Out,",
  "2099-03-19,9:30 PM,Central,Club Late,Other Town,IL,US,,,,cancelled,",
  ",,,,,,,,,,,",
  "not a date,8 PM,Pacific,Skipped,Nowhere,CA,US,,,,,",
  "4/1/2099,25:00,Pacific,Bad time,Somewhere,CA,US,,,,,",
  "4/2/2099,,,Bad status,Town,CA,US,,,,maybe,"
].join("\r\n");

test("a published sheet becomes show records the page accepts", () => {
  const rows = sheet.rowsToShows(csv);
  assert.equal(rows.length, 5);
  const [first, second, third, fourth, fifth] = rows;
  assert.equal(first.id, "2099-03-18-example-city");
  assert.equal(first.date, "2099-03-18");
  assert.equal(first.startTime, "20:00");
  assert.equal(first.timezone, "America/Los_Angeles");
  assert.equal(first.venue, "The Room, Upstairs");
  assert.equal(first.notes, "Two \"shows\"");
  assert.equal(first.status, "scheduled");
  assert.equal(second.startTime, "19:00");
  assert.equal(second.status, "sold out");
  assert.notEqual(third.id, second.id);
  assert.equal(third.timezone, "America/Chicago");
  assert.equal(third.startTime, "21:30");
  for (const show of [first, second, third]) {
    assert.deepEqual(shows.validateShow(shows.prepare(show)), [], show.id);
  }
  assert.equal(fourth.startTime, "", "an unreadable time is left blank, the date still shows");
  assert.notDeepEqual(shows.validateShow(shows.prepare(fifth)), [], "an unknown status is refused");
});

test("the sheet link must be a published Google Sheets CSV", () => {
  assert.equal(sheet.sheetUrlOk("https://docs.google.com/spreadsheets/d/e/2PACX-abc/pub?gid=0&single=true&output=csv"), true);
  assert.equal(sheet.sheetUrlOk("https://docs.google.com/spreadsheets/d/abc/edit"), false);
  assert.equal(sheet.sheetUrlOk("http://docs.google.com/x?output=csv"), false);
  assert.equal(sheet.sheetUrlOk("https://evil.example/x?output=csv"), false);
});

test("a sheet row replaces the file row with the same id", () => {
  const merged = sheet.merge([{ id: "a", venue: "old" }, { id: "b" }], [{ id: "a", venue: "new" }, { id: "c" }]);
  assert.deepEqual(merged.map((s) => [s.id, s.venue]), [["a", "new"], ["b", undefined], ["c", undefined]]);
});

test("the template sheet parses and its example row is valid", () => {
  const text = fs.readFileSync(path.join(__dirname, "..", "docs", "templates", "tour-dates-sheet.csv"), "utf8");
  const rows = sheet.rowsToShows(text);
  assert.equal(rows.length, 1);
  assert.deepEqual(shows.validateShow(shows.prepare(rows[0])), []);
});

function fakeRes() {
  return { headers: {}, statusCode: 0, body: "", setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = b; } };
}

test("the sheet link can come from the host setting", async () => {
  const realFetch = global.fetch;
  const saved = process.env.SHOWS_SHEET_CSV_URL;
  let asked = "";
  process.env.SHOWS_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-env/pub?output=csv";
  delete require.cache[require.resolve("../api/shows")];
  const handler = require("../api/shows");
  try {
    global.fetch = async (url) => { asked = url; return { ok: true, text: async () => csv }; };
    const res = fakeRes();
    await handler({ method: "GET" }, res);
    assert.equal(asked, process.env.SHOWS_SHEET_CSV_URL);
    assert.equal(res.headers["x-shows-source"], "file+sheet");
  } finally {
    global.fetch = realFetch;
    if (saved === undefined) delete process.env.SHOWS_SHEET_CSV_URL; else process.env.SHOWS_SHEET_CSV_URL = saved;
    delete require.cache[require.resolve("../api/shows")];
  }
});

test("the shows endpoint serves the file when no sheet is set, and is cached", async () => {
  const handler = require("../api/shows");
  const res = fakeRes();
  await handler({ method: "GET" }, res);
  assert.equal(res.statusCode, 200);
  assert.match(res.headers["cache-control"], /s-maxage=300/);
  const file = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "shows.json"), "utf8"));
  assert.equal(JSON.parse(res.body).length, file.length);
});

test("the shows endpoint merges a configured sheet and survives a sheet failure", async () => {
  const site = require("../data/site.json");
  const original = site.showsSheetCsv;
  const realFetch = global.fetch;
  site.showsSheetCsv = "https://docs.google.com/spreadsheets/d/e/2PACX-test/pub?output=csv";
  delete require.cache[require.resolve("../api/shows")];
  const handler = require("../api/shows");
  const file = require("../data/shows.json");
  try {
    global.fetch = async () => ({ ok: true, text: async () => csv });
    let res = fakeRes();
    await handler({ method: "GET" }, res);
    let body = JSON.parse(res.body);
    assert.equal(body.length, file.length + 4);
    assert.equal(res.headers["x-shows-skipped"], "1");
    assert.ok(body.some((show) => show.id === "2099-03-18-example-city"));

    global.fetch = async () => ({ ok: false, status: 500, text: async () => "" });
    res = fakeRes();
    await handler({ method: "GET" }, res);
    body = JSON.parse(res.body);
    assert.equal(body.length, file.length);
    assert.equal(res.headers["x-shows-source"], "file");
  } finally {
    global.fetch = realFetch;
    site.showsSheetCsv = original;
    delete require.cache[require.resolve("../api/shows")];
  }
});
