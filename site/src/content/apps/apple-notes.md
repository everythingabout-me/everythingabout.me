---
name: Apple 备忘录
summary: 备忘录没有批量导出。只能一条一条分享成文本或 PDF，或者用第三方工具读取本机备份。手写和扫描件是附件，导出后常常丢结构。
exportability: none
icon: apple
category: notes
platforms: [ios, web]
aliases: [Notes, 备忘录]
outputs:
  - label: 单条笔记
    format: 文本 / PDF
    note: 通过分享菜单导出，一次一条
  - label: 扫描件与手写
    format: PDF / 附件
    note: 单独导出会丢掉它和笔记之间的位置关系
steps:
  - platform: ios
    action: 打开「备忘录」，找到要导出的那条
  - platform: ios
    action: 点右上角分享，选「拷贝」或「打印」再存成 PDF
    note: 没有「全选导出」，只能逐条来
  - platform: web
    action: 打开 icloud.com/notes，选中笔记后复制正文
    note: 网页版可以批量选中，但复制出来是纯文本，附件不会跟过来
gotchas:
  - 没有官方的批量导出入口，这是产品形态决定的，不是设置藏得深。
  - 扫描件和手写笔记是附件；复制正文时它们不会跟着走。
  - 第三方工具（Exporter 之类）读取的是本机或 iCloud 备份，要 Apple ID 和应用专用密码，用之前想清楚。
sources:
  - title: iCloud 备忘录
    url: https://www.icloud.com/notes
related: [apple-health]
updatedAt: 2026-12-03
---

## 为什么这条是「不能导出」

Apple 从来没给备忘录做过「导出全部」的入口。iCloud 网页版能批量选中，但复制出来只有正文；第三方工具走的是备份解析这条路，等于把 iCloud 账号的钥匙交给另一个程序。

## 能做的替代

如果笔记里真正重要的是文字，最省事的做法是逐条复制到一个你能导出的地方（Notion、Obsidian、纯文本文件都行），顺手删掉已经搬走的。一次几十条，一个下午能清完——比研究怎么绕过 Apple 更划算。
