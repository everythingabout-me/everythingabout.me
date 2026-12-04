// Generated from the collection rather than from a plugin, so lastmod is the date the doc
// actually changed (updatedAt), not the date the build ran — a sitemap that claims every page
// changed today is a signal crawlers learn to ignore.
import type { APIRoute } from "astro";
import { loadApps, appHref, absolute, dateOnly } from "../lib/catalog";

export const GET: APIRoute = async () => {
  const apps = await loadApps();
  const latest = apps.reduce((max, app) => Math.max(max, app.data.updatedAt.getTime()), Date.now());

  const urls = [
    { loc: absolute("/apps/"), lastmod: dateOnly(new Date(latest)) },
    ...apps.map((app) => ({ loc: absolute(appHref(app.id)), lastmod: dateOnly(app.data.updatedAt) })),
  ];

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url>\n    <loc>${url.loc}</loc>\n    <lastmod>${url.lastmod}</lastmod>\n  </url>`),
    "</urlset>",
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
