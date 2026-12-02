/*
 * Loads show and editorial data, then fills the single page.
 */
(() => {
  "use strict";

  const showsApi = window.StanhopeShows;
  const contentApi = window.StanhopeContent;
  const dates = document.querySelector("#upcoming-shows");
  const past = document.querySelector("#past-shows");

  const unavailable = (node, message) => {
    if (node) node.textContent = message;
  };

  const replaceJsonLd = (id, data) => {
    const existing = document.getElementById(id);
    if (existing) existing.remove();
    if (!data) return;
    const script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(data);
    document.head.appendChild(script);
  };

  if (dates && showsApi) {
    // Past dates plus the Google Sheet, through api/shows.js. Falls back to the file on a static host.
    fetch("./api/shows/", { headers: { Accept: "application/json" } })
      .then((response) => {
        const type = response.headers.get("Content-Type") || "";
        if (!response.ok || !type.includes("json")) throw new Error("No live list");
        return response;
      })
      .catch(() => fetch("./data/shows.json", { headers: { Accept: "application/json" }, cache: "no-cache" }))
      .then((response) => {
        if (!response.ok) throw new Error("Show data request failed");
        return response.json();
      })
      .then(async (data) => {
        if (!Array.isArray(data)) throw new Error("Show data must be an array");
        const shows = data.map(showsApi.prepare).filter(Boolean);
        const now = Date.now();
        dates.innerHTML = showsApi.renderUpcomingList(shows, now);
        if (past) past.innerHTML = showsApi.renderArchive(shows, now);
        let siteUrl = window.location.origin;
        try {
          const siteResponse = await fetch("./data/site.json", { headers: { Accept: "application/json" }, cache: "no-cache" });
          if (siteResponse.ok) {
            const site = await siteResponse.json();
            if (site.siteUrl) siteUrl = site.siteUrl;
          }
        } catch {
          siteUrl = window.location.origin;
        }
        const graph = showsApi.buildEventGraph(shows, siteUrl, now);
        replaceJsonLd("event-jsonld", graph.length ? { "@context": "https://schema.org", "@graph": graph } : null);
      })
      .catch(() => {
        unavailable(dates, "Show dates are temporarily unavailable. Please check back shortly.");
      })
      .finally(() => {
        document.dispatchEvent(new Event("archive:ready"));
      });
  }

  // Live episode list from api/podcast.js. Falls back to the committed file on a static host or if the feed is down.
  const podcastFeed = () => fetch("./api/podcast/", { headers: { Accept: "application/json" } })
    .then((response) => {
      const type = response.headers.get("Content-Type") || "";
      if (!response.ok || !type.includes("json")) throw new Error("No live feed");
      return response;
    })
    .catch(() => fetch("./data/podcast.json", { headers: { Accept: "application/json" }, cache: "no-cache" }));

  if (contentApi) {
    Promise.all([
      fetch("./data/content.json", { headers: { Accept: "application/json" }, cache: "no-cache" }),
      podcastFeed(),
      fetch("./data/sources.json", { headers: { Accept: "application/json" }, cache: "no-cache" }),
      fetch("./data/site.json", { headers: { Accept: "application/json" }, cache: "no-cache" })
    ])
      .then(async ([contentResponse, feedResponse, sourceResponse, siteResponse]) => {
        if (!contentResponse.ok) throw new Error("Content request failed");
        const content = await contentResponse.json();
        const feed = feedResponse.ok ? await feedResponse.json() : null;
        const sources = sourceResponse.ok ? await sourceResponse.json() : [];
        const site = siteResponse.ok ? await siteResponse.json() : {};
        return contentApi.renderAll(content, feed, sources, site.siteUrl);
      })
      .then((rendered) => {
        const mounts = {
          "podcast-body": rendered.podcast,
          "bio-body": rendered.bio,
          "work-body": rendered.work,
          "press-body": rendered.press,
          "archive-intro": rendered.archive,
          "footer-body": rendered.footer
        };
        Object.entries(mounts).forEach(([id, html]) => {
          const node = document.getElementById(id);
          if (node) node.innerHTML = html;
        });
        replaceJsonLd("profile-jsonld", rendered.person);
      })
      .catch(() => {
        ["podcast-body", "bio-body", "work-body", "press-body", "archive-intro", "footer-body"].forEach((id) => {
          unavailable(document.getElementById(id), "This section is temporarily unavailable.");
        });
      });
  }
})();
