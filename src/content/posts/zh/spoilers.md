---
title: Markdown 剧透
published: 2026-08-28
description: 隐藏行内答案，同时让剧透内容在 Shirone Markdown 中保持可访问。
tags: [演示, Markdown, 无障碍, Shirone]
category: 指南
lang: zh_CN
translationKey: "spoilers"
draft: false
---

剧透会隐藏简短的答案或剧情细节，但不会将其从文档中移除。悬停、聚焦或激活原生控件即可显示内容。

## 行内细节

答案是 :spoiler[**42**]，而这句话其余部分仍是普通 Markdown。

剧透可以包含 `inline code` 和 :spoiler[带有**强调**的较长细节]。

## 作者语法

```markdown
The answer is :spoiler[42].
```

生成的 HTML 使用带有 `aria-expanded` 状态的原生按钮。在没有 JavaScript 的情况下，悬停和聚焦仍能显示文本；可选的运行时则增加了点击和键盘切换功能。
