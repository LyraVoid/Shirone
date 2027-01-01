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

## 全站内容与页面

- 本地化页面：首页/分页、文章、归档、标签、分类、系列、About、RSS/Atom 指南及 `rss.xml`、`atom.xml`、`llms.txt`、`llms-full.txt`（启用时）、日历数据 endpoint，以及 Friends、Moments、Anime、Compass、Skills、Projects、Devices、Games、Timeline、Albums（含相册详情）与 404 页面。
- 特色页面的数据（`src/data/*.ts`）、分类配置（`src/config/*Config.ts` 的 `categories`）、站点副标题/博主简介、`llmsConfig.corePages` 与相册 `info.json` 均支持可选 `i18n` 覆盖：在条目上添加
  ```ts
  i18n: {
    zh_CN: { title: "…", description: "…" },
    ja: { title: "…", description: "…" },
  }
  ```
  未提供对应语言覆盖时回退到基础字段；关闭 `localization.enable` 时完全忽略覆盖，保持旧单语输出。
- Moments 与 Series 集合支持按语言目录（`src/content/moments/zh/`、`src/content/moments/ja/`、`src/content/series/zh/` 等）提供译文：Moments 列表只选取当前语言匹配的条目，缺译条目不会回退默认语言正文；Series 按相同 slug 优先取目标语言文件，缺失时回退默认语言系列元数据，系列页仅在该语言存在已列出成员时生成。关闭多语言时默认语言目录内容归一化保留，非默认语言目录不参与构建。
- 相册 `public/images/albums/*/info.json` 的 `title`、`description`、`location`、`tags`、`passwordHint` 及外部照片 `alt`/`title` 支持同样的 `i18n` 覆盖；本地照片沿用文件名与目录元数据。
- 所有站点功能页共享 `buildLocalizedPageMeta()` 生成 canonical、语言切换器链接与 hreflang；普通功能页在所有已配置语言生成等价页面，隐藏相册不输出 hreflang。
- 顶栏、导航抽屉、页脚、分类栏、归档、搜索、日历、统计、音乐播放器、评论、加密门控与 M3E 原子组件的可见文案统一通过 `I18nKey` 与当前页面 locale 解析；新增键同步覆盖十个内置语言。站点与博主配置（`siteConfig.title/subtitle`、`profileConfig.name/bio/links`、`announcementConfig` 等）支持 `i18n` 覆盖，并在顶栏、抽屉、侧栏、页脚、`<head>` 元数据、RSS/Atom、llms 与文章 JSON-LD/分享中按当前或目标语言解析。

## 默认中文站点

### 单语中文站

`lang: "zh_CN"`，关闭多语言（若保留了 `en/`、`ja/` 等译文目录，保留 `locales` 块并设 `enable: false`，让这些非默认语言目录继续被排除）：

```yaml
lang: zh_CN
localization:
  enable: false
  locales:
    zh_CN: "/"
    en: "/en/"
    ja: "/ja/"
  prefixDefaultLocale: false
```

- 所有页面在根路径 `/`，`<html lang="zh-CN">`，界面使用 `zh_CN` 词典（`i18nConfig.zh_CN` 覆盖仍生效）；不生成切换器、hreflang、多语言 404 跳转与额外词典。
- 默认语言文章可放在 `src/content/posts/` 根目录，也可放在 `src/content/posts/zh/`（`zh`、`zh_CN`、`zh-cn` 均识别为 `zh_CN`）；关闭多语言时默认语言目录会被归一化到根内容路径（如 `posts/zh/hello.md` → `/posts/hello/`），`en/`、`ja/` 等配置为其他语言的目录继续被排除。
- 404 页面、RSS/Atom、`llms.txt`、sitemap 与 Pagefind（`zh-cn` 索引）均为中文单语产物；数据/相册/配置中的 `i18n` 覆盖被忽略，基础字段直接展示。
- 只有在确认译文目录已删除后，才可以移除整个 `localization` 配置块；未配置 `locales` 时实现无法区分历史语言目录与普通嵌套内容目录，旧目录会被当作普通文章路径构建。

### 中文为默认语言 + 多语言

```yaml
lang: zh_CN
localization:
  enable: true
  locales:
    zh_CN: "/"
    en: "/en/"
    ja: "/ja/"
  prefixDefaultLocale: false
```

- 中文为默认语言：首页与所有默认页面在 `/`，英文为 `/en/...`，日文为 `/ja/...`；`<html lang>` 分别为 `zh-CN`、`en`、`ja`，界面默认词典为 `zh_CN`。
- 默认语言文章可放在内容根（`posts/`）或 `posts/zh/`，英文/日文译文放在 `posts/en/`、`posts/ja/`；`translationKey` 关联不同 slug，缺译的切换器回退目标语言首页。
- 治理与产物：根 `404.html` 显示中文 404，加载脚本会把 `/en/...`、`/ja/...` 未命中路径分别跳转到 `/en/404/`、`/ja/404/`；RSS/Atom、`llms.txt`、`llms-full.txt`、日历数据与 Pagefind 索引按 `/`、`/en/`、`/ja/` 隔离；默认中文页的 canonical/hreflang 以 `/` 为默认版本，存在中文版本时输出 `x-default`。
- 数据/配置 `i18n` 覆盖以 `zh_CN` 为基础语言，`en`、`ja` 写译文覆盖；默认字段（如 `siteConfig.subtitle`、`profileConfig.bio`、数据条目的 `title`/`description`）建议直接写中文。
- 若希望默认语言也带前缀（例如 `zh_CN: "/zh/"`、`en: "/en/"`、`ja: "/ja/"`），设 `prefixDefaultLocale: true`，根路径会静态跳转到 `/zh/`；已公开链接需在托管侧配置迁移重定向。

## 路由与 UI

- 旧 `[...page]`、`[...permalink]` 继续承载默认语言及带前缀语言的 catch-all 路由；`prefixDefaultLocale: true` 时根路径输出指向默认语言前缀的静态跳转。
- 语言切换器位于顶栏搜索按钮右侧，为无 JS 可用的 `<details>` 链接列表，标出当前语言；有真实译文时链接译文，缺译时链接目标语言首页并带 `data-language-fallback` 标注与可访问名称。同语种与跨语种导航都使用 Swup 无刷新切换：跨语种时以目标页面同步 `<html lang>`、顶栏、侧栏、分类栏、页脚、悬浮按钮、导航抽屉与分享菜单等持久壳，再触发局部重算（目录、统计、代码与搜索）；无 JS 环境仍退化为普通链接跳转。归档页切换会保留支持的 `category`、`tag`、`uncategorized` query 与 hash。
- 跨语种切换保持当前滚动位置（带 hash 的切换仍定位锚点），跳过 Swup 整页淡出/位移与替换壳的 `.onload-animation` 重播；顶栏与侧栏中已水合的客户端岛原地保留（不重新水合、不出现空白帧），封面图等已加载图片立即显示。视口内可见文字以模糊到清晰、轻微上浮的魔法切换逐项显现（顶栏更轻、侧栏适中、主内容更明显），不改变布局盒模型；系统 `prefers-reduced-motion` 或站点“减少动效”开启时直接切换。
- 所有 UI 词条通过 `I18nKey` 与十个语言词典解析，按页面 locale 创建翻译函数；`i18nConfig` 的各语言覆盖仍然生效。多语构建的 SSR 按启用语言取词典；客户端词典按当前页面 locale 内嵌到 `<script data-i18n-dictionary>`（含缺失键的默认语言回退），页面只加载自身语言的词典，不在共享 JS 中携带其他语言词典；单语构建只输出 `siteConfig.lang` 对应词典。
- 404 使用静态宿主通用的 `404.html` 作为入口：默认语言 404 页面内联启动脚本按 `base` 与路径首段识别已配置的语言前缀，命中其他语言时替换跳转到对应 `/zh/404/`、`/ja/404/` 本地化 404；无 JS 时保留默认语言 404。404 页面输出 `noindex` 并自动从 sitemap 剔除。

## SEO 与发布产物

- 每个可索引页面输出 self-canonical；真实等价版本输出包含自身的互指 `hreflang`。文章与通用页面仅在存在默认语言版本时输出 `x-default`，缺译首页回退不进入 `hreflang`。
- 站点级 `robots.txt` 与 `sitemap-index.xml` 保持在站点根（带 `base` 时位于 `base` 前缀下）；sitemap 只包含实际生成的可索引 URL，隐藏/重定向页面继续由 noindex 规则排除。
- 各语言首页、归档、标签、分类、系列、侧栏统计/日历、RSS/Atom、`llms.txt`/`llms-full.txt`、日历数据与 Pagefind 索引按语言隔离；目标语言尚无 Pagefind 索引时返回空结果，不会回退到其他语言。
- 所有站内与绝对 URL 统一由 `url()` / `localizedUrl()` 生成，`base` 只拼接一次；RSS/Atom/llms 输出带 `base` 的绝对 URL 与语言元数据。

## 开关

`siteConfig.localization.enable` 是全站总开关：关闭（或未配置、只配置一种语言）时不生成 `[locale]` 路由、不渲染语言切换器、404 跳转脚本与本地化壳刷新运行时，客户端词典仅包含 `siteConfig.lang` 一种语言，`src/data`、配置与内容中的 `i18n` 覆盖全部忽略，站点保持旧单语路径与默认语言内容。关闭时默认语言目录（如默认 `zh_CN` 的 `zh/`、默认 `en` 的 `en/`）会保留并剥离目录前缀归一化到根内容路径；`localization.locales` 中配置的其他语言目录（如 `en/`、`ja/`）继续被排除。若未保留 `locales` 配置（含直接删除整个配置块），实现无法识别历史语言目录，需要自行删除或移出译文目录，避免它们作为普通嵌套内容被构建。恢复单语言后语言前缀消失，已公开的旧前缀 URL 需在托管侧配置重定向。

## 维护与验证

- 跨语种切换由 `src/components/system/LocalizationRuntime.astro` 检测：`visit:start` 读取触发链接的 `hreflang` 或 `page:load` 从目标 HTML 的 `<html lang>` 判断跨语言（早于 Swup 退出动画），设置 `visit.scroll.reset = false`、记录滚动位置并给 `<html>` 加 `locale-switching`。`before("content:replace")` 先原地同步顶栏（`syncTopAppBar()`：替换 `[data-topbar-brand]`、`[data-topbar-nav]` 与语言切换器，复制 `#nav-drawer-switch`/`#display-settings-switch` 本地化属性，保留 Search/DisplaySettings/LightDarkSwitch 等 `client:only` 岛及其 body portal），再替换 `SHELL_IDS` 持久壳（侧栏、分类栏、移动端页脚、导航抽屉、右键菜单；给克隆根加 `locale-enter` 屏蔽 `.onload-animation`；仅 `#sidebar`/`#sidebar-secondary` 保留已水合的 Svelte 岛并用目标岛 props 更新本地化 props，导航抽屉与右键菜单改用目标 SSR 新岛重新水合，确保菜单标签跟随新语言）。随后用 `patchLocalizedText()` 按旧/新内嵌词典差值修正被保留岛（以及顶栏/侧栏区域）的文本与 `aria-label`/`title`/`placeholder` 等属性，`syncBannerCopy()` 同步横幅首页/上下文文案与显示状态，`syncFloatingControls()` 同步悬浮按钮属性。`content:replace` 给新主容器加 `locale-enter`、恢复滚动、派发 `shirone:shell-refresh`（目录、统计、分类、公告关闭态、阅读控件、横幅与 Pagefind 重置消费）、同步已加载图片的 bloom 状态并播放文字魔法切换，`visit:end` 移除 `locale-switching`。`locale-switching`/`locale-enter`/图片过渡的样式只在启用多语言时由组件内联输出，关闭模式不携带这些规则。新增会渲染本地化文案/链接的持久壳时，需要给它稳定的 `id` 并加入 `SHELL_IDS`（或在组件内通过 `data-swup-ignore-script`/文档级委托保证替换后仍可工作）；顶栏新增静态本地化区需加 `data-*` 标记并在 `syncTopAppBar()`/`patchLocalizedText()` 处理；悬浮按钮在 `syncFloatingControls()` 中同步。侧栏替换时会移除新壳内的脚本标签，避免 SwupScriptsPlugin 重复执行，脚本初始化应依赖文档级监听或 `shirone:shell-refresh`。
- 客户端词典由 `Layout.astro` 写入 `<script type="application/json" data-i18n-dictionary data-locale="…">`（含 `i18nConfig` 覆盖后的当前语言有效文案与缺键回退），`src/integration/vite/active-locale.ts` 的客户端分支按节点读取当前页面词典；新增读取词典的客户端代码不得直接 import `src/i18n/languages/*`。服务端分支仍按启用语言打包。
- 文字魔法切换内联在 `src/components/system/LocalizationRuntime.astro`（`runLocaleTextMagic()`/`cancelLocaleTextMagic()`，避免关闭多语言时额外产出 JS chunk）：按 DOM 顺序收集视口内直接承载文本的可见元素，使用 WAAPI 以错峰延迟播放 blur + opacity（块级/可变换元素附加轻微上移）动画，结束后清理 `data-locale-magic` 标记；顶栏/侧栏保持较高起始不透明度，主内容与横幅更明显，`MAGIC_ROOTS` 包含顶栏、横幅、侧栏、主内容列、移动端页脚、抽屉与右键菜单；需要排除的文本区添加 `data-locale-magic='off'`，改默认根或新增壳时同步更新该组件与 `tests/site/localization.spec.ts`。
- 验证：`node --test tests/localization.test.mjs tests/localization-disabled-audit.test.mjs`、`npx playwright test tests/site/localization.spec.ts`；关闭多语言的完整产物审计由 `node scripts/check-localization-disabled.mjs` 完成（CI 的 `Build` job 也会执行）。

## 范围外

docs 版本化、评论线程合并、自动翻译与缺译内容混排不在当前范围内；外部远端数据（Memos API、Anime 快照中的条目文本、音频内嵌元数据）仍使用来源语言。
