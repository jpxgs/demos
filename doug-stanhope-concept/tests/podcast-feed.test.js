"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseFeed } = require("../api/_podcast-feed");
const handler = require("../api/podcast");

const item = (n, date) => `<item><title><![CDATA[Episode ${n} &amp; Friends]]></title><link>https://example.libsyn.com/ep-${n}</link><pubDate>${date}</pubDate></item>`;
const xml = `<?xml version="1.0"?><rss><channel><title>The Doug Stanhope Podcast</title><description>Talk.</description>` +
  Array.from({ length: 10 }, (_, i) => item(10 - i, `Tue, ${String(20 - i).padStart(2, "0")} Oct 2026 08:00:00 +0000`)).join("") +
  `</channel></rss>`;

test("the feed parser keeps the eight newest episodes", () => {
  const feed = parseFeed(xml, new Date("2026-12-02T12:00:00Z"));
  assert.equal(feed.episodes.length, 8);
  assert.equal(feed.episodeCount, 10);
  assert.deepEqual(feed.episodes[0], { title: "Episode 10 & Friends", date: "2026-10-20", url: "https://example.libsyn.com/ep-10" });
  assert.equal(feed.retrieved, "2026-12-02");
  assert.equal(feed.description, "Talk.");
});

test("the feed parser rejects a feed with no episodes or an unsafe link", () => {
  assert.throws(() => parseFeed("<rss><channel><title>x</title></channel></rss>"));
  assert.throws(() => parseFeed(`<rss><channel><item><title>x</title><link>javascript:alert(1)</link><pubDate>Tue, 20 Oct 2026 08:00:00 +0000</pubDate></item></channel></rss>`));
});

function fakeRes() {
  return {
    headers: {}, statusCode: 0, body: "",
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    end(b) { this.body = b; }
  };
}

test("the podcast endpoint is cached for an hour and reports feed failures", async () => {
  const realFetch = global.fetch;
  try {
    global.fetch = async () => ({ ok: true, text: async () => xml });
    let res = fakeRes();
    await handler({ method: "GET" }, res);
    assert.equal(res.statusCode, 200);
    assert.match(res.headers["cache-control"], /s-maxage=3600/);
    const payload = JSON.parse(res.body);
    assert.equal(payload.episodes.length, 8);
    assert.equal(Object.hasOwn(payload, "source"), false);

    global.fetch = async () => ({ ok: false, status: 500, text: async () => "" });
    res = fakeRes();
    await handler({ method: "GET" }, res);
    assert.equal(res.statusCode, 502);
    assert.equal(res.headers["cache-control"], "no-store");

    res = fakeRes();
    await handler({ method: "POST" }, res);
    assert.equal(res.statusCode, 405);
  } finally {
    global.fetch = realFetch;
  }
});
