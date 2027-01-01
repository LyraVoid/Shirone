---
title: Markdown 折叠面板
published: 2026-08-28
description: 将可选的 Markdown 内容分组为紧凑、可访问的 M3E 展开面板。
tags: ["演示", "Markdown", "折叠", "Shirone"]
category: 指南
lang: zh_CN
draft: false
translationKey: "collapse-panels"
---

折叠面板将相关的可选详情收纳在一个紧凑的组中。标题和正文保留行内与块级 Markdown，而原生的展开语义使每个面板无需客户端 JavaScript 即可使用。

## 独立面板

默认情况下各项独立展开。在标题前加上 `:+` 可让该项初始展开，或加上 `:-` 在组合使用 `expand` 时保持关闭。

::: collapse
- **包要求**

  使用 Node.js 26.13.0 或更新版本，并在安装软件包前启用 Corepack。

- :+ 安装依赖

  在仓库根目录运行工作区包命令。

  ```powershell
  pnpm.cmd install
  ```

- 验证命令

  在构建生产输出前检查内容管线。

  - `pnpm.cmd check:manifest`
  - `npx.cmd astro check`
:::

## 手风琴模式

当只应保留一个答案展开时，添加 `accordion`。浏览器直接对原生展开项进行分组，因此打开另一项时会关闭上一项，无需水合。

::: collapse accordion expand
- 这里的 `expand` 有什么作用？

  当没有任何项带有 `:+` 标记时，它会初始展开第一项。

- 标题可以包含 Markdown 吗？

  可以。标题支持行内**强调**和 `code`，而面板正文支持完整的块级 Markdown。

- 在窄屏幕上会发生什么？

  内容内边距会变得紧凑，长文本自动换行，嵌入的代码保留自己的横向滚动区域。
:::

## 作者语法

````markdown
::: collapse accordion
- :+ First title

  First panel content.

- Second title with `code`

  Second panel content.
:::
````

容器必须恰好包含一个顶层无序列表。每一项都需要一个标题段落、一个空行和正文内容。无效或混合的输入会保留为普通的可读 Markdown 列表。
