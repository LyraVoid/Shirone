---
title: Markdown マーカーハイライト
published: 2026-08-28
description: Shirone Markdown のトークン駆動マーカー構文で重要なフレーズをハイライトします。
tags: [デモ, Markdown, タイポグラフィ, Shirone]
category: ガイド
lang: ja
translationKey: "marker-highlights"
draft: false
---

マーカーハイライトは、周囲の段落を別のコンポーネントに変えることなく、特定のフレーズに注意を促します。ビルド時にネイティブの `<mark>` 要素としてレンダリングされ、現在有効な M3E カラーシステムを継承します。

## デフォルトの強調

記事のプライマリカラーで強調を表現したい場合は `==text==` を使用します。これは、==読者が通常の段落を読み進めながらも覚えておくべき一つの判断== を強調するのに適しています。

フレーズにより強い階層が必要な場合は、マーカー内に ==ネストされた **Markdown の強調**== を含められます。

## セマンティックカラー

意味に異なるトーンロールが必要な場合はサフィックスを使用します。利用可能なバリアントは `primary`、`secondary`、`tertiary`、`error`、`tip` です。

- ==Primary はフレーズを現在のテーマに関連付けます=={.primary}
- ==Secondary は補助的な区別を控えめに保ちます=={.secondary}
- ==Tertiary は独立した編集上のシグナルを加えます=={.tertiary}
- ==Error は修正が必要な状態を示します=={.error}
- ==Tip は実践的なガイダンスを強調します=={.tip}

## 作者向け構文

```markdown
==Primary marker==

==Secondary marker=={.secondary}
==Tertiary marker=={.tertiary}
==Error marker=={.error}
==Tip marker=={.tip}
```

`==literal marker syntax==` のようなインラインコードやフェンス付きの例はリテラルのまま保たれるため、ドキュメントは構文を発火させずに説明できます。
