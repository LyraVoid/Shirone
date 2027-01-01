---
title: "Shirone 執筆・利用ガイド"
published: 2026-08-26
updated: 2026-08-26
pinned: true
description: "Shirone での記事執筆、frontmatter スキーマ、Markdown 拡張機能、記事の暗号化、メディアについての包括的なガイドです。"
image: "../../guide/cover.jpeg"
tags: ["Shirone", "ガイド", "Markdown", "M3E", "ブログ"]
category: ガイド
draft: false
lang: ja
translationKey: "guide"
---

**Shirone**（白音）へようこそ。**Astro 7**、**Svelte 5**、**Material 3 Expressive（M3E）** デザインシステムを中心に構築された、表現豊かでアニメ調のブログテーマです。

このガイドでは、記事の作成、frontmatter の仕様、ディレクトリ構成、そして組み込みの Markdown・MDX 拡張機能の一式を順に説明します。

:::tip
Shirone はコンテンツをサーバーサイドで優先的にレンダリングします（SSR ファースト）。サイト内を移動すると、Swup が外側のアプリケーションシェルと継続的な音楽再生を保ったまま、メインコンテナをシームレスに差し替えます。
:::

---

## 1. 新しい記事を作成する

組み込みの CLI コマンドを使えば、標準的な frontmatter を持つ新しい記事をすばやく作成できます：

```bash
# Create a single-file post
pnpm new-post my-first-post

# Or create a post in a sub-directory
pnpm new-post guides/getting-started
```

新しく作成されたファイルは `src/content/posts/` に配置されます。

---

## 2. Frontmatter の仕様

すべての Markdown（`.md`）または MDX（`.mdx`）記事は、メタデータを定義する YAML frontmatter ブロックで始まります。

### 例

```yaml
---
title: "Exploring Material 3 Expressive Design"
published: 2026-08-26
updated: 2026-08-27
publishedAt: 2026-08-26T10:00:00+08:00
updatedAt: 2026-08-27T09:30:00+08:00
pinned: true
description: "A deep dive into dynamic HCT color science and fluid transitions in Shirone."
image: "./cover.webp"
tags: [M3E, Design, Frontend]
category: Guides
draft: false
comment: true
---
```

### 対応している Frontmatter フィールド

| フィールド | 型 | 必須 | 説明 |
| :--- | :--- | :---: | :--- |
| `title` | `string` | **はい** | 記事のメインタイトル。 |
| `published` | `Date` | **はい** | `YYYY-MM-DD` 形式の公開日。 |
| `publishedAt` | `Date` | いいえ | 同じ日に公開された記事の並び順に使う正確な公開日時。設定されたサイトのタイムゾーンで `published` の日付に一致する必要があります。 |
| `updated` | `Date` | いいえ | 最終更新日。指定すると更新通知バッジが表示されます。 |
| `updatedAt` | `Date` | いいえ | feed や機械可読メタデータで使う正確な更新日時。`updated` とペアで指定する必要があります。 |
| `pinned` | `boolean` | いいえ | 記事を記事一覧の先頭に固定します（既定：`false`）。 |
| `description` | `string` | いいえ | 記事カード、検索結果、OpenGraph メタデータに表示される記事の要約。 |
| `image` | `string` | いいえ | カバー画像のパス。相対パス（`./cover.webp`）、public パス（`/images/cover.jpg`）、リモート URL に対応します。 |
| `tags` | `string[]` | いいえ | タクソノミーの絞り込みやタグクラウドに使うタグ名の配列。 |
| `category` | `string` | いいえ | タクソノミーインデックス用の主カテゴリ名。 |
| `draft` | `boolean` | いいえ | 下書きとしてマークします。下書き記事は本番ビルド（`pnpm build`）で非表示になります。 |
| `comment` | `boolean` | いいえ | この記事のコメント欄を切り替えます（既定：`true`）。 |
| `lang` | `string` | いいえ | サイトの既定言語と異なる場合に使う言語コード（例：`en`、`zh_CN`、`ja`）。 |

---

## 3. 記事の暗号化

Shirone はクライアントサイドの記事暗号化を提供します。これは静的なパスワードゲートであり、サーバーサイドのアクセス制御ではありません。暗号化されたペイロードやアセットの URL は公開されたままダウンロード可能なので、本当に機密性の高いファイルや規制対象の秘密情報には使用しないでください。個人的な日記や限定公開の記事には、frontmatter でパスワードを指定します：

```yaml
---
title: "Private Research Notes"
published: 2026-08-26
encrypted: true
password: "your-secret-passphrase"
passwordHint: "Favorite anime character"
hideHomeContent: true
---
```

- `encrypted`：`true` に設定すると暗号化を有効にします。
- `password`：記事のロックを解除するために必要なパスフレーズ（文字列または数値）。
- `passwordHint`：パスワード入力フォームの上に表示される任意のヒント。
- `hideHomeContent`：データ漏洩を防ぐため、ホームページで文字数カウントとコンテンツプレビューを非表示にします。

---

## 4. 記事ファイルの整理

Shirone はフォルダー単位の併置レイアウトと単一ファイルのレイアウトの両方に対応しています：

### フォルダー構成（ローカルアセットに推奨）

記事とそのメディアを同じ場所に置くと、アセットの管理がシンプルになります：

```text
src/content/posts/
├── my-great-post/
│   ├── index.md           <-- Post content
│   ├── cover.webp         <-- Cover image (image: "./cover.webp")
│   └── diagram.png        <-- Inline illustration referenced in markdown
```

### 単一ファイル構成（軽量な文章）

```text
src/content/posts/
├── hello-world.md
└── quick-thoughts.md
```

---

## 5. 豊富な Markdown・MDX 拡張機能

Shirone にはモダンな Markdown 拡張機能が標準で含まれています：

### 5.1 アドモニション

コンテナディレクティブを使って、ノート、ヒント、警告、アラートを作成します：

```markdown
:::tip
Use admonition containers to highlight key takeaways or best practices.
:::

:::warning
Use warning containers to signal potential pitfalls or breaking changes.
:::
```

### 5.2 GitHub リポジトリカード

ディレクティブ構文を使って、リアルタイムで美しくスタイルされた GitHub リポジトリカードを埋め込みます：

```markdown
::github{repo="LyraVoid/Shirone"}
```

::github{repo="LyraVoid/Shirone"}

### 5.3 Expressive Code のコードブロック

拡張されたコードブロックは、シンタックスハイライト、ファイル名バッジ、行番号、選択的な行ハイライトに対応しています：

```typescript title="src/utils/theme.ts" {2,4-5}
// Dynamic HCT color token derivation
import { argbFromHex, themeFromSourceColor } from "@material/material-color-utilities";

const theme = themeFromSourceColor(argbFromHex("#f472b6"));
console.log("Primary color token:", theme.schemes.light.primary);
```

### 5.4 数式組版（KaTeX）

Markdown 内でエレガントな LaTeX 数式を直接レンダリングします：

- **インライン数式**：$E = mc^2$ やオイラーの公式 $e^{i\pi} + 1 = 0$。
- **ブロック数式**：
$$
\int_{-\infty}^{\infty} e^{-x^2} \, dx = \sqrt{\pi}
$$

### 5.5 Mermaid ダイアグラム

プレーンテキストでフローチャート、シーケンス図、アーキテクチャ図を作成します：

```mermaid
sequenceDiagram
    autonumber
    actor Visitor as Visitor
    participant Page as Shirone Page
    participant Swup as Swup Container
    participant Audio as Persistent Shell

    Visitor->>Page: Click Navigation Link
    Page->>Swup: Trigger Seamless Transition
    Swup->>Page: Replace #swup-container
    Note over Audio: Background music plays continuously
    Page-->>Visitor: New Page Rendered
```

### 5.6 画像ギャラリーと Fancybox ライトボックス

画像は自動的に Fancybox と連携し、ロスレスズーム、パン操作、全画面プレビューに対応します：

```markdown
![Cover preview](./cover.jpeg)
```

---

## 6. 次のステップとカスタマイズ

- **サイト設定**：グローバル設定は `src/config/siteConfig.ts` と [`src/config/README.md`](https://github.com/LyraVoid/Shirone/blob/main/src/config/README.md) で確認できます。
- **デザイントークン**：`DESIGN.md` と `docs/m3e-standard.md` でトークンとカラーパレットを確認できます。
- **フィードバックとコミュニティ**：アイデアや質問は [GitHub Issues](https://github.com/LyraVoid/Shirone/issues) で共有してください。
