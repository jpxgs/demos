/*
 * Reads the public podcast RSS feed into the shape of data/podcast.json.
 * The leading underscore keeps Vercel from deploying this file as its own endpoint.
 * Used by api/podcast.js (live) and scripts/refresh-podcast.js (the committed fallback file).
 */
"use strict";

const FEED_URL = "https://rss.libsyn.com/shows/623910/destinations/5490435.xml";
const KEEP = 8;

function decode(xml) {
  return xml
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function tag(block, name) {
  const match = block.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i"));
  return match ? decode(match[1]).replace(/\s+/g, " ").trim() : "";
}

function parseFeed(xml, today) {
  const text = String(xml || "");
  const firstItem = text.search(/<item\b/i);
  if (firstItem < 0) throw new Error("The feed had no episodes");
  const items = text.split(/<item\b/i).slice(1);
  const episodes = items.slice(0, KEEP).map((block) => {
    const parsed = new Date(tag(block, "pubDate"));
    if (Number.isNaN(parsed.getTime())) throw new Error("An episode is missing a date");
    const url = tag(block, "link");
    const title = tag(block, "title");
    if (!title || !url.startsWith("https://")) throw new Error("An episode is missing a title or https link");
    return { title, date: parsed.toISOString().slice(0, 10), url };
  });
  const channel = text.slice(0, firstItem);
  return {
    source: FEED_URL,
    retrieved: (today || new Date()).toISOString().slice(0, 10),
    title: tag(channel, "title") || "The Doug Stanhope Podcast",
    description: tag(channel, "description"),
    episodeCount: items.length,
    episodes
  };
}

async function fetchFeed() {
  const response = await fetch(FEED_URL, {
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error("RSS request failed (" + response.status + ")");
  return parseFeed(await response.text());
}

module.exports = { FEED_URL, KEEP, parseFeed, fetchFeed };
