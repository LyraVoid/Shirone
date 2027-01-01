---
title: Markdown オプショングループ
published: 2026-08-28
description: 関連する Markdown の代替案を、コンパクトで同期された M3E オプショングループで提示します。
tags: [デモ, Markdown, タブ, Shirone]
category: ガイド
lang: ja
translationKey: "option-groups"
draft: false
---

オプショングループは、周囲の説明を繰り返さずに同等の手順をまとめます。各オプションは完全なブロック Markdown を受け付け、選択された値は同じページ上の別のグループと同期できます。

## パッケージマネージャーを選択する

`@tab:active` を使用して初期オプションを選択します。`#` の後ろのサフィックスは、表示タイトルを変えずに安定した値を提供します。

::: tabs#package-manager

@tab npm

npm でパッケージをインストールします：

```powershell
npm install astro
```

@tab:active **pnpm**#pnpm

pnpm でパッケージをインストールします：

```powershell
pnpm.cmd add astro
```

@tab Bun#bun

Bun でパッケージをインストールします：

```powershell
bun add astro
```

:::

## プロジェクトを実行する

このグループは `package-manager` id を共有します。上でオプションを選択すると、下の対応するコマンドが更新され、次回の訪問時にもその選択が記憶されます。

::: tabs#package-manager

@tab npm

```powershell
npm run dev
```

@tab pnpm

```powershell
pnpm.cmd dev
```

@tab Bun#bun

```powershell
bun run dev
```

:::

## 多数の選択肢

長いオプション行は 1 行に保たれ、狭い画面では独自のナビゲーション領域内でスクロールします。

::: tabs

@tab ローカルワークステーション

機能を開発する間はローカルツールチェーンを使用します。

@tab ホストされたプレビュー環境

レビュー用の一時的なプレビューを公開します。

@tab 継続的インテグレーション

すべての変更に対して決定論的な検証を実行します。

@tab 本番デプロイ

検証済みの成果物を本番環境に昇格させます。

@tab オフライン復旧ワークフロー

ネットワークが利用できない場合はローカルの成果物から復元します。

:::

## 作者向け構文

````markdown
::: tabs#package-manager

@tab npm

Use npm instructions here.

@tab:active **pnpm**#pnpm

Use pnpm instructions here.

:::
````

各グループには少なくとも 2 つの `@tab` セクションが必要で、各セクションにはマーカーから空行で区切られた本文コンテンツが必要です。無効または不完全なグループは、通常の Markdown として読める状態が保たれます。
