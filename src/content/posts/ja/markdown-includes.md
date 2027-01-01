---
title: "Markdown ファイルのインクルード"
published: 2026-08-28
description: "ビルド時の Markdown ファイルおよびスライスのインクルード。"
tags: [Markdown, Shirone]
category: ガイド
lang: ja
draft: false
translationKey: "markdown-includes"
---

Shirone はローカルの Markdown ファイルまたはその安全な一部をインクルードできます。

<!-- @include: src/content/snippets/include-example.md#public-api -->

ファイル全体と行範囲の形式もサポートされています：

```markdown
<!-- @include: src/content/snippets/include-example.md -->
<!-- @include: src/content/snippets/include-example.md{1-4} -->
<!-- @include: src/content/snippets/include-example.md{5-} -->
<!-- @include: src/content/snippets/include-example.md{-4} -->
```

フェンスコード内のインクルードコメントはリテラルのまま残ります。
