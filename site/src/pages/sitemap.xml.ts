// Generated from the collection rather than from a plugin, so lastmod is the date the doc
// actually changed (updatedAt), not the date the build ran — a sitemap that claims every page
// changed today is a signal crawlers learn to ignore. The seed has to be 0, not Date.now():
// starting from "now" made the index's lastmod the build date, which is exactly the claim the
// comment above rules out.
import type { APIRoute } from "astro";
import { loadApps, appHref, absolute, dateOnly } from "../lib/catalog";

export const GET: APIRoute = async () => {
  const apps = await loadApps();
  const latest = apps.reduce((max, app) => Math.max(max, app.data.updatedAt.getTime()), 0);

  // `/` is public now, so the sitemap lists it. It has no content date of its own — it changes
  // with the app, not with a doc — and an absent lastmod is honest where a guess is not.
  const urls: { loc: string; lastmod?: string }[] = [
    { loc: absolute("/") },
    {
      loc: absolute("/apps/"),
      lastmod: latest > 0 ? dateOnly(new Date(latest)) : undefined,
    },
    ...apps.map((app) => ({ loc: absolute(appHref(app.id)), lastmod: dateOnly(app.data.updatedAt) })),
  ];

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (url) =>
        `  <url>\n    <loc>${url.loc}</loc>${url.lastmod ? `\n    <lastmod>${url.lastmod}</lastmod>` : ""}\n  </url>`,
    ),
    "</urlset>",
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
