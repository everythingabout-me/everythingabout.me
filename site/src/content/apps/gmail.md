---
name: Gmail
summary: Gmail 走 Google Takeout 导出：勾选 Gmail、选好标签，导出成一个 .mbox 文件，邮件和附件都在里面。邮箱大的话会拆成多个文件，几十 GB 很常见。
exportability: full
icon: gmail
category: email
platforms: [web]
aliases: [Google, 谷歌邮箱, 邮箱]
outputs:
  - label: 一个或多个 .mbox 文件
    format: MBOX
    note: 邮件连同附件装在一起，大邮箱能到几十 GB
steps:
  - platform: web
    action: 打开 takeout.google.com，登录要导出的账号
  - platform: web
    action: 点「取消全选」，只勾选 Gmail
  - platform: web
    action: 点 Gmail 那一行的「所有邮件数据」，取消全选，只勾要导出的标签
    note: 邮件多的账号，只选必要标签能省掉几个小时
  - platform: web
    action: 点「下一步」，选发送方式、仅一次、.zip 和单文件大小上限
  - platform: web
    action: 点「创建导出」，等邮件里的下载链接
  - platform: web
    action: 下载后把 .mbox 拖进网盘
gotchas:
  - 导出的是一整个 .mbox，不是每封一个 .eml；要拆开得自己转。
  - 附件装在 mbox 里，不单独成文件。
  - 标签选择决定范围，勾漏了要整份重跑。
sources:
  - title: Google 支持：下载您的数据
    url: https://support.google.com/accounts/answer/3024190?hl=zh-Hans
related: [google-photos, google-drive]
updatedAt: 2026-12-03
---

## mbox 是什么

一个 .mbox 文件里按顺序装着所有邮件，每封邮件连同附件原样写在里面。Thunderbird、Apple 邮件、多数邮件工具都能读；想按标签分文件夹或转成每封一个文件，得先用工具拆一遍。

## 只导一部分

Gmail 那一行下面有「所有邮件数据」，点开可以按标签勾选。日常邮箱里真正要留的往往只是几个标签，全量导出既慢又大。
