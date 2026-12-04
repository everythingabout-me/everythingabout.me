---
name: Spotify
summary: Spotify 按 GDPR 提供数据导出：在账户的隐私设置里请求「下载你的数据」，可选账户数据或完整的收听历史，几天到 30 天后邮件收到下载链接，内容是 JSON。
exportability: full
icon: spotify
category: music
platforms: [web]
aliases: [声田, 听歌记录]
outputs:
  - label: 账户数据
    format: JSON
    note: 通常几天到一周，包含播放列表、收藏、搜索记录等账户信息
  - label: 扩展流媒体历史
    format: JSON
    note: 完整收听记录，最长可能等 30 天
steps:
  - platform: web
    action: 打开 spotify.com/account/privacy 并登录
    note: 也可以从「账户 → 安全与隐私 → 账户隐私」进去
  - platform: web
    action: 滑到「下载你的数据」，勾选要导出的数据包
    note: 默认只勾了「账户数据」；要完整收听历史得单独勾「扩展流媒体历史」
  - platform: web
    action: 点「请求数据」，再在收到的确认邮件里点确认
  - platform: web
    action: 等数据邮件，下载并解压 zip，然后把文件拖进网盘
gotchas:
  - 两个数据包是分开申请的：账户数据来得快，扩展流媒体历史最长要 30 天，别以为一次就全了。
  - 邮件里是下载链接，不是附件；链接有有效期，收到就下。
  - 收听历史是 JSON Lines（一行一条记录），不是 CSV，表格软件打不开。
sources:
  - title: Spotify 隐私设置
    url: https://www.spotify.com/account/privacy/
updatedAt: 2026-12-03
---

## 两个数据包不是一回事

「账户数据」是账户层面的东西：播放列表、收藏、关注、搜索记录，通常几天就发到邮箱。「扩展流媒体历史」是逐条播放记录——哪天几点听了哪首歌、听了多久、从什么设备——它要单独申请，准备时间最长 30 天。

如果只是想把歌单留档，账户数据就够了；想要"这些年到底听过什么"，得等第二个包。
