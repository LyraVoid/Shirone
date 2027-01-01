---
title: Markdown アドモニション
published: 2026-08-27
description: Shirone の M3E Markdown コンテナでメモ、警告、任意の詳細を表示します。
tags: ["デモ", "Markdown", "アドモニション", "Shirone"]
category: ガイド
lang: ja
draft: false
translationKey: "admonitions"
---

アドモニションは補足情報を視覚的に区別しながら、記事の読書の流れを保ちます。すべての形式はサーバー側でレンダリングされ、同じコンパクトな M3E コンポーネントを使用します。

## 意味のバリエーション

::: note デプロイのコンテキスト
スペース区切りの形式はプレーンなカスタムタイトルを受け付け、参照構文とも互換性があります。
:::

:::info
情報ブロックは、周囲のセクションの理解を助ける中立的なコンテキストに使用します。
:::

:::tip[既存の **ラベル** 構文]
元の角括弧ラベルは引き続き利用でき、インライン Markdown の強調を含めることができます。
:::

> [!IMPORTANT]
> GitHub Alert 構文も同じレンダラーに入るため、既存の記事は一つの視覚言語を保ちます。

:::warning
本番ビルドを実行する前に環境変数を確認してください。
:::

:::caution
例の中に認証情報、ローカル設定、秘密鍵を公開しないでください。
:::

## 任意の詳細

::: details 完全なコマンドを確認
開閉にはブラウザ標準のセマンティクスを使用し、クライアント JavaScript なしでキーボード操作できます。

```powershell
npx.cmd astro check
pnpm.cmd build
```

- 最初は閉じた状態です。
- 長いコードは自身のコードブロック内でスクロールできます。
- 狭い画面でもコンテナは記事の幅に収まります。
:::

## 作者向け構文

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
