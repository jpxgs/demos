/*
 * Live podcast episode list. The page asks for this first and falls back to
 * data/podcast.json if it fails, or on a host that does not run api/ files.
 * The host's cache keeps one copy for an hour, so the feed is read at most
 * about once an hour no matter how many people visit.
 */
"use strict";

const { fetchFeed } = require("./_podcast-feed");

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.statusCode = 405;
    return res.end(JSON.stringify({ message: "Method not allowed." }));
  }
  try {
    const feed = await fetchFeed();
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
    res.statusCode = 200;
    return res.end(JSON.stringify(feed));
  } catch (error) {
    console.error("Podcast feed failed", error && error.message);
    res.setHeader("Cache-Control", "no-store");
    res.statusCode = 502;
    return res.end(JSON.stringify({ message: "The podcast feed is unavailable." }));
  }
};
