---
title: Markdown 选项组
published: 2026-08-28
description: 在紧凑且同步的 M3E 选项组中展示相关的 Markdown 备选方案。
tags: [演示, Markdown, 标签页, Shirone]
category: 指南
lang: zh_CN
translationKey: "option-groups"
draft: false
---

选项组将等效的说明放在一起，无需重复周围的解释。每个选项接受完整的块级 Markdown，而选中的值可以与同一页面上的另一个组同步。

## 选择包管理器

使用 `@tab:active` 选择初始选项。`#` 后面的后缀会提供一个稳定的值，而不改变可见标题。

::: tabs#package-manager

@tab npm

使用 npm 安装该包：

```powershell
npm install astro
```

@tab:active **pnpm**#pnpm

使用 pnpm 安装该包：

```powershell
pnpm.cmd add astro
```

@tab Bun#bun

使用 Bun 安装该包：

```powershell
bun add astro
```

:::

## 运行项目

此组共享 `package-manager` id。选择上方的某个选项会更新下方匹配的命令，并为下次访问记住该选择。

::: tabs#package-manager

@tab npm

```powershell
npm run dev
```

@tab pnpm

```powershell
pnpm.cmd dev
```

@tab Bun#bun

```powershell
bun run dev
```

:::

## 多个备选项

较长的选项行会保持单行，并在窄屏上于各自的导航区域内滚动。

::: tabs

@tab 本地工作站

开发功能时使用本地工具链。

@tab 托管预览环境

发布临时预览以供审阅。

@tab 持续集成

为每次更改运行确定性验证。

@tab 生产部署

将已验证的构建产物晋升到生产环境。

@tab 离线恢复流程

当网络不可用时，从本地构建产物恢复。

:::

## 作者语法

````markdown
::: tabs#package-manager

@tab npm

Use npm instructions here.

@tab:active **pnpm**#pnpm

Use pnpm instructions here.

:::
````

每个组至少需要两个 `@tab` 部分，并且每个部分都需要与其标记之间以空行分隔的正文内容。无效或不完整的组仍会作为普通 Markdown 保持可读。
