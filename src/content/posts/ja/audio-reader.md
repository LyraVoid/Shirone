---
title: "Audio Reader：日本のアニメの謎めいた声"
published: 2026-08-29
description: Audio Reader で必要に応じて再生される、日本のアニメの謎めいた声の小さなコレクション。
tags: ["例", "Audio Reader"]
series: media-embeds
seriesOrder: 2
category: 例
lang: ja
draft: false
translationKey: "audio-reader"
---

これらの短い日本語の音声断片は、アニメのシーンの端から拾い上げられたかのように感じられます。からかうような呼びかけ、明るい挨拶、小さな笑い声、そして出どころのわからないいくつかのセリフ。台詞の書き起こしではなくムードのサンプルなので、意味は音に委ねてください。

Audio Reader は、聴くことを選ぶまで静かに待機します。各スピーカーボタンは、押された後にのみクリップを読み込んで再生します。

```markdown
:audio-reader[Clip title]{src="/assets/audio/filename.wav"}
```

## 音声の断片

- **Baka**：:audio-reader[バカ]{src="/assets/audio/Baka.wav"}
- **Ciallo**：:audio-reader[Ciallo！！]{src="/assets/audio/Ciallo.wav"}
- **Ehe**：:audio-reader[冗談っぽいニュアンス]{src="/assets/audio/Ehe.wav"}
- **Imoi**：:audio-reader[イモい]{src="/assets/audio/Imoi.wav"}
- **Zako**：:audio-reader[雑魚じゃん、雑魚雑魚]{src="/assets/audio/Zako.wav"}

`src` はサイトルートのパスまたは HTTPS URL を使用する必要があり、ディレクティブのラベルは空にできません。無効または不完全なディレクティブは通常の Markdown として扱われ、Audio Reader のリソースを読み込みません。
