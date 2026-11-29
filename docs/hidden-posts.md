# 未列出文章（hidden）

让**单篇文章**不出现在任何列表入口，但页面照常生成、用链接仍然可以访问。

```yaml
---
title: 还没准备好的那篇
published: 2026-11-29
hidden: true
---
```

## 与 `draft` / `encrypted` 的区别

| Frontmatter | 开发环境列表 | 生产构建列表 | 生产直链 | 语义 |
| --- | --- | --- | --- | --- |
| `draft: true` | 显示 | 不显示 | **404**（页面不生成） | 未完成，别发布 |
| `hidden: true` | 不显示 | 不显示 | **200**（正文可见） | 已发布，但不公开列出 |
| `password` / `encrypted` | 显示（带锁） | 显示（带锁） | 200，需密码 | 内容本身保密 |

`hidden` **不是权限控制**：任何拿到链接的人都能读。需要保密请用 `encrypted` + `password`。

## 语义决定

- 未列出文章**不参与**上一篇/下一篇、相关推荐、随机阅读的公开链路；
- 未列出文章**自己的页面**保留完整的上一篇/下一篇与系列卡——它的邻居可以包括其他未列出文章（作者视角连贯）；
- 公开文章页的上一篇/下一篇与系列卡**永远不会**指向未列出文章；
- 未列出文章**不参与**推荐候选：别的文章不会推荐它，它自己推荐的是公开文章。

## 覆盖的出口

| 出口 | 位置 | 机制 |
| --- | --- | --- |
| 首页分页 | `src/pages/[...page].astro` | `getListedPosts()` |
| 归档页（含标签/分类筛选） | `src/pages/archive.astro` | `getListedPostsList()` |
| 标签计数 | `src/utils/content-utils.ts#getTagList` | 列出版计数 |
| 分类计数 | `src/utils/content-utils.ts#getCategoryList` | 列出版计数 |
| 系列索引 / 系列详情 / 侧栏系列挂件 | `src/pages/series.astro`、`src/pages/series/[slug]/index.astro`、`src/components/molecules/Series.astro` | `getListedPostsList()` |
| 文章内系列卡 | 两个文章路由的 `getStaticPaths` | 两条 `buildSeriesContexts` 链 |
| 侧栏日历 | `src/utils/calendar-data.ts` | `getListedPosts()` |
| 站点统计（篇数/字数/最近更新/运行天数） | `src/utils/site-stats.ts` | `getListedPosts()` |
| RSS / Atom | `src/utils/feed.ts` | `getListedPosts()` |
| FeedGuide 最近推送预览 | `src/components/organisms/FeedGuide.astro` | `getListedPosts()` |
| llms.txt / llms-full.txt | `src/pages/llms*.txt.ts` | `getListedPosts()` |
| 上一篇 / 下一篇 | `src/utils/post-visibility.ts#navigationForPost` | 公开页取 `listed` 链，隐藏页取 `full` 链 |
| 相关 / 随机阅读 | 两个文章路由的 `getStaticPaths` | 候选集只用列出版 |
| Pagefind 站内搜索 | `src/components/content/Markdown.astro` + 文章路由标题 | 隐藏页不输出 `data-pagefind-body`（Pagefind 只索引带该属性的页面） |
| sitemap.xml | `src/integration/sitemap.ts` | build:done 读回产物，剔除声明 `noindex` 的 URL |
| 页面自身 | 两个文章路由 | `<meta name="robots" content="noindex, nofollow">` |

## 两条导航链：为什么不复用 `entry.data.prev*/next*`

原实现是 `getSortedPosts()` 原地改写共享 entry 的 `data.nextSlug/prevSlug/...`。
同一份 entry 既喂列表页又喂文章页，而列表页要「跳过隐藏文章」、隐藏页要「完整链路」，
两种需求会互相覆盖。现在改为在 `src/utils/post-visibility.ts` 里按链各算一张
`Map<slug, { prev, next }>`，由路由在 `getStaticPaths` 里选一条作为 props 传给页面，
entry 本身不再被改写（schema 里的内部字段也随之移除）。

## 为什么 robots.txt 里**不**加 Disallow

`robots.txt` 的 `Disallow` 会阻止爬虫抓取该 URL，而 `noindex` 需要爬虫抓到页面才能生效：
两者同时使用时，页面常常变成"被 robots.txt 屏蔽但已被索引"。所以这里采用
**可抓取 + noindex + 不进 sitemap** 的组合——这是搜索引擎文档推荐的做法。

## 部署与包模式

- 两种模式共用同一套实现（`src/integration/index.ts` 里的 `sitemapNoIndexExclusion`
  排在 `@astrojs/sitemap` 之后），无需额外接线；
- sitemap 过滤在 `astro:build:done` 读回产物，因此在 `pnpm dev` 下看不到 sitemap 差异，
  需要 `pnpm build` 后检查 `dist/sitemap-0.xml`；
- 内容仓模式（`shirone.content.json`）下，`hidden` 写在内容仓的
  `content/posts/<slug>/index.md`，与其他 frontmatter 一样由 `pnpm content:sync` 物化。

## 验证

```bash
npx.cmd astro check
node --test tests/post-visibility.test.mjs tests/sitemap-noindex.test.mjs tests/post-schema-parity.test.mjs
```

浏览器侧可对照 `tests/site/` 里现有用例的断言方式，检查：首页/归档/系列不含标题、
直链 200 且正文可见、页面 `<head>` 有 `noindex`、`.markdown-content` 没有 `data-pagefind-body`。
本仓库把内容放在独立内容仓（`src/content/` 是物化产物），因此没有可提交的 Playwright fixture：
需要浏览器级验证时，临时在内容仓放一篇 `hidden: true` 的文章，`pnpm build` 后检查 `dist/`，
验证完删除即可。
