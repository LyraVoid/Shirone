# Changelog / 更新日志

Shirone release history, in Chinese and English. Version numbers follow `package.json`.
Shirone 各版本的主要改动，中英双语。版本号以 `package.json` 为准。

## 2.3.0 — 2027-01-02

### 中文
- 新增：可选的全站静态多语言支持，可为不同语言分配 URL 前缀，并提供各语言独立的搜索索引、订阅源和 404 页面。
- 新增：示例文章补齐简体中文和日语译文，文章、动态、系列和站点配置支持独立管理本地化内容。
- 改进：站内切换语言无需整页刷新，保留滚动位置并同步顶栏、移动导航抽屉、侧栏和横幅文案。
- 改进：关闭多语言后仍可读取默认语言目录，不必搬动已有内容；构建检查确认不会输出多语言切换运行时代码。
- 修复：页面刷新时入场动画只播放一次，Swup 站内切页后新内容正常显示。
- 修复：中文标点旁的 Markdown 强调和删除线解析；允许搜索引擎抓取 `/_astro/` 资源，并精简站点地图。

### English
- Added: optional site-wide static localization with per-language URL prefixes, search indexes, feeds, and 404 pages.
- Added: Simplified Chinese and Japanese translations of the sample posts, plus localization support for posts, moments, series, and site configuration.
- Improved: switching languages without a full reload preserves scroll position and updates the top bar, mobile drawer, sidebar, and banner copy.
- Improved: disabling localization still reads content from default-language directories, and build checks verify that the language-switching runtime is excluded.
- Fixed: entry animations play once per reload, and new content remains visible after Swup navigation.
- Fixed: Markdown emphasis and strikethrough parsing next to CJK punctuation; made `/_astro/` assets crawlable and trimmed the sitemap.

## 2.2.2 — 2026-12-28

### 中文
- 新增：动态页可选 Memos 公开数据源，`provider` 支持 `local`（默认，零额外请求）/ `memos` / `mixed` 三种模式，自动适配 Memos 26.x 与 0.30/0.31 接口及附件路径，支持失败回退本地与重试，内容仓可用 `config/moments.yaml` 覆盖（#240）
- 新增：显示设置重置为默认值前增加确认对话框，多语言文案同步更新
- 改进：统一 `Menu` 下拉键盘导航与 Escape 焦点归还，顶栏分组与主题切换菜单对齐菜单/披露语义
- 改进：提取共享弹层焦点陷阱与引用计数滚动锁定，修复叠放弹层相互释放锁的问题；页面滚动改用 overlay 滚动条，减少布局占位偏移
- 改进：各集合页与索引页的空态和无结果状态统一使用共享 `EmptyState` 组件，保持一致的间距、字号与图标尺寸
- 修复：相邻文章导航的可见性过滤与系列内相邻文章计算
- 修复：Meting 歌词解析兼容常见平台返回格式，补充歌词解析测试
- 修复：部分集合卡片入场动画参数形式，以及 reduced-motion 模式下移动搜索框首帧无法聚焦的问题
- 测试与文档：新增 Memos 单元测试与启用态模拟 fixture 浏览器测试并接入 CI，修正流水线 pin 断言与纹理重置测试；同步远端数据、配置覆盖、Node 测试说明与相关 AI skills

### English
- Added: optional Memos public source for the Moments page with `provider` modes `local` (default, zero extra cost), `memos`, and `mixed`, automatic support for Memos 26.x and 0.30/0.31 API and attachment routes, local fallback and retry handling, and `config/moments.yaml` overlay support (#240)
- Added: confirmation dialog before resetting display settings to defaults, with updated localized copy
- Improved: unified `Menu` keyboard navigation and Escape focus restoration, aligning top-bar navigation groups and the theme switch menu with menu/disclosure semantics
- Improved: shared modal focus trapping with reference-counted scroll locking so stacked overlays no longer release each other's locks; switched page scrolling to overlay scrollbars to reduce layout offset
- Improved: unified empty and no-results states across collection organisms and static index pages on the shared `EmptyState` component for consistent spacing, typography, and icon sizing
- Fixed: visibility filtering and in-series neighbor calculation in adjacent post navigation
- Fixed: Meting lyric parsing to handle common platform lyric formats, with new lyric parser tests
- Fixed: reveal action parameters on remaining collection cards, and first-frame input focus in the mobile search dialog under reduced motion
- Tests and docs: added Memos unit tests and fixture-mocked enabled-mode Playwright specs wired into CI, updated the pipeline pin assertion and texture reset test, and refreshed remote-data, config-overlay, and Node-test docs plus related AI skills

## 2.2.1 — 2026-12-27

### 中文
- 改进：npm 包更名为 `@matsuzakayuki/shirone`，同步更新文档、导入示例、页脚链接与发布校验流程
- 改进：统一内容页细节、共享内容原子与列表工具栏的 M3E 规范，扩大粗指针触控目标至 48px
- 修复：归档页 SSR 状态与分页语义、完整音乐播放器弹层样式加载，以及桌面搜索面板右侧对齐
- 新增：文章封面指针跟随光晕反馈
- 性能：站点图标改用 192px WebP，字体仅裁剪当前语言字典的子集
- 测试与文档：验证禁用可选功能后的构建产物并清理 provider 分块，补充远程音频使用本站歌词的说明与测试，校正原子清单落地状态

### English
- Improved: renamed the npm package to `@matsuzakayuki/shirone`, updating docs, import examples, footer links, and the release validation pipeline
- Improved: aligned content page details, shared content atoms, and list toolbars with M3E conventions, expanding coarse-pointer touch targets to 48px
- Fixed: archive SSR state and pagination semantics, full music player dialog style loading, and desktop search panel right alignment
- Added: pointer-following glow feedback on article covers
- Performance: switched the site icon to a 192px WebP and subset fonts to only the active locale dictionary
- Tests and docs: verified disabled-feature build artifacts and pruned provider chunks, documented and tested local lyrics for remote audio, and corrected atom manifest landed flags

## 2.2.0 — 2026-12-27

### 中文
- 新增：显示设置面板重建为颜色、背景、布局三个标签页，支持连体分段控件、可键盘步进与双击重置的滑块、纹理强度与 0.5×–8× 图案尺寸调节，桌面端为弹出面板、移动端为底部抽屉
- 新增：顶栏改为实色扁平应用栏与色调胶囊导航，菜单对齐标准 M3E 几何；桌面搜索悬停展开，移动抽屉支持折叠分组与资料插画
- 新增：桌面与移动搜索共享加载、空、可重试错误和结果状态，支持 Escape 焦点返回、外部点击关闭与 Swup 清理
- 新增：可选完整音乐播放器，支持同步歌词、队列控制、按需高清封面、本地音频元数据与内嵌封面提取、六种封面动效及侧栏歌词同步
- 新增：沉浸式阅读与连续文章导航，文章目录与阅读控制优化，复制直链与系统分享
- 改进：相册、动态、导航、番剧、归档、时间线、友链、技能、项目、设备与游戏页面布局，日历年度文章热力图，响应式封面融合，连体分页分段，图片加载优化与可重试兜底
- 修复：Markdown 容器内的列表标记恢复显示，清理弃用的 DOM 事件与编辑命令用法
- 测试：扩充浏览器、无障碍、离线兜底与单元测试覆盖

### English
- Added: rebuilt display settings with Colors, Background, and Layout tabs, connected segmented controls, keyboard-stepped sliders with double-click reset, texture intensity and 0.5×–8× pattern size controls, as a desktop popover and mobile bottom sheet
- Added: solid flat top app bar with tonal pill navigation and standard M3E menu geometry, hover-expanding desktop search, and a mobile drawer with collapsible groups and profile artwork
- Added: shared loading, empty, retryable error, and result states for desktop and mobile search, with Escape focus return, outside-click dismissal, and Swup cleanup
- Added: optional full music player with synchronized lyrics, queue controls, on-demand high-resolution artwork, local audio metadata and embedded cover extraction, six cover effects, and sidebar lyric synchronization
- Added: immersive reading with continuous article navigation, refined article TOC and reading controls, direct link copying, and native article sharing
- Improved: album, moment, compass, anime, archive, timeline, friend, skill, project, device, and game layouts; yearly post heatmap in the calendar; responsive cover blending; connected pagination segments; image loading with retryable fallbacks
- Fixed: list markers inside Markdown containers, and removed deprecated DOM event and editing command usage
- Tests: expanded browser, accessibility, offline-fallback, and unit test coverage

## 2.0.6 — 2026-12-22

### 中文
- 修复：Markdown 标签页长标题悬停时显示完整标题（`title` 提示），同步值不进入提示（#237、#238）
- 修复：恢复引用块排版，移除自动添加的引号
- 修复：Mermaid 浏览器模块使用 `.js` 扩展名输出
- 修复：深色卡片上的剧透文字保持可见
- 修复：顶部应用栏居中标签保持单行
- 修复：Bilibili 播放器按下播放时带声音启动
- 修复：Moments 关闭时隐藏站点统计中的 Moments 行
- 修复：相邻的链接式定宽图片不再产生多余空行
- 修复：项目与设备卡片在 hydration 前完成布局
- 修复：搜索结果标题去掉末尾句号

### English
- Fixed: long Markdown tab titles show their full text on hover via a native `title` tooltip, without leaking sync values (#237, #238)
- Fixed: restored blockquote typography and removed automatic quotes
- Fixed: Mermaid browser modules are emitted with a `.js` extension
- Fixed: spoiler text stays visible on dark cards
- Fixed: centered top app bar labels stay on one line
- Fixed: Bilibili player starts with sound when the reader presses play
- Fixed: the Moments row is hidden in site stats when Moments is disabled
- Fixed: adjacent linked sized images no longer produce stray blank lines
- Fixed: project and device cards lay out before hydration
- Fixed: search result titles drop the trailing period

## 2.0.5 — 2026-11-29

### 中文
- 新增：文章置顶、系列文章卡片与未列出（unlisted）文章
- 新增：朋友页与番剧页分页
- 新增：番剧 Bangumi 封面模式
- 新增：加密 Moments
- 新增：Markdown 表格放大预览
- 新增：插件脚本与包模式图标修复
- 修复与加固：CLI 脚手架校验、内容挂载根目录文件保护、YAML schema 合并、字体子集与字节预算、标签归一化、permalink 规范化与冲突检测、SEO/Sitemap/llms.txt 过滤、i18n 回退、Umami 统计重试、运行时监听器清理与对话框生命周期
- 修复与加固：Markdown 指令解析、代码树、图片网格、选项组标签与 include 恢复的稳定性
- 改进无障碍（移动抽屉焦点管理、代码树控件本地化）、样式细节与依赖安全
- 拆分 CI 校验入口，保留 `astro check` 与 `svelte-check` 门禁

### English
- Added: pinned posts, series post cards, and unlisted posts
- Added: pagination for Friends and Anime pages
- Added: Bangumi cover mode for Anime
- Added: encrypted Moments
- Added: expanded Markdown table previews
- Added: plugin scripts and package-mode icon fixes
- Fixed and hardened: CLI scaffolding validation, content mount-root file protection, YAML schema merging, font subsetting and byte budgets, tag normalization, permalink normalization and conflict detection, SEO/Sitemap/llms.txt filtering, i18n fallback, Umami statistics retries, runtime listener cleanup, and dialog lifecycles
- Fixed and hardened: Markdown directive parsing, code trees, image grids, option-group labels, and include resumption
- Improved accessibility (mobile drawer focus management, localized code-tree controls), style details, and dependency safety
- Split CI validation entry points while keeping the `astro check` and `svelte-check` gates

## 2.0.0 — 2026-11-02

### 中文
- 变更：要求 Node.js 26.13.0
- 变更：默认配色方案改为静态 CSS 输出
- 变更：构建与浏览器回归 CI 并行化并按路径过滤
- 新增：图片独占一行时渲染图注
- 新增：许可证卡片支持 frontmatter 覆盖
- 修复：图标热更新路径与 Swup TOC 容器问题

### English
- Changed: requires Node.js 26.13.0
- Changed: the default color scheme ships as static CSS
- Changed: build and browser-regression CI run in parallel with path filtering
- Added: captions for images that sit on their own line
- Added: frontmatter overrides for the license card
- Fixed: icon hot-update path and the Swup TOC container

## 1.0.6 — 2026-10-21

### 中文
- 新增：Waline 评论提供方
- 新增：可选等宽 CJK 字体角色
- 修复：代码块折叠箭头指向正确动作
- 修复：日期选择器按 `getWeekInfo()` 读取周起始日
- 修复：行内代码保留作者强调样式
- 修复：字体角色单一来源化并收紧代码排版
- 修复：图标迁移与 peer 范围校验、svelte-check 基线清零
- 修复：主题切换时分离 Banner `<picture>` 源
- 修复：Twikoo 回复表单不再遮挡浏览器/系统信息行

### English
- Added: Waline comment provider
- Added: optional monospace CJK font role
- Fixed: code-block collapse arrow points at the action it performs
- Fixed: the date picker reads the locale week start from `getWeekInfo()`
- Fixed: inline code preserves author emphasis
- Fixed: font roles use a single source and code typography was tightened
- Fixed: icon migration, peer range checks, and cleared the svelte-check baseline
- Fixed: banner `<picture>` sources detach on theme switch
- Fixed: Twikoo's browser and system row no longer collides with reply forms

## 1.0.3 — 2026-09-18

### 中文
- 新增：内容与配置分离（独立内容目录、远程内容仓库、外部 YAML 配置叠加、内容同步/导出/清理 CLI）
- 新增：视频嵌入（Bilibili、YouTube、AcFun、ArtPlayer）与音频阅读器
- 新增：文章永久链接（双路由与可配置格式）
- 新增：本地化 404 页面、Giscus 评论提供方
- 新增：分页、自定义页面标题与全站页面开关统一
- 新增：按语言分组的自定义 i18n 文案覆盖
- 新增：明暗自适应 Banner 图片、配置域 JSON Schema 生成
- 新增：游戏展示页、M3 规范全面对齐与无障碍回归测试
- 修复：子路径部署与非根 base URL、Swup 历史状态
- 修复：番剧快照保留有效数据、缓存与 WebP 压缩
- 修复：音乐播放器加载状态与随机播放
- 修复：时间线排序、显示设置面板高度、移动端密码门溢出
- 修复：代码树全屏、字段参数卡片、Mermaid 对比度与语法、上下文菜单

### English
- Added: content and configuration separation (separate content directory, remote content repository, external YAML config overlays, and content sync/export/clean CLIs)
- Added: video embeds (Bilibili, YouTube, AcFun, ArtPlayer) and an audio reader
- Added: article permalinks (dual routing and configurable formats)
- Added: localized 404 page and Giscus comment provider
- Added: unified pagination, custom page titles, and site-wide page switches
- Added: custom i18n text overrides grouped by language
- Added: theme-aware banner images and JSON Schema generation for config domains
- Added: games showcase page, full M3 standard alignment, and accessibility regression tests
- Fixed: subpath deployments and non-root base URLs, plus Swup history state
- Fixed: Anime snapshots keep valid data, caching, and WebP compression
- Fixed: music player loading state and shuffle mode
- Fixed: timeline ordering, display-settings panel height, and mobile password-gate overflow
- Fixed: code-tree fullscreen, field parameter cards, Mermaid contrast and syntax, and the context menu

## 1.0.0 — 2026-09-01

### 中文
- 新增：视频嵌入与音频阅读器
- 新增：内容分离与远程内容仓库、YAML 配置叠加、内容 CLI 与双仓 CI
- 新增：文章永久链接
- 新增：代码树 IDE 式全屏展开
- 新增：字段参数卡片 Markdown 语法
- 新增：上下文菜单统一链接操作
- 新增：页脚显示主题版本
- 修复：发布日期按站点时区排序
- 修复：Umami 按需加载与统计对齐
- 修复：Swup 导航后文章链接复制
- 修复：图片预留尺寸、相册瀑布流与 Moments 查看器布局
- 修复：包模式规范 URL、`astro:server` 覆盖注册与 Mermaid 图表对比度

### English
- Added: video embeds and an audio reader
- Added: content separation with remote content repositories, YAML config overlays, content CLIs, and dual-repository CI
- Added: article permalinks
- Added: IDE-style fullscreen expansion for code trees
- Added: field parameter card Markdown syntax
- Added: unified link actions in the context menu
- Added: theme version display in the footer
- Fixed: publication ordering is timezone aware
- Fixed: Umami loads on demand and statistics stay aligned
- Fixed: post link copy works after Swup navigation
- Fixed: image dimension reservations, album masonry, and Moments viewer layout
- Fixed: package-mode canonical URLs, `astro:server` override registration, and Mermaid diagram contrast

## 0.0.10 — 2026-08-29

### 中文
- 合并 npm 包模式（`shirone`）支持：`init` CLI、包模式配置集成与打包契约
- 修复包模式下 starter 配置替换、遮蔽文件处理、Tailwind 扫描 `node_modules` 源码、内联文章样式与内容根目录解析
- 补充包模式文档与发布流程

### English
- Merged npm package mode (`shirone`) support: `init` CLI, package-mode config integration, and the packaging contract
- Fixed package-mode starter config replacement, shadowing files, Tailwind scanning `node_modules` source, inlined article styles, and content-root resolution
- Documented package mode and the release workflow

## 0.0.2 – 0.0.9 — 2026-08-28

### 中文
- npm 包模式迭代：可靠批准 pnpm 构建脚本、移除不可达的预打包提示、修正 CLI/样式/包模式问题

### English
- npm package-mode iterations: approve pnpm build scripts reliably, drop unreachable prebundle hints, and fix CLI/style/package-mode issues

## 0.0.1 — 2023-09-26 (through 2026-08-28)

### 中文
项目创立与长期演进，逐步形成完整的 M3E 博客主题：

- 基础布局、响应式设计、明暗主题、i18n、TS 配置、KaTeX 数学、分类与标签、文章目录、阅读时间、RSS/Sitemap/SEO、Pagefind 搜索
- Svelte 5 与 Swup 页面过渡、Expressive Code 代码块、PhotoSwipe/Fancybox 图片查看、代码复制与折叠、剧透文本、提示框与 GitHub 仓库卡片
- M3E 组件体系与设计 Token、原子设计分层、Tailwind 4 与 Stylus
- 数据驱动侧边栏与组件注册表、FAB、Banner（壁纸/轮播/打字机/动效）、动态归档、分类/标签索引页
- 页面：友链、动态（Moments）、番剧、导航（Compass）、相册（含加密）、技能、项目、设备、时间线、关于
- Markdown 扩展：MDX、Mermaid、图片网格与定宽、警告块、选项卡、步骤、代码树、字段卡片等
- 可选功能按需加载：Twikoo 评论、音乐播放器（4 种提供方）、Umami 统计、自定义字体子集化、环境纹理、Atom 订阅与自定义页脚
- 性能优化：SSR 优先、本地图标、响应式图片、字体与首屏加载优化

### English
Project creation and long-term evolution into a complete M3E blog theme:

- Core layout, responsive design, light/dark themes, i18n, TS configuration, KaTeX math, categories and tags, table of contents, reading time, RSS/Sitemap/SEO, and Pagefind search
- Svelte 5 and Swup page transitions, Expressive Code blocks, PhotoSwipe/Fancybox image viewing, code copy and collapse, spoilered text, admonitions, and GitHub repository cards
- M3E component system and design tokens, atomic design layering, Tailwind 4, and Stylus
- Data-driven sidebar with a widget registry, FAB, Banner (wallpaper/carousel/typewriter/motion), dynamic archive, and category/tag index pages
- Pages: Friends, Moments, Anime, Compass, Albums (including protected albums), Skills, Projects, Devices, Timeline, and About
- Markdown extensions: MDX, Mermaid, image grids and sized images, admonitions, tabs, steps, code trees, field cards, and more
- On-demand optional features: Twikoo comments, music player (4 providers), Umami analytics, custom font subsetting, ambient textures, Atom feed, and custom footer
- Performance work: SSR-first rendering, local icons, responsive images, and font/first-paint optimizations
