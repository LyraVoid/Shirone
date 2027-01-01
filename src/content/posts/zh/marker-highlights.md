---
title: Markdown 标记高亮
published: 2026-08-28
description: 在 Shirone Markdown 中使用由令牌驱动的标记语法高亮关键短语。
tags: [演示, Markdown, 排版, Shirone]
category: 指南
lang: zh_CN
translationKey: "marker-highlights"
draft: false
---

标记高亮可以在不把周围段落变成独立组件的前提下，将注意力引向某个特定短语。它们会在构建期间渲染为原生 `<mark>` 元素，并继承当前启用的 M3E 色彩系统。

## 默认强调

当文章的主色应承担强调作用时，使用 `==text==`。这适合用来强调 ==读者读完普通段落后仍应记住的一个决定==。

当短语需要更强的层级时，标记中可以包含 ==嵌套的 **Markdown 强调**==。

## 语义颜色

当含义需要不同的色调角色时，使用后缀。可用的变体有 `primary`、`secondary`、`tertiary`、`error` 和 `tip`。

- ==Primary 将短语与当前主题关联=={.primary}
- ==Secondary 让辅助性区分保持低调=={.secondary}
- ==Tertiary 添加独立的编辑信号=={.tertiary}
- ==Error 标示需要修正的情况=={.error}
- ==Tip 突出实用指导=={.tip}

## 作者语法

```markdown
==Primary marker==

==Secondary marker=={.secondary}
==Tertiary marker=={.tertiary}
==Error marker=={.error}
==Tip marker=={.tip}
```

行内代码（如 `==literal marker syntax==`）和围栏代码示例会保持字面形式，因此文档可以解释该语法而不触发它。
