---
title: Markdown 步骤
published: 2026-08-27
description: 在 Shirone 中以紧凑、无障碍的步骤流程展示顺序说明。
tags: [演示, Markdown, 步骤, Shirone]
category: 指南
lang: zh_CN
translationKey: "steps"
draft: false
---

当流程的顺序很重要时使用步骤。该组件保持文章阅读流完整：低调的编号轨道提供定位，而标题、段落、链接、列表和代码保留其原生 Markdown 角色。

## 有序列表语法

将一个 Markdown 有序列表包裹在 `:::steps` 容器中。每个顶层列表项成为一个步骤。

````markdown
:::steps[Production deployment]
1. **Clone and prepare the workspace**

   Clone the repository and enter the project directory.

   ```powershell
   git clone https://github.com/LyraVoid/Shirone.git
   Set-Location Shirone
   ```

2. **Install dependencies**

   Use the repository's pinned package manager.

   ```powershell
   pnpm.cmd install
   ```

3. **Run project checks**

   Confirm Astro diagnostics and TypeScript checks pass.

   ```powershell
   npx.cmd astro check
   pnpm.cmd type-check
   ```

4. **Build the production site**

   Generate the static site and search index.

   ```powershell
   pnpm.cmd build
   ```
:::
````

:::steps[生产部署]
1. **克隆并准备工作区**

   克隆仓库并进入项目目录。

   ```powershell
   git clone https://github.com/LyraVoid/Shirone.git
   Set-Location Shirone
   ```

2. **安装依赖**

   使用仓库固定的包管理器。

   ```powershell
   pnpm.cmd install
   ```

3. **运行项目检查**

   确认 Astro 诊断和 TypeScript 检查通过。

   ```powershell
   npx.cmd astro check
   pnpm.cmd type-check
   ```

4. **构建生产站点**

   生成静态站点和搜索索引。

   ```powershell
   pnpm.cmd build
   ```
:::

## 选项

- `:::steps[Title]` 或 `title="Title"` 添加可见标签和无障碍名称。
- `start=4` 更改显示的第一个步骤编号。
- 容器必须恰好包含一个有序列表。无效或混合的输入仍会作为普通可读 Markdown 保留，而不会被启发式解释。
- 渲染在站点构建期间完成，不会添加任何客户端 JavaScript 或网络请求。
