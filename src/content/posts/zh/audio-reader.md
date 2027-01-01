---
title: Audio Reader：日本动画中的神秘语音
published: 2026-08-29
description: 一组神秘的日本动画语音片段，通过 Audio Reader 按需播放。
tags: ["示例", "Audio Reader"]
series: media-embeds
seriesOrder: 2
category: 示例
lang: zh_CN
draft: false
translationKey: "audio-reader"
---

这些简短的日语语音片段仿佛来自动画场景的边缘：一声戏谑的呼唤、一句明亮的问候、一声轻笑，以及几句来历不明的台词。它们只是氛围采样，而非对白转录，因此请让声音来传达含义。

Audio Reader 在你选择收听之前会保持安静。每个扬声器按钮只会在被按下后加载并播放其片段。

```markdown
:audio-reader[Clip title]{src="/assets/audio/filename.wav"}
```

## 语音片段

- **Baka**：:audio-reader[バカ]{src="/assets/audio/Baka.wav"}
- **Ciallo**：:audio-reader[Ciallo！！]{src="/assets/audio/Ciallo.wav"}
- **Ehe**：:audio-reader[开玩笑的语气]{src="/assets/audio/Ehe.wav"}
- **Imoi**：:audio-reader[イモい]{src="/assets/audio/Imoi.wav"}
- **Zako**：:audio-reader[雑魚じゃん、雑魚雑魚]{src="/assets/audio/Zako.wav"}

`src` 必须使用站点根路径或 HTTPS URL，且指令标签不能为空。无效或不完整的指令会保留为普通 Markdown，不会加载 Audio Reader 资源。
