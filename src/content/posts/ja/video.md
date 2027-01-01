---
title: 投稿に動画を含める
published: 2023-08-01
description: この投稿では、ブログ投稿に埋め込み動画を含める方法を紹介します。
tags: [例, 動画]
series: media-embeds
seriesOrder: 1
category: 例
lang: ja
translationKey: "video"
draft: false
---

YouTube やその他のプラットフォームから埋め込みコードをコピーして、Markdown ファイルに貼り付けるだけです。

```yaml
---
title: Include Video in the Post
published: 2023-10-19
// ...
---

<iframe width="100%" height="468" src="https://www.youtube.com/embed/5gIf0_xpFPI?si=N1WTorLKL0uwLsU_" title="YouTube video player" frameborder="0" allowfullscreen></iframe>
```

## YouTube

::youtube{id="5gIf0_xpFPI" title="YouTube 動画" preload="auto"}

## Bilibili

::bilibili{bvid="BV1fK4y1s7Qf" title="Bilibili 動画" p=1 preload="auto"}

## AcFun

::acfun{acid="ac48649632" title="AcFun 動画" preload="auto"}

## ArtPlayer

::artplayer{src="https://www.pexels.com/download/video/38538991/" title="Sintel トレーラー" preload="auto"}
