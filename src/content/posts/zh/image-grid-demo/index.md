---
title: "图片画廊网格：语法与完整示例"
published: 2026-07-13
description: "图片画廊网格的语法、参数、裁剪、响应式行为、说明文字与灯箱导航完整指南。"
tags: [Markdown, 图库, 图片网格, 示例]
category: "示例"
draft: false
lang: zh_CN
translationKey: "image-grid-demo"
---

`:::grid` 是博客的图片画廊容器指令。它以一致的宽高比将普通 Markdown 图片排列成响应式网格，并自动启用灯箱浏览。可用于文章配图、截图、作品集或小型相册。

同一画廊中的图片使用相同的卡片比例。默认情况下，居中裁剪会填满每张卡片并保持每行整洁；点击图片即可在灯箱中打开完整的原图。每个画廊都有自己独立的灯箱分组，不会与文章中的其他图片混在一起。

> 本文既是功能文档，也是一个可视化测试页面。请在桌面、平板和手机宽度下查看这些示例，然后点击任意图片以验证灯箱分组。

## 最简语法

直接在 `:::grid` 与结束的 `:::` 之间编写 Markdown 图片：

````markdown
:::grid
![Image description](./image-1.webp)

![Image description](./image-2.webp)
:::
````

每张图片必须独占一个段落，图片之间留一个空行。画廊中只保留图片；段落、列表和代码块请写在容器之外。

以下是使用最简语法的效果。未指定参数时，网格默认使用三列、`16/10` 比例和 `cover`。

:::grid
![最简语法结果：第一张图片](../../image-grid-demo/landscape-1.webp)

![最简语法结果：第二张图片](../../image-grid-demo/landscape-2.webp)
:::

## 参数一览

所有参数都写在开始指令之后的花括号中：`:::grid{parameter="value"}`。

| 参数 | 允许值 | 默认值 | 作用 |
| --- | --- | --- | --- |
| `columns` | `1` 到 `6` 的整数 | `3` | 桌面端每行的列数。无效值会回退为 `3`。 |
| `aspect` | 正比例，例如 `16/9`、`3/4` 或 `1/1` | `16/10` | 显示的卡片比例，而非原图比例。 |
| `fit` | `cover`、`contain` | `cover` | 图片适配模式。`cover` 裁剪以填满卡片；`contain` 保留完整图片，可能会留出空白。 |

完整示例：

````markdown
:::grid{columns="3" aspect="16/9" fit="cover"}
![First image](./image-1.webp "Optional caption")

![Second image](./image-2.webp "Optional caption")

![Third image](./image-3.webp "Optional caption")
:::
````

以下效果使用上面的三列横图语法。请对比卡片比例、列数，以及标题优先于替代文字成为说明文字的方式：

:::grid{columns="3" aspect="16/9" fit="cover"}
![参数示例：第一张横图](../../image-grid-demo/landscape-1.webp "横图说明 1")

![参数示例：第二张横图](../../image-grid-demo/landscape-2.webp "横图说明 2")

![参数示例：第三张横图](../../image-grid-demo/landscape-3.webp "横图说明 3")
:::

## 说明文字与替代文字

图片的替代文字既作为无障碍替代文本，也作为其默认说明文字。当图片带有可选的标题时，将使用标题作为说明文字：

```markdown
![Text used for accessibility](./image.webp "Caption shown below the image")
```

同一行中，说明文字对齐到每张卡片的底部。换行的说明文字不会让其他说明文字漂浮到不同的高度。像 `3:4` 和 `16:9` 这样的比例文本可以直接写在正文、标题和替代文字中，无需转义。

此示例展示了默认的替代文字说明、显式标题说明，以及较长说明文字的底部对齐效果：

:::grid{columns="3" aspect="1/1"}
![此图片没有标题，因此其替代文字即说明文字](../../image-grid-demo/square-1.webp)

![带有无障碍替代文字的方形图片二](../../image-grid-demo/square-2.webp "此标题显示为说明文字")

![3:4 海报的无障碍描述](../../image-grid-demo/square-3.webp "这是一段较长的说明文字，用于检查换行时每条说明文字是否仍对齐到卡片底部")
:::

## 布局与裁剪

桌面布局使用 `columns` 指定的列数。低于 `768px` 时，网格最多使用两列；低于 `480px` 时切换为一列。卡片容器固定 `aspect` 比例并裁剪圆角，而图片会填满卡片，不带有主题的默认图片边距。

- 选择 `cover`：推荐的默认值。图片从中心裁剪以填满卡片，让画廊看起来整齐一致。
- 选择 `contain`：完整显示原图而不裁剪。当图片比例与卡片不同时，主题背景仍会显示；适用于无法裁剪的图片。
- 若要在不留空白的情况下保留完整图片，请将 `aspect` 设置为接近原图比例，或将图片单独放在一个网格中。

以下示例将相同的竖图放入 `16/9` 卡片，分别使用 `cover` 和 `contain`。第一组会裁剪图片；第二组保留完整图片并留出背景空间。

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
![第一张 cover 效果图](../../image-grid-demo/default-portrait-1.webp "Cover：居中裁剪")

![第二张 cover 效果图](../../image-grid-demo/default-portrait-2.webp "Cover：填满卡片")

![第三张 cover 效果图](../../image-grid-demo/default-portrait-3.webp "Cover：更整齐的布局")
:::

:::grid{columns="3" aspect="16/9" fit="contain"}
![第一张 contain 效果图](../../image-grid-demo/default-portrait-1.webp "Contain：保留完整原图")

![第二张 contain 效果图](../../image-grid-demo/default-portrait-2.webp "Contain：可能出现空白")

![第三张 contain 效果图](../../image-grid-demo/default-portrait-3.webp "Contain：适合边缘细节")
:::

## 默认配置

不带属性时，默认是三列、`16/10` 比例和 `cover` 裁剪。这三张竖图用于验证默认裁剪与说明文字。

````markdown
:::grid
![Image description](./image-1.webp)

![Image description](./image-2.webp)

![Image description](./image-3.webp)
:::
````

:::grid
![默认配置：竖图一](../../image-grid-demo/default-portrait-1.webp)

![默认配置：竖图二](../../image-grid-demo/default-portrait-2.webp)

![默认配置：竖图三](../../image-grid-demo/default-portrait-3.webp)
:::

## 三列竖图：3:4

使用 `aspect="3/4"` 时，三张竖图会填满比例一致的竖向卡片。如果原图比例不同，`cover` 会从中心裁剪其边缘。

````markdown
:::grid{columns="3" aspect="3/4"}
![Portrait image description](./portrait-1.webp)

![Portrait image description](./portrait-2.webp)

![Portrait image description](./portrait-3.webp)
:::
````

:::grid{columns="3" aspect="3/4"}
![3:4 测试图片一](../../image-grid-demo/default-portrait-1.webp "竖图 1")

![3:4 测试图片二](../../image-grid-demo/default-portrait-2.webp "竖图 2")

![3:4 测试图片三](../../image-grid-demo/default-portrait-3.webp "竖图 3")
:::

## 三列横图：16:9

这组示例展示三列布局中常见的视频封面比例。当横图接近卡片比例时，裁剪会很少。

````markdown
:::grid{columns="3" aspect="16/9"}
![Landscape image description](./landscape-1.webp)

![Landscape image description](./landscape-2.webp)

![Landscape image description](./landscape-3.webp)
:::
````

:::grid{columns="3" aspect="16/9"}
![16:9 测试图片一](../../image-grid-demo/feature-landscape-1.webp)

![16:9 测试图片二](../../image-grid-demo/feature-landscape-2.webp)

![16:9 测试图片三](../../image-grid-demo/feature-landscape-3.webp)
:::

## 两列方形：1:1

当需要更大的预览卡片时，两列布局效果很好。第三张图片会移到下一行。最后一行会保持其网格轨道宽度，而不会拉伸图片来填满整行。

````markdown
:::grid{columns="2" aspect="1/1"}
![Square image description](./square-1.webp)

![Square image description](./square-2.webp)

![Square image description](./square-3.webp)
:::
````

:::grid{columns="2" aspect="1/1"}
![1:1 测试图片一](../../image-grid-demo/mixed-square-1.webp)

![1:1 测试图片二](../../image-grid-demo/mixed-square-2.webp)

![1:1 测试图片三](../../image-grid-demo/mixed-square-3.webp)
:::

## 四列布局与 `contain`

`fit="contain"` 不会裁剪原图。当图片比例与卡片比例不同时，主题背景仍会显示。这是有意为之，并非布局问题。该示例还验证四列网格与各自独立的灯箱分组不会相互干扰。

````markdown
:::grid{columns="4" aspect="16/9" fit="contain"}
![Image description](./image-1.webp)

![Image description](./image-2.webp)

![Image description](./image-3.webp)
:::
````

:::grid{columns="4" aspect="16/9" fit="contain"}
![Contain：竖图一](../../image-grid-demo/default-portrait-1.webp)

![Contain：竖图二](../../image-grid-demo/default-portrait-2.webp)

![Contain：竖图三](../../image-grid-demo/default-portrait-3.webp)
:::

## 单列细节图片

当图片需要更大的阅读尺寸时，一列布局很合适。它在桌面、平板和手机上始终保持一列，原图仍可在灯箱中查看。

````markdown
:::grid{columns="1" aspect="16/9"}
![Image description](./detail.webp)
:::
````

:::grid{columns="1" aspect="16/9"}
![单列测试图片](../../image-grid-demo/feature-landscape-1.webp)
:::

## 稀疏五列行

五列用于验证更高的支持列数。只有三张图片时，最后一行保持左对齐，而不会拉伸图片。

````markdown
:::grid{columns="5" aspect="1/1"}
![Thumbnail description](./thumb-1.webp)

![Thumbnail description](./thumb-2.webp)

![Thumbnail description](./thumb-3.webp)
:::
````

:::grid{columns="5" aspect="1/1"}
![五列测试图片一](../../image-grid-demo/mixed-square-1.webp)

![五列测试图片二](../../image-grid-demo/mixed-square-2.webp)

![五列测试图片三](../../image-grid-demo/mixed-square-3.webp)
:::

## 六列混合图片

六列是当前的最大值。混合横图与竖图可验证 `cover` 裁剪、窄卡片上的说明文字以及紧凑的桌面布局。为了保证文章内容易读，通常两到四列更合适。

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
![六列测试图片一](../../image-grid-demo/default-portrait-1.webp)

![六列测试图片二](../../image-grid-demo/default-portrait-2.webp)

![六列测试图片三](../../image-grid-demo/default-portrait-3.webp)

![六列测试图片四](../../image-grid-demo/feature-landscape-1.webp)

![六列测试图片五](../../image-grid-demo/feature-landscape-2.webp)

![六列测试图片六](../../image-grid-demo/feature-landscape-3.webp)
:::

## 四列方形：1:1

四张比例相同的方形图片是典型的四列布局。桌面端在一行中显示全部四张；平板端折叠为两列，手机端折叠为一列。

````markdown
:::grid{columns="4" aspect="1/1"}
![Square image description](./square-1.webp)

![Square image description](./square-2.webp)

![Square image description](./square-3.webp)

![Square image description](./square-4.webp)
:::
````

:::grid{columns="4" aspect="1/1"}
![方形图片一](../../image-grid-demo/square-1.webp)

![方形图片二](../../image-grid-demo/square-2.webp)

![方形图片三](../../image-grid-demo/square-3.webp)

![方形图片四](../../image-grid-demo/square-4.webp)
:::

## 六列横图：16:9

六列横图非常适合缩略图预览、作品集和截图索引。即使原图比例略有不同，`cover` 也会让每张 `16/9` 卡片保持一致的填充效果。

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
![横图一](../../image-grid-demo/landscape-1.webp)

![横图二](../../image-grid-demo/landscape-2.webp)

![横图三](../../image-grid-demo/landscape-3.webp)

![横图四](../../image-grid-demo/landscape-4.webp)

![横图五](../../image-grid-demo/landscape-5.webp)

![横图六](../../image-grid-demo/landscape-6.webp)
:::

## 三列竖图：3:4

这组六张竖图展示了人物、海报或手机截图的常见布局。图片排列成两行三列，说明文字对齐到底部。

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
![竖图一](../../image-grid-demo/portrait-1.webp)

![竖图二](../../image-grid-demo/portrait-2.webp)

![竖图三](../../image-grid-demo/portrait-3.webp)

![竖图四](../../image-grid-demo/portrait-4.webp)

![竖图五](../../image-grid-demo/portrait-5.webp)

![竖图六](../../image-grid-demo/portrait-6.webp)
:::

## 边缘关键内容：`cover` 与灯箱

这些图片在靠近边缘的位置包含重要文字或细节。`cover` 会让网格保持整洁，但可能裁剪掉这些边缘；点击图片即可在灯箱中查看未裁剪的原图。对于边缘敏感的内容，请使用清晰的说明文字，或使用下方的 `contain`。

````markdown
:::grid{columns="3" aspect="16/9" fit="cover"}
![Edge-critical content](./critical-1.webp "Open the lightbox to view the complete edge content")

![Edge-critical content](./critical-2.webp "Open the lightbox to view the complete edge content")

![Edge-critical content](./critical-3.webp "Open the lightbox to view the complete edge content")
:::
````

:::grid{columns="3" aspect="16/9" fit="cover"}
![第一张边缘关键内容图片](../../image-grid-demo/critical-1.webp "打开灯箱查看完整的边缘内容")

![第二张边缘关键内容图片](../../image-grid-demo/critical-2.webp "打开灯箱查看完整的边缘内容")

![第三张边缘关键内容图片](../../image-grid-demo/critical-3.webp "打开灯箱查看完整的边缘内容")
:::

## 极端比例与 `contain`

对于横幅、长截图以及其他极端比例的图片，`contain` 会显示完整原图。与 `cover` 不同，它可能会留出主题背景空间，但绝不会裁剪内容。

````markdown
:::grid{columns="3" aspect="16/9" fit="contain"}
![Complete screenshot description](./wide-1.webp)

![Complete screenshot description](./wide-2.webp)

![Complete screenshot description](./wide-3.webp)
:::
````

:::grid{columns="3" aspect="16/9" fit="contain"}
![极端比例图片一](../../image-grid-demo/extreme-1.webp)

![极端比例图片二](../../image-grid-demo/extreme-2.webp)

![极端比例图片三](../../image-grid-demo/extreme-3.webp)
:::

## 透明图片

透明图片会露出卡片的主题背景。这个单列 `contain` 示例便于检查透明区域、原始边缘和灯箱行为。

````markdown
:::grid{columns="1" aspect="16/9" fit="contain"}
![Transparent image description](./transparent.webp)
:::
````

:::grid{columns="1" aspect="16/9" fit="contain"}
![透明背景测试图片](../../image-grid-demo/transparent-1.webp)
:::

## 灯箱导航

点击网格中的任意图片即可打开 Fancybox 灯箱。在灯箱中你可以缩放、旋转、进入全屏、查看缩略图，并使用方向键导航。导航仅限于当前的 `:::grid` 容器：例如，点击“16:9 测试图片一”只会打开该区域中的另外两张横图。

同一篇文章中的普通 Markdown 图片仍会被单独处理，不会被加入任何网格画廊。

## 检查清单

1. 每个网格中的图片尺寸一致，说明文字位于卡片下方。
2. 图片在悬停时会略微放大；点击后可以缩放、旋转并使用键盘导航。
3. 点击“16:9 测试图片一”时，灯箱只能浏览该区域中的另外两张横图。
4. 低于 768px 时，网格最多使用两列；低于 480px 时使用一列。
5. “四列布局与 `contain`”中的竖图完整可见，并带有空白，没有被裁剪。
6. 五列和六列网格在宽屏上保持指定的列数，然后按照响应式规则折叠为两列或一列。
