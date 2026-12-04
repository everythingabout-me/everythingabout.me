// One file per app, in src/content/apps/<slug>.md. The frontmatter IS the document model:
// the page, the Markdown twin served to agents, the HowTo JSON-LD and the sitemap are all
// rendered from these fields, so a step can never appear in one place and not another.
//
// The schema is also the quality gate. These pages exist to be followed, so a doc that
// cannot say what to tap, what you get, and what goes wrong is not a thin page to be
// improved later — it is a broken page, and the build should refuse it. Cross-entry rules
// (duplicate step sets, alias collisions) live in src/lib/catalog.ts because a per-entry
// schema cannot see the other entries.
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const platform = z.enum(["ios", "android", "web", "desktop", "all"]);

const step = z.object({
  platform: platform.default("all"),
  // The literal path as it appears in the app, with "→" between levels. This is the part
  // that goes stale first, and the part a person actually follows.
  action: z.string().min(2).max(200),
  note: z.string().max(400).optional(),
});

const output = z.object({
  label: z.string().min(1).max(80),
  format: z.string().min(1).max(60),
  note: z.string().max(300).optional(),
});

const source = z.object({
  title: z.string().min(1).max(120),
  url: z.url(),
});

const category = z.enum([
  "messaging",
  "photos",
  "health",
  "account",
  "notes",
  "finance",
  "music",
  "bookmarks",
  "email",
  "files",
  "calendar",
  "video",
]);

const apps = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/apps" }),
  schema: z
    .object({
      name: z.string().min(1).max(60),
      // Answer-first: the first paragraph of the page, and the meta description, and the
      // sentence an assistant quotes. Say what is or is not exportable before any steps.
      summary: z.string().min(20).max(240),
      // Whether the app lets you take your data at all. Three states, because "partial" is
      // the honest answer for most big apps (WeChat exports its payment bills, not its chats)
      // and collapsing it into either end would make the label wrong on exactly the cards
      // people care about most.
      exportability: z.enum(["full", "partial", "none"]),
      // A thesvg icon name; scripts/icons.mjs turns it into /apps/icons/<icon>.svg and fails
      // the build if the package does not have it.
      icon: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "thesvg icon name"),
      category,
      platforms: z.array(platform.exclude(["all"])).min(1),
      aliases: z.array(z.string().min(1).max(60)).default([]),
      outputs: z.array(output).min(1),
      steps: z.array(step).min(3),
      gotchas: z.array(z.string().min(4).max(400)).min(1),
      sources: z.array(source).min(1),
      // Slugs of related apps, for a family that shares one export route (every Google
      // product goes through Takeout) without that route becoming the unit of the catalogue.
      related: z.array(z.string()).default([]),
      updatedAt: z.coerce.date(),
    })
    .superRefine((doc, ctx) => {
      // A listed platform without a single step for it is the failure that matters: the page
      // claims Android, and an Android reader finds iOS instructions. It costs a step per
      // platform, which is also the only place the platform difference can be written down.
      const tagged = new Set(doc.steps.map((s) => s.platform).filter((p) => p !== "all"));
      for (const p of new Set(doc.platforms)) {
        if (!tagged.has(p)) {
          ctx.addIssue({
            code: "custom",
            path: ["platforms"],
            message: `platforms lists "${p}" but no step is written for it`,
          });
        }
      }
      for (const p of tagged) {
        if (!doc.platforms.includes(p as (typeof doc.platforms)[number])) {
          ctx.addIssue({
            code: "custom",
            path: ["platforms"],
            message: `step for platform "${p}" but platforms does not list it`,
          });
        }
      }
      if (new Set(doc.platforms).size !== doc.platforms.length) {
        ctx.addIssue({ code: "custom", path: ["platforms"], message: "duplicate platform" });
      }
    }),
});

export const collections = { apps };
