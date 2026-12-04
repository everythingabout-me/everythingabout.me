// /apps/search.json — the index the overview page searches.
//
// Server-rendered HTML cannot be searched beyond the words it already shows, and the useful
// words in a doc are the steps and the gotchas, not the summary. So the build emits one flat
// index over every field and the page filters it in memory: no search service, no runtime
// dependency on the Go process, and the same file is a plain corpus if an agent wants it.
//
// It is lazily fetched on the first keystroke, so a doc page never pays for it.
import type { APIRoute } from "astro";
import { pinyin } from "pinyin-pro";
import { loadApps, PLATFORM_LABELS, CATEGORY_LABELS } from "../../lib/catalog";

const HAN = /\p{Script=Han}+/u;

/**
 * The pinyin a person would type for a name, in the three shapes that come up: syllables
 * run together ("beiwanglu"), separated ("bei wang lu"), and initials ("bwl"). Latin words
 * are kept whole — pinyin-pro would otherwise spell "Apple" as "a p p l e".
 */
function spokenForms(text: string): string[] {
  const syllables: string[] = [];
  const initials: string[] = [];
  for (const part of text.split(/(\p{Script=Han}+)/u)) {
    if (!part) continue;
    if (part.replace(HAN, "") === "") {
      const spoken = pinyin(part, { toneType: "none", type: "array" });
      syllables.push(...spoken);
      initials.push(spoken.map((syllable) => syllable[0] ?? "").join(""));
    } else {
      const words = part.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      syllables.push(...words);
      initials.push(...words);
    }
  }
  return [syllables.join(""), syllables.join(" "), initials.join("")].filter(Boolean);
}

/** Markdown to the words a person would search for. Formatting characters are noise here. */
function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`[\]()!|~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const GET: APIRoute = async () => {
  const apps = await loadApps();

  const docs = apps.map((app) => {
    const data = app.data;
    const text = [
      ...data.steps.flatMap((step) => [step.action, step.note ?? ""]),
      ...data.outputs.flatMap((output) => [output.label, output.format, output.note ?? ""]),
      ...data.gotchas,
      plainText(app.body ?? ""),
    ]
      // A snippet is read out of this string, so segments need a separator a person can read:
      // joined with spaces it looked like one run-on sentence.
      .join("；")
      .replace(/\s+/g, " ")
      .trim();

    return {
      slug: app.id,
      name: data.name,
      icon: data.icon,
      exportability: data.exportability,
      aliases: data.aliases,
      category: CATEGORY_LABELS[data.category],
      categoryId: data.category,
      // Name and aliases only: a pinyin form of every step would multiply the index for
      // searches nobody makes ("bei wang lu" yes, "zhao pian xiang ce zhe zhao" no).
      say: [...new Set([data.name, ...data.aliases].flatMap((word) => spokenForms(word)))].join(" "),
      platforms: data.platforms.map((platform) => PLATFORM_LABELS[platform]),
      summary: data.summary,
      text,
    };
  });

  const body = JSON.stringify({ docs });
  // A size line per build: the index is one request by design, and someone should see the
  // day it stops being reasonable rather than discover it as a slow page.
  console.log(`[docs] search index: ${docs.length} docs, ${Math.round(body.length / 1024)} KB`);

  return new Response(body, {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
