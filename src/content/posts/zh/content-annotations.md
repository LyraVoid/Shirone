---
title: 内容注释
published: 2026-08-27
description: 向 Shirone 文章添加紧凑、可访问的补充说明，而不打断阅读流程。
tags: ["演示", "Markdown", "注释", "Shirone"]
category: 指南
lang: zh_CN
draft: false
translationKey: "content-annotations"
---

内容注释让补充上下文紧邻某句话，而不直接插入阅读流程中。激活小注释标记即可显示其内容。

## 基本语法

在普通正文中添加 `[+label]` 引用，然后在同一篇文章的其他位置定义对应的注释。

```markdown
Astro renders most of a page ahead of time and hydrates **interactive islands** [+islands] only when they need to become interactive.

[+islands]:
  An island is an interactive UI component surrounded by static HTML. This keeps the default page lightweight while preserving focused interactivity.
```

Astro 会提前渲染页面的大部分内容，并且只在**交互式岛屿** [+islands] 需要变为可交互时对其进行水合。

[+islands]:
  岛屿是被静态 HTML 包围的交互式 UI 组件。这使默认页面保持轻量，同时保留针对性的交互能力。

## 富内容

定义可以包含段落、强调、链接、列表和行内代码 [+rich-note]，同时周围的句子照常继续。

[+rich-note]:
  **写作指导**

  - 让第一句话保持自包含。
  - 当读者可能需要一手来源时，使用链接。
  - 优先使用简洁的示例，例如 `client:visible`。

  完整模型请参阅 [Astro 岛屿文档](https://docs.astro.build/en/concepts/islands/)。

## 多重定义

复用标签 [+review] 可在单个标记后呈现一组简短的相关注释。

[+review]: 从会改变读者下一步行动的决策开始。
[+review]: 将实现证据与背景信息分开。
[+review]: 删除应属于正文而非注释的细节。

诸如 `[+missing]` 的未定义引用会保留为普通文本，因此未完成的定义永远不会创建空控件。
