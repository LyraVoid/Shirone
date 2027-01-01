# 多语言静态站点

Shirone 支持可选的静态多语言站点能力，默认关闭。未配置、`enable: false` 或只配置一种语言时保持原有单语路径，不生成语言前缀路由、切换器 DOM/CSS/JS，也不加载其他语言词典。

## 配置

在 `src/config/siteConfig.ts`（或内容仓 `config/site.yaml`）中配置：

```ts
lang: "en",
localization: {
	enable: true,
	// 字典代码 → URL 前缀；默认语言由 siteConfig.lang 决定。
	locales: { en: "/", zh_CN: "/zh/", ja: "/ja/" },
	// 默认语言是否也带前缀（例如改为 { en: "/en/", zh_CN: "/zh/" }）。
	prefixDefaultLocale: false,
},
```

- 字典代码使用 `src/i18n/locale-aliases.ts` 支持的代码（如 `zh_CN`），URL 前缀可自定义（如 `/zh/`），`<html lang>` 与 `hreflang` 由代码派生（`zh_CN` → `zh-CN`）。
- 前缀必须是单段 URL 安全字符，不能重复或使用站点保留路由（`archive`、`posts`、`_astro`、`sitemap-*` 等）。配置冲突会在构建时同时报出冲突双方。
- 默认 locale 必须出现在 `localization.locales` 中；`prefixDefaultLocale` 必须与默认 locale 是否使用 `/` 一致。
- 示例站配置启用 English（`/`）、简体中文（`/zh/`）、日本語（`/ja/`），示例文章位于 `src/content/posts/en|zh|ja/`，About 译本位于 `src/content/spec/zh|ja/about.md`。

## 内容语言与译文组

- 复用现有 `posts` 集合；`content/posts/<locale>/` 目录识别语言（`en`、`zh`、`ja` 等，与 URL 前缀无关），目录优先。无语言目录时读取 frontmatter `lang`，都没有则归默认语言。
- 目录与 `lang` 冲突、声明了未支持 `lang` 时构建失败并给出文件路径与双方信息。
- `translationKey` 显式关联译文，允许各语言使用不同 slug、alias 或 permalink。没有显式键时，仅语言目录内相对源路径相同的文章自动关联。
- 同一译文组同一语言重复、不同文章最终规范 URL 重复，或文章路径与生成页面/语言前缀冲突时构建失败，错误会列出双方文件路径或路由。
- 草稿不参与生产构建；隐藏文章不进入任何公开列表、订阅源、搜索索引或译文等价组；加密文章按现有隐私规则处理（`llms.txt` 排除）。
- About 等自定义内容只有在对应语言目录存在真实版本时才生成该语言页面并声明等价关系；缺失语言的切换器会明确回退到目标语言首页。

## 路由与 UI

- 本地化页面：首页/分页、文章、归档、标签、分类、系列、About、RSS/Atom 指南及 `rss.xml`、`atom.xml`、`llms.txt`、`llms-full.txt`（启用时）、日历数据 endpoint。
- 旧 `[...page]`、`[...permalink]` 继续承载默认语言及带前缀语言的 catch-all 路由；`prefixDefaultLocale: true` 时根路径输出指向默认语言前缀的静态跳转。
- 语言切换器为无 JS 可用的 `<details>` 链接列表，标出当前语言；有真实译文时链接译文，缺译时链接目标语言首页并带 `data-language-fallback` 标注与可访问名称。同语种导航继续使用 Swup，跨语种切换使用整页导航（`data-no-swup`）。归档页切换会保留支持的 `category`、`tag`、`uncategorized` query 与 hash。
- 所有 UI 词条通过 `I18nKey` 与十个语言词典解析，按页面 locale 创建翻译函数；`i18nConfig` 的各语言覆盖仍然生效。多语构建只打包启用语言词典，单语构建仍只打包 `siteConfig.lang` 对应词典。

## SEO 与发布产物

- 每个可索引页面输出 self-canonical；真实等价版本输出包含自身的互指 `hreflang`。文章与通用页面仅在存在默认语言版本时输出 `x-default`，缺译首页回退不进入 `hreflang`。
- 站点级 `robots.txt` 与 `sitemap-index.xml` 保持在站点根（带 `base` 时位于 `base` 前缀下）；sitemap 只包含实际生成的可索引 URL，隐藏/重定向页面继续由 noindex 规则排除。
- 各语言首页、归档、标签、分类、系列、侧栏统计/日历、RSS/Atom、`llms.txt`/`llms-full.txt`、日历数据与 Pagefind 索引按语言隔离；目标语言尚无 Pagefind 索引时返回空结果，不会回退到其他语言。
- 所有站内与绝对 URL 统一由 `url()` / `localizedUrl()` 生成，`base` 只拼接一次；RSS/Atom/llms 输出带 `base` 的绝对 URL 与语言元数据。

## 范围外

docs 版本化、评论线程合并、自动翻译与缺译内容混排不在当前范围内。
