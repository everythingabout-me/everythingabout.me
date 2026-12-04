---
name: YouTube
summary: YouTube 在 Takeout 里是「YouTube 和 YouTube Music」：观看记录、搜索记录、评论、播放列表都能导出，但只有你自己上传的视频才有视频文件。
exportability: full
icon: youtube
category: video
platforms: [web]
aliases: [Google, 油管, 观看记录, YouTube Music]
outputs:
  - label: 观看记录
    format: HTML / JSON
    note: 按年份、月份分文件
  - label: 搜索记录与评论
    format: JSON
    note: 你搜过什么、评过什么
  - label: 自己上传的视频
    format: 原始视频文件
    note: 只有你上传的才有，别人的视频不会给
steps:
  - platform: web
    action: 打开 takeout.google.com，登录账号
  - platform: web
    action: 点「取消全选」，只勾选「YouTube 和 YouTube Music」
  - platform: web
    action: 点「下一步」，选 .zip 和单文件大小上限
  - platform: web
    action: 点「创建导出」，等邮件链接
  - platform: web
    action: 下载 zip，把观看记录和视频拖进网盘
gotchas:
  - 只有你自己上传的视频才有视频文件；别人的视频不会出现在导出里。
  - 已经删除的视频不会补回来。
  - 观看记录按年月拆成很多小文件，别只拿最新的那个。
sources:
  - title: Google 支持：下载您的数据
    url: https://support.google.com/accounts/answer/3024190?hl=zh-Hans
related: [gmail]
updatedAt: 2026-12-03
---

## 真正能带走的是什么

视频平台的数据导出，给你的从来不是"我喜欢的视频"，而是"我看过什么"的账本：观看记录、搜索词、评论、收藏的播放列表。视频本身只在你是上传者时才属于你。
