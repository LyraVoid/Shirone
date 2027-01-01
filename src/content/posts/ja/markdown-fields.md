---
title: Markdown フィールドカード
description: API とコンポーネントのパラメータ文書化カード。
published: 2026-08-30
category: ガイド
draft: true
translationKey: "markdown-fields"
lang: ja
---

複数の関連するオプションが同じ API またはコンポーネントに属する場合は、`field-group` を使用します。開き行にフィールド名を記述し、その後に説明の前へメタデータタグを追加します。

:::: field-group

::: field tex
@type object
@optional

TeX パーサーのオプション。
:::

::: field output
@type `'svg' | 'chtml'`
@default `'svg'`
@optional

出力形式。SVG または汎用 HTML。
:::

::::

## 基本フィールド

必須、オプション、非推奨のステータスを 1 つのグループ内で混在させることができます。デフォルト値は型と分けて表示されるため、すばやく確認できます。

:::: field-group

::: field title
@type string
@required

コンポーネントの表示タイトル。この値はページ見出しに表示され、素早く目を通せるよう十分短くする必要があります。
:::

::: field disabled
@type boolean
@default `false`
@optional

コントロールが無効状態で開始されるかどうか。
:::

::: field locale
@type `'en' | 'zh-CN' | 'ja-JP'`
@default `'en'`
@optional

日付、数値、アクセシブルラベルのフォーマットに使用するロケール。
:::

::::

## リッチな説明

説明は通常の Markdown です。メタデータ行の後でも、リンク、強調、リスト、インラインコードを引き続き使用できます。

:::: field-group

::: field render
@type `(value: unknown) => string`
@required

値を最終出力にレンダリングします。コールバックは**安全な文字列**を返す必要があり、`formatValue` ヘルパーを使用できます。

- レンダリングを決定的に保つ。
- コールバック内でネットワークリクエストを避ける。
:::

::: field retries
@type number
@default `3`
@optional

リクエストが失敗として報告されるまでの最大試行回数。
:::

::: field legacyMode
@type boolean
@deprecated

後方互換性のために保持されています。新しい統合では代わりに `compatibility` を使用してください。
:::

::::

## 単独フィールド

例やコードブロックの隣に 1 つのオプションを文書化する場合、グループなしで単独のフィールドを使用できます。

::: field format
@type `'short' | 'long'`
@default `'short'`
@optional

結果のフォーマット方法を制御します。
:::

## 記述メモ

- `@type` と `@default` の値はコードトークンとしてレンダリングされます。
- `@required`、`@optional`、`@deprecated` はステータスバッジを追加します。
- メタデータの後の通常の Markdown はすべてフィールドの説明になります。
- 不明な `@tags` は破棄されず、説明テキストとして表示されたままになります。
