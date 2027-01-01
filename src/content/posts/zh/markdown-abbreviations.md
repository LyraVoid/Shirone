---
title: Markdown 缩写
published: 2026-08-28
description: 常见缩写只需定义一次，正文中即可随时查看其完整含义。
tags: [演示, Markdown, 排版, Shirone]
category: 指南
lang: zh_CN
draft: false
translationKey: "markdown-abbreviations"
---

缩写能让技术写作保持简洁，同时为需要完整术语的读者保留其全称。已定义的术语会渲染为原生 `abbr` 元素，其含义可在悬停时查看，也可被辅助技术读取。

## 实际应用

SSR 优先的输出确保初始文档在 JavaScript 运行之前即可见。衡量其阅读体验时，LCP 和 CLS 能揭示首批可见内容是否快速且稳定。

缩写也可以出现在普通 Markdown 文本中，例如 **SSR** 指南，但字面代码 `SSR` 以及像 [LCP 文档](https://web.dev/articles/lcp) 这样的链接会保持原样。

## 定义术语

定义可以放在同一 Markdown 文档的任意位置。它们不会渲染为可见段落，只有该文章中匹配的术语才会获得语义化缩写处理。

```markdown
*[SSR]: Server-Side Rendering
*[LCP]: Largest Contentful Paint
*[CLS]: Cumulative Layout Shift

SSR makes an HTML response available before client code runs.
```

*[SSR]: 服务端渲染
*[LCP]: 最大内容绘制
*[CLS]: 累积布局偏移

## 编写限制

术语必须以字母或数字开头，且可以包含字母、数字、句点、下划线、加号和连字符。每条定义仅对当前文章生效；无效或重复的定义会保持为普通 Markdown，而不会静默替换其他术语。
