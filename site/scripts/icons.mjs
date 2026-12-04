// Emits one SVG per icon the content asks for, straight out of thesvg.
//
// The grid needs a brand mark per app, and inlining 7,000 icons into the page is not an
// option. This reads `icon:` from each doc's frontmatter, pulls that icon's default variant
// out of thesvg's per-icon module, and writes it to public/apps/icons/<icon>.svg, where the
// page references it with a plain <img> (cached, lazy, no client JS, no bundling of the
// icon package).
//
// It also fails the build on an icon name the package does not have: a typo would otherwise
// show up as a broken image on exactly one card, months later.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const site = new URL("..", import.meta.url).pathname;
const contentDir = join(site, "src/content/apps");
const outDir = join(site, "public/apps/icons");
const packageDir = join(site, "node_modules/@thesvg/icons/dist");

const frontmatterOf = (text) => text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";

const variantOf = (source, name) => source.match(new RegExp(`"${name}":\\s*\`([\\s\\S]*?)\``))?.[1];

/**
 * A white-only logo disappears on the light tile every card uses. Those icons ship a `mono`
 * variant, which draws in the default fill (black) and survives both themes.
 */
const visibleOnLightTile = (svg) => {
  const colors = [...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)]
    .map((match) => match[1].toLowerCase())
    .filter((color) => color !== "none" && color !== "transparent");
  if (colors.length === 0) return true;
  return !colors.every((color) => ["#fff", "#ffffff", "white"].includes(color));
};

const failures = [];
const icons = new Map();

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const files = (await readdir(contentDir)).filter((name) => name.endsWith(".md"));
for (const file of files) {
  const slug = file.replace(/\.md$/, "");
  const source = await readFile(join(contentDir, file), "utf8");
  const frontmatter = frontmatterOf(source);
  const icon = frontmatter.match(/^icon:\s*(.+)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");

  if (!icon) {
    failures.push(`${slug}: no icon in frontmatter`);
    continue;
  }
  if (!/^[a-z0-9][a-z0-9-]*$/.test(icon)) {
    failures.push(`${slug}: icon "${icon}" is not a thesvg icon name (lowercase, dashes)`);
    continue;
  }
  icons.set(icon, slug);
}

for (const icon of icons.keys()) {
  const modulePath = join(packageDir, `${icon}.js`);
  let source;
  try {
    source = await readFile(modulePath, "utf8");
  } catch {
    failures.push(`icon "${icon}" does not exist in thesvg (@thesvg/icons/dist/${icon}.js)`);
    continue;
  }
  let svg = variantOf(source, "default");
  if (!svg) {
    failures.push(`icon "${icon}": could not read its default svg variant`);
    continue;
  }
  if (!visibleOnLightTile(svg)) {
    svg = variantOf(source, "mono") ?? svg;
  }
  await writeFile(join(outDir, `${icon}.svg`), `${svg}\n`);
}

if (failures.length > 0) {
  console.error("icon build failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(`[docs] icons: ${icons.size} from thesvg (${files.length} docs)`);
