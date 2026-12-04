// The Markdown twin of every doc page: /apps/<slug>.md.
//
// This exists because a doc is something you hand to an assistant, and HTML chrome is noise
// to it. Same source, one renderer (lib/catalog.docMarkdown), so the twin cannot drift from
// the page. Pages also advertise it with rel="alternate".
import type { APIRoute } from "astro";
import { loadApps, docMarkdown } from "../../lib/catalog";

export async function getStaticPaths() {
  const apps = await loadApps();
  return apps.map((app) => ({ params: { slug: app.id }, props: { markdown: docMarkdown(app) } }));
}

export const GET: APIRoute = ({ props }) =>
  new Response(props.markdown as string, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
