---
title: Markdown 扩展功能
published: 2024-05-01
updated: 2024-11-29
description: '进一步了解 Fuwari 中的 Markdown 功能'
image: ''
tags: [演示, 示例, Markdown, Fuwari]
series: markdown-syntax-guide
seriesOrder: 2
lang: zh_CN
draft: false
translationKey: "markdown-extended"
---

## GitHub 仓库卡片
你可以添加链接到 GitHub 仓库的动态卡片；页面加载时，仓库信息会从 GitHub API 获取。

::github{repo="Fabrizz/MMM-OnSpotify"}

使用代码 `::github{repo="<owner>/<repo>"}` 创建 GitHub 仓库卡片。

```markdown
::github{repo="saicaca/fuwari"}
```

## Mermaid 图表

围栏 `mermaid` 代码块会渲染为图表，并跟随当前配色方案。

```mermaid
flowchart LR
    accTitle: Markdown rendering pipeline
    accDescr: Markdown source is transformed into semantic HTML and then enhanced as a themed SVG diagram.
    A[Markdown source] --> B[Astro content pipeline]
    B --> C[Semantic HTML]
    C --> D[Themed diagram]
```

## 提示块

支持以下类型的提示块：`note` `tip` `important` `warning` `caution`

:::note
突出显示用户即使快速浏览也应留意的信息。
:::

:::tip
可选的补充信息，帮助用户更顺利地完成任务。
:::

:::important
用户成功完成任务所必需的关键信息。
:::

:::warning
需要立即关注的关键内容，存在潜在风险。
:::

:::caution
操作可能造成的负面后果。
:::

### 基本语法

```markdown
:::note
Highlights information that users should take into account, even when skimming.
:::

:::tip
Optional information to help a user be more successful.
:::
```

### 自定义标题

提示块的标题可以自定义。

:::note[MY CUSTOM TITLE]
这是一条带有自定义标题的提示。
:::

```markdown
:::note[MY CUSTOM TITLE]
This is a note with a custom title.
:::
```

### GitHub 语法

> [!TIP]
> [GitHub 语法](https://github.com/orgs/community/discussions/16925) 同样受支持。

```
> [!NOTE]
> The GitHub syntax is also supported.

> [!TIP]
> The GitHub syntax is also supported.
```

### 剧透

你可以为文本添加剧透。文本同样支持 **Markdown** 语法。

内容 :spoiler[被隐藏了 **ayyy**]！

```markdown
The content :spoiler[is hidden **ayyy**]!

```

## 图片宽度与说明文字

独立图片可以在其替代文本中接受可选的 `w-N%` 宽度标记，并通过 Markdown 标题在图片下方渲染居中说明文字：

![相册示例图片 w-50%](/images/albums/AcgExample/07.webp "带说明文字的半宽图片")

```markdown
![Image description w-50%](./image.webp "Visible caption")
```

有效宽度范围为 `w-1%` 到 `w-100%`；无效标记会保留在替代文本中。宽度与说明文字相互独立——仅提供标题同样会生成说明文字：

![相册示例图片 w-75%](/images/albums/AcgExample/08.webp)

![相册示例图片](/images/albums/AcgExample/09.webp "没有宽度标记的说明文字")
