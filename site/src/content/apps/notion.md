---
name: Notion
summary: Notion 自带整库导出：设置 → 通用 → 导出所有工作区内容，选 Markdown 和 CSV，得到包含所有页面和上传文件的 zip。数据库会导出成 CSV，视图和公式不会保留。
exportability: full
icon: notion
category: notes
platforms: [web, desktop]
aliases: [notion.so, 笔记]
outputs:
  - label: 每个页面一个 Markdown 文件
    format: Markdown
    note: 保留页面层级；子页面导出为同名文件夹
  - label: 数据库
    format: CSV
    note: 每张表一个 CSV，视图、公式和关联会丢失
  - label: 上传的文件
    format: 原始格式
    note: 图片、附件按原文件放在对应目录
steps:
  - platform: web
    action: 打开 notion.so，点左上角「设置」
  - platform: web
    action: 在「通用」里找到「导出所有工作区内容」
    note: 超大工作区可能导出失败，官网建议分批导出
  - platform: web
    action: 选「Markdown 和 CSV」，打开「包含子页面」
  - platform: web
    action: 点导出，等通知里的下载链接，拿到 zip
  - platform: desktop
    action: 桌面客户端同样在「设置 → 通用」里导出，产物和网页版一致
gotchas:
  - 数据库的视图、公式、关联关系不在 CSV 里；要保结构只能选 HTML 导出，但那样更难再处理。
  - 大工作区导出经常失败，按团队空间或顶级页面分批更稳。
  - 下载链接有有效期，先把 zip 拖进网盘再关页面。
sources:
  - title: Notion 帮助：备份你的数据
    url: https://www.notion.com/zh-cn/help/back-up-your-data
updatedAt: 2026-12-03
---

## Markdown 还是 HTML

要留档并继续处理，选 Markdown 和 CSV：文件是纯文本，任何编辑器都能打开。要保留页面在 Notion 里的样子（颜色块、嵌入内容、数据库视图），选 HTML——但它导出的是一堆互相链接的网页，之后再拿出来用要费劲得多。

## 什么会丢

数据库导出成 CSV 时只保留行和属性值：视图、公式、rollup、关联都变成普通文本或直接消失。页面里的同步块和嵌入内容也可能只剩一个链接。导完随手翻两个最重要的数据库，确认值都在。
