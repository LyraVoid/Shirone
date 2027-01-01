---
name: shirone-localization-dev
description: Developing, extending, or debugging Shirone's multilingual static-site architecture - locale config validation, localized routes and endpoints, content locale resolution, i18n overrides, Swup cross-locale shell sync, localized 404, client dictionary splitting, SEO/feed/llms/Pagefind isolation, package mode, and disabled-mode zero-burden audits. Use when changing localization internals, adding a localized page or supported language, or fixing multilingual regressions.
---

# Shirone 多语言站点架构开发

站点级多语言的权威行为、用户可见效果与配置说明见 `docs/localization.md`。本技能面向修改主题源码：何时看哪些模块、必须保持的契约、扩展检查表与验证命令。

## 职责边界

- UI 词条注册、十个语言词典、占位符与 `i18n()` 消费规范属于 `shirone-i18n`；本技能负责站点级 locale 架构与跨语言行为。
- 可选功能开关、零额外负担与动态加载通用规则见 `shirone-feature`；包模式契约见 `docs/packaging-contract.md` 与 `docs/npm-package-mode.md`。
- 不得复制或绕过 `src/i18n/localization.ts` 的解析/校验逻辑；所有路由和 URL 通过 `resolveLocalization()`、`localizedPathFor()`、`url()`、`localizedUrl()` 派生。

## 模块地图

| 层 | 主要文件 | 职责 |
|---|---|---|
| 配置与校验 | `src/config/siteConfig.ts`、`src/types/config.ts`、`src/i18n/localization.ts`、`src/i18n/locale-aliases.ts` | `localization` 配置、locale 相关类型、前缀/冲突校验与路径匹配；`resolveLocalization()` 与 `localeDirs` 缓存（关闭时记住已配置语言目录）；默认语言 `zh_CN` 映射 `/` 与 `zh`/`zh_CN`/`zh-cn` 目录别名 |
| 请求 locale | `src/i18n/middleware.ts`、`src/i18n/locale-context.ts`、`src/i18n/locale-context.browser.ts`、`src/integration/vite/locale-context.ts`、`src/i18n/current.ts` | 服务端用 `AsyncLocalStorage` 绑定请求 locale，浏览器 stub 从 `<html lang>` 解析；`getActiveLocaleCode()`、`getActiveHtmlLang()`、`localizedPath()`、`getRoutePath()` |
| 内容语言 | `src/i18n/content-locale.ts`、`src/content.config.ts`、`src/utils/content-utils.ts`、`src/utils/post-routes.ts`、`src/utils/pagination-routes.ts`、`src/utils/series-routing.ts`、`src/utils/spec-utils.ts` | 内容目录/`lang`/默认 locale 判定与诊断，译文组、列表/标签/分类/系列目录、文章与分页路由、系列及 About 版本可用性 |
| 内容/数据覆盖 | `src/i18n/localized-content.ts`、`src/types/localizedContent.ts`、`src/data/`、`src/utils/album-scanner.ts`、`src/utils/feature-data.ts`、`src/utils/site-stats.ts`、`src/utils/calendar-data.ts` | `localizeItem()`/`localizeItems()`/`localizeField()`；数据页、分类配置、相册、统计与日历数据按 locale 解析 |
| 路由入口 | `src/utils/endpoint-localization.ts`、`src/utils/llms-endpoints.ts`、`src/utils/feed.ts`、`src/pages/[locale]/` | 根端点跳转/带前缀端点、RSS/Atom/llms 生成与绝对 URL |
| 页面与模板 | `src/pages/[...page].astro`、`src/pages/[...permalink].astro`、`src/pages/posts/[...slug].astro`、`src/pages/[locale]/`、`src/layouts/pages/` | 默认语言 catch-all 与所有带前缀语言的薄入口；共享模板由 `src/layouts/pages/` 承载 |
| 导航与链接 | `src/utils/nav-utils.ts`、`src/utils/language-links.ts`、`src/utils/localized-page.ts`、`src/utils/url-utils.ts` | `LOCALIZED_PAGE_KEYS`、`localizeNavBarLinks()`、语言链接/hreflang/canonical 生成 |
| 订阅与端点 | `src/pages/rss.xml.ts`、`src/pages/atom.xml.ts`、`src/pages/llms.txt.ts`、`src/pages/llms-full.txt.ts`、`src/pages/widget-data/`、`src/pages/[locale]/`、`src/utils/feed.ts`、`src/utils/llms-endpoints.ts`、`src/utils/endpoint-localization.ts` | 按 locale 输出 RSS/Atom、llms、日历数据；根端点跳转与带前缀端点 |
| UI 与切换 | `src/components/organisms/LanguageSwitcher.astro`、`src/components/organisms/TopAppBar.astro`、`src/components/system/LocalizationRuntime.astro`、`src/layouts/Layout.astro`、`src/layouts/MainGridLayout.astro` | 切换器、跨语种无刷新壳同步、滚动保持与文字魔法切换、客户端词典内嵌、404 跳转入口 |
| 404 | `src/pages/404.astro`、`src/pages/[locale]/404.astro`、`src/layouts/pages/NotFoundPage.astro` | 根 404 语言前缀识别与替换跳转、本地化 404、`noindex` |
| 词典裁剪 | `src/i18n/active-locale.ts`、`src/integration/vite/active-locale.ts`、`src/i18n/locales.ts`、`src/i18n/translation.ts` | SSR 按启用语言打包；客户端读取页面内嵌的当前语言词典 |
| 测试与审计 | `tests/localization.test.mjs`、`tests/localization-disabled-audit.test.mjs`、`tests/site/localization.spec.ts`、`scripts/check-localization-disabled.mjs`、`tests/fixtures/content/localization-disabled/config/site.yaml` | 配置/内容/词典单元测试、跨语种浏览器测试、关闭多语言产物审计 |

## 不可破坏的契约

1. **四套标识不能混用**：词典代码 `zh_CN`、URL 前缀 `/zh/`、`htmlLang` `zh-CN`、内容目录 `zh`。配置校验会拒绝未知 locale、重复/嵌套/保留前缀、默认 locale 缺失与 `prefixDefaultLocale` 不一致，并在错误中同时列出冲突双方。
2. **locale 上下文只来自请求或 DOM**：SSR 由 `src/i18n/middleware.ts` 在 `runWithLocaleContext()` 内执行；客户端由 `locale-context.browser.ts` 读 `<html lang>`。不要在模块顶层保存可变“当前语言”。
3. **关闭即零负担**：`localization.enable` 关闭时不得生成 locale 路由、切换器 DOM/CSS/JS、404 跳转脚本、`LocalizationRuntime`、`site-drawer-shell`/`context-menu-shell`/`mobile-footer` 包装与 `data-home-href`；客户端词典只含 `siteConfig.lang` 一种；数据/内容 `i18n` 覆盖忽略；语言目录内容（文章、Moments、Series）不参与构建。新增本地化专用 DOM/脚本/资源时必须保持条件短路。
4. **内容语言判定**：`resolveEntryLocaleInfo()` 目录优先于 frontmatter `lang`，都没有归默认 locale；目录与 `lang` 冲突或 `lang` 不受支持时抛出含文件路径的错误。关闭多语言时只过滤 `localization.localeDirs` 中非默认语言目录；默认语言目录（如默认 `zh_CN` 的 `zh/` 或默认 `en` 的 `en/`）保留并剥离目录前缀归一化为根内容路径（`relativeId`/`relativeSourcePath`/`fromLocaleDir`），系列目录键同样按归一化 `relativeId` 生成。未配置 `localization.locales` 时不得猜测语言目录（旧站普通嵌套目录必须原样保留）。草稿不参与生产构建；隐藏文章不进公开列表、RSS/Atom、llms、Pagefind、sitemap 与译文等价组；加密文章沿用隐私规则。
5. **覆盖只走本地化函数**：任何可本地化条目使用 `LocalizableItem`/`LocalizedOverrides`，通过 `localizeItem()`、`localizeItems()` 或 `localizeField()` 解析；没有显式 locale 且没有请求/DOM 上下文时返回基础字段（Node 测试要么传 locale，要么在请求上下文内测试）。新增可翻译字段时同步在类型上加 `i18n?: LocalizedOverrides`，并更新对应 resolver。
6. **URL 与 SEO 单一出口**：站内地址用 `url()`/`localizedUrl()`/`localizedPathFor()`，`base` 只拼一次；页面元信息用 `buildLocalizedPageMeta()` 与 `buildPostLanguageLinks()`。canonical 自指；hreflang 仅输出真实等价版本且互指包含自身；只有存在默认语言版本时输出 `x-default`；缺译回退链接不进入 hreflang。
7. **软切换生命周期与防闪现**：`LocalizationRuntime` 在 `visit:start` 记录当前 `<html lang>`/旧词典并清理旧过渡，可用触发链接的 `hreflang` 提前识别跨语种；`page:load` 再从目标 HTML 的 `<html lang>` 兜底识别，设置 `visit.scroll.reset = false`、记录滚动位置并添加 `html.locale-switching`（使 Swup `transition-swup-fade` 为 1ms 且保持 opacity/无位移，图片 bloom 过渡关闭）。`before("content:replace")` 分三路同步：① `syncTopAppBar()` 原地同步 `[data-topbar-brand]`、`[data-topbar-nav]`、切换器与静态按钮属性，**不替换顶栏**，保留 Search/DisplaySettings/LightDarkSwitch 等 `client:only` 岛与 body portal；② `SHELL_IDS`（侧栏、分类栏、移动端页脚、抽屉、右键菜单）替换克隆并加 `locale-enter`（屏蔽 `.onload-animation` 重播、移除 `<script>`），其中仅 `#sidebar`/`#sidebar-secondary` 通过 `preserveHydratedIslands()` 按 `component-url/export/opts` 复用已水合 Svelte 岛并用目标 props 更新（避免侧栏音乐/日历重新水合闪白或丢状态），导航抽屉与右键菜单使用目标 SSR 新岛重新水合以切换菜单语言；③ `patchLocalizedText()` 按旧/新词典差值修正保留岛和顶栏/侧栏区域的文本与 `aria-label`/`title`/`placeholder`，并调用 `syncBannerCopy()`/`syncFloatingControls()`。`on("content:replace")` 给新 `#swup-container` 加 `locale-enter`、恢复滚动（hash 交给锚点）、派发 `shirone:shell-refresh`、`syncLoadedImages()` 立即标记已加载封面并调用 `runLocaleTextMagic()`；`visit:end` 移除 `locale-switching`。旧 Svelte 岛依赖 `astro:after-swap` 卸载，因此壳替换必须在 `before` 阶段完成。魔法文字分层（顶栏轻、侧栏中、主内容明显）并尊重 `prefersReducedMotion()`（系统偏好或 `html.motion-reduced`），可通过 `[data-locale-magic='off']` 排除区域；相关样式只由 `LocalizationRuntime` 在启用多语言时内联输出。
8. **客户端词典按页隔离**：`Layout.astro` 将当前 locale 的 `translation` 与缺失键回退写入 `<script type="application/json" data-i18n-dictionary data-locale="…">`；`active-locale.ts` 的客户端分支只读该节点，SSR 分支才导入启用语言的词典。客户端代码不得直接 import `src/i18n/languages/`。修改属性名或载荷结构时同步改 `src/integration/vite/active-locale.ts`、`src/layouts/Layout.astro` 与测试。
9. **搜索语言隔离**：跨语种切换时 `TopAppBar.astro` 的 Pagefind 守卫销毁旧实例、清空 loading/guard Promise，并在下一次搜索时重新读取 `pagefind-entry.json`；目标语言无索引时返回空结果，不能回退到页面数最多的语言。
10. **双模式一致**：新增 Vite 插件/别名/配置接线进入 `src/integration/`；`src/components/`、`src/layouts/`、`src/config/`、`src/data/` 可被用户 overlay；主题自有文件不能用 `process.cwd()` 读取。改动 `src/integration/` 时按 `docs/packaging-contract.md` 同步检查，并运行包模式验证。

## 扩展检查表

### 新增一个本地化页面/功能页

1. 共享 UI 写入 `src/layouts/pages/<Name>Page.astro`，根页面与 `src/pages/[locale]/<name>.astro` 只做参数解析；`[locale]` 路由用 `getPrefixedLocales(localization)` 并过滤实际存在的版本（参考 About、Series、相册详情、Moments）。
2. 页面模板使用当前 locale 的 `i18n(key, locale)`、`localizedUrl()` 与 `buildLocalizedPageMeta()`；在 `MainGridLayout` 传入 `canonical`、`languageLinks`、`alternates`、`xDefault`，切换器与 hreflang 才会生效。
3. 在 `src/utils/nav-utils.ts` 的 `LOCALIZED_PAGE_KEYS` 登记 `pageKey`，导航/抽屉/侧栏的 `$t:` 与 `navHrefForPath()` 才能自动带 locale 前缀；如有可用语言子集（如 About 版本），在 `navHrefForPath()`/`MainGridLayout` 的 `aboutLocales` 机制中处理。
4. 数据/内容条目必须经过本地化 resolver；新增内容集合或数据字段时补 `i18n` 类型与 `localizeItem()` 调用；列表/标签/分类/系列/统计/日历数据按 locale 缓存与过滤，新增查询函数时接受 `locale` 参数并走同一套解析。
5. 记录页面标识 `page`（写入 `#swup-container[data-current-page]`）并确认 `SideBar` 过滤、`CategoryBar`、FAB、404 兼容。
6. 为新增页面添加根/本地化路由测试、切换器链接与缺译回退测试，并补入 `tests/site/localization.spec.ts`（或对应页面 spec）。
7. 若页面有输出端点（RSS/Atom/llms/JSON），使用 `endpoint-localization.ts` 的 `rootEndpointLocale()`/`prefixedEndpointLocale()` 与绝对 URL 助手，根端点必要时 `redirectResponse()` 到默认语言前缀端点。

### 新增受支持语言（词典）

- `src/i18n/locale-aliases.ts` 与实际语言模块属于 core：当前十种内置词典为 `en`、`es`、`id`、`ja`、`ko`、`th`、`tr`、`vi`、`zh_CN`、`zh_TW`；`I18nKey` 新键须十种全量同步（细节见 `shirone-i18n`）。
- 在 `siteConfig.lang`/`localization.locales` 选择受支持代码；前缀可自定义，但单段、URL 安全、唯一且不能占用 `archive`、`posts`、`_astro` 等保留段。
- 修改 `resolveLocalization()` 行为时同步补 `tests/localization.test.mjs` 的冲突、路径与内容目录用例。

### 新增持久壳或可本地化文案

- 新持久壳根节点给稳定 `id` 并加入 `LocalizationRuntime.astro` 的 `SHELL_IDS`（同时放 `MainGridLayout` 输出；仅在 `localization.enabled` 时加包装避免关闭模式 DOM 污染）。
- 壳内脚本要么使用文档级事件委托，要么监听 `shirone:shell-refresh` 重新绑定；不要依赖模块初次执行时绑定的元素引用。Svelte/Astro 岛会在替换后重新水合，旧岛由 `astro:after-swap` 卸载。
- 悬浮按钮等不可整体替换的交互区域放在 `syncFloatingControls()` 中同步；新增按钮/标签时更新对应选择器列表与 `data-home-href` 等属性。顶栏新增静态本地化元素不要触发整栏替换，应加 `data-*` 标记并在 `syncTopAppBar()` 中原地同步；只有侧栏类已水合客户端岛在跨语种时通过 `preserveHydratedIslands()` 复用且用 props 或 `patchLocalizedText()` 更新文案；依赖初始化时计算本地化标签的岛（如导航抽屉、右键菜单）不要复用旧岛，应让壳替换使用目标 SSR 新岛。新增配置驱动的可见文案时统一使用 `localizeItem`/`localizeField` 并覆盖页面、壳、元数据、feed 与 llms 等消费端。需要参与文字魔法切换的新文本根节点加入 `LocalizationRuntime.astro` 的 `MAGIC_ROOTS`；代码/公式/隐藏内容已由跳过选择器排除，想单独排除的文本区加 `data-locale-magic="off"`。
- 新客户端字符串从 `I18nKey` 取词，确保内嵌词典和 SSR 都可用；需要新词典 key 时走 `shirone-i18n`。

### 新增订阅/搜索/元信息能力

- 所有生成 URL 带 locale 前缀并保持各语言隔离；switcher 的 `data-language-switcher-data` payload 在 `MainGridLayout` 生成，归档 query/hash 保留逻辑在 `TopAppBar.astro`。
- 新增可索引输出时确认 sitemap/noindex 规则（`src/config/sitemapFilter.ts` 与 `src/integration/sitemap.ts`）、hreflang 与 `x-default` 条件。
- 新增搜索索引内容时确认 Pagefind 按 `<html lang>` 分词且无目标语言索引时不会跨语言回退。

## 已知易错点

- **替换时机**：在 `on("content:replace")` 才替换壳会让旧岛错过 `astro:after-swap` 卸载；不要把壳替换移到 `on` 处理器。`visit.to.document` 只在 visit 期间可用。
- **脚本重复执行**：克隆目标壳时必须移除 `<script>`；否则 SwupScriptsPlugin 会再次执行内联脚本并重复绑定监听。
- **词典脚本**：`<script data-i18n-dictionary>` 必须带 `data-swup-ignore-script`，跨语种由 SwupHeadPlugin 随 head 替换；客户端 stub 比较节点引用缓存解析结果。
- **base 与 404**：404 跳转脚本先在客户端剥离 `base` 再取首段判断 locale；目标的 `url()` 结果已含 base；禁止把 `base` 拼两次。本地化 404 必须保持 `noindex`，否则 sitemap/索引会出现 404。
- **Overrides 与测试并发**：`localizeItem()` 在无请求上下文时忽略覆盖是为了避免 Node 并行测试读取临时配置污染；测试覆盖解析逻辑时显式传 locale。
- **language switcher**：跨语种链接不能加 `data-no-swup`；缺译时 `data-language-fallback` 链接目标语言首页，无 JS 时仍是普通 `<details>` 链接。
- **远程数据范围**：Memos API 远端动态、Anime 快照条目文本、音频内嵌元数据不自动翻译；需要翻译的内容应放在本地数据/内容并加 `i18n` 或请求源数据本地化。

## 验证命令

```bash
npx astro check
pnpm type-check
pnpm exec biome ci ./src
pnpm check:manifest
pnpm check:package-manifest
node --test "tests/**/*.test.mjs"
npx playwright test tests/site/localization.spec.ts tests/site/a11y.spec.ts
pnpm check:localization-disabled
pnpm build
git diff --check
```

- `pnpm build` 会在构建后运行 Pagefind；需要确认三语索引时额外检查 `dist/pagefind/pagefind-entry.json` 的语言列表（启用模式为各启用语言，关闭模式仅 `en`）。
- 改动 `src/integration/` 或包模式接线时，本地起包模式夹具构建并确认路由完整（含新语言页面、`/zh/404/`、`/ja/404/` 与根 404 跳转脚本）；完整跨仓 tarball 验证由 CI 的 `shirone-pipeline-tests` 执行。
- 改动关闭逻辑或新增本地化 DOM 标记时，同步更新 `scripts/check-localization-disabled.mjs` 与 `tests/localization-disabled-audit.test.mjs`，确保审计覆盖新标记。

## 必读文档

- `docs/localization.md` — 唯一权威行为说明
- `docs/packaging-contract.md`、`docs/npm-package-mode.md` — 双模式契约
- `docs/on-demand-loading.md`、`rules/project-rules.md` — 零额外负担
- `src/i18n/AGENTS.md`、`src/config/README.md` — i18n 与配置导入边界
- `tests/site/localization.spec.ts` — 端到端行为基线
