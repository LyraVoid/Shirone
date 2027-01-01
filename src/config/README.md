# 配置目录约定

本目录是 Shirone 全部用户可选配置的唯一入口。约定如下：

## 文件组织

| 内容 | 位置 | 示例 |
| --- | --- | --- |
| 配置值（带注释的默认值） | `src/config/<domain>Config.ts` | `siteConfig.ts`、`sidebarConfig.ts`、`fabConfig.ts` |
| 配置类型 | `src/types/<domain>Config.ts` | `types/sidebarConfig.ts`、`types/fabConfig.ts` |

通用类型（多领域共享，如 `Favicon`、`LIGHT_DARK_MODE`）放在 `src/types/config.ts`。

## 导入规则

1. **消费方统一从 barrel 导入**：`import { siteConfig, fabConfig } from "@/config"`；
   只需要单一领域时可用具体文件：`import { fabConfig } from "@/config/fabConfig"`。
2. **禁止相对路径杂写法**：不允许 `../../config`、`../config`、`src/config` 三种历史写法。
3. **循环依赖规避**：`i18n/translation.ts` 依赖 `siteConfig`，而 `navBarConfig` 等又消费
   i18n——该类反向依赖模块只允许从具体文件导入（如 `@/config/siteConfig`），
   **禁止走 barrel**，否则形成 `index → navBar → translation → index` 环。
4. `astro.config.mjs` 只做接线（`integrations: [shirone()]`），不直接读任何
   `src/config/` 文件；配置的最终装载入口是 `src/integration/index.ts`。
5. **`integrationsConfig.ts` 是上述规则的例外**：它被 `src/integration/index.ts`
   按相对路径导入，且**禁止走 barrel**。原因见该文件头部注释——barrel 不会
   拷进用户项目，而包模式必须在构建期把它静态打进 bundle。它的 `import type`
   全部在编译期擦除，不产生运行时依赖。

## 配置（Behavior）与数据（Content）分层原则

Shirone 遵循「配置管行为，数据管内容」的清晰分层架构：

- **`src/config/*Config.ts`**：控制**展示行为与页面能力**（页面总开关 `enable`、分类显示顺序 `categories`、单项禁用列表 `disabledKeys`、排序方向 `order`、源切换与服务凭据）；
- **`src/data/*.ts`**：承载**具体的站点内容实体**（项目条目 `projects.ts`、技能清单 `skills.ts`、时间线节点 `timeline.ts`、设备列表 `devices.ts`、友链 `friends.ts`、罗盘 `compass.ts`、番剧 `anime.ts` 与本地音乐 `music.ts`）；
- **`src/utils/feature-data.ts`**：提供构建期纯函数，将 config 的过滤/排序等行为规则应用到对应 data 实体集合上，输出给页面/组件。

| 判别问题 | 归属 | 处理方式 |
| --- | --- | --- |
| 它控制「页面是否开启 / 排序 / 凭据」？ | **Config** | 写在 `src/config/*Config.ts`（如 `enable: boolean`, `categories`, `order`） |
| 它是「站点要展示的具体条目与说明」？ | **Data** | 写在 `src/data/*.ts`（如 `ProjectItem[]`, `SkillItem[]`, `TimelineItem[]`） |
| 单项内容的停用 / 过滤？ | **Config** | 在 config 中声明 `disabledKeys`（或对应 ID 列表），data 保持纯净内容 |

## 新增一个配置项 / 配置文件

1. 类型定义加入 `src/types/<domain>Config.ts`（新领域则新建文件，字段带中文注释说明语义与默认值）；
2. 值加入 `src/config/<domain>Config.ts`，保持注释完整——注释是配置的文档；
3. 新文件在 `src/config/index.ts` barrel 注册导出；用 `withUserConfig("<domain>", { ... })`
   包住默认值字面量，并在 `scripts/content/config-domains.mjs` 登记该领域（见下文「用户覆盖层」）；
4. **安全默认与零额外负担**：可选外部服务/重量级特性默认必须为关闭（如 `enable: false`）。在关闭或未配置时，必须满足「零外部请求、零占位 DOM、零性能损耗、零主包膨胀」的零额外负担要求；
   落地做法与验证方法见 `docs/on-demand-loading.md`；
5. UI 文案走 `I18nKey` 枚举 + `i18n()`（如 `navBarConfig` 的用法），**不写死字符串**；
   新增 i18n key 必须同步补全 `src/i18n/languages/` 下全部 10 种语言；
6. 跑 `npx.cmd astro check` 确认 0 错误 0 警告。

## 用户覆盖层（内容仓 `config/*.yaml`）

本目录的每个领域配置都把自己的字面量默认值交给 `withUserConfig()`：

```typescript
export const siteConfig: SiteConfig = withUserConfig("site", {
	title: "Shirone",
	// ...默认值连同注释一起留在代码仓
});
```

`local` 模式下 `withUserConfig()` 原样返回默认值，零开销。`external` 模式下，
内容仓 `config/site.yaml` 里的键会与默认值**深合并**（对象递归合并、数组整体替换）
后返回，合并源是 `pnpm content:sync` 生成的 `src/user/user-config.ts`。

因此本目录的定位没有变：**它是默认值与配置文档的唯一真源**，
注释写得越清楚，内容仓那边越不需要猜。契约与 YAML 写法见
[`docs/content-separation/config-overlay.md`](../../docs/content-separation/config-overlay.md)。

新增配置领域时，除了本文下方的清单，还要在
`scripts/content/config-domains.mjs` 补一行登记（领域名、YAML 文件名、类型），
它同时驱动生成、校验与 `content:eject` 的起步文件；`tests/content/content-config.test.mjs`
会检查登记表的文件名唯一且为 kebab-case。

`navBarConfig` 是唯一不走 `withUserConfig()` 的领域：导航项要引用 `LinkPresets`
并调用 `i18n()`，深合并只会得到一堆未解析的引用，因此它由 `resolveNavBarLinks()`
把内容仓的声明式条目还原成 `NavBarLink`。

`config/nav-bar.yaml` 是**整体替换**，不会跟着各功能的 `enable` 走，因此
`navBarConfig` 在任何来源的条目汇合后都会过一遍 `pruneUnavailableNavLinks()`
（`src/utils/nav-utils.ts`）：指向已关闭功能页面的入口被裁掉，空掉的下拉分组一并隐藏。
判定按站内路由（去尾斜杠、忽略查询串与哈希），站外链接与锚点不受影响。

### 反向导出覆盖层（`content:export --config`）

覆盖层是双向的：`pnpm content:export --config` 会求「当前生效配置」与「主题默认值」的差，
把最小覆盖集写回内容仓的 `config/*.yaml`（保留用户已有的注释与格式，只增改不删键）。
它是 `deepMerge` 的精确逆运算，因此喂回 `content:sync` 之后生效配置逐字段不变。

典型用途是救援：`content:clean` 会把 `src/user/user-config.ts` 重置成空覆盖层，
在那份生成物里的改动会因此丢失；导出能先把它固化成 YAML。默认只预演，用法与安全机制见
[`docs/content-separation/cli-workflows.md`](../../docs/content-separation/cli-workflows.md)。

两条边界要知道：

- **`navBar` 不参与导出**。`resolveNavBarLinks()` 的解析不可逆，`config/nav-bar.yaml` 只能手工维护；
- **不会把本目录的源码改动提升成覆盖**。直接修改 `<domain>Config.ts` 里的默认值字面量时，
  「默认值」与「生效值」同步变化，差分为空，那处改动不会进入导出计划。
  这是有意为之：把当前默认值提升成内容仓的永久覆盖，等于把配置冻结在这一版主题上。
  想固化就在 fork 里提交它，或照常在内容仓写一条对应的 YAML 覆盖。

领域键与 YAML 文件名一律 kebab-case 对应驼峰：`llms` ↔ `config/llms.yaml` ↔ `llmsConfig`，
`postList` ↔ `config/post-list.yaml` ↔ `postListConfig`。

## 现有配置一览

| 文件 | 职责 |
| --- | --- |
| `footerConfig.ts` | 页脚自定义 HTML 注入开关（控制是否读取并注入 `src/config/FooterConfig.html`，关闭时零开销） |
| `siteConfig.ts` | 站点部署 URL / base 路径 / 标题标识 / 语言 / 可选多语言配置 `localization`（默认关闭，见 [`docs/localization.md`](../../docs/localization.md)） / IANA 时区 / HCT 主题色 / 背景纹理系统 / 显示设置浮层开关 / 横幅 / TOC 深度 / 进度条 / favicon（含 `getDefaultStyle` / `getDefaultSpec` / `resolveDisplaySettings` 回退值） |
| `profileConfig.ts` | 博主资料：头像 / 名称 / 简介 / 社交链接 / [手机导航抽屉插画](#手机导航抽屉) |
| `licenseConfig.ts` | 文章版权声明（全站默认；单篇可用 frontmatter `license` 覆写） |
| `expressiveCodeConfig.ts` | 代码块明暗主题 |
| `navBarConfig.ts` | 导航栏链接（`LinkPresets` 预设表 + 组装） |
| `sidebarConfig.ts` | 侧栏编排与 widget 清单（`arrangement` 单/双栏、`side` 主栏物理侧、widget `column` 分栏标签；判别联合类型见 `types/sidebarConfig.ts`；编排指导见 `docs/sidebar-system.md`，组件文档见 `docs/sidebar-widgets.md`，新增 widget checklist 见 `docs/common-components.md` §3.1） |
| `fabConfig.ts` | 右下角悬浮控制流（FAB）配置：总开关、各操作项（返回顶部、悬浮目录、直达评论、返回首页、自定义操作）、细粒度设备受控矩阵（`devices?: ("mobile" \| "tablet" \| "desktop")[]`）、页面范围过滤与图标定制；架构见 `docs/fab-system.md` |
| `announcementConfig.ts` | 公告内容（侧栏 announcement widget 消费，text 为空不渲染；支持 `i18n` 覆盖 `content`/`text`/`title`/`link`） |
| `musicConfig.ts` | 侧栏音乐全局配置：总开关（当前示例启用）、`provider` 模式切换接口、`defaultVolume` 初始音量与 `defaultMode` 初始播放模式（本地曲目清单维护在 `src/data/music.ts`）；与 `sidebarConfig` 的 music 条目共同控制 `MusicSidebar`，详见下文与 `docs/sidebar-widgets.md` |
| `postListConfig.ts` | 文章列表：分页大小 + 布局（list/grid 模式、封面位置、grid 卡片宽度档位） |
| `articleConfig.ts` | 文章详情：最后更新提示、延伸阅读（相关/随机文章抽样）、以及文章尾部分享区块（总开关、海报生成与封面配置） |
| `commentConfig.ts` | 评论系统：全局开关（默认关闭）、Provider 选择（Twikoo / Giscus / Waline）、视口懒加载与服务凭据配置；Giscus 基于 GitHub Discussions（需公开仓库 + 安装 giscus App + 从 giscus.app 取 repoId/categoryId），主题明暗双值跟随站点切换 |
| `contextMenuConfig.ts` | 桌面端右键增强：可选开关（当前默认开启）；配置允许页面与操作顺序，关闭时零 DOM、零监听器、零客户端资源 |
| `umamiConfig.ts` | Umami 统计：全局开关（默认关闭）、公开分享统计读取，以及可选的官方访问采集脚本配置；支持内容仓 `config/umami.yaml` 覆盖（领域键 `umami`） |
| `integrationsConfig.ts` | 所有模式（源码仓 + npm 包项目）共用的集成选项，唯一装载入口是 `src/integration/index.ts`：swup / expressive-code / svelte / mdx 的选项、`vite.build` 共用部分、`trailingSlash` 与 `image.endpoint.route` 的配对、音乐侧栏虚拟模块 id。**本目录里唯一的例外**：不走 barrel、不经 `withUserConfig`、也不被 `loadConfigModule` 动态加载（包模式在构建期把它打进 `dist/index.js`），所以它没有用户覆盖层，用户项目里的那份拷贝是死的 |
| `sitemapFilter.ts` | 由 `*Config.enable === false` 推导被关闭的页面清单，供 `sitemap()` 的 `filter` 排除它们。包模式通过 `loadConfigModule` 加载，用户可自行覆盖 |
| `skillsConfig.ts` | 技能页行为控制：页面总开关、分类清单与单项禁用列表（技能内容维护在 `src/data/skills.ts`）；关闭页面时导航入口同步隐藏 |
| `projectsConfig.ts` | 项目页行为控制：页面总开关、分类清单与单项禁用列表（项目内容维护在 `src/data/projects.ts`）；关闭页面时导航入口同步隐藏 |
| `timelineConfig.ts` | 时间线页行为控制：页面总开关、分类清单、排序方向与单项禁用列表（时间线内容维护在 `src/data/timeline.ts`）；关闭页面时导航入口同步隐藏 |
| `devicesConfig.ts` | 设备页行为控制：页面总开关、场景分类清单与单项禁用列表（设备清单维护在 `src/data/devices.ts`）；关闭页面时导航入口同步隐藏 |
| `gamesConfig.ts` | 游戏页行为控制：页面总开关、游戏分类清单与单项禁用列表（游戏清单维护在 `src/data/games.ts`，封面支持 src/assets 相对路径、/public 绝对路径与远程 URL）；关闭页面时导航入口同步隐藏 |
| `animeConfig.ts` | 番剧页与外部追番数据源：数据源选择（本地 / Bangumi 快照 / Bilibili 快照）、失败降级、提供方凭据环境配置与快照生命周期管理（本地番剧维护在 `src/data/anime.ts`） |
| `llmsConfig.ts` | 大语言模型与 AI 友好内容系统：`/llms.txt`（索引）与 `/llms-full.txt`（全量正文汇编）静态端点生成控制、加密文章过滤、排除标签与自定义章节配置；支持内容仓 `config/llms.yaml` 覆盖（领域键 `llms`） |
| `momentsConfig.ts` | 动态页配置：页面总开关、标题/描述，以及数据源模式 `provider`（`"local"` 默认仅本地动态 / `"memos"` 客户端按需拉取 Memos 公开 API，可配置失败回退 / `"mixed"` 本地与 Memos 合并排序）；`memos.apiUrl` 填公开列表端点（26.x 为 `https://memo.example.com/api/memos`，0.30/0.31 为 `https://memo.example.com/api/v1/memos`，客户端自动匹配对应附件路由并过滤非公开与评论条目），仅支持匿名公开读取，**禁止**在 URL 中携带 token 等凭据参数；默认 `"local"` 时零额外请求且不加载适配器；支持内容仓 `config/moments.yaml` 覆盖（领域键 `moments`） |
| `seriesConfig.ts` | 系列连载：`/series/` 索引与 `/series/<slug>/` 详情页总开关（默认开启）、索引页 `title`/`description`（`$t:` i18n 引用或字面量，描述留空用动态汇总）、文章内系列块位置 `cardPosition: "top" \| "bottom"`（top = 元信息区下方、正文之前；bottom = 正文之后、版权/分享/延伸阅读之前）；支持内容仓 `config/series.yaml` 覆盖（领域键 `series`）。关闭时系列页 404、导航/侧栏/sitemap 入口裁剪、文章内系列卡消失（系列实体与文章 frontmatter 见 `shirone-writing` 与内容分离文档） |

非首页 Banner 的标题、说明和可选日期由各页面通过 `MainGridLayout` 提供，并在 Swup 导航后从被替换的主内容容器同步。该上下文默认显示、不设配置开关；说明为空或与标题相同时自动省略，移动端非首页仍沿用紧凑布局并隐藏 Banner。

## 手机导航抽屉

点击窄屏顶栏左侧的菜单按钮打开抽屉。要调整菜单顺序、链接或折叠分组，修改 `navBarConfig.links`；要调整顶部头像、名称和社交按钮，修改 `profileConfig` 的 `avatar`、`name` 和 `links`。这些资料与侧栏资料卡共用，隐藏资料卡不会隐藏抽屉。`aboutConfig.enable` 关闭时，头像仍显示，但不再链接到关于页。

`profileConfig.drawerIllustration` 默认使用 `assets/images/drawer.png`。可直接修改 `src/config/profileConfig.ts` 中的字段，或在内容仓的 `config/profile.yaml` 中覆盖：

```yaml
drawerIllustration: "assets/images/my-drawer.webp"
```

相对路径从 `src/` 解析，`/images/my-drawer.webp` 对应 `public/images/my-drawer.webp`，也可填写完整 HTTPS 地址。推荐透明背景的 PNG 或 WebP。**关闭插画请显式写 `drawerIllustration: ""`**，删除 YAML 覆盖项会恢复主题默认值。

插画首次打开抽屉时才会挂载。它在导航下方等比缩放，短屏或分组展开时可向下滚动查看。留空时不生成图片节点、不占空间。交互和验证见[手机导航抽屉与内容侧栏](../../docs/sidebar-system.md#手机导航抽屉与内容侧栏)。

## 侧栏编排与页框宽度

- `arrangement: "single"`（默认）——全部 widget 渲染进唯一侧栏，页框 85rem；
- `arrangement: "dual"`——`column: "secondary"` 的 widget 进入副栏（视口 ≥ 1280px 起三列），
  其余留在主栏；页框自动放宽到 96rem，TOC 悬浮 rail 自动让位（右侧余量被副栏占据）。
  1280px 以下自动退化为单栏（只显主栏），无需配置。
- `side: "left" | "right"` 决定主栏物理侧，dual 线下副栏落在对面。
- 页框宽度用 `resolvePageWidth()`（`src/utils/responsive-utils.ts`）按编排自动解析，
  常量在 `src/constants/constants.ts`（`PAGE_WIDTH` / `PAGE_WIDTH_DUAL`），不提供手动覆盖。

## 右下角悬浮控制流（FAB）配置契约

`fabConfig.ts` 控制右下角悬浮操作栏的呈现与交互：

`{ type: "reading", enable: true }` 在文章页提供沉浸式阅读入口，可用 `devices` 限定设备。自定义 `items` 时需显式加入该项；关闭或省略时不输出阅读控件、内联脚本和样式。

```typescript
export const fabConfig: FabConfig = {
    enable: true,
    items: [
        {
            type: "top",
            enable: true,
            icon: "material-symbols:keyboard-arrow-up-rounded",
            // 未指定 devices 时全设备生效；滚过横幅高度阈值后平滑浮现
        },
        {
            type: "toc",
            enable: true,
            icon: "material-symbols:format-list-bulleted-rounded",
            pages: ["post"],
            // 桌面端侧栏已有粘性 TOC，故默认仅在移动端与平板端显示悬浮目录
            devices: ["mobile", "tablet"],
        },
        {
            type: "comment",
            enable: true,
            icon: "material-symbols:comment-outline-rounded",
            pages: ["post"],
            devices: ["mobile", "tablet"],
        },
        {
            type: "home",
            enable: false,
            icon: "material-symbols:home-outline-rounded",
        },
    ],
};
```

### 核心规则与受控特性

1. **细粒度设备受控（`devices`）**：
   - `"mobile"`（< 768px）
   - `"tablet"`（768px ~ 1023px）
   - `"desktop"`（≥ 1024px）
   - 省略时默认所有设备均允许；SSR 阶段直接输出 Tailwind CSS 响应式类（如 `flex lg:hidden`），零首屏闪烁，CLS = 0。
2. **页面范围过滤（`pages`）**：
   - 过滤逻辑与侧栏 `SidebarPage` 统一，通过 `#swup-container` 的 `data-current-page` 在 Swup 站内导航时联动隐藏/显示。
3. **评论按钮零额外负担**：
   - 全局未开启评论系统（`commentConfig.enable: false`）或当前文章关闭评论时，评论 FAB 按钮产物为 0 DOM，零多余外链请求与布局偏移。
4. **无音乐挂件（保持纯粹）**：
   - FAB 控制流不集成音乐播放器，避免与侧边栏 `MusicSidebar` 产生双重状态混乱及包体积膨胀。

## 侧栏音乐启用契约与四种模式

### 先启用播放器

| 要改什么 | 源码仓 | npm 安装、初始化后的用户项目 |
| --- | --- | --- |
| 播放器开关、音源、歌词 | `src/config/musicConfig.ts` | `shirone/config/musicConfig.ts` |
| 侧栏位置、显示页面 | `src/config/sidebarConfig.ts` | `shirone/config/sidebarConfig.ts` |
| 本地曲目清单 | `src/data/music.ts` | `shirone/config/data/music.ts` |
| 音频、歌词和静态封面 | `public/` | 用户项目的 `public/` |

1. 在 `sidebarConfig.components` 中找到 `{ type: "music", enable: true, slot: "top" }`。已有条目就修改它；若设置了 `pages`，确认包含目标页面。
2. 在 `musicConfig.ts` 的 `withUserConfig("music", { … })` 中设 `enable: true`，再选择下方一种数据源。**示例只列需要替换的字段**，保留原有 `defaultVolume`、`defaultMode` 等配置，避免重复键。
3. 保存后刷新页面；修改了安装项目配置或新增了静态文件时，重启开发服务再验证。部署前重新构建。不要修改 `node_modules` 里的文件。

本仓库示例已启用 `mixed`、`showLyrics: true`，并设置 `parseMetadata: false`、`preload: "none"`。省略 `provider` 时使用 `local`。没有有效曲目且没有可用的在线资源 ID 时，播放器不会渲染。关闭总开关或侧栏条目时，不加载播放器、专用样式或媒体资源。

### 本地音乐：`local`

先把有权发布的文件放入 `public/`。例如：

```text
public/music/
├── demo.mp3
├── demo.lrc
├── demo.zh.lrc
└── demo.webp
```

在 `musicConfig.ts` 中设置：

```ts
provider: "local",
parseMetadata: true,
showLyrics: true,
```

在 `music.ts` 的 `musicTracks` 数组中添加 `{ source: "/music/demo.mp3" }`。路径从 `public/` 下一级写起。播放器不会扫描目录；仅复制音频文件不会增加曲目。若想手动覆盖部分标签，或关闭自动解析，以下三种写法任选一种：

```ts
// 自动：开启 parseMetadata 后按路径生成 ID，缺少标题时用文件名。
{ source: "/music/demo.mp3" },

// 部分覆盖：仍从文件读取未填写的标题、专辑、时长等。
{ source: "/music/demo.mp3", artist: "自定义歌手", cover: "/music/demo.webp" },

// 手动：关闭解析时必须有 id、title、source；duration 的单位是秒。
{
  id: "demo", title: "示例", artist: "歌手", album: "专辑",
  source: "/music/demo.mp3", duration: 180, cover: "/music/demo.webp",
  lyrics: "/music/demo.lrc", translation: "/music/demo.zh.lrc",
},
```

开发服务端和构建过程仅解析 `public/` 内登记的本地文件，适用于 `local`、`mixed` 和 `custom`。手填字段逐项优先，未指定 `cover` 时可使用内嵌封面。`album` 仅保存在曲目数据中。自动 ID 为 `local:/music/demo.mp3`，忽略查询参数和片段；同一文件需要出现多次时请分别指定唯一 ID。外链音频不会下载解析，始终需要 `id`、`title`、`source`。

旧项目若把清单标注为 `TrackDescriptor[]`，使用自动补全前请改用 `MusicTrackInput[]`。保留旧版 `musicConfig.ts` 的安装项目还需对照新版模板更新曲目校验函数。

### 在线歌单：`meting`

从歌单分享链接中找到**歌单 ID**，保留引号。无需改本地曲目清单。以下为网易云音乐示例：

```ts
provider: "meting",
showLyrics: true,
meting: {
  server: "netease",
  type: "playlist",
  id: "14164869977",
  preload: "metadata",
},
```

使用 QQ 音乐时，把上面的 `meting` 整段换成下面的配置，将占位值替换为自己的公开歌单 ID：

```ts
meting: {
  server: "tencent",
  type: "playlist",
  id: "你的QQ音乐歌单ID",
  preload: "none",
},
```

- `server` 省略时为 `netease`。酷狗使用 `kugou`。`type` 默认 `playlist`，也可用 `song`、`album`、`artist`，需填写相应资源的 ID，实际可用性取决于接口。
- `preload: "none"`（默认）等到播放或展开列表时才请求歌单。`"metadata"` 在播放器进入视口时请求歌单信息，不预取音频流或歌词正文，也不会自动播放。
- 自建接口时，在 `meting` 内添加 `api: "https://example.org/music?server=:server&type=:type&id=:id&r=:r"`，将域名和路径替换为实际接口。`:r` 是请求时间戳。接口需允许站点跨域读取并返回 JSON 数组，每项至少提供 `name` 或 `title` 以及 `url`，可选 `id`、`artist`、`pic`、`lrc`。不要把私密凭据写入客户端配置。

### 本地加在线：`mixed`

```ts
provider: "mixed",
parseMetadata: true,
showLyrics: true,
meting: { server: "netease", type: "playlist", id: "14164869977", preload: "none" },
```

按本地模式维护 `musicTracks`。本地曲目先显示，在线歌单按 `preload` 策略请求，成功后按 ID 去重追加。远端请求失败时，已有本地曲目仍可选。`local` 和 `mixed` 若显式设置 `tracks`，会用它替代 `musicTracks`，包括 `tracks: []`。要恢复读取清单，请删除 `tracks` 字段。

### 直接指定曲目：`custom`

```ts
provider: "custom",
showLyrics: true,
tracks: [
  { id: "demo", title: "示例", source: "/music/demo.mp3" },
  { id: "remote", title: "外链示例", source: "https://example.org/music/song.mp3" },
],
```

替换示例地址后使用。此模式只读取 `tracks`，至少保留一首有效曲目；无需配置 `meting`。

### 完整播放器开关

`musicConfig.fullPlayer` 默认为 `true`，旧配置省略该字段也会显示标题最右侧的展开按钮。桌面端打开双栏播放器，窄屏打开全屏视图。首次点击时才加载对应脚本与样式。

只需要侧栏时，在 `musicConfig.ts` 中设置 `fullPlayer: false`，保留 `enable: true`。重新构建后，页面不输出展开入口、弹窗和专用文案，也不生成完整播放器分包或额外的大封面候选图。侧栏播放控制、歌单与 `showLyrics` 不受影响。

### 侧栏歌词

`showLyrics: true` 允许有歌词来源的当前曲目显示标题栏按钮，省略或关闭时隐藏。仅发布有权分享的歌词。

- **本地**：手填 `lyrics` 优先，其次是音频旁同名的 `.lrc`，最后是内嵌歌词。同名文件不依赖 `parseMetadata`；内嵌歌词需同时开启它。`translation` 需单独指定，`demo.zh.lrc` 不会自动匹配。
- **在线**：读取接口返回的 HTTPS `lrc` 地址。展开歌词时才请求正文。兼容纯 LRC、`lyric` / `tlyric` / `trans` JSON，以及常见的 Base64、JSONP、内联括号翻译等 Meting 接口响应；接口需允许跨域读取。返回链接不代表一定有歌词。
- **按曲目覆盖**：`lyricsById` 对原文和翻译分别优先。键使用播放器曲目 ID，在线格式为 `meting-平台-歌曲ID`。曲目未返回 `id` 时会尝试读取播放地址的 `id` 参数。下面的 `12345` 要换成歌曲 ID，不能填歌单 ID。

```ts
lyricsById: {
  "meting-netease-12345": { lyrics: "/music/demo.lrc", translation: "/music/demo.zh.lrc" },
  demo: { translation: "/music/demo.zh.lrc" },
},
```

`lyrics` 和 `translation` 可填本站 `.lrc` 路径、带时间戳的文本或纯文本。同步歌词按相同时间戳合并双语行，点击可跳转；纯文本仅供阅读。歌词和歌单共用最高 12rem 的滚动区，点击另一入口切换，再点当前入口收起。手动浏览后可点方向箭头，或停留 4 秒恢复跟随。减少动效时直接定位。

#### 音频放对象存储，歌词放本站

在 `musicConfig.ts` 中开启 `showLyrics: true`，将歌词放到项目的 `public/music/demo.lrc`，然后在曲目清单中显式指定歌词。源码仓编辑 `src/data/music.ts`，npm 安装项目编辑 `shirone/config/data/music.ts`；若当前模式使用 `tracks`，就直接改 `tracks` 中对应的曲目。

```ts
{
  id: "demo",
  title: "示例曲目",
  source: "https://audio.example.com/music/demo.mp3",
  lyrics: "/music/demo.lrc",
}
```

`lyrics` 路径相对于 `public/`，不用加 `public` 或部署子路径前缀。这种写法不需要 `parseMetadata`。外链音频不会自动查找同名 `.lrc`，也不会读取内嵌歌词；只有内嵌歌词时，可以先从原文件导出 `.lrc` 再填写。

如果歌词也放在对象存储，可把 `lyrics` 填成直接返回歌词的 HTTPS 地址（不经过重定向）；歌词地址与博客不同源时，需要允许博客域名跨域读取。

### 常见问题

- **没有播放器**：检查总开关、侧栏条目和 `pages`，再检查所选模式是否有有效曲目或非空资源 ID。
- **本地曲目缺失或标签没变化**：检查 `tracks` 是否覆盖清单、ID 是否重复、文件名大小写以及 `public/` 下的实际路径。已有手填值会保留；损坏或缺失的文件可能无法提取标签。
- **在线歌单尚未请求**：使用 `none` 时先展开歌单。仍为空时检查平台、资源类型、ID、接口返回结构和跨域设置。
- **有歌名但无法播放**：检查音频地址能否直接访问、是否已失效或受平台权限限制。HTTPS 站点优先使用 HTTPS 媒体地址。
- **没有歌词按钮**：检查当前曲目是否有来源。混合歌单里，在线曲目的歌词不会自动匹配到本地同名曲目。空响应或 404 会收起并隐藏入口；临时请求失败可再次点击重试。

### 封面、音量和播放模式

普通封面填 `cover`。本地、混合歌单中的手填曲目及 `custom` 曲目，只有明确指定 `coverHD` 才会加载高清图。未填时完整播放器沿用普通图或内嵌缩略图，不猜测原图地址。

```ts
{
  id: "demo", title: "示例曲目", source: "/music/demo.mp3",
  cover: "/music/demo-small.webp",
  coverHD: "assets/images/music/hd/demo.webp",
}
```

- 相对 `src/` 的高清原图按原宽生成最大 480、768、1080 像素的 WebP 候选，不放大原图。`public/` 下的文件用 `/music/demo-hd.webp` 这类路径，外链用 HTTPS；两者按原地址加载，建议提前压缩。只需把同一张本地原图用于两个尺寸时，可将 `cover` 和 `coverHD` 都填成同一个 `src/` 相对路径。
- 普通图优先使用显式 `cover`，缺省时可用 `parseMetadata` 提取的内嵌缩略图；显式 `coverHD` 仅覆盖完整播放器的前景图。背景保留普通图。
- 大封面显示时才按实际展示宽度和设备像素密度请求当前曲目的高清图，解码后淡入。切歌、关闭或切入手机歌词／队列会取消未完成的高清加载；请求失败、跨域被拒或 8 秒超时均保留普通图。关闭 `fullPlayer` 时不生成高清候选，也不打包专用解析模块。
- 网易云：已带 `param` 的网易云 CDN 方形缩略图可直接切到 480、768、1080。默认 Meting 的 `pic` 地址需要一次跨域 HEAD 才能获取 CDN 地址；同一会话复用已解析的地址。
- QQ 音乐：已识别的 QQ 专辑 CDN 缩略图及默认 Meting `pic` 地址直接选 500 或 800 档，不额外探测；实际尺寸受源图限制，800 档可能返回更小的图片。
- 酷狗：已识别的 `imge.kugou.com/stdmusic/` 数字尺寸路径可直接换成原图，避免 CDN 插值放大；默认 Meting 未验证能返回有效酷狗歌单或封面，需使用返回该 CDN 地址的服务。
- 酷我：已识别的 `img*.kuwo.cn/star/albumcover/` 专辑缩略图可直接选 500 或 800 档；缺图时回退。默认 Meting 未验证能返回有效酷我封面。
- 咪咕、Apple Music、Spotify、YouTube Music、Bilibili，以及未识别的自定义接口或带签名的图片地址，沿用接口返回的原图，不探测。自定义接口直接返回上述已识别的 CDN 地址时仍可升级。

`coverEffect` 设置封面初始特效，共 6 种可选值；省略或填写未知值时回退为 `"rotating-cookie"`：

| 值 | 视觉与动效 | 暂停与恢复播放 |
| --- | --- | --- |
| `"rotating-cookie"`（默认） | 十二瓣曲奇裁切轮廓每 30 秒转一圈，封面图片固定不动，只有轮廓旋转 | 轮廓平滑收回正圆；恢复播放再展开，从原角度继续旋转 |
| `"swaying-square"` | 圆角方形裁切轮廓在 ±10° 之间每 8 秒正弦往返轻摆，封面图片固定 | 轮廓平滑收回正圆，恢复播放后重新展开 |
| `"circle"` | 标准静态正圆，播放与暂停都不附加运动 | 保持正圆，不强制运动 |
| `"rounded-square"` | 30% 宽度比例圆角的柔和圆角方形，圆角随封面尺寸等比缩放，完整展示封面画面 | 保持圆角方形，不强制运动 |
| `"disc"` | 正圆唱片：封面图片本体每 20 秒匀速自转一圈（普通图与高清图在同一旋转层内严格同步），播放时展开半径 3% 的中心轴心孔与半径 32% 的单圈细暗纹 | 轴心孔平滑闭合、细暗纹淡出，图片停在当时角度不回正；恢复播放接着当前角度继续旋转 |
| `"slanted"` | 圆润斜切平行四边形裁切（约 13° 剪切倾角、相切圆弧圆角、左右对称留白），图片固定 | 保持静态轮廓，不强加运动 |

点击与状态约定：

- **侧栏封面**：点击在 6 种特效间按 `rotating-cookie → swaying-square → circle → rounded-square → disc → slanted` 顺序循环切换（从最后一种回到第一种，从配置指定的初始项继续向后循环）。
- **完整播放器封面**：桌面端点击封面同样循环切换，并与侧栏封面共享同一个当前特效实时同步。窄屏移动端完整播放器保留「点击封面打开歌词、点封面按钮返回」的原有交互；移动端需要换特效时点击侧栏封面即可，特效会带进完整播放器。
- **反馈与无障碍**：封面是可聚焦的原生按钮（`Enter` / `Space` 均可触发），点击感沿用个人信息卡头像的方式：悬停、键盘聚焦或按压时封面内部浮出压暗遮罩与居中的形状图标，按压（含触屏 `data-pressed`）时遮罩进一步加深，不叠加文字标题或外置角标；遮罩位于裁切层内且在旋转层外，唱片自转时图标不跟着转。屏幕阅读器通过 `aria-label` 获知当前特效名称与切换动作。
- **减弱动态效果**：系统 `prefers-reduced-motion: reduce` 与站点手动 `html.motion-reduced` 开启时，所有封面旋转与形变直接静态切换，不播放动画过程。
- **持久范围**：切换结果保存在当前页面会话的组件状态中，侧栏在 Swup 站内导航间保持不丢失，刷新或重新直接加载页面后回到 `coverEffect` 配置值（不写 `localStorage`）。侧栏封面切换不依赖 `fullPlayer` 开关，`fullPlayer: false` 时依然可用。

`defaultVolume` 范围为 0–1，示例为 `0.7`，浏览器保存的音量优先。`defaultMode` 可选 `sequence`（顺序，当前示例）、`repeat-one`（单曲循环）、`shuffle`（随机）。播放器挂载后由持久侧栏运行时持有当前曲目、播放位置、音量与模式，Swup 站内导航不应重新读取默认值或重建播放器。
