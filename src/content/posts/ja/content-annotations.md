---
title: コンテンツ注釈
published: 2026-08-27
description: 読書の流れを妨げずに、Shirone の記事へコンパクトでアクセシブルな補足メモを追加します。
tags: ["デモ", "Markdown", "注釈", "Shirone"]
category: ガイド
lang: ja
draft: false
translationKey: "content-annotations"
---

コンテンツ注釈は、補足的なコンテキストを読書の流れに直接割り込ませずに、文のすぐ近くに置きます。小さな注釈マーカーを有効にすると、その内容が表示されます。

## 基本構文

通常の文章中に `[+label]` 参照を追加し、同じ記事の別の場所で対応する注釈を定義します。

```markdown
Astro renders most of a page ahead of time and hydrates **interactive islands** [+islands] only when they need to become interactive.

[+islands]:
  An island is an interactive UI component surrounded by static HTML. This keeps the default page lightweight while preserving focused interactivity.
```

Astro はページの大部分を事前にレンダリングし、**インタラクティブアイランド** [+islands] がインタラクティブになる必要があるときにのみハイドレートします。

[+islands]:
  アイランドは静的な HTML に囲まれたインタラクティブな UI コンポーネントです。これによりデフォルトのページを軽量に保ちながら、的を絞ったインタラクティビティを維持します。

## リッチコンテンツ

定義には段落、強調、リンク、リスト、インラインコード [+rich-note] を含められ、周囲の文は通常どおり続きます。

[+rich-note]:
  **執筆ガイドライン**

  - 最初の文を自己完結させてください。
  - 読者が一次情報を必要とする場合はリンクを使用してください。
  - `client:visible` のような簡潔な例を優先してください。

  完全なモデルについては [Astro アイランドのドキュメント](https://docs.astro.build/en/concepts/islands/) を参照してください。

## 複数の定義

ラベル [+review] を再利用すると、一つのマーカーの背後に関連する短い一連の注釈を表示できます。

[+review]: 読者の次の行動を変える判断から始めます。
[+review]: 実装の証拠を背景情報と分けて記述します。
[+review]: 注釈ではなく本文に属する詳細は削除します。

`[+missing]` のような未定義の参照は通常のテキストとして残るため、未完成の定義が空のコントロールを作成することはありません。
