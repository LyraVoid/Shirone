---
title: Markdown スポイラー
published: 2026-08-28
description: Shirone Markdown でスポイラー内容のアクセシビリティを保ちながら、インラインの答えを隠します。
tags: [デモ, Markdown, アクセシビリティ, Shirone]
category: ガイド
lang: ja
translationKey: "spoilers"
draft: false
---

スポイラーは短い答えやプロットの詳細を、ドキュメントから削除せずに隠します。ホバー、フォーカス、またはネイティブコントロールを操作すると内容を表示できます。

## インラインの詳細

答えは :spoiler[**42**] で、この文の残りは通常の Markdown のままです。

スポイラーには `inline code` や :spoiler[**強調**を含むより長い詳細] を含められます。

## 作者向け構文

```markdown
The answer is :spoiler[42].
```

生成される HTML は `aria-expanded` 状態を持つネイティブのボタンを使用します。JavaScript がなくてもホバーとフォーカスでテキストが表示され、オプションのランタイムがクリックとキーボードによる切り替えを追加します。
