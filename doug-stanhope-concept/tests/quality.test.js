"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const mailchimp = require("../api/_mailchimp.js");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "test-results") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

test("canonical host is consistent across the public files", () => {
  const site = JSON.parse(read("data/site.json"));
  const origin = String(site.siteUrl).replace(/\/+$/, "");
  const escaped = origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const html = read("index.html");
  const sitemap = read("sitemap.xml");
  const robots = read("robots.txt");
  assert.match(html, new RegExp(`rel="canonical" href="${escaped}/"`));
  assert.match(html, new RegExp(`property="og:url" content="${escaped}/"`));
  assert.match(sitemap, new RegExp(`<loc>${escaped}/</loc>`));
  assert.match(robots, new RegExp(`Sitemap: ${escaped}/sitemap.xml`));
  assert.equal(sitemap.match(/<loc>/g).length, 1);
});

test("the form sends to the protected endpoint, not straight to Mailchimp", () => {
  const site = JSON.parse(read("data/site.json"));
  const embed = require("../js/mailchimp-form.js");
  const html = read("index.html");
  assert.match(html, /name="EMAIL"/);
  assert.match(html, /name="REGION"/);
  assert.match(html, /name="website"/);
  assert.match(html, /<div id="signup-check"/);
  assert.match(html, /<form id="mailing-list-form"[^>]* action="#list"/);
  assert.doesNotMatch(html, /<form[^>]*list-manage\.com/);
  assert.doesNotMatch(html, /name="b_[a-zA-Z0-9_]+"/);
  assert.equal(embed.ENDPOINT, "api/subscribe/");
  assert.ok(["live", "preview", "off"].includes(site.signupMode), site.signupMode);
  if (site.signupMode === "live") assert.ok(embed.siteKey(site), "live signup needs turnstileSiteKey");
  if (site.signupMode === "off") {
    assert.match(html, /<form id="mailing-list-form"[^>]* hidden>/);
    assert.doesNotMatch(html, /<p id="signup-off"[^>]* hidden>/);
  } else {
    assert.doesNotMatch(html, /<form id="mailing-list-form"[^>]* hidden>/);
    assert.match(html, /<p id="signup-off"[^>]* hidden>/);
  }
  assert.ok(html.includes(embed.hostedPage(site.mailchimp).replace(/&/g, "&amp;")), "no-script link to the hosted form");
  for (const region of mailchimp.REGIONS) {
    assert.ok(html.includes(`value="${region}"`), region);
  }
});

test("signup messages and modes", () => {
  const embed = require("../js/mailchimp-form.js");
  assert.equal(embed.signupMode({ signupMode: "live" }), "live");
  assert.equal(embed.signupMode({ signupMode: "preview" }), "preview");
  assert.equal(embed.signupMode({ signupMode: "off" }), "off");
  assert.equal(embed.signupMode({}), "live");
  assert.equal(embed.siteKey({ turnstileSiteKey: "0x4AAAAAAAexample" }), "0x4AAAAAAAexample");
  assert.equal(embed.siteKey({ turnstileSiteKey: "<script>" }), "");
  assert.equal(
    embed.visitorMessage(502, { message: "The mailing list rejected the region field. It may need to be created in Mailchimp." }),
    embed.REGION_REJECTION
  );
  assert.equal(embed.visitorMessage(200, { ok: true, message: "Check your email to confirm the signup." }), "Check your email to confirm the signup.");
  assert.match(embed.visitorMessage(403, { message: "The signup check did not pass. Please try again." }), /check did not pass/);
  assert.deepEqual(
    embed.requestBody({ email: " a@b.co ", region: "Asia", consent: true, website: "" }, "tok"),
    { email: "a@b.co", region: "Asia", consent: true, website: "", token: "tok" }
  );
  assert.equal(
    embed.MODE_STATUS.preview,
    "Preview copy: signup is not sent. On the live site this goes to the mailing list."
  );
});

test("internal pages point back at the single page and do not keep the old Patreon URL", () => {
  const htmlFiles = walk(root).filter((file) => file.endsWith(".html") && !file.includes(`${path.sep}archive${path.sep}`));
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(html, /patreon\.com\/dougstanhope/, path.relative(root, file));
    assert.doesNotMatch(html, /href="https:\/\/www\.avclub\.com\/"/, path.relative(root, file));
    assert.doesNotMatch(html, /href="https:\/\/www\.heraldscotland\.com\/"/, path.relative(root, file));
  }
  for (const folder of ["tour", "podcast", "about", "press", "recordings", "books", "journal", "store"]) {
    const html = read(folder + "/index.html");
    assert.match(html, /noindex/);
    const origin = JSON.parse(read("data/site.json")).siteUrl.replace(/\/+$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(html, new RegExp(`rel="canonical" href="${origin}/#`));
  }
});

test("no secrets or unused headshot files are committed", () => {
  const textFiles = walk(root).filter((file) => /\.(html|js|json|css|md|txt|xml|yml)$/.test(file));
  for (const file of textFiles) {
    const text = fs.readFileSync(file, "utf8");
    const relative = path.relative(root, file);
    assert.doesNotMatch(text, /[0-9a-f]{32}-us\d+/i, relative);
    if (!relative.startsWith("tests" + path.sep)) {
      assert.doesNotMatch(text, /MAILCHIMP_API_KEY\s*=\s*["'][^"']+["']/, relative);
    }
  }
  const press = fs.readdirSync(path.join(root, "assets", "press"));
  const images = press.filter((name) => /\.(jpe?g|png|webp|gif|avif)$/i.test(name));
  const content = JSON.parse(read("data/content.json"));
  const referenced = new Set((content.headshots || []).map((shot) => path.basename(shot.src || "")));
  for (const image of images) assert.ok(referenced.has(image), image);
  for (const shot of content.headshots || []) {
    assert.ok(fs.existsSync(path.join(root, shot.src)), shot.src);
  }
});

test("the theme script is inline, early, and allowed by the content security policy", () => {
  const crypto = require("node:crypto");
  const html = read("index.html");
  const match = html.match(/<script id="theme-boot">([\s\S]*?)<\/script>/);
  assert.ok(match, "theme boot script");
  const hash = crypto.createHash("sha256").update(match[1]).digest("base64");
  const head = html.slice(0, html.indexOf("</head>"));
  assert.ok(head.indexOf('id="theme-boot"') < head.indexOf('rel="stylesheet"'));
  assert.match(html, /data-theme-toggle/);
  assert.match(html, /Day/);
  assert.match(html, /Night/);
  const vercel = JSON.parse(read("vercel.json"));
  const csp = vercel.headers[0].headers.find((header) => header.key === "Content-Security-Policy").value;
  assert.match(csp, new RegExp(`'sha256-${hash.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}'`));
  const css = read("style.css");
  assert.match(css, /html\[data-theme="night"\]/);
  assert.match(css, /--paper:\s*#1c1916/);
  assert.match(css, /--ink:\s*#f3efe6/);
  assert.match(read("archive/banner.css"), /#1c1916/);
  assert.match(read("archive/banner.css"), /#f3efe6/);
});

test("section order and security headers are present", () => {
  const html = read("index.html");
  const ids = [...html.matchAll(/<section id="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(ids, ["dates", "podcast", "list", "bio", "work", "press", "archive"]);
  for (const file of [
    "fonts/ibm-plex-sans-400.woff2",
    "fonts/ibm-plex-sans-600.woff2",
    "fonts/ibm-plex-mono-400.woff2",
    "fonts/ibm-plex-mono-500.woff2"
  ]) {
    const bytes = fs.readFileSync(path.join(root, file));
    assert.equal(bytes.subarray(0, 4).toString(), "wOF2", file);
  }
  assert.match(read("fonts/OFL.txt"), /SIL Open Font License/);
  assert.match(read("style.css"), /font-display:\s*swap/);
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/);
  const podcast = JSON.parse(read("data/podcast.json"));
  assert.equal(podcast.episodeCount > 0, true);
  for (const episode of podcast.episodes) {
    assert.match(episode.url, /^https:\/\//);
    assert.match(episode.date, /^\d{4}-\d{2}-\d{2}$/);
  }
  const vercel = JSON.parse(read("vercel.json"));
  const headers = vercel.headers[0].headers.map((header) => header.key);
  for (const key of ["Content-Security-Policy", "X-Content-Type-Options", "Referrer-Policy", "X-Frame-Options"]) {
    assert.ok(headers.includes(key), key);
  }
  const csp = vercel.headers[0].headers.find((header) => header.key === "Content-Security-Policy").value;
  assert.match(csp, /frame-src https:\/\/omny\.fm/);
  assert.match(csp, /connect-src 'self'/);
  assert.match(csp, /script-src [^;]*https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /frame-src [^;]*https:\/\/challenges\.cloudflare\.com/);
  assert.doesNotMatch(csp, /list-manage/);
});
