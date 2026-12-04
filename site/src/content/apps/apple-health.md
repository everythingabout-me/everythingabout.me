---
name: Apple 健康
summary: 健康 App 自带完整导出：点头像 → 导出所有健康数据，得到 health_export.zip，里面是 export.xml（逐条记录）和心电图的 CSV。整个过程在手机上完成，不经过任何云服务。
exportability: full
icon: apple
category: health
platforms: [ios]
aliases: [Apple Health, 健康 App, Health]
outputs:
  - label: export.xml
    format: XML
    note: 每条记录一个节点，记录多的账号能到几百 MB
  - label: 心电图
    format: CSV
    note: 每份心电图一个文件，在 electrocardiograms 目录；不支持该功能的机型没有这份
  - label: 其他子目录
    format: 混合
    note: 路线 GPX、体能训练、临床记录按类型分目录
steps:
  - platform: ios
    action: 打开「健康」App，点右上角头像
  - platform: ios
    action: 滑到底部，点「导出所有健康数据」
  - platform: ios
    action: 确认后等待打包，然后选「存储到文件」或 AirDrop 到电脑
    note: 数据多的账号要等几分钟，中途别锁屏退出
  - platform: ios
    action: 把 health_export.zip 拖进网盘
gotchas:
  - 导出在本机完成，不依赖 iCloud；记录多的话打包要几分钟，中途退出只能重来。
  - export.xml 的字段会随 iOS 版本增加，解析时不要假设字段集合是固定的。
  - 心电图只有支持该功能的地区和机型才有，否则对应目录是空的。
sources:
  - title: Apple 健康
    url: https://www.apple.com/cn/ios/health/
related: [apple-notes]
updatedAt: 2026-12-03
---

## 为什么是 XML

Apple 没有给健康数据做导出格式的版本管理。export.xml 是一棵很平的树：每条记录一个 `Record` 节点，带 type、startDate、endDate、value 和单位。步数、心率、睡眠、体重都是同一种节点，靠 type 区分，所以文件会很大——它按记录逐条写，不做任何聚合。

## 文件会有多大

一年记录通常几十 MB 到几百 MB；戴表并长期开心率的话明显更大，几年下来到 GB 级不罕见。网盘上传单文件支持到 GB 级，直接拖进去就行，不用先拆。

## 拿到之后

如果你只是想把数据留档，zip 原样放着就好，标准工具都能打开。想做分析的话，`export.xml` 用脚本按 type 过滤比用表格软件打开现实得多——几百万行的 XML，表格软件多半会卡死。
