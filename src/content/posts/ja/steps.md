---
title: Markdown ステップ
published: 2026-08-27
description: 順序立てた手順を、コンパクトでアクセシブルなステップフローとして Shirone で提示します。
tags: [デモ, Markdown, ステップ, Shirone]
category: ガイド
lang: ja
translationKey: "steps"
draft: false
---

順序が重要な手順にはステップを使用します。このコンポーネントは記事の読書の流れを損なわず、控えめな番号付きレールが現在位置を示し、見出し、段落、リンク、リスト、コードはネイティブの Markdown の役割を保ちます。

## 順序付きリスト構文

1 つの Markdown 順序付きリストを `:::steps` コンテナで囲みます。各トップレベルのリスト項目が 1 つのステップになります。

````markdown
:::steps[Production deployment]
1. **Clone and prepare the workspace**

   Clone the repository and enter the project directory.

   ```powershell
   git clone https://github.com/LyraVoid/Shirone.git
   Set-Location Shirone
   ```

2. **Install dependencies**

   Use the repository's pinned package manager.

   ```powershell
   pnpm.cmd install
   ```

3. **Run project checks**

   Confirm Astro diagnostics and TypeScript checks pass.

   ```powershell
   npx.cmd astro check
   pnpm.cmd type-check
   ```

4. **Build the production site**

   Generate the static site and search index.

   ```powershell
   pnpm.cmd build
   ```
:::
````

:::steps[本番デプロイ]
1. **ワークスペースをクローンして準備する**

   リポジトリをクローンし、プロジェクトディレクトリに移動します。

   ```powershell
   git clone https://github.com/LyraVoid/Shirone.git
   Set-Location Shirone
   ```

2. **依存関係をインストールする**

   リポジトリで固定されているパッケージマネージャーを使用します。

   ```powershell
   pnpm.cmd install
   ```

3. **プロジェクトのチェックを実行する**

   Astro の診断と TypeScript のチェックが通ることを確認します。

   ```powershell
   npx.cmd astro check
   pnpm.cmd type-check
   ```

4. **本番サイトをビルドする**

   静的サイトと検索インデックスを生成します。

   ```powershell
   pnpm.cmd build
   ```
:::

## オプション

- `:::steps[Title]` または `title="Title"` は、表示ラベルとアクセシブルな名前を追加します。
- `start=4` は最初に表示されるステップ番号を変更します。
- コンテナにはちょうど 1 つの順序付きリストを含める必要があります。無効または混在した入力は、ヒューリスティックに解釈されず、通常の読める Markdown のまま保持されます。
- レンダリングはサイトのビルド時に完了し、クライアント JavaScript やネットワークリクエストを追加しません。
