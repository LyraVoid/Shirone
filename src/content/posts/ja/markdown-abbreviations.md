---
title: Markdown の略語
published: 2026-08-28
description: よく使う頭字語を一度だけ定義し、記事本文でいつでもその正式名称を確認できるようにします。
tags: [デモ, Markdown, タイポグラフィ, Shirone]
category: ガイド
lang: ja
draft: false
translationKey: "markdown-abbreviations"
---

略語は、正式名称を必要とする読者のためにそれを残しつつ、技術文書を簡潔に保ちます。定義された語はネイティブの `abbr` 要素としてレンダリングされ、その意味はホバー時および支援技術から利用できます。

## 実際の使用例

SSR ファーストの出力により、JavaScript が実行される前に初期ドキュメントが表示されます。その読書体験を測定すると、LCP と CLS によって最初に表示されるコンテンツが高速かつ安定しているかどうかがわかります。

略語は **SSR** のガイダンスのような通常の Markdown の隣にも表示できますが、`SSR` のようなリテラルコードや [LCP のドキュメント](https://web.dev/articles/lcp) のようなリンクはそのまま残ります。

## 用語の定義

定義は同じ Markdown ドキュメントのどこにでも配置できます。可視の段落としてはレンダリングされず、その記事内で一致する用語だけがセマンティックな略語処理を受けます。

```markdown
*[SSR]: Server-Side Rendering
*[LCP]: Largest Contentful Paint
*[CLS]: Cumulative Layout Shift

SSR makes an HTML response available before client code runs.
```

*[SSR]: サーバーサイドレンダリング
*[LCP]: 最大コンテンツの描画
*[CLS]: 累積レイアウトシフト

## 記述上の制限

用語は英字または数字で始まる必要があり、英字、数字、ピリオド、アンダースコア、プラス記号、ハイフンを含められます。各定義は現在の記事にのみ適用されます。無効または重複した定義は、別の用語を黙って置き換えるのではなく、通常の Markdown のまま残ります。
