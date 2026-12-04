// Everything the pages, the Markdown twin and the JSON-LD read from: the collection, the
// display vocabulary, and the cross-entry quality gate.
//
// The gate lives here rather than in the schema because a per-entry schema cannot see the
// other entries. It runs on the first load in a build, so a duplicate or copy-pasted guide
// fails `npm run build` instead of shipping a few thousand near-identical pages — which is
// the pattern search engines treat as scaled content abuse, not documentation.
import { getCollection, type CollectionEntry } from "astro:content";

export type AppDoc = CollectionEntry<"apps">;
export type CategoryId = AppDoc["data"]["category"];
export type PlatformId = AppDoc["data"]["steps"][number]["platform"];
export type Step = AppDoc["data"]["steps"][number];
/** A platform something can be done on; "all" is a step tag, never a device. */
export type DevicePlatform = Exclude<PlatformId, "all">;

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  messaging: "聊天与社交",
  photos: "照片与视频",
  account: "账号与平台",
  health: "健康与运动",
  notes: "笔记与文档",
  finance: "账单与财务",
  files: "云盘与备份",
  music: "音乐与播客",
  bookmarks: "收藏与书签",
  email: "邮件",
  calendar: "日历与通讯录",
  video: "视频与观看记录",
};

/** Display order: what people look for first, then the long tail. */
export const CATEGORY_ORDER: CategoryId[] = [
  "messaging",
  "photos",
  "account",
  "health",
  "notes",
  "finance",
  "files",
  "music",
  "bookmarks",
  "email",
  "calendar",
  "video",
];

export const PLATFORM_LABELS: Record<PlatformId, string> = {
  ios: "iOS",
  android: "Android",
  web: "网页",
  desktop: "桌面端",
  all: "通用",
};

const PLATFORM_ORDER: DevicePlatform[] = ["ios", "android", "web", "desktop"];

export type Exportability = AppDoc["data"]["exportability"];

export const EXPORTABILITY: Record<Exportability, { label: string }> = {
  full: { label: "能导出" },
  partial: { label: "部分能导出" },
  none: { label: "不能导出" },
};

export function appHref(id: string): string {
  return `/apps/${id}/`;
}

export function appMarkdownHref(id: string): string {
  return `/apps/${id}.md`;
}

export function absolute(href: string): string {
  return new URL(href, import.meta.env.SITE).href;
}

export function dateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * "<name>数据导出方法" without the Latin-script space: Chinese typography does not want a
 * space before a Chinese suffix, but "Google 账号（Takeout）数据导出方法" needs one when the
 * name ends in a Latin word. The <title> and the Article headline must agree, so both use this.
 */
export function docTitle(doc: AppDoc): string {
  const name = doc.data.name;
  return /[A-Za-z0-9]$/.test(name) ? `${name} 数据导出方法` : `${name}数据导出方法`;
}

let catalog: Promise<AppDoc[]> | undefined;

/** Every doc, in display order. One load per build; the quality gate runs there. */
export function loadApps(): Promise<AppDoc[]> {
  catalog ??= buildCatalog();
  return catalog;
}

async function buildCatalog(): Promise<AppDoc[]> {
  const apps = await getCollection("apps");
  apps.sort(
    (a, b) =>
      CATEGORY_ORDER.indexOf(a.data.category) - CATEGORY_ORDER.indexOf(b.data.category) ||
      a.data.name.localeCompare(b.data.name, "zh-Hans-CN"),
  );
  assertCatalogQuality(apps);
  return apps;
}

export type CategoryGroup = { id: CategoryId; label: string; apps: AppDoc[] };

export function groupByCategory(apps: AppDoc[]): CategoryGroup[] {
  return CATEGORY_ORDER.map((id) => ({
    id,
    label: CATEGORY_LABELS[id],
    apps: apps.filter((app) => app.data.category === id),
  })).filter((group) => group.apps.length > 0);
}

export type StepGroup = { platform: PlatformId; label: string; steps: Step[] };

/**
 * Steps grouped for display. Shared ("all") steps come first because they are the setup
 * before any platform-specific menu; a single group is rendered without its heading, since
 * "iOS" above the only list on an iPhone-only app is noise.
 */
export function groupSteps(doc: AppDoc): StepGroup[] {
  const groups: StepGroup[] = [];
  const shared = doc.data.steps.filter((step) => step.platform === "all");
  if (shared.length > 0) {
    groups.push({ platform: "all", label: PLATFORM_LABELS.all, steps: shared });
  }
  for (const platform of PLATFORM_ORDER) {
    if (!doc.data.platforms.includes(platform)) continue;
    const steps = doc.data.steps.filter((step) => step.platform === platform);
    if (steps.length > 0) groups.push({ platform, label: PLATFORM_LABELS[platform], steps });
  }
  return groups;
}

/** The Markdown twin: the same facts as the page, written for a person or an agent to read. */
export function docMarkdown(doc: AppDoc): string {
  const data = doc.data;
  const lines: string[] = [];

  lines.push(`# ${data.name}`, "");
  lines.push(`> ${data.summary}`, "");
  lines.push(`- Page: ${absolute(appHref(doc.id))}`);
  lines.push(`- Platforms: ${data.platforms.map((p) => PLATFORM_LABELS[p]).join(", ")}`);
  lines.push(`- Category: ${CATEGORY_LABELS[data.category]}`);
  lines.push(`- Updated: ${dateOnly(data.updatedAt)}`, "");

  lines.push("## Steps", "");
  for (const group of groupSteps(doc)) {
    lines.push(`### ${group.label}`, "");
    group.steps.forEach((step, index) => {
      lines.push(`${index + 1}. ${step.action}`);
      if (step.note) lines.push(`   ${step.note}`);
    });
    lines.push("");
  }

  lines.push("## What you get", "");
  lines.push("| Item | Format | Notes |");
  lines.push("| --- | --- | --- |");
  for (const output of data.outputs) {
    lines.push(`| ${output.label} | ${output.format} | ${output.note ?? ""} |`);
  }
  lines.push("");

  lines.push("## Gotchas", "");
  for (const gotcha of data.gotchas) lines.push(`- ${gotcha}`);
  lines.push("");

  if (doc.body) {
    lines.push(doc.body.trim(), "");
  }

  lines.push("## Sources", "");
  for (const source of data.sources) lines.push(`- [${source.title}](${source.url})`);
  lines.push("");

  return lines.join("\n");
}

export function articleJsonLd(doc: AppDoc) {
  const data = doc.data;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: docTitle(doc),
    description: data.summary,
    inLanguage: "zh-CN",
    datePublished: dateOnly(data.updatedAt),
    dateModified: dateOnly(data.updatedAt),
    mainEntityOfPage: absolute(appHref(doc.id)),
    author: { "@type": "Organization", name: "Everything About Me", url: absolute("/apps/") },
    publisher: { "@type": "Organization", name: "Everything About Me", url: absolute("/apps/") },
  };
}

/**
 * HowTo, built from the same steps the page shows. Google stopped showing HowTo rich results
 * in 2023, so this is not here for a snippet: it is here so an assistant reading the page can
 * take the steps apart without parsing the layout.
 */
export function howToJsonLd(doc: AppDoc) {
  const data = doc.data;
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: `如何从${data.name}导出数据`,
    description: data.summary,
    inLanguage: "zh-CN",
    dateModified: dateOnly(data.updatedAt),
    // name and text carry the same sentence on purpose: splitting the path at "→" produced
    // half-quotes ("打开「我"), and a step here is one literal instruction, so there is nothing
    // shorter and still true to name it with.
    step: data.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.action,
      text: [step.action, step.note].filter(Boolean).join("。"),
    })),
  };
}

export function breadcrumbJsonLd(doc: AppDoc) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "App 数据导出文档", item: absolute("/apps/") },
      { "@type": "ListItem", position: 2, name: doc.data.name, item: absolute(appHref(doc.id)) },
    ],
  };
}

export function collectionJsonLd(apps: AppDoc[]) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "App 数据导出文档",
    inLanguage: "zh-CN",
    url: absolute("/apps/"),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: apps.length,
      itemListElement: apps.map((doc, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: doc.data.name,
        url: absolute(appHref(doc.id)),
      })),
    },
  };
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

const STALE_AFTER_MS = 18 * 30 * 24 * 60 * 60 * 1000;

function assertCatalogQuality(apps: AppDoc[]): void {
  const problems: string[] = [];
  const stepSets = new Map<string, string>();
  const names = new Map<string, string>();
  const stepUses = new Map<string, string[]>();

  for (const doc of apps) {
    const setKey = doc.data.steps.map((step) => normalize(step.action)).sort().join("|");
    const twin = stepSets.get(setKey);
    if (twin) {
      problems.push(`${doc.id}: identical step list to ${twin}; at least one of them is not a real guide`);
    } else {
      stepSets.set(setKey, doc.id);
    }

    // Only the display name has to be unique: several products of one vendor legitimately
    // answer to the same search word ("Google" for Gmail, Photos and Drive), and the alias
    // exists to be found, not to identify. Copy-paste twins are caught by the step-set check.
    const key = normalize(doc.data.name);
    const owner = names.get(key);
    if (owner) {
      problems.push(`${doc.id}: the name "${doc.data.name}" is already used by ${owner}`);
    } else {
      names.set(key, doc.id);
    }

    for (const related of doc.data.related) {
      if (!apps.some((other) => other.id === related)) {
        problems.push(`${doc.id}: related doc "${related}" does not exist`);
      }
    }

    for (const step of doc.data.steps) {
      const key = normalize(step.action);
      const users = stepUses.get(key) ?? [];
      if (!users.includes(doc.id)) users.push(doc.id);
      stepUses.set(key, users);
    }
  }

  // A step that appears verbatim in many pages is the signature of bulk generation: real
  // menus differ. Five is low enough to catch a bad batch early and high enough to allow a
  // shared system setting ("open Settings") to be described the same way in a few guides.
  for (const [text, users] of stepUses) {
    if (users.length >= 5) {
      console.warn(`[docs] one step text appears in ${users.length} docs (${users.join(", ")}): ${text.slice(0, 50)}`);
    }
  }

  const now = Date.now();
  for (const doc of apps) {
    if (now - doc.data.updatedAt.getTime() > STALE_AFTER_MS) {
      console.warn(`[docs] ${doc.id}: last updated ${dateOnly(doc.data.updatedAt)}, over 18 months ago`);
    }
  }

  if (problems.length > 0) {
    throw new Error(`app doc quality check failed:\n  - ${problems.join("\n  - ")}`);
  }
}
