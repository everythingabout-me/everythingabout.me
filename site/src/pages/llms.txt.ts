// /llms.txt — a plain index of the corpus for assistants, generated from the same collection
// so it cannot list a page that does not exist. Cheap, not a standard, and the only cost of
// being wrong about its adoption is that it goes unread.
import type { APIRoute } from "astro";
import { loadApps, groupByCategory, appHref, absolute, dateOnly, EXPORTABILITY } from "../lib/catalog";

export const GET: APIRoute = async () => {
  const apps = await loadApps();
  const groups = groupByCategory(apps);
  const latest = apps.reduce((max, app) => Math.max(max, app.data.updatedAt.getTime()), Date.now());

  const lines: string[] = [
    "# Everything About Me — App 数据导出文档",
    "",
    "> 怎么把常见 App 里的数据导出来：具体到按钮的菜单路径、导出后会得到什么文件、以及哪些数据带不走。每份文档都有一个 Markdown 版本，供助手直接读取。",
    "",
    `- 索引页：${absolute("/apps/")}`,
    `- Markdown 版本：把任意 \`/apps/<slug>/\` 的地址改成 \`/apps/<slug>.md\``,
    `- 全文索引（JSON）：${absolute("/apps/search.json")}`,
    `- 文档数量：${apps.length}`,
    `- 最近更新：${dateOnly(new Date(latest))}`,
    "",
  ];

  for (const group of groups) {
    lines.push(`## ${group.label}`, "");
    for (const app of group.apps) {
      lines.push(
        `- [${app.data.name}](${absolute(appHref(app.id))})（${EXPORTABILITY[app.data.exportability].label}）: ${app.data.summary}`,
      );
    }
    lines.push("");
  }

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
