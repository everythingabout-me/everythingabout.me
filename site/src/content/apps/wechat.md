---
name: 微信
summary: 微信没有“导出全部聊天记录”的官方入口。能带出来的是加密的聊天记录备份（只能在微信里还原）和微信支付账单 CSV。想把聊天记录留档，得靠第三方工具解出备份。
exportability: partial
icon: wechat
category: messaging
platforms: [ios, android, desktop]
aliases: [WeChat, weixin, 微信支付]
outputs:
  - label: 微信支付账单
    format: CSV
    note: 发到你填的邮箱，邮件里有解压密码；按月或按时间段申请
  - label: 聊天记录备份
    format: 微信私有加密格式
    note: 只能在同一个微信账号里还原，别的软件打不开
steps:
  - platform: ios
    action: 打开「我 → 服务 → 钱包 → 账单」
  - platform: ios
    action: 点右上角「常见问题 → 下载账单」
    note: 选「用于个人对账」，填邮箱，按提示做身份验证
  - platform: ios
    action: 收邮件，下载压缩包，用邮件里的密码解压
    note: 得到的是 CSV，可以直接拖进网盘
  - platform: android
    action: 打开「我 → 服务 → 钱包 → 账单」
  - platform: android
    action: 点右上角「常见问题 → 下载账单」
    note: 选「用于个人对账」，填邮箱，按提示做身份验证
  - platform: android
    action: 收邮件，下载压缩包，用邮件里的密码解压
  - platform: desktop
    action: 打开「设置 → 聊天 → 备份与恢复」
    note: 备份到电脑的是加密数据，只能再导回微信，别的软件读不了
gotchas:
  - 聊天记录备份是加密的，只能在同一个微信账号里还原。网上那些“一键导出”工具，本质是破解这份备份，通常要你先有一份手机或电脑备份。
  - 微信支付账单只覆盖你选的时间段，单次最长大约一年，更早的要再申请一次。
  - 朋友圈、收藏、公众号文章没有官方导出入口。
sources:
  - title: 微信支付帮助中心
    url: https://kf.qq.com/
updatedAt: 2026-12-03
---

## 备份和账单是两件事

微信支付账单是给你看的：CSV，表格软件能打开，适合对账和留个记录。聊天记录备份是给微信自己用的：加密的数据库副本，只能在同账号的设备上还原。把它拖进网盘，存下的是一份“以后还能导回微信”的存档，不是可读的聊天记录。

## 想要可读的聊天记录

现实做法是先做一份本地备份，再用开源工具在本地解开——GitHub 上搜 WeChatMsg、WechatExporter 这类项目。它们依赖微信的具体版本，用之前先看最近一次更新是什么时候，升级微信后也常常会失效。

这一步没有官方支持，数据是你自己的，但工具链不稳，介意的话就以备份为准。
