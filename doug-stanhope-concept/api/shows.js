/*
 * Every show: the past dates in data/shows.json plus the rows of the Google
 * Sheet whose published CSV link is in the host setting SHOWS_SHEET_CSV_URL
 * (or, failing that, showsSheetCsv in data/site.json). A sheet row with the same id
 * as a file row replaces it. The host's cache keeps one copy for five minutes,
 * so a change in the sheet shows on the site within about five minutes.
 * If the sheet cannot be read, the file's shows are returned on their own.
 * The page falls back to data/shows.json if this endpoint is not there.
 */
"use strict";

const fileShows = require("../data/shows.json");
const site = require("../data/site.json");
const sheet = require("./_sheet");
const showsApi = require("../js/shows.js");

function valid(list) {
  return list.map(showsApi.prepare).filter((show) => show && showsApi.validateShow(show).length === 0);
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.statusCode = 405;
    return res.end(JSON.stringify({ message: "Method not allowed." }));
  }
  let shows = fileShows;
  const url = String(process.env.SHOWS_SHEET_CSV_URL || (site && site.showsSheetCsv) || "").trim();
  if (url && sheet.sheetUrlOk(url)) {
    try {
      const response = await fetch(url, { headers: { Accept: "text/csv" }, redirect: "follow", signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("Sheet request failed (" + response.status + ")");
      const rows = sheet.rowsToShows(await response.text());
      const usable = valid(rows);
      shows = sheet.merge(fileShows, usable);
      res.setHeader("X-Shows-Source", "file+sheet");
      res.setHeader("X-Shows-Skipped", String(rows.length - usable.length));
    } catch (error) {
      console.error("Show sheet failed", error && error.message);
      res.setHeader("X-Shows-Source", "file");
    }
  }
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
  res.statusCode = 200;
  return res.end(JSON.stringify(shows));
};
