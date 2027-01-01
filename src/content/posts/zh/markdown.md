---
title: Markdown 示例
published: 2023-10-01
description: 一个简单的 Markdown 博客文章示例。
tags: [Markdown, 博客, 演示]
series: markdown-syntax-guide
seriesOrder: 1
category: 示例
lang: zh_CN
draft: false
translationKey: "markdown"
---

# 一级标题

段落之间用空行分隔。

第二段。_斜体_、**粗体**和 `等宽字体`。无序列表
看起来像这样：

- 这一个
- 那一个
- 另一个

注意 --- 不考虑星号 --- 实际文本
内容从第 4 列开始缩进。

> 块引用
> 是这样写的。
>
> 如果需要，它们可以
> 跨多个段落。

用 3 个连字符表示破折号。用 2 个连字符表示范围（例如“它都在
第 12--14 章里”）。三个点 ... 会被转换为省略号。
支持 Unicode。☺

## 二级标题

这是一个有序列表：

1. 第一项
2. 第二项
3. 第三项

再次注意，实际文本从第 4 列开始（距左侧 4 个字符）。下面是一个代码示例：

    # Let me re-iterate ...
    for i in 1 .. 10 { do-something(i) }

正如你可能猜到的，这里缩进了 4 个空格。顺便说一句，如果愿意，也可以不使用缩进，而使用分隔代码块：

```
define foobar() {
    print "Welcome to flavor country!";
}
```

（这样复制和粘贴会更方便）。你也可以选择为分隔块加上标记，让 Pandoc 进行语法高亮：

```python
import time
# Quick, count to ten!
for i in range(10):
    # (but not *too* quick)
    time.sleep(0.5)
    print i
```

### 三级标题

现在是一个嵌套列表：

1. 首先，准备这些食材：

    - 胡萝卜
    - 芹菜
    - 扁豆

2. 煮一些水。

3. 把所有东西倒进锅里，然后按照
    这个算法操作：

        find wooden spoon
        uncover pot
        stir
        cover pot
        balance wooden spoon precariously on pot handle
        wait 10 minutes
        goto first step (or shut off burner when done)

    不要碰到木勺，否则它会掉下来。

再次注意，文本始终按 4 个空格缩进对齐（包括上面延续第 3 项的最后一行）。

这里有一个指向[网站](http://foo.bar)的链接、一个指向[本地文档](local-doc.html)的链接，以及一个指向[当前文档中的章节标题](#an-h2-header)的链接。这里还有一个脚注 [^1]。

[^1]: 脚注文本写在这里。

表格可以像这样：

尺码 材质 颜色

---

9 皮革 棕色
10 麻帆布 原色
11 玻璃 透明

Table: 鞋子、它们的尺码以及材质

（上面是表格的说明文字。）Pandoc 还支持多行表格：

---

关键词 文本

---

红 日落、苹果以及
其他红色或偏红
的事物。

绿 树叶、草地、青蛙
以及其他
做绿色可不容易的东西。

---

接下来是一条水平分隔线。

---

这是一个定义列表：

苹果
: 适合制作苹果酱。
橙子
: 柑橘！
番茄
: "tomatoe" 里可没有 "e"。

再次说明，文本缩进了 4 个空格。（在每个术语/定义对之间放一个空行，可以让排版更疏朗。）

这是一个“行块”：

| 第一行
| 第二行
| 第三行

图片可以这样指定：

[//]: # (![示例图片]&#40;./demo-banner.png "一张示例图片"&#41;)

行内数学公式这样写：$\omega = d\phi / dt$。独立数学公式应独占一行，并放在双美元符号中：

$$I = \int \rho R^{2} dV$$

$$
\begin{equation*}
\pi
=3.1415926535
 \;8979323846\;2643383279\;5028841971\;6939937510\;5820974944
 \;5923078164\;0628620899\;8628034825\;3421170679\;\ldots
\end{equation*}
$$

另请注意，你可以用反斜杠转义任何希望按字面显示的标点字符，例如：\`foo\`、\*bar\* 等。
