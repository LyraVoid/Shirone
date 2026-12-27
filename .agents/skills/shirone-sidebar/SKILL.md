---
name: shirone-sidebar
description: Working on the Shirone mobile navigation drawer, sidebar widgets, FAB floating controls, and Swup persistent-shell synchronization. Use when changing drawer groups, selection or focus behavior, sidebar arrangement, widget page filters, FAB items, or route-reactive shell behavior.
---

# Shirone 侧栏 / FAB / Swup 持久壳

`src/components/organisms/SideBar.astro` 是纯编排容器:过滤(`enable`)→ 分栏(`column`)→ 分停靠位(`slot`)→ 经中央注册表 `componentMap` 透传配置给 widget。所有行为由 `src/config/sidebarConfig.ts` 驱动,类型在 `src/types/sidebarConfig.ts`。

## 手机导航抽屉

用户说「手机侧栏」时先核实入口。顶栏菜单对应 `src/components/organisms/SiteNavigationDrawer.svelte`，先读 `docs/sidebar-system.md` 的「手机导航抽屉与内容侧栏」。菜单改 `navBarConfig.links`，资料与插画改 `profileConfig`。修改分组时检查当前页胶囊、折叠后的焦点隔离、短屏滚动和减少动效；直达与站内跳转都要验证。运行 `tests/site/navigation-drawer-a11y.spec.ts`、`tests/site/top-app-bar.spec.ts` 和 `tests/site/a11y.spec.ts`。

## 核心红线

1. **widget 三标签 + 页面过滤**:每个 widget 条目携带 `enable`(必填)、`slot`(`top` 固定顶部 / `sticky` 跟随滚动,必填)、`column`(`primary`/`secondary`,仅双栏时生效);可选 `pages: SidebarPage[]` 控制只在指定页面显示,省略即全页显示(向后兼容)。widget 专属配置进 `SidebarWidget` 判别联合分支,不搞扁平大对象。内置 `series` widget(判别分支 `type: "series"`,`collapseAfter` 默认 5)按最近更新列出系列,超出阈值链接到 `/series/`,站点没有系列实体时不渲染任何内容,整体可用性由 `seriesConfig.enable` 门控。
2. **页面标识符以 `SidebarPage` 为权威**:`notFound`、`home`、`archive`、`friends`、`moments`、`anime`、`compass`、`skills`、`projects`、`devices`、`games`、`timeline`、`albums`、`about`、`categories`、`tags`、`rss`、`atom`、`post`、`series` 等;新增页面类时同步更新类型、侧栏过滤与相关测试。
3. **Swup 持久壳规则**:`#swup-container` 之外的元素(侧栏、TopAppBar、FAB、横幅等)不会被 Swup 重渲染。依赖当前路由的壳逻辑必须挂在 Swup 生命周期钩子(`content:replace` / `page:view`)或事件委托上;页面过滤读取 `#swup-container` 的 `data-current-page`,SSR 与 Swup 替换后都要成立。
4. **测试必须覆盖两条路径**:直接刷新加载 + Swup 站内导航,缺一不可。
5. **编排与宽度自动联动**:`arrangement: "single"`(默认,页框 85rem)/ `"dual"`(副栏接收 `column: "secondary"`,页框 96rem,≥1280px 生效,以下自动退化单栏);`side` 决定主栏物理侧。宽度由 `resolvePageWidth()` 自动解析,不提供手动覆盖。
6. **FAB 契约**:`src/config/fabConfig.ts` 的 item 支持 `devices` 设备矩阵(SSR 阶段直接输出响应式类,CLS=0)与 `pages` 过滤;评论按钮在评论系统关闭时 0 DOM;FAB 不集成音乐播放器。
7. **新增 widget**:遵循 `docs/common-components.md` 的新增 checklist,并阅读 `docs/sidebar-widgets.md` 的同类 widget 文档;可选 widget 关闭时遵循零额外负担(见 `shirone-feature` 技能)。

## 文章目录与阅读模式

修改悬浮目录或阅读工具栏前，读 `docs/fab-system.md` 的模态交互和阅读模式契约。用 `tests/site/fab-navigation.spec.ts` 验证焦点循环、背景隔离及切页清理；用 `tests/site/toc.spec.ts` 验证侧栏锚点跳转和当前项。

## 侧栏播放器

按 `docs/sidebar-widgets.md` 第 8、9 节核对已有 `type: "music"` 条目的 `enable`、`slot`、`column` 和 `pages`，避免重复挂载。再检查 `src/config/musicConfig.ts` 的总开关和数据源，音源配置见 `shirone-config`，本地曲目见 `shirone-data`。

验证 `tests/site/music-widget.spec.ts` 和 `tests/site/music-lyrics.spec.ts`：歌单与歌词共用最高 12rem 的滚动区，两个入口可直接切换和收起。无歌词时隐藏歌词入口，歌单仍可点击。直接加载和站内导航后都要确认按钮可用、播放位置保留，长歌词不会撑开侧栏。

用 `tests/site/music-full.spec.ts` 检查高清封面只在完整播放器显示当前封面时加载；切歌、手机歌词或队列切换会取消旧加载，背景仍用普通图。`fullPlayer: false` 时检查展开入口、高清候选和解析分包都不存在。

## 必读文档

- `docs/sidebar-system.md` — 编排模型、三标签、页面过滤、Swup 同步
- `docs/sidebar-widgets.md` — 内置 widget 逐个文档与配置形状
- `docs/fab-system.md` — FAB 与移动端悬浮目录架构、设备矩阵
- `docs/common-components.md` — 新增可复用组件/侧栏 widget 流程(§3.1 checklist)
- `src/pages/_AGENTS.md` — 页面层规则(thin route、SidebarPage、持久壳测试)
- `src/config/sidebarConfig.ts` — 侧栏编排配置
- `src/types/sidebarConfig.ts` — `SidebarPage` / `SidebarWidget` 权威类型

## 验证命令

`npx.cmd astro check` → 相关分片(`tests/site/fab-navigation.spec.ts`、`tests/site/toc.spec.ts`、widget 对应 spec)+ `tests/site/a11y.spec.ts` → 涉及壳状态时补 Swup 导航断言;改配置排布后跑 `tests/site/post-list.spec.ts`/相关页面 spec 确认布局。
