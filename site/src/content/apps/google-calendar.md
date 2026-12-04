---
name: Google 日历
summary: 日历导出成 .ics 文件，几乎所有日历应用都能导入。重复事件的例外规则、参与者和提醒设置可能不完整。
exportability: full
icon: google-calendar
category: calendar
platforms: [web]
aliases: [Google, 谷歌日历, Calendar]
outputs:
  - label: 每个日历一个 .ics
    format: iCalendar
    note: 用文本编辑器就能看，导入 Apple 日历 / Outlook 都行
steps:
  - platform: web
    action: 打开 takeout.google.com，登录账号
  - platform: web
    action: 点「取消全选」，只勾选「日历」
  - platform: web
    action: 点「下一步」，选 .zip
  - platform: web
    action: 点「创建导出」，等邮件链接，解压得到 .ics
  - platform: web
    action: 把 .ics 拖进网盘，或直接导入别的日历
gotchas:
  - 你订阅的别人的日历不在导出里，只有你自己的。
  - 重复事件会展开成一条条单次事件，例外规则可能丢。
  - 参与者和提醒设置常常不完整。
sources:
  - title: Google 支持：下载您的数据
    url: https://support.google.com/accounts/answer/3024190?hl=zh-Hans
related: [gmail, google-drive]
updatedAt: 2026-12-03
---
