---
title: Shirone の Markdown 拡張機能
published: 2026-08-19
pinned: true
description: Shirone 独自の Markdown 拡張、表現力豊かなコンポーネント、執筆構文をご覧ください。
tags: [デモ, Markdown, 拡張, テーマ, Shirone]
series: markdown-syntax-guide
seriesOrder: 3
category: ガイド
lang: ja
draft: false
translationKey: "markdown-enhancements"
---

Shirone はテーマ独自の Markdown 拡張とカスタム構文コンテナを提供します。ネイティブの unified AST 処理パイプライン上に構築されており、すべての拡張はサイトのビルド時に、**クライアント側の JavaScript ハイドレーションオーバーヘッドを一切伴わず**、**M3E デザイントークンに 100% 準拠**したアクセシブルでセマンティックな HTML としてレンダリングされます。

## ファイルツリー

ファイルツリーは、多階層のプロジェクト構造、ソースの階層、ターミナルのディレクトリ出力を、拡張子アイコンの自動付与、差分ハイライト、折りたたみ可能なブランチを備えたコンパクトでインタラクティブなツリービューに変換します。

### 1. ネストリスト構文（`:::file-tree`）

ファイル階層を Markdown のネストリストとして直接記述する場合は、`:::file-tree` ブロックディレクティブを使用します。

```markdown
:::file-tree{title="Shirone source tree"}
- src
  - components/
    - ++ Navigation.svelte # added component
    - -- Button.astro # removed component
  - content
    - posts/
      - markdown-enhancements.md
  - layouts/
    - PostLayout.astro
  - plugins
    - markdown/
      - rehype-file-tree.mjs
  - styles
    - markdown/
      - trees.css
  - **content.config.ts** # important file
- public/
  - favicon.svg
- package.json
:::
```

:::file-tree{title="Shirone source tree"}
- src
  - components/
    - ++ Navigation.svelte # 追加されたコンポーネント
    - -- Button.astro # 削除されたコンポーネント
  - content
    - posts/
      - markdown-enhancements.md
  - layouts/
    - PostLayout.astro
  - plugins
    - markdown/
      - rehype-file-tree.mjs
  - styles
    - markdown/
      - trees.css
  - **content.config.ts** # 重要なファイル
- public/
  - favicon.svg
- package.json
:::

#### 記述ルールとマーカー

- **差分状態**：項目の先頭に `++`（緑色の背景とバッジ）または `--`（赤色の背景と取り消し線）を付けて変更を強調します。
- **コメント**：`#` に続くテキストは、控えめな色の右揃えインラインコメントとしてレンダリングされます。
- **強調**：名前を `**太字**` で囲むと、重要なファイルに目立つ視覚的重みを付けられます。
- **折りたたみ可能なフォルダー**：ネストリストの項目から推測されたディレクトリは、デフォルトで展開された状態になります。末尾にスラッシュ（例：`components/`）を付けると、クリックまたはキーボード操作で展開できる折りたたみ済みのディレクトリを作成できます。

---

### 2. ターミナル出力構文（```` ```file-tree ````）

`tree` などのコマンドラインツールが生成したディレクトリツリーテキストがある場合は、それを `file-tree` フェンスコードブロックに直接貼り付けます。Unicode の分岐文字（`├──`、`└──`、`│`）と ASCII の分岐はどちらも自動的に解析されます。

````markdown
```file-tree title="Build output" icon="simple"
dist
├── _astro/
│   ├── index.css
│   └── page.js
└── favicon.ico
```
````

```file-tree title="Build output" icon="simple"
dist
├── _astro/
│   ├── index.css
│   └── page.js
└── favicon.ico
```

#### 設定オプション

- `title="string"`：ツリーのカスタムヘッダータイトルとアクセシブルラベルを設定します。
- `icon="colored" | "simple"`：多色の拡張子アイコン（`colored`、デフォルト）またはミニマルな単色アイコン（`simple`）を選択します。

---

## コードツリー

インタラクティブなコードツリーは、左側の多階層ファイル階層ナビゲーションペインと右側の即時コードパネル切り替えを組み合わせます。複数ファイルの例、モジュール、ディレクトリ全体のウォークスルーにおいて、IDE のような読書体験を提供します。

### 1. コンテナ構文（`:::code-tree`）

`:::code-tree` ブロックディレクティブ内に複数のフェンスコードブロックを組み合わせます。各コードブロックは `title="path/to/file"` でパスを指定します。

````markdown
:::code-tree{title="Shirone Component Demo" height="380px" entry="src/Button.svelte"}
```svelte title="src/Button.svelte"
<script lang="ts">
  let { label = "Click me" } = $props();
</script>

<button class="m3-btn">{label}</button>
```

```stylus title="src/styles/button.styl"
.m3-btn
  background: var(--primary)
  color: var(--on-primary)
  border-radius: var(--shape-corner-m)
```

```json title="package.json"
{
  "name": "button-demo",
  "version": "1.0.0"
}
```
:::
````

:::code-tree{title="Shirone Component Demo" height="380px" entry="src/Button.svelte"}
```svelte title="src/Button.svelte"
<script lang="ts">
  let { label = "Click me" } = $props();
</script>

<button class="m3-btn">{label}</button>
```

```stylus title="src/styles/button.styl"
.m3-btn
  background: var(--primary)
  color: var(--on-primary)
  border-radius: var(--shape-corner-m)
```

```json title="package.json"
{
  "name": "button-demo",
  "version": "1.0.0"
}
```
:::

#### 設定とマーカー

- `title="string"`：コードツリーのヘッダータイトルとアクセシブルラベルを設定します。
- `height="string"`：デスクトップ表示の高さを設定します（デフォルトは `420px`、例：`380px`、`26rem`）。
- `entry="filepath"`：初回読み込み時にアクティブになるファイルを指定します。
- `icon="colored" | "simple"`：カラフルなファイルアイコンとミニマルな単色ファイルアイコンの間で切り替えます。
- `:active`：任意のフェンスコードブロックに `:active` を付けると、デフォルトでアクティブなタブとして指定されます。

---

### 2. ローカルディレクトリの自動インポート（`@[code-tree]`）

ワークスペース内の任意のローカルディレクトリパスを直接指定すると、ファイルの内容を手動でコピーすることなく、ビルド時に自動でスキャンしてインタラクティブなコードツリーを生成します。

```markdown
@[code-tree title="Anime Utilities" entry="status.ts"](/src/utils/anime)
```

@[code-tree title="Site Configuration" entry="siteConfig.ts"](/src/config)
