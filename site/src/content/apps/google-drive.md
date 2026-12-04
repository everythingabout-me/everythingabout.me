---
name: Google 云端硬盘
summary: 云端硬盘在 Takeout 的「云端硬盘」项里：PDF、图片、压缩包按原样导出，Google 文档/表格/幻灯片会转成 Office 格式，文件夹结构保留。
exportability: full
icon: google-drive
category: files
platforms: [web]
aliases: [Google, 谷歌网盘, Drive]
outputs:
  - label: 原始文件
    format: 原格式
    note: 上传的 PDF、图片、zip 不会被转换
  - label: Google 文档 / 表格 / 幻灯片
    format: DOCX / XLSX / PPTX
    note: 原生格式不会被保留
steps:
  - platform: web
    action: 打开 takeout.google.com，登录账号
  - platform: web
    action: 点「取消全选」，只勾选「云端硬盘」
  - platform: web
    action: 点「下一步」，选 .zip 和单文件大小上限
  - platform: web
    action: 点「创建导出」，等邮件链接
  - platform: web
    action: 下载 zip，解压后把整个文件夹拖进网盘
gotchas:
  - 原生 Docs/Sheets 不会以原生格式导出，转成 Office 后复杂排版可能走样。
  - 共享云端硬盘的内容普通成员导不全，要管理员操作。
  - 重名文件会被加上 (1)、(2)，导入后要自己理一遍。
sources:
  - title: Google 支持：下载您的数据
    url: https://support.google.com/accounts/answer/3024190?hl=zh-Hans
related: [google-photos, gmail]
updatedAt: 2026-12-03
---

## 原生格式会丢

Google 文档是网页应用的数据，没有"原文件"这回事。导出时它会替你选一个格式：文档转 .docx，表格转 .xlsx，幻灯片转 .pptx。转换一般够用，但表格里的公式、幻灯片的动画、文档里的批注常常走样。

## 共享盘

「共享云端硬盘」里的东西属于组织，不属于个人。普通成员导不出来，需要管理员在管理控制台做导出。
