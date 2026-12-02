/*
 * Replace data/podcast.json with the current public RSS feed.
 * Run from doug-stanhope-concept: node scripts/refresh-podcast.js
 * On Vercel the page reads the live feed through api/podcast.js. This file is
 * only the fallback for hosts that do not run api/ files, or if the feed is down.
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { fetchFeed } = require("../api/_podcast-feed");

const OUT = path.join(__dirname, "..", "data", "podcast.json");

fetchFeed()
  .then((payload) => {
    fs.writeFileSync(OUT, JSON.stringify(payload, null, 2) + "\n");
    console.log("Wrote " + payload.episodes.length + " of " + payload.episodeCount + " episodes to " + path.relative(process.cwd(), OUT));
  })
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
