---
title: Markdown 拡張機能
published: 2024-05-01
updated: 2024-11-29
description: 'Fuwari の Markdown 機能について詳しく見る'
image: ''
tags: [デモ, 例, Markdown, Fuwari]
series: markdown-syntax-guide
seriesOrder: 2
lang: ja
draft: false
translationKey: "markdown-extended"
---

## GitHub リポジトリカード
GitHub リポジトリへのリンクカードを追加できます。ページの読み込み時に GitHub API からリポジトリ情報が取得されます。

::github{repo="Fabrizz/MMM-OnSpotify"}

コード `::github{repo="<owner>/<repo>"}` で GitHub リポジトリカードを作成します。

```markdown
::github{repo="saicaca/fuwari"}
```

## Mermaid 図

フェンス付きの `mermaid` ブロックは図としてレンダリングされ、アクティブなカラースキームに従います。

```mermaid
flowchart LR
    accTitle: Markdown rendering pipeline
    accDescr: Markdown source is transformed into semantic HTML and then enhanced as a themed SVG diagram.
    A[Markdown source] --> B[Astro content pipeline]
    B --> C[Semantic HTML]
    C --> D[Themed diagram]
```

## 注意書き

次の種類の注意書きがサポートされています：`note` `tip` `important` `warning` `caution`

:::note
ざっと目を通す場合でも、ユーザーが把握しておくべき情報を強調します。
:::

:::tip
ユーザーがよりうまく進められるようにするための補足情報です。
:::

:::important
ユーザーが成功するために必要な重要な情報です。
:::

:::warning
潜在的なリスクのため、ユーザーの即時の注意を要する重要な内容です。
:::

:::caution
操作によって生じる可能性のある悪い結果です。
:::

### 基本構文

```markdown
:::note
Highlights information that users should take into account, even when skimming.
:::

:::tip
Optional information to help a user be more successful.
:::
```

### カスタムタイトル

注意書きのタイトルはカスタマイズできます。

:::note[MY CUSTOM TITLE]
これはカスタムタイトル付きの note です。
:::

```markdown
:::note[MY CUSTOM TITLE]
This is a note with a custom title.
:::
```

### GitHub 構文

> [!TIP]
> [GitHub 構文](https://github.com/orgs/community/discussions/16925) もサポートされています。

```
> [!NOTE]
> The GitHub syntax is also supported.

> [!TIP]
> The GitHub syntax is also supported.
```

### スポイラー

テキストにスポイラーを追加できます。テキストは **Markdown** 構文もサポートしています。

コンテンツ :spoiler[隠された **ayyy**]！

```markdown
The content :spoiler[is hidden **ayyy**]!

```

## 画像の幅とキャプション

単独の画像は、代替テキスト内でオプションの `w-N%` 幅トークンを受け付け、Markdown のタイトルは画像の下に中央揃えのキャプションとしてレンダリングされます：

![アルバムのサンプル画像 w-50%](/images/albums/AcgExample/07.webp "キャプション付きの半分幅の画像")

```markdown
![Image description w-50%](./image.webp "Visible caption")
```

有効な幅は `w-1%` から `w-100%` です。無効なトークンは代替テキストに残ります。幅とキャプションは独立しており、タイトルだけでもキャプションが生成されます：

![アルバムのサンプル画像 w-75%](/images/albums/AcgExample/08.webp)

![アルバムのサンプル画像](/images/albums/AcgExample/09.webp "幅トークンなしのキャプション")
