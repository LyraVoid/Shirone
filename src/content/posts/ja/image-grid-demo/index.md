---
title: "画像ギャラリーグリッド：構文と完全な例"
published: 2026-07-13
description: "画像ギャラリーグリッドの構文、パラメーター、トリミング、レスポンシブ動作、キャプション、ライトボックスナビゲーションの完全ガイド。"
tags: [Markdown, ギャラリー, 画像グリッド, デモ]
category: "例"
draft: false
lang: ja
translationKey: "image-grid-demo"
---

`:::grid` はブログの画像ギャラリーコンテナディレクティブです。通常の Markdown 画像を一定のアスペクト比でレスポンシブグリッドに並べ、ライトボックス表示を自動で有効にします。記事の画像、スクリーンショット、ポートフォリオ、小さなアルバムなどに利用できます。

同じギャラリー内の画像は同じカード比率を使用します。既定では中央でのトリミングがすべてのカードを埋め、各行を整った見た目に保ちます。画像をクリックすると、ライトボックスで元の画像全体が開きます。各ギャラリーは独自のライトボックスグループを持ち、記事内の他の画像とは混ざりません。

> この記事は機能ドキュメントであると同時にビジュアルテストページでもあります。デスクトップ、タブレット、モバイル幅で例を確認し、任意の画像をクリックしてライトボックスのグループ化を検証してください。

## 最小限の構文

`:::grid` と閉じる `:::` の間に Markdown 画像を直接記述します：

````markdown
:::grid
![Image description](./image-1.webp)

![Image description](./image-2.webp)
:::
````

各画像は独自の段落を占め、画像の間には空行を入れます。ギャラリー内には画像のみを置き、段落、リスト、コードブロックはコンテナの外に書きます。

以下が最小限の構文の結果です。パラメーターを指定しない場合、グリッドは既定で 3 列、`16/10` の比率、`cover` を使用します。

:::grid
![最小構文の結果：1 枚目の画像](../../image-grid-demo/landscape-1.webp)

![最小構文の結果：2 枚目の画像](../../image-grid-demo/landscape-2.webp)
:::

## パラメーター一覧

すべてのパラメーターは開始ディレクティブの後の波括弧内に書きます：`:::grid{parameter="value"}`。

| パラメーター | 指定可能な値 | 既定値 | 用途 |
| --- | --- | --- | --- |
| `columns` | `1` から `6` の整数 | `3` | デスクトップでの 1 行あたりの列数。無効な値は `3` にフォールバックします。 |
| `aspect` | `16/9`、`3/4`、`1/1` などの正の比率 | `16/10` | 表示されるカードの比率であり、元画像の比率ではありません。 |
| `fit` | `cover`、`contain` | `cover` | 画像のフィット方法。`cover` は埋めるようにトリミングし、`contain` は画像全体を保持しますが余白が残ることがあります。 |

完全な例：

````markdown
:::grid{columns="3" aspect="16/9" fit="cover"}
![First image](./image-1.webp "Optional caption")

![Second image](./image-2.webp "Optional caption")

![Third image](./image-3.webp "Optional caption")
:::
````

次の結果では、上記の 3 列の横長画像の構文を使用しています。カードの比率、列数、そしてキャプションとして代替テキストよりタイトルが優先される点を比較してください：

:::grid{columns="3" aspect="16/9" fit="cover"}
![パラメーター例：1 枚目の横長画像](../../image-grid-demo/landscape-1.webp "横長キャプション 1")

![パラメーター例：2 枚目の横長画像](../../image-grid-demo/landscape-2.webp "横長キャプション 2")

![パラメーター例：3 枚目の横長画像](../../image-grid-demo/landscape-3.webp "横長キャプション 3")
:::

## キャプションと代替テキスト

画像の代替テキストは、アクセシブルな代替テキストであると同時に既定のキャプションとしても使われます。画像に任意のタイトルがある場合は、代わりにタイトルがキャプションとして使われます：

```markdown
![Text used for accessibility](./image.webp "Caption shown below the image")
```

同じ行内では、キャプションはすべてのカードの下端に揃います。折り返したキャプションがあっても、他のキャプションが別の高さに浮くことはありません。`3:4` や `16:9` のような比率表記は、本文、見出し、代替テキストにエスケープせずそのまま書けます。

この例では、既定の代替テキストによるキャプション、明示的なタイトルによるキャプション、長いキャプションの下端揃えを示します：

:::grid{columns="3" aspect="1/1"}
![この画像にはタイトルがないため、代替テキストがキャプションになります](../../image-grid-demo/square-1.webp)

![アクセシブルな代替テキスト付きの 2 枚目の正方形画像](../../image-grid-demo/square-2.webp "このタイトルがキャプションとして表示されます")

![3:4 ポスターのアクセシブルな説明](../../image-grid-demo/square-3.webp "これは折り返したときにもすべてのキャプションがカードの下端に揃い続けるかを確認するための、より長いキャプションです")
:::

## レイアウトとトリミング

デスクトップのレイアウトでは `columns` で指定した列数を使用します。`768px` 未満では最大 2 列、`480px` 未満では 1 列に切り替わります。カードのラッパーは `aspect` の比率を固定して角丸をクリップし、画像はテーマ既定の画像余白なしでカードを埋めます。

- `cover` を選択：推奨の既定値です。画像は中央からトリミングされてカードを埋めるため、ギャラリーの見た目が統一されます。
- `contain` を選択：元画像全体がトリミングされずに表示されます。比率がカードと異なる場合、テーマの背景が見えたままになります。トリミングできない画像に使用してください。
- 余白を残さずに画像全体を保持するには、`aspect` を元画像の比率に近づけるか、画像を単独のグリッドに配置します。

次の例は、同じ縦長画像を `16/9` のカードに `cover` と `contain` で配置したものです。前者は画像をトリミングし、後者は画像全体を保持して背景の余白を残します。

````markdown
:::grid{columns="3" aspect="16/9" fit="cover"}
![Image description](./image-1.webp "Optional caption")

![Image description](./image-2.webp "Optional caption")
:::

:::grid{columns="3" aspect="16/9" fit="contain"}
![Image description](./image-1.webp "Optional caption")

![Image description](./image-2.webp "Optional caption")
:::
````

:::grid{columns="3" aspect="16/9" fit="cover"}
![1 枚目の cover 結果](../../image-grid-demo/default-portrait-1.webp "Cover：中央でトリミング")

![2 枚目の cover 結果](../../image-grid-demo/default-portrait-2.webp "Cover：カードを埋める")

![3 枚目の cover 結果](../../image-grid-demo/default-portrait-3.webp "Cover：より統一されたレイアウト")
:::

:::grid{columns="3" aspect="16/9" fit="contain"}
![1 枚目の contain 結果](../../image-grid-demo/default-portrait-1.webp "Contain：元画像全体を保持")

![2 枚目の contain 結果](../../image-grid-demo/default-portrait-2.webp "Contain：余白が生じる場合があります")

![3 枚目の contain 結果](../../image-grid-demo/default-portrait-3.webp "Contain：端のディテールに最適")
:::

## 既定の設定

属性を指定しない場合、既定は 3 列、`16/10` の比率、`cover` トリミングです。これら 3 枚の縦長画像で、既定のトリミングとキャプションを確認します。

````markdown
:::grid
![Image description](./image-1.webp)

![Image description](./image-2.webp)

![Image description](./image-3.webp)
:::
````

:::grid
![既定の設定：縦長画像 1](../../image-grid-demo/default-portrait-1.webp)

![既定の設定：縦長画像 2](../../image-grid-demo/default-portrait-2.webp)

![既定の設定：縦長画像 3](../../image-grid-demo/default-portrait-3.webp)
:::

## 3 列の縦長画像：3:4

`aspect="3/4"` では、3 枚の縦長画像が比率の揃った縦向きカードを均等に埋めます。元画像の比率が異なる場合、`cover` は中央から端をトリミングします。

````markdown
:::grid{columns="3" aspect="3/4"}
![Portrait image description](./portrait-1.webp)

![Portrait image description](./portrait-2.webp)

![Portrait image description](./portrait-3.webp)
:::
````

:::grid{columns="3" aspect="3/4"}
![3:4 テスト画像 1](../../image-grid-demo/default-portrait-1.webp "縦長 1")

![3:4 テスト画像 2](../../image-grid-demo/default-portrait-2.webp "縦長 2")

![3:4 テスト画像 3](../../image-grid-demo/default-portrait-3.webp "縦長 3")
:::

## 3 列の横長画像：16:9

このセットは 3 列レイアウトにおける一般的な動画カバー比率を示します。横長画像がカードの比率に近い場合、トリミングは最小限になります。

````markdown
:::grid{columns="3" aspect="16/9"}
![Landscape image description](./landscape-1.webp)

![Landscape image description](./landscape-2.webp)

![Landscape image description](./landscape-3.webp)
:::
````

:::grid{columns="3" aspect="16/9"}
![16:9 テスト画像 1](../../image-grid-demo/feature-landscape-1.webp)

![16:9 テスト画像 2](../../image-grid-demo/feature-landscape-2.webp)

![16:9 テスト画像 3](../../image-grid-demo/feature-landscape-3.webp)
:::

## 2 列の正方形：1:1

より大きなプレビューカードが必要な場合、2 列はうまく機能します。3 枚目の画像は次の行に移動します。最終行は画像を引き伸ばして行を埋めるのではなく、グリッドトラックの幅を維持します。

````markdown
:::grid{columns="2" aspect="1/1"}
![Square image description](./square-1.webp)

![Square image description](./square-2.webp)

![Square image description](./square-3.webp)
:::
````

:::grid{columns="2" aspect="1/1"}
![1:1 テスト画像 1](../../image-grid-demo/mixed-square-1.webp)

![1:1 テスト画像 2](../../image-grid-demo/mixed-square-2.webp)

![1:1 テスト画像 3](../../image-grid-demo/mixed-square-3.webp)
:::

## 4 列と `contain`

`fit="contain"` は元画像をトリミングしません。画像の比率がカードの比率と異なる場合、テーマの背景が見えたままになります。これは意図的なもので、レイアウトの問題ではありません。4 列グリッドと個別のライトボックスグループが互いに干渉しないことも確認できます。

````markdown
:::grid{columns="4" aspect="16/9" fit="contain"}
![Image description](./image-1.webp)

![Image description](./image-2.webp)

![Image description](./image-3.webp)
:::
````

:::grid{columns="4" aspect="16/9" fit="contain"}
![Contain：縦長画像 1](../../image-grid-demo/default-portrait-1.webp)

![Contain：縦長画像 2](../../image-grid-demo/default-portrait-2.webp)

![Contain：縦長画像 3](../../image-grid-demo/default-portrait-3.webp)
:::

## 1 列のディテール画像

画像をより大きく読ませたい場合には 1 列が適しています。デスクトップ、タブレット、モバイルのいずれでも 1 列のままで、元画像は引き続きライトボックスで確認できます。

````markdown
:::grid{columns="1" aspect="16/9"}
![Image description](./detail.webp)
:::
````

:::grid{columns="1" aspect="16/9"}
![1 列のテスト画像](../../image-grid-demo/feature-landscape-1.webp)
:::

## まばらな 5 列の行

5 列はより多い対応列数を検証します。画像が 3 枚だけの場合、最終行は画像を引き伸ばさず左揃えのままになります。

````markdown
:::grid{columns="5" aspect="1/1"}
![Thumbnail description](./thumb-1.webp)

![Thumbnail description](./thumb-2.webp)

![Thumbnail description](./thumb-3.webp)
:::
````

:::grid{columns="5" aspect="1/1"}
![5 列テスト画像 1](../../image-grid-demo/mixed-square-1.webp)

![5 列テスト画像 2](../../image-grid-demo/mixed-square-2.webp)

![5 列テスト画像 3](../../image-grid-demo/mixed-square-3.webp)
:::

## 6 列の混合画像

6 列が現在の最大値です。横長画像と縦長画像を混ぜることで、`cover` トリミング、狭いカード上のキャプション、密なデスクトップレイアウトを検証します。読みやすい記事内容のためには、通常 2〜4 列が適しています。

````markdown
:::grid{columns="6" aspect="1/1"}
![Image description](./image-1.webp)

![Image description](./image-2.webp)

![Image description](./image-3.webp)

![Image description](./image-4.webp)

![Image description](./image-5.webp)

![Image description](./image-6.webp)
:::
````

:::grid{columns="6" aspect="1/1"}
![6 列テスト画像 1](../../image-grid-demo/default-portrait-1.webp)

![6 列テスト画像 2](../../image-grid-demo/default-portrait-2.webp)

![6 列テスト画像 3](../../image-grid-demo/default-portrait-3.webp)

![6 列テスト画像 4](../../image-grid-demo/feature-landscape-1.webp)

![6 列テスト画像 5](../../image-grid-demo/feature-landscape-2.webp)

![6 列テスト画像 6](../../image-grid-demo/feature-landscape-3.webp)
:::

## 4 列の正方形：1:1

同じ比率の 4 枚の正方形画像は典型的な 4 列レイアウトです。デスクトップでは 4 枚すべてを 1 行に表示し、タブレットでは 2 列に、モバイルでは 1 列に折りたたまれます。

````markdown
:::grid{columns="4" aspect="1/1"}
![Square image description](./square-1.webp)

![Square image description](./square-2.webp)

![Square image description](./square-3.webp)

![Square image description](./square-4.webp)
:::
````

:::grid{columns="4" aspect="1/1"}
![正方形画像 1](../../image-grid-demo/square-1.webp)

![正方形画像 2](../../image-grid-demo/square-2.webp)

![正方形画像 3](../../image-grid-demo/square-3.webp)

![正方形画像 4](../../image-grid-demo/square-4.webp)
:::

## 6 列の横長画像：16:9

6 列の横長画像は、サムネイルプレビュー、ポートフォリオ、スクリーンショットのインデックスに適しています。元画像の比率が多少異なっても、`cover` はすべての `16/9` カードを一貫して埋めます。

````markdown
:::grid{columns="6" aspect="16/9"}
![Landscape image description](./landscape-1.webp)

![Landscape image description](./landscape-2.webp)

![Landscape image description](./landscape-3.webp)

![Landscape image description](./landscape-4.webp)

![Landscape image description](./landscape-5.webp)

![Landscape image description](./landscape-6.webp)
:::
````

:::grid{columns="6" aspect="16/9"}
![横長画像 1](../../image-grid-demo/landscape-1.webp)

![横長画像 2](../../image-grid-demo/landscape-2.webp)

![横長画像 3](../../image-grid-demo/landscape-3.webp)

![横長画像 4](../../image-grid-demo/landscape-4.webp)

![横長画像 5](../../image-grid-demo/landscape-5.webp)

![横長画像 6](../../image-grid-demo/landscape-6.webp)
:::

## 3 列の縦長画像：3:4

この 6 枚の縦長画像のグループは、人物、ポスター、モバイルスクリーンショットなどの一般的なレイアウトを示します。画像は 3 枚ずつ 2 行に並び、キャプションは下端に揃います。

````markdown
:::grid{columns="3" aspect="3/4"}
![Portrait image description](./portrait-1.webp)

![Portrait image description](./portrait-2.webp)

![Portrait image description](./portrait-3.webp)

![Portrait image description](./portrait-4.webp)

![Portrait image description](./portrait-5.webp)

![Portrait image description](./portrait-6.webp)
:::
````

:::grid{columns="3" aspect="3/4"}
![縦長画像 1](../../image-grid-demo/portrait-1.webp)

![縦長画像 2](../../image-grid-demo/portrait-2.webp)

![縦長画像 3](../../image-grid-demo/portrait-3.webp)

![縦長画像 4](../../image-grid-demo/portrait-4.webp)

![縦長画像 5](../../image-grid-demo/portrait-5.webp)

![縦長画像 6](../../image-grid-demo/portrait-6.webp)
:::

## 端が重要なコンテンツ：`cover` とライトボックス

これらの画像には端付近に重要なテキストやディテールがあります。`cover` はグリッドを整った見た目に保ちますが、その端をトリミングする可能性があります。画像をクリックすると、トリミングされていない元画像をライトボックスで表示できます。端に敏感な画像には明確なキャプションを使うか、下の `contain` を使用してください。

````markdown
:::grid{columns="3" aspect="16/9" fit="cover"}
![Edge-critical content](./critical-1.webp "Open the lightbox to view the complete edge content")

![Edge-critical content](./critical-2.webp "Open the lightbox to view the complete edge content")

![Edge-critical content](./critical-3.webp "Open the lightbox to view the complete edge content")
:::
````

:::grid{columns="3" aspect="16/9" fit="cover"}
![端が重要なコンテンツ 1 枚目](../../image-grid-demo/critical-1.webp "端の内容全体を見るにはライトボックスを開いてください")

![端が重要なコンテンツ 2 枚目](../../image-grid-demo/critical-2.webp "端の内容全体を見るにはライトボックスを開いてください")

![端が重要なコンテンツ 3 枚目](../../image-grid-demo/critical-3.webp "端の内容全体を見るにはライトボックスを開いてください")
:::

## 極端な比率と `contain`

バナー、長いスクリーンショット、その他の極端な比率の画像では、`contain` が元画像全体を表示します。`cover` と異なりテーマ背景の余白が残ることがありますが、コンテンツがトリミングされることはありません。

````markdown
:::grid{columns="3" aspect="16/9" fit="contain"}
![Complete screenshot description](./wide-1.webp)

![Complete screenshot description](./wide-2.webp)

![Complete screenshot description](./wide-3.webp)
:::
````

:::grid{columns="3" aspect="16/9" fit="contain"}
![極端な比率の画像 1](../../image-grid-demo/extreme-1.webp)

![極端な比率の画像 2](../../image-grid-demo/extreme-2.webp)

![極端な比率の画像 3](../../image-grid-demo/extreme-3.webp)
:::

## 透明な画像

透明な画像はカードのテーマ背景を透かして見せます。この 1 列の `contain` 例では、透明な部分、元の端、ライトボックスの動作を簡単に確認できます。

````markdown
:::grid{columns="1" aspect="16/9" fit="contain"}
![Transparent image description](./transparent.webp)
:::
````

:::grid{columns="1" aspect="16/9" fit="contain"}
![透明背景のテスト画像](../../image-grid-demo/transparent-1.webp)
:::

## ライトボックスナビゲーション

グリッド内の任意の画像をクリックすると Fancybox のライトボックスが開きます。そこではズーム、回転、全画面表示、サムネイルの表示、矢印キーによる移動ができます。移動は現在の `:::grid` コンテナ内に限定されます。たとえば「16:9 テスト画像 1」をクリックすると、そのセクション内の他の 2 枚の横長画像だけが開きます。

同じ記事内の通常の Markdown 画像は引き続き個別に処理され、どのグリッドギャラリーにも追加されません。

## チェックリスト

1. 各グリッド内の画像はサイズが揃い、キャプションはカードの下に表示されます。
2. 画像はホバーでわずかに拡大し、クリック後はズーム、回転、キーボード操作ができます。
3. 「16:9 テスト画像 1」をクリックすると、ライトボックスではそのセクション内の他の 2 枚の横長画像だけを閲覧できます。
4. 768px 未満ではグリッドは最大 2 列、480px 未満では 1 列になります。
5. 「4 列と `contain`」の縦長画像は、トリミングされず余白付きで全体が表示されます。
6. 5 列と 6 列のグリッドは、広い画面では指定した列数を維持し、その後レスポンシブルールに従って 2 列または 1 列に折りたたまれます。
