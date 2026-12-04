---
name: Google 相册
summary: 相册在 Takeout 里按相册或按年份打包成 zip，每张照片旁边多一个同名 .json，记着拍摄时间和 GPS。通常是所有导出里体积最大的一份。
exportability: full
icon: google-photos
category: photos
platforms: [web]
aliases: [Google, 谷歌相册, Photos]
outputs:
  - label: 按年份或相册的 zip
    format: ZIP
    note: 原图还是压缩版，取决于你当年上传时的设置
  - label: 每张照片旁的 .json
    format: JSON
    note: 拍摄时间、GPS、原文件名，删了就没了
steps:
  - platform: web
    action: 打开 takeout.google.com，登录账号
  - platform: web
    action: 点「取消全选」，只勾选「Google 相册」
  - platform: web
    action: 点「所有相册数据」，选按相册还是按年份打包
  - platform: web
    action: 点「下一步」，选 .zip 和单文件大小上限
  - platform: web
    action: 点「创建导出」，等邮件链接，下载后拖进网盘
gotchas:
  - 每张照片旁边那个同名 .json 是元数据，删了就没有拍摄时间和地点。
  - 原图和压缩版是两回事：导出不会帮你把当年压缩过的还原。
  - 共享相册、别人的相册不在你的导出里。
sources:
  - title: Google 支持：下载您的数据
    url: https://support.google.com/accounts/answer/3024190?hl=zh-Hans
related: [google-drive, gmail]
updatedAt: 2026-12-03
---

## 为什么一堆 .json

Google 相册不把拍摄时间和 GPS 写进图片本身，而是单独存一份元数据。导出时它把每条元数据跟照片放在一起，文件名相同、扩展名不同。想把时间写回照片，得用 exiftool 之类的工具合并。

## 体积

照片视频是最占空间的一份，几十 GB 很常见，网盘上传前先确认剩余空间。
