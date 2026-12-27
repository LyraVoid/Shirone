# 侧栏 Widget 清单与契约 — Shirone 主题

> 本文档记录 `SideBar.astro` 支持的全部 widget：
> 配置形式、视觉规格、数据源、依赖与实现要点。
> 适用版本：Astro 7 + Svelte 5 + Tailwind CSS 4。
> 配套文档：`docs/sidebar-system.md`（编排机制）、`src/config/README.md`（配置契约）、`docs/fab-system.md`（FAB 与悬浮目录系统）。

---

## 1. Widget 契约总览

SideBar 通过 `src/config/sidebarConfig.ts` 中的 `components` 数组动态编排 widget。
每个条目的 `type` 对应一个注册在 `SideBar.astro` 的组件：

| type | 组件 | 默认 slot | 职责与呈现 |
|---|---|---|---|
| `profile` | `Profile` | top | 博主资料卡片（头像 + 名字 + 简介 + 社交链接） |
| `categories` | `Categories` | sticky | 分类列表（按文章数降序，支持 `collapseAfter`） |
| `tags` | `Tags` | sticky | 标签列表（按文章数降序，支持 `collapseAfter`） |
| `series` | `Series` | sticky | 系列列表（按最近更新排序，支持 `collapseAfter`；受 `seriesConfig.enable` 控制） |
| `announcement` | `Announcement` | top | 独立公告卡片（由 `announcementConfig.ts` 驱动） |
| `stats` | `SiteStats` | top | 站点统计规格表 |
| `calendar` | `Calendar` | sticky | 月度文章历（SSR 直出 + 水合岛） |
| `music` | `MusicSidebar` | top | 持久音乐播放器（全局配置 + widget 双开关，默认关闭） |
| `toc` | `SidebarTOC` | sticky | 当前文章目录（通常只在文章页显示） |

### 1.1 通用字段

每个 widget 条目都支持以下字段（判别联合类型中的公共部分）：

```ts
interface SidebarWidgetBase {
    /** 是否启用该 widget，false 则完全不渲染 */
    enable: boolean;
    /** 放置槽位：top（顶部随页面滚动）| sticky（吸顶跟随） */
    slot: "top" | "sticky";
    /** 所在分栏（dual 编排下有效）：primary（主栏）| secondary（副栏） */
    column?: "primary" | "secondary";
    /** 允许展示的页面列表，不填或包含当前页面类型时显示 */
    pages?: SidebarPage[];
}
```

---

## 2. Profile — 博主资料卡片

- **数据源**：`src/config/profileConfig.ts` 中的 `profileConfig`；
- **渲染**：头像（`Avatar` 原子）、博主名、简介与社交链接（`IconButton` 原子 + `Tooltip` 原子）；
- **页面范围**：全页面通用，通常置于主栏 `slot: "top"` 顶部。

---

## 3. Categories — 分类列表

- **数据源**：`src/utils/content-utils.ts` 的 `getCategoryList()`；
- **渲染**：`WidgetLayout` 外壳 + 文件夹图标、分类名称和数量徽章，整行可点击；
- **折叠行为**：超过 `collapseAfter` 时显示分类索引页入口；
- **页面范围**：全页面通用。

---

## 4. Tags — 标签列表

- **数据源**：`src/utils/content-utils.ts` 的 `getTagList()`；
- **渲染**：`WidgetLayout` 外壳 + 标签 Chip 列表；
- **折叠行为**：超过 `collapseAfter` 时显示标签索引页入口；
- **页面范围**：全页面通用。

---

## 5. Announcement — 站点公告

- **数据源**：`src/config/announcementConfig.ts` 中的 `announcementConfig`；
- **渲染**：`WidgetLayout` 标题栏可选关闭按钮，正文下方可选文字链接；
- **关闭行为**：内容为空时不渲染卡片；关闭后按 `closeDuration` 记忆隐藏状态；
- **页面范围**：默认 `pages: ["home"]`。

---

## 6. SiteStats — 站点统计

- **数据源**：`src/utils/site-stats.ts`（总字数、文章数、运行天数等备忘化计算）；
- **渲染**：`WidgetLayout` 外壳 + 键值对网格；
- **页面范围**：通常在首页与归档页显示。

---

## 7. Calendar — 月度文章历

- **数据源**：`src/utils/calendar-data.ts`（文章日期聚合）。全站只输出一份
  `/widget-data/calendar.json`（端点 `src/pages/widget-data/[name].json.ts`），
  页面 HTML 里不带文章列表；日历 widget 关闭时不输出该文件。文件名不带内容哈希
  （哈希要写进每个页面，一篇文章变动就会让所有页面跟着变），因此请求用
  `cache: "no-cache"`：浏览器每次带条件请求，内容没变时服务器只回 304。不要给它加哈希；
- **渲染**：`CalendarView.svelte`（`client:visible` 水合岛）。SSR 直出当月网格，
  水合后拉取一次数据文件，再补上有文日标记与跳月导航。数据到达前切月按钮
  禁用；拉取失败或 8 秒内没有回应时网格照常可用（逐月切换，无标记）。根节点 `data-calendar-state`
  （`loading` / `ready` / `error`）标出数据状态；
- **年度发文概览**：有文章时可用卡片标题最右侧的网格按钮切换视图。年份只列有文章的年份，月份显示篇数，底色按当年最高月发文量分级。选择有文章的月份回到日历，关闭概览则保留原来的日期与文章列表。点击非当月标题仍可回到今天；
- **页面范围**：全页面通用。

---

## 8. MusicSidebar — 侧栏音乐播放器

- **数据源**：本地 `src/data/music.ts` / 自定义 `tracks` / Meting API 云端歌单；
- **完整播放器**：`musicConfig.fullPlayer` 默认开启，设为 `false` 只保留侧栏播放器。开启时点击标题最右侧的展开按钮按需打开。桌面左侧保留封面和控制，右侧切换歌词与队列；没有歌词时可用队列按钮收起右栏。窄屏全屏显示，点击封面查看歌词，用封面按钮返回，播放队列从底部展开。关闭后仍沿用侧栏的播放进度、音量和模式。
- **封面特效**：`musicConfig.coverEffect` 决定初始特效（默认 `"rotating-cookie"`），可选 `"rotating-cookie"`、`"swaying-square"`、`"circle"`、`"rounded-square"`、`"disc"`、`"slanted"` 六种（几何与动效细节见[封面、音量和播放模式](../src/config/README.md#封面音量和播放模式)）。点击侧栏封面或桌面端完整播放器封面按固定顺序循环切换，侧栏与完整播放器同步；点击感与个人信息卡头像一致（悬停/聚焦/按压浮出压暗遮罩与居中图标、按压加深，无文字标题或外置角标），支持键盘 `Enter` / `Space`，`aria-label` 同步当前特效名。侧栏封面与桌面完整播放器共享会话内选择，Swup 导航不丢失，刷新后回到配置值；窄屏完整播放器封面仍用于切换歌词，移动端可通过侧栏封面切换特效。
- **歌词**：`showLyrics: true` 在标题右侧提供歌词开关，歌词和播放列表共用最高 12rem 的内部滚动区，点另一入口直接切换，再点当前入口收起；切到没有歌词的曲目时自动收起并隐藏入口。歌词来源与操作见 `src/config/README.md`。
- **本地标签**：`musicConfig.parseMetadata` 默认关闭。开启后可从 `public/` 内的音频补全缺失字段，手动值优先，详见 `src/config/README.md`。
- **高清封面**：只在完整播放器显示当前封面时请求；侧栏和背景用普通图。网易云默认接口需要一次跨域 HEAD，QQ、酷狗和酷我的已识别地址可直接转换。未识别的地址、加载失败或超时继续显示普通图。本地逐曲用 `coverHD` 指定，省略时使用 `cover` 或内嵌缩略图。`fullPlayer: false` 不输出高清候选、解析模块或完整播放器资源；平台细节见[封面配置](../src/config/README.md#封面音量和播放模式)。
- **渲染**：M3 卡片风格播放器（专辑封面、歌曲信息、进度条、播放/上一首/下一首/音量控制）；
- **零额外负担**：仅在全局 `musicConfig.enable` 且本 widget `enable: true` 时动态加载；
  样式是一份带内容哈希的独立文件 `/shell-styles/music-sidebar.<hash>.css`，
  同样只在开启时输出和引用（见 `docs/on-demand-loading.md` §3 L3 的全站变体）；
- **页面范围**：全页面通用，挂载于持久侧栏中，Swup 导航不中断播放。

---

## 9. 音乐配置示例

在 `sidebarConfig.components` 中启用已有条目，避免重复添加。再按[播放器配置指南](../src/config/README.md#侧栏音乐启用契约与四种模式)设置 `musicConfig.enable` 和数据源。

```ts
{ type: "music", enable: true, slot: "top" }
```

---

## 10. SidebarTOC — 当前文章目录

- **数据源**：当前文章的 Markdown headings，由页面布局传给 SideBar，再透传给 `SidebarTOC`；
- **渲染**：`WidgetLayout` + 内嵌 `<table-of-contents>` 自定义元素及 `TocList` 原子，内容区限制为视口内高度（`max-height: calc(100dvh - 15rem)`）并独立滚动，平滑高亮当前阅读位置（M3 tonal pill 状态）；
- **页面范围**：默认使用 `pages: ["post"]`，侧栏位于 Swup 容器外，目录内容与当前锚点状态由既有 Swup 同步逻辑维护；
- **移动端互补**：桌面端（≥ 1024px）呈现本组件，移动端与平板端则自动切换由右下角悬浮控制流中的 `FloatingTOCPanel` 提供大纲抽屉（详见 `docs/fab-system.md`）。

---

## 11. Series — 系列列表

- **数据源**：`src/utils/content-utils.ts` 的 `getSeriesCatalog()`（系列实体）+ `getListedPostsList()`（统计每系列篇数与最近更新时间）；
- **渲染**：`WidgetLayout` 外壳 + 复用数据驱动的 `CategoryList` 原子（书册图标、系列名称和数量徽标），按最近更新降序；超出 `collapseAfter`（默认 5）时在卡片底部给出「查看全部系列」入口指向 `/series/`；
- **开关**：受 `src/config/seriesConfig.ts` 的 `enable` 门控——关闭时连取数都跳过，且不产出任何 DOM；站点没有任何系列实体时同样不渲染（零额外负担）；
- **页面范围**：默认条目 `pages` 覆盖常规内容页，不含 `"series"` 自身页面（避免系列页上重复列出系列）。

---

## 12. 新增 widget 的设计约束

1. **外观语言**：优先复用既有原子——`MetaIcon`（单图标徽标）、`Chip` / `Button` / `Card`、`WidgetLayout`（标题外壳）、`AccentBar`；不要自创新的徽标/容器风格；
2. **外壳取舍**：无标题的短消息类不用 `WidgetLayout`；有明确"分组 + 列表"语义的（分类/标签/统计），以及音乐等需要统一侧栏标题的有机体使用；
3. **取数**：一律走 `utils/content-utils` 或独立 utils（如 `site-stats`），组件内不直接 `getCollection`；多页面共享的重计算（如总字数）要备忘化；
4. **文案**：标题与标签用 `i18n(I18nKey.*)`，新增 key 必须补全 `src/i18n/languages/` 全部 10 种语言；
5. **默认关闭**：新 widget 的默认条目 `enable: false`，保证存量站点 DOM 零变化；
6. **文档同步**：`sidebar-system.md` §7 总览表 + 本文件补一节；新增 organism 同步更新 `atomic-structure.md` §6 的清单与数量。
