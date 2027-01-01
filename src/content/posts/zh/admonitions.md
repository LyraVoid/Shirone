---
title: Markdown 提示块
published: 2026-08-27
description: 使用 Shirone 的 M3E Markdown 容器展示提示、警告和可选详情。
tags: ["演示", "Markdown", "提示块", "Shirone"]
category: 指南
lang: zh_CN
draft: false
translationKey: "admonitions"
---

提示块让补充信息在视觉上保持醒目，同时不打断文章的阅读流程。所有形式均在服务端渲染，并使用同一个紧凑的 M3E 组件。

## 语义变体

::: note 部署上下文
带空格的形式接受纯文本自定义标题，同时兼容参考语法。
:::

:::info
使用信息块展示帮助读者理解所在章节的中性上下文。
:::

:::tip[现有的 **标签** 语法]
原有的括号标签仍然可用，并且可以包含行内 Markdown 强调。
:::

> [!IMPORTANT]
> GitHub Alert 语法会进入同一个渲染器，因此现有文章保持一致的可视语言。

:::warning
在运行生产构建前检查环境变量。
:::

:::caution
不要在示例中发布凭据、本地配置或私钥。
:::

## 可选详情

::: details 查看完整命令
该折叠使用浏览器原生语义，无需客户端 JavaScript 即可通过键盘访问。

```powershell
npx.cmd astro check
pnpm.cmd build
```

- 默认处于关闭状态。
- 长代码可以在其自身的代码块内滚动。
- 在窄屏幕上，容器仍保持在文章宽度内。
:::

## 作者语法

```markdown
:::note[Existing title syntax]
Content
:::

::: warning Plume-compatible title syntax
Content
:::

> [!TIP]
> GitHub Alert syntax

::: details Optional content
Hidden until the reader opens it.
:::
```
