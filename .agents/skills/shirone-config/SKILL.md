---
name: shirone-config
description: Configuring a Shirone blog site - site identity, theme colors, navigation, sidebar, pages, comments, Umami analytics, music, anime sources, moments Memos sources, fonts, llms.txt, npm package initialization, and build/deploy. Use when enabling or tuning features, changing site behavior, preparing deployment, or configuring a project that consumes shirone.
---

# Shirone 站点配置

配置的唯一入口是 `src/config/`(类型在 `src/types/`),**注释就是文档**——每个字段的语义、默认值和可选值都写在配置文件注释里。完整契约见 `src/config/README.md`。

## 分层原则:配置管行为,数据管内容

- `src/config/*Config.ts`:页面开关 `enable`、分类顺序 `categories`、单项禁用 `disabledKeys`、排序 `order`、数据源与凭据;
- `src/data/*.ts`:具体内容实体(`projects.ts`、`skills.ts`、`timeline.ts`、`devices.ts`、`games.ts`、`friends.ts`、`compass.ts`、`anime.ts`、`music.ts`);
- 消费方统一从 `@/config` barrel 导入(个别循环依赖模块例外,见配置目录 README)。

## 常用配置速查

| 文件 | 职能 |
|---|---|
| `siteConfig.ts` | 站点 URL/base、标题、语言、可选多语言 `localization`（见 `docs/localization.md`）、HCT 主题色种子(色相×风格)、背景纹理、横幅、TOC 深度、favicon |
| `profileConfig.ts` | 头像、名称、简介、社交链接、手机导航抽屉底部插画 |
| `navBarConfig.ts` | 导航链接(`LinkPresets` 预设) |
| `sidebarConfig.ts` | 侧栏编排:`arrangement` 单/双栏、`side`、widget 清单与页面过滤 |
| `postListConfig.ts` | 分页大小、list/grid 布局 |
| `articleConfig.ts` | 相关文章、分享与海报 |
| `commentConfig.ts` | 评论系统（默认关闭，可选 Twikoo / Giscus / Waline） |
| `umamiConfig.ts` | Umami 数据统计：公开分享统计读取，以及可选的官方访问采集脚本 |
| `musicConfig.ts` | 侧栏音乐(当前默认启用，可手动关闭；local/custom/meting/mixed 四种模式)。`fullPlayer: false` 仅关闭完整播放器（省略时开启），保留侧栏。`showLyrics: true` 启用侧栏歌词，来源优先级见 `src/config/README.md`。`parseMetadata: true` 可从 `public/` 下的本地音频补全标签，手填字段优先，默认关闭。 |
| `animeConfig.ts` | 追番页数据源:本地 / Bangumi 快照 / Bilibili 快照 |
| `momentsConfig.ts` | 动态页开关与数据源:`provider` 为 `local`（默认）/ `memos` / `mixed`，及 `memos` 公开 API 参数 |
| `fontConfig.ts` | 字体(构建期 TTF→WOFF2 子集化) |
| `llmsConfig.ts` | 生成 AI 友好的 `/llms.txt` 与 `/llms-full.txt` |
| `skillsConfig.ts` 等页面配置 | 技能/项目/时间线/设备/游戏页开关与分类,内容在对应 `src/data/*.ts`；友链、罗盘、番剧和音乐数据也在该目录维护 |
| `seriesConfig.ts` | 系列连载（`/series/` 索引与详情页、文章内系列卡位置 `cardPosition`、默认开启，关闭时入口与页面同步隐藏） |
| `fabConfig.ts` | 右下角悬浮控制流 |
| `footerConfig.ts` / `FooterConfig.html` | 可选页脚 HTML 注入(默认关闭) |
| `licenseConfig.ts` / `expressiveCodeConfig.ts` | 文章版权声明（全站默认；单篇可用 frontmatter `license` 覆写）与代码块主题 |
| `announcementConfig.ts` / `imageBloomConfig.ts` / `textureConfig.ts` | 公告、图片辉光与背景纹理的站点级行为 |

## 手机导航抽屉

先读 `src/config/README.md` 的「手机导航抽屉」。底部插画用 `profileConfig.drawerIllustration`，默认使用内置图片；关闭时显式设为空字符串。内容仓在 `config/profile.yaml` 覆盖。更换后打开抽屉验证图片加载和短屏滚动；关闭时确认没有插画节点和请求。分组交互改动转 `shirone-sidebar`。

## 内容时间

`siteConfig.timeZone` 使用 IANA 时区名（默认 `Asia/Shanghai`），用于解释文章的 `publishedAt` / `updatedAt` 精确时间并校验其所属日历日期。它独立于 `lang`：语言切换不会改变内容归档日期或同日文章排序。

修改该值前，检查已有文章的精确时间在新时区下是否仍落在其 `published`（以及可选的 `updated`）日期；否则构建会报错。仅有 `published: YYYY-MM-DD` 的既有内容不受影响。文章字段的写法和同日排序规则见 `shirone-writing`。

## 启用可选功能的通用模式

可选功能在关闭或未配置时必须**零开销**(零请求/零 DOM/零 bundle)；是否默认启用由现有产品配置决定，不得在修改 skill 时擅自改变。启用时:

1. 在对应 `*Config.ts` 置 `enable: true` 并填写凭据（如 Twikoo 的 `envId`、Giscus 的 `repo` / `repoId` / `categoryId` 三必填，或 Waline 的 `serverURL`）;
2. 部分功能需同时满足多条件,如侧栏音乐要求:`musicConfig.enable` + 数据源有有效曲目 + `sidebarConfig.components` 中 music 条目 `enable: true`;
3. 侧栏 widget 的显隐/分栏/页面范围在 `sidebarConfig.ts` 编排;
4. 页面级开关(如 skills/projects)关闭时导航入口同步隐藏;系列功能还提供 `LinkPresets.Series`(`/series/`)预设但不在默认导航列表中,需用户自行加入 `src/config/navBarConfig.ts`,其内容仓覆盖文件为 `config/series.yaml`(领域键 `series`)。

## 音乐播放器配置

先读 `src/config/README.md` 的「侧栏音乐启用契约与四种模式」及 `src/config/musicConfig.ts`。安装项目改 `shirone/config/` 下的同名配置，保留用户原有歌单和播放偏好。

1. 同时核对音乐总开关、侧栏 `music` 条目和数据源。`local` 使用本地清单，`custom` 必须提供 `tracks`，`meting` 使用在线资源，`mixed` 将在线曲目追加到本地清单。`local` / `mixed` 的 `tracks` 会替代清单。
2. 在线歌单填写 `meting.server`（网易云 `netease`、QQ 音乐 `tencent`）、`type: "playlist"` 和字符串 `id`。确认希望交互后请求（`preload: "none"`）还是进入视口时预取歌单信息（`"metadata"`）。本地录入交给 `shirone-data`。
3. 歌词用 `showLyrics` 控制，在线检查 HTTPS `lrc` 地址，单曲覆盖使用 `lyricsById` 和播放器曲目 ID。不要把歌单 ID 当成歌曲 ID。
4. 验证 `tests/site/music-core.spec.ts` 和 `tests/site/music-widget.spec.ts`，分别检查首屏请求、展开歌单及切歌。线上接口返回链接时仍需区分地址存在与资源可用。
5. 高清封面只在完整播放器展示当前封面时加载。网易云默认接口需要跨域 HEAD；已识别的 QQ 和酷狗等 CDN 地址直接转换，未知地址沿用原图。`fullPlayer: false` 不输出专用分包或高清图片候选。完整规则见 `src/config/README.md`。

## Umami 数据统计

当用户询问访问统计、Umami、页面浏览量或访客追踪时，只修改 `src/config/umamiConfig.ts`。字段注释是配置契约的单一真源，完整说明见 `docs/umami-guide.md`。

1. **公开统计读取**：设置 `enable: true` 并填写有效的 `shareUrl`（Umami `share/<shareId>` 格式），启用站点与文章统计 UI。
2. **官方访问采集**：只有在站点所有者明确要求上报访问数据时，才同时填写 `websiteId` 和 `scriptUrl`。任一字段为空，都不得加载官方 Umami 脚本。
3. **安全默认**：新项目或未配置时保留 `enable: false`、`shareUrl: ""`、`websiteId: ""`、`scriptUrl: ""`。不要把临时服务器地址、share token、API key 或私密凭据写入 skill 或提交。
4. **零额外负担与稳定 UI**：关闭或配置不完整时必须没有外部请求、统计 DOM、客户端运行时和功能样式；开启后统计 UI 先由 SSR 输出占位，异步数值只替换固定槽位内的文本，不得造成布局抖动。
5. **开发服务器**：使用 `shirone()` 的项目修改 Umami 配置后要重启 Astro dev server。集成会在启动时读取配置，已经运行的进程不会因热更新重新创建集成。

## 动态 Memos 数据源

先读 `src/config/README.md` 的 `momentsConfig.ts` 条目、`src/config/momentsConfig.ts` 与 `docs/remote-data-system.md`（重试、降级与凭据契约）。安装项目改 `shirone/config/momentsConfig.ts`，内容分离项目改 `config/moments.yaml`（领域键 `moments`）。

1. **默认保持 `local`**：默认 `provider: "local"` 不请求远端也不加载适配器。用户明确要求接 Memos 时才改 `provider: "memos"` 或 `"mixed"`，不要擅自改变默认值。
2. **只配公开只读端点**：`memos.apiUrl` 按实例版本填写（Memos 26.x 用 `https://.../api/memos`，0.30/0.31 用 `https://.../api/v1/memos`），`assetBaseUrl` 留空自动推导。客户端在浏览器拉取且 URL 会进 SSR props，**严禁**在 `apiUrl` / `assetBaseUrl` 中写 token 或 `?token=` 等凭据参数（会被 `resolveMomentsMemosOptions()` 拒绝并静默回本地）。需登录才能看的私密内容不要用此功能，改用本地动态。
3. **降级与展示预期**：`memos` 默认 `fallbackToLocal: true`（有本地内容时后台拉取，失败静默保留本地；设 `false` 且无本地展示时失败才出重试按钮）；`mixed` 把本地与远端合并，评论和私密条目会被过滤。开启 `memos` 替换成功后页面不再展示本地（含本地加密）动态。
4. **验证**：单测 `node --test tests/moments-memos.test.mjs`；默认模式跑 `npx.cmd playwright test tests/site/moments.spec.ts tests/site/moments-memos.spec.ts`。测启用态时先让 `CONTENT_DIR` 指向 `tests/fixtures/content/moments-memos` 执行 `content:sync`（PowerShell 用 `$env:CONTENT_DIR="tests/fixtures/content/moments-memos"; pnpm.cmd content:sync`），跑 `npx.cmd playwright test tests/site/moments-memos.spec.ts`；测完恢复 `src/user/user-config.ts`（PowerShell 用 `git checkout -- src/user/user-config.ts`），不要留下 fixture 配置。

## 构建与部署(摘要)

标准流程(详见 `INDEX.md`):

1. 确认 `src/config/siteConfig.ts` 与 `astro.config.mjs` 的 `site`/`base`;
2. 发布前检查:`npx.cmd astro check`、`pnpm.cmd check:manifest`、`pnpm.cmd type-check`;
3. 构建:`pnpm.cmd build`(含图标、缩略图、字体子集化、Pagefind 索引);
4. 托管平台:Install `pnpm.cmd install --frozen-lockfile`,Build `pnpm.cmd build`,Output `dist`;
5. 发布后验证首页、文章页、资源路径、明暗主题初始化与 Swup 导航。

`dist/` 是可再生产物,不手改;URL 或 `base` 变更后必须重新构建。

## 必读文档

- `src/config/README.md` — 配置契约、config/data 判别表、导入规则
- `docs/umami-guide.md` — Umami share URL、访问采集、客户端 API 与零负担说明
- `INDEX.md` — 部署分层与标准部署流程
- `README.md` — Quick Start 与主配置表
- `src/config/` 各文件 — 字段级注释文档
- `src/data/` — 内容实体数据文件

## npm 包模式配置

运行 `npx.cmd shirone init` 后，用户配置位于 `shirone/config/`，内容位于 `shirone/content/`。不要编辑 `node_modules/shirone/src/`；包模式的路径和覆盖规则以 `docs/npm-package-mode.md`、`docs/packaging-contract.md` 为准。修改主题默认值时遵循 `rules/project-rules.md` 第 12 节，并同时验证源码模式和包模式。
