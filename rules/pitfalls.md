# 踩坑记录

> 本文档记录 Shirone 开发过程中踩过的坑、根因与正确做法。
> 每踩一个新坑，在此追加一条，避免团队重复踩。
> 配套文档：`rules/project-rules.md`（项目规则）、`docs/m3e-standard.md`（组件标准）。

---

## 1. Svelte 5 与 Astro 集成

### 1.1 cssHash 按文件名会导致 SSR/客户端样式丢失

**现象**：Svelte 组件移动目录后，SSR 渲染的 scope 哈希与客户端水合后的哈希不一致，样式丢失。

**根因**：Svelte 5 默认 `cssHash = hash(filename)`，同一组件在 SSR（源路径）与客户端（构建路径）拿到的 filename 可能不同。

**解法**（已落地）：`astro.config.mjs` 的 svelte 集成里改为基于 CSS 源码哈希，与路径无关：

```js
svelte({
    compilerOptions: {
        cssHash: ({ css, hash }) => `svelte-${hash(css)}`,
    },
}),
```

**教训**：不要回退到默认 filename 哈希。

---

### 1.2 Svelte 组件在 Astro 纯 SSR 下不水合

**现象**：Svelte 组件（如 `onerror`、`onclick`、事件监听）在 Astro 纯 SSR（无 `client:` 指令）下不生效。

**根因**：Astro 纯 SSR 只输出静态 HTML，不注入水合脚本。

**解法**：
- 需要交互就加 `client:load`（立即水合）或 `client:only="svelte"`；
- 纯展示组件（Avatar/Skeleton/AccentBar/Card 等）可接受纯 SSR 渐进增强，无需水合。

**注意**：Card 原子作为 Astro 容器（`<Card>...</Card>`）纯 SSR 渲染正常，children snippet 会被正确填充。

---

### 1.3 Svelte scoped 样式压过 Tailwind 类

**现象**：给 Svelte 原子传入 Tailwind 工具类（如 `hidden`、`flex`、`inline-block`）不生效，布局错乱。

**根因**：Svelte scoped 样式自带 class 哈希，specificity 为 `0,2,0`（如 `.m3-card.svelte-xxx`），而 Tailwind 工具类为 `0,1,0`。scoped 样式优先级更高。

**解法**：先确认组件是否应提供正式 prop/variant；仅当调用方 `class` 是明确的公开覆盖 API、且 Svelte scope 稳定压过普通工具类时，才使用 Tailwind `!`（important）前缀。完整准入条件、注释与测试要求见 `rules/css-important.md`。

**实际案例**：
- 文章页标题 AccentBar：`hidden md:inline-block` → `!hidden md:!inline-block`（否则移动端竖线不隐藏）；
- Navbar 用 Card 原子作容器：`flex` → `!flex`（否则 Card 的 `display: block` 压过 flex，子元素纵向堆叠错乱）；
- Navbar 顶部无圆角：`rounded-t-none` → `!rounded-t-none`。

**教训**：**任何** Svelte 原子作容器时，检查其 scoped 样式里的 `display`/`position`/`overflow` 是否与传入工具类冲突，冲突处一律加 `!`。

---

### 1.4 Astro 作用域 CSS 里的 `.dark &` 不匹配

**现象**：Astro 组件 scoped style 里写 `.dark &` 选择器命中不了。

**根因**：Astro 会给 `.dark` 也加 scope 属性，导致选择器变成 `.dark[data-astro-xxx] &`，实际 DOM 的 `.dark` 没有该属性。

**解法**：用 `:global(.dark) &` 代替 `.dark &`。

**关联**：Svelte 组件（如 Skeleton）在 Astro 组件里要用 `:global()` 选择器才能命中其内部元素。

### 1.5 @iconify/svelte 图标在 Astro 纯 SSR 下渲染空白

**现象**：Svelte 原子（如 IconButton）在**无 `client:*` 指令**的 Astro 页面（TopAppBar / Profile / 文章页）中，`icon` prop 渲染的图标消失，按钮只剩空圆。

**根因**：`@iconify/svelte` 的在线 `Icon` 组件靠运行时 `loadIcon`（浏览器 API）加载图标数据；SSR 无 hydration 时数据永远为 null → 渲染空，还可能在客户端请求 Iconify API。`atoms/display/Icon.svelte` 是构建期把用到的图标摇成一棵小树、SSR 直出 svg，无此问题。

**解法**：
- 静态 SSR 场景：一律用 `<Icon icon="prefix:name" />`（`atoms/display/Icon.svelte`，别名 `@iconify/svelte`），**禁止**直接导入 `@iconify/svelte/dist/Icon.svelte` 这类在线组件；
- 需要水合的 Svelte 场景：同一个 `Icon.svelte` 照样可用，它经 `OfflineIcon` 消费虚拟模块 `virtual:shirone-icons`，禁止业务组件直接导入在线 Iconify 组件；
- 新增或改名图标后确认图标名真实存在（图标集合会自动重算）。无效图标名只会得到一条警告并渲染为空，不会让构建失败，所以必须自己修正，不能依赖网络回退；主题自身 `src/` 下的无效图标名由 `tests/local-icons.test.mjs` 拦截；
- 组件 scoped CSS 里 `> :global(svg)` 会强制覆盖 children 图标的尺寸（如强制 24px 覆盖调用方 `text-[1.25rem]`）——尺寸规则只应作用于 `icon` prop 模式的图标容器（`.m3-icon-button__icon`），children 图标尺寸由调用方 class 控制。

**防回归**：`tests/site/icons.spec.ts` 断言真实页面（首页/侧栏/文章页）SSR 输出 svg 可见，并检查初始页面不请求 Iconify API；静态场景改回 `icon` prop 或交互场景绕过离线包装都会变红。

---

### 1.6 Svelte 5 unused-CSS 分析剥离条件类选择器

**现象**：`class:m3-tooltip--top={cond}` + 字面类名选择器 `.m3-tooltip--top { ... }` 的规则不出现在编译产物里，样式静默失效。日历组件也踩过同款（`{@const}` 块里的 class 指令被误判 unused，整段规则被注释掉）。

**根因**：vite-plugin-svelte 的 unused-CSS 分析对部分条件类写法误判为未使用并剥离——字面类名选择器（非 `&` 拼接产生）尤其容易中招。

**解法**（已验证）：
- 模板类名统一用 **template-literal class**：`class={`m3-tooltip m3-tooltip--${variant}${cond ? " m3-tooltip--top" : ""}`}`，不依赖 class 指令；
- CSS 选择器用 stylus `&` 拼接形态（`&--top`、`&--open`），与组件 class 绑定同源；
- 改完遍历 `document.styleSheets` 确认规则真实存在，再测行为。

---

### 1.7 Svelte 模板注释必须用 `<!-- -->`，`{/* */}` 会直接 parse error

**现象**：在 Svelte 模板（markup）里写 `/* 注释 */`（无花括号），注释文本被渲染进 DOM；改成 `{/* 注释 */}` 后反而编译报 `Unexpected token`（svelte 5.56.8，js_parse_error）。

**根因**：本项目 svelte 5.56.8 的模板解析对 `{/* */}` 不识别（实测 `compile('<div>{/* a */}</div>')` 即失败）。

**解法**：模板里的注释一律用 HTML 注释 `<!-- ... -->`（支持多行）；`/* ... */` 风格注释只放在 `<script>` / `<style>` 块内。

---

### 1.8 不能从子组件根（class 透传）做后代选择器：父组件 scope 类不在其上

**现象**：`<Card class="anime-section">` 包内容，样式写 `& .anime-list { display: grid }`（编译为 `.anime-section.svelte-父xx .anime-list.svelte-父xx`）——规则静默失效，`display:grid` 从未生效，列表全宽单列堆叠。单类规则（`&__tools` 等）不受影响，只有**从 Card 根出发的后代选择器**失效（番剧页布局 bug 的根因）。

**根因**：class 透传后落在 Card 模板内的根元素上，该元素带的是 **Card 的 scope class**（`svelte-pl9i7u`），不是父组件（AnimeSection）的 `svelte-1ds0vm7`，父样式选择器永远匹配不上。

**解法**：
- 单类规则（`&__xx`）照常写；
- 需要后代/子级选择器时，把宿主类放到模板内的真实元素上（如内层 `<div class="anime-section">`），或用 `:global(.宿主类)` 声明跨边界（容器查询宿主即用此法：`:global(.anime-section){container-type:inline-size}`）；
- 跨组件边界覆盖子组件内部类，统一 `:global(.子类)`，规则集中在布局拥有方（见 AnimeSection 的 list 模式）。

---

### 1.9 npm 包模式下 dev 的依赖预打包绕过 overlay

**现象**：包模式项目 `astro dev` 的水合文案回落英文（`Search`、`1 friend`），同一页的 SSR 与 `astro build` 却是中文。

**根因**：`@components/…`、`@/config/…` 在包模式解析到 `node_modules`，Vite 依赖扫描器把它们当第三方依赖预打包；预打包不走插件管道，`shirones:overlay` 从未生效，island 读到包内默认配置。`astro build` 不预打包，所以只有 dev 不一致。

**解法**：包模式下把 `ALIAS_NAMESPACES`（由 `src/integration/aliases.ts#THEME_ALIASES` 派生）写进 `optimizeDeps.exclude`；源码模式不需要。回归见 `tests/paths.test.mjs` 的 `prebundleExclude`。

---

### 1.10 Tooltip 气泡挂到 body，在原生模态 `<dialog>`（showModal）里会被 top layer 遮挡

**现象**：`<Tooltip>` 在侧栏正常弹出，但放进用 `Dialog`（内部调用 `showModal()`）打开的弹窗里后，气泡 DOM 存在、`--open` 类与 `opacity` 也生效，页面上却看不见；用 `document.elementFromPoint` 命中的是弹窗内部元素而不是气泡。

**根因**：`Tooltip.svelte` 在 `onMount` 把气泡节点移动到 `document.body` 并靠 `z-index` 定位；原生 `showModal()` 的 `<dialog>` 渲染在浏览器 **top layer**，普通文档流里的元素无论设多大 `z-index` 都在它下面。Playwright 的 `toHaveCSS("opacity", "1")` 只查自身样式，不会发现被顶层遮挡。

**解法**：原生模态弹窗内的覆盖层或提示，直接渲染在弹窗组件 DOM 内部（绝对定位在被覆盖区域内部，不走 `document.body` 挂载），或复用弹窗内可见的结构内组件。若断言弹窗内覆盖层未被遮挡，断言它位于弹窗内部（`el.closest("dialog")` 非空）且尺寸/矩形与目标容器吻合，不要只断言 `opacity`。

---

## 2. CSS / Stylus

### 2.1 Stylus 嵌套同名子元素会拼错类名

**现象**：`&__cover` 里再写 `&__cover-mask` 会编译成 `__cover__cover-mask`。

**根因**：Stylus 的 `&` 引用完整父选择器，同名前缀二次拼接。同类问题：`&--top` 里嵌套 `&__tip` 会拼成单类名 `.m3-tooltip--top__tip`（修饰符与元素合并，丢失后代关系）。

**解法**：把 `__cover-mask`、`__cover-arrow` 等放到 `&__cover` 同级，不要嵌套在 `&__cover` 内；修饰符块内的子元素选择器用完整类名 + 空格（`.m3-tooltip--top .m3-tooltip__tip`）或 `& .m3-tooltip__tip`，不要用 `&__tip`。

---

### 2.2 禁止硬编码色值 / 圆角 / 时长

**现象**：硬编码 `text-black/90`、`bg-black/60`、`transition: all 0.3s` 等，深浅色切换不统一。

**解法**：一律引用语义令牌：
- 文字：`text-90` / `text-75` / `text-50` / `text-30` / `text-25`（基于 on-surface 系，见 main.css）；
- 卡片：`var(--card-bg)` / `--float-panel-bg`；
- 圆角：`var(--radius-large)` / `--shape-corner-*`；
- 动效：`--m3e-duration-*` + `--m3e-easing-*`。

**唯一例外**：图片上的覆盖层（banner credit、头像 hover 遮罩、ImageWrapper 暗角、封面触摸箭头）必须用固定黑/白，保证在任意图片上可读。

---

### 2.3 iframe 的 color-scheme 收窄会让 Chromium 强制铺深色画布

**现象**：站点处于亮色模式、浏览器/系统偏好为暗色时，giscus 评论区的 iframe 区域整块变黑（评论卡片本身仍是亮色），与亮色卡片背景割裂（Shirone#80）。

**根因**：`Giscus.astro` 外壳曾经写 `.giscus-frame { color-scheme: normal }`。giscus 自带的 `default.css` 声明的是 `color-scheme: light dark`，主题样式内联在页面后面，`normal` 覆盖掉了它，等于把 iframe 收窄成 light-only。Chromium 对「只声明 light、但用户偏好暗色」的 iframe 会强制绘制不透明深色画布（保护性背景，giscus#675 同类问题），而 iframe 内部画布本来是透明的。

**解法**：外壳声明 `color-scheme: light dark`（与第三方默认一致），iframe 画布保持透明，留白透出卡片底色，内部配色仍由 `data-theme` 自绘。验证方式：亮色站点 + `emulateMedia({ colorScheme: "dark" })`，`.giscus-frame` 的计算值必须是 `light dark`。

**通用教训**：给第三方 iframe 加 `color-scheme` 只能放宽不能收窄；`normal` 不是「不表态」，而是「只支持 light」。

---

### 2.4 内联 Stylus 的注释里不能写反引号

**现象**：给 `Waline.astro` 的样式加了一行引用类名的注释，类名用反引号包起来；开发服务器随即把整个评论区渲染为空，日志报 `emoji is not defined`。

**根因**：`Waline.astro` 与 `Twikoo.astro` 把 Stylus 源码写在 frontmatter 的 JS 模板字符串里，再交给 `stylus.render()` 在构建期编译。注释里的反引号会提前结束模板字符串，其后的样式被当作 JS 求值；`${` 同样会触发插值。

**解法**：内联 Stylus 的注释和取值中不写反引号与 `${`，引用类名直接写纯文本。改动后至少在开发服务器打开一次启用该 Provider 的页面，确认评论区与内联样式都已输出。

---

### 2.5 Stylus 内置 `min()`/`max()` 会把 CSS `calc()` 当数值比较

**现象**：在 Svelte `<style lang="stylus">` 里写 `width: max(0px, calc(var(--x) - 0.5rem))`，Vite 预处理阶段报 `cannot coerce calc(...) to unit`，组件编译失败，Playwright 等到 webServer 超时。

**根因**：Stylus 自带 `min`/`max` 数学函数（`stylus/lib/functions/index.styl`），解析参数时尝试做单位比较；CSS `calc()` 不是 Stylus 可强制的单位。

**解法**：用 `unquote("max(0px, calc(var(--x) - 0.5rem))")` 原样透传给 CSS；`calc()` 与 `var()` 混用时统一走 `unquote()`，不要直接写进 Stylus 函数调用。改完可用 `stylus.render()` 单独编译 `<style>` 快速验证，避免白等 dev server。

---

### 2.6 Stylus 把空格斜杠语法的 `rgb(r g b / alpha)` 编译成不透明 `#hex`

**现象**：在 `.ts` 内联 Stylus 字符串里写 `border: 1px solid rgb(0 0 0 / 0.32)`，编译产物变成 `border: 1px solid #000`，透明度丢失变成纯黑线。

**根因**：Stylus 自带颜色解析器对现代空格+斜杠语法的 `rgb()` 解析会丢掉 alpha 分量并输出十六进制颜色字面量；逗号分隔的旧写法或未知函数（`color-mix(...)`）不会被同样改写，但 `unquote()` 最稳妥。

**解法**：半透明黑白色叠加用 `unquote('rgb(0 0 0 / 0.32)')` 原样透传；内联 Stylus 改完用 `stylus.render()` 直接检查编译后的 CSS 值，不要只看源码。

---

### 2.7 Stylus 把嵌套 `:is()` 里的伪类逗号拆成带父前缀的新分支

**现象**：在 `.music-player` 块内写 `.music-player__cover:is(:focus-visible, :active, [data-pressed])`，编译结果变成 `.music-player .music-player__cover:is(:focus-visible, .music-player :active, .music-player [data-pressed])`——`:active` 与 `[data-pressed]` 分支内部多出祖先选择器，永远匹配不到元素，且规则不报错、静默失效。

**根因**：Stylus 的选择器解析器把 `:is(...)` 括号内的逗号当成选择器列表分隔符，对以伪类 `:` 开头的后续分支自动拼上外层父选择器。

**解法**：在 Stylus（尤其是嵌套块内）避免写含伪类/复合选择器逗号列表的 `:is()`；直接写成顶层的普通逗号分隔选择器（如 `.a:focus-visible, .a:active, .a[data-pressed]`）。改完用 `stylus.render()` 检查 `:is(...)` 括号内是否出现了父类名。

---

## 3. 组件结构

### 3.1 不要用整个 `<a>` 包卡片

**现象**：卡片外层是 `<a>`，内部又有链接（标题、封面、分类），导致非法嵌套 `<a>` 套 `<a>`。

**解法**：卡片用 `<article>` + 多个独立 `<a>`（PostCard 原子已如此实现）。

---

### 3.2 原子 / 分子禁止跨层与业务副作用

- 原子不得 import 任何组件，只消费 token；
- 分子禁止 import 有机体；有机体间禁止平铺互相引用；
- 跨目录引用一律 `@components/<层>/<文件>`，禁止 `../../` 相对链；
- 数据获取（pagefind、`getListedPosts`）、持久化（localStorage）属于有机体；原子/分子不做。

详见 `docs/atomic-structure.md`。

---

### 3.3 整体替换型配置（`nav-bar.yaml`）不会继承功能开关

**现象**：双仓模式下把 `config/moments.yaml` 改成 `enable: false` 后，顶栏与移动端抽屉仍然显示「动态」，点进去跳 `/404/`。

**根因**：关闭的功能靠页面里的 `Astro.redirect("/404/")` 拦住，而入口的隐藏原先只写在默认导航结构的 `...(momentsConfig.enable ? [...] : [])` 分支里；内容仓的 `config/nav-bar.yaml` 是**整体替换**，条目根本不经过那些分支，于是「功能关了、入口还在」。

**解法**：把「功能关闭 = 入口消失」收敛到解析层统一执行 —— 默认结构与内容仓声明式条目汇合后过一遍 `pruneUnavailableNavLinks()`（`src/utils/nav-utils.ts`，路由表在 `src/config/navBarConfig.ts`），按站内路由裁掉死链，空掉的下拉分组一并隐藏。回归见 `tests/nav-utils.test.mjs` 与 `tests/site/top-app-bar.spec.ts`。

**通用教训**：新增「整体替换」型配置领域时，默认结构里按 `xxx.enable` 写的条件分支无法自动继承；关闭状态影响面覆盖的所有消费方（导航、侧栏 `pages`、FAB、页脚）都要在解析层或渲染层显式尊重开关。

---

## 4. 内容插件（rehype/remark）

### 4.1 rehype 插件改动不热更新（构建期缓存）

**现象**：改了 `src/plugins/**/*.mjs`（如 File Tree 或 GitHub 卡片），dev server 页面 HTML 不变；即使重启 dev server，插件新增的 class 或 DOM 结构仍可能没有出现。

**根因**：rehype/remark 插件在 Markdown 编译期运行，Astro 的内容数据存储缓存了编译结果。只修改插件或样式文件不一定使文章内容缓存失效，因此新 CSS 可以已经加载，而页面仍使用旧 HTML。

**解法**：停止 dev server，优先删除 `.astro/data-store.json`，再重启：

```powershell
Remove-Item -LiteralPath ".astro\data-store.json" -Force
pnpm.cmd astro dev --port 4321
```

若问题还包含 Svelte scope hash 或 Vite 产物不一致，再按 §6.4 清理 `node_modules/.vite` 和整个 `.astro`。不要把修改文章正文当作正式的缓存刷新方案；它只能用于临时确认缓存判断。

**验证技巧**：直接检查插件预期生成的稳定 class、属性或 DOM 结构是否出现在页面中。若新 CSS 已生效但新 class 不存在，优先判断为 Markdown 内容缓存，而不是继续调整选择器。

---

### 4.2 fetch 必须检查 response.ok

**现象**：GitHub 卡片在 API 返回 403（限流）时显示 `NaN` / `Description not set`，而不是错误提示。

**根因**：`fetch(...).then(r => r.json())` 不检查 `response.ok`，403 的错误 JSON 被当成功数据解析，`data.forks` 是 undefined → `Intl.NumberFormat.format(undefined)` → `NaN`。

**解法**：
- 检查 `response.ok`，非 2xx 抛错走 catch；
- 加 AbortController 超时，防请求悬挂；
- catch 里替换为明确的错误文案。

**附加**：未认证的 GitHub API 按 IP 限流（60 次/小时），测试中务必 mock（`page.route`）避免 flaky。

### 4.3 AbortController 超时不能当作 Swup 取消

**现象**：GitHub API 超时后，卡片一直保留 `fetch-waiting` 和 `aria-busy="true"`，SSR 仓库链接也无法回到可用状态。

**根因**：超时和 Swup 内容替换都通过同一个 `AbortController` 触发 `AbortError`。如果 catch 只判断 `signal.aborted`，就会把超时误判为正常的旧页面清理。

**解法**：为超时单独记录 `timedOut` 标记。仅在请求确实失败或超时且卡片仍连接到文档时设置错误状态；Swup 取消的旧卡片不再修改 DOM。超时和非 2xx 响应都必须收起动态字段并保留 SSR 链接。

---

### 4.4 Markdown 扩展 DOM 存在但样式消失，不一定是缓存

**现象**：Skills 等普通内容正常，但 About 页的 GitHub 卡片只剩无样式链接；检查 HTML 时 `.card-github` 节点仍然存在。

**根因**：rehype 插件负责生成 DOM，`src/styles/markdown-extend.styl` 负责扩展卡片样式，两者是独立链路。若 `src/components/content/Markdown.astro` 遗漏全局样式导入，插件仍会生成正确 HTML，但卡片视觉完全丢失。这种情况清浏览器缓存不会解决。

**解法**：
- `Markdown.astro` 必须保留 `<style lang="stylus" is:global>` 对 `markdown-extend.styl` 的导入；
- 先区分“DOM 未生成”和“CSS 未命中”：前者查插件与 Astro 内容缓存，后者查样式入口、全局作用域和 computed style；
- 回归测试不能只断言 `.card-github` 存在，还要断言关键计算样式，例如 `display: block` 和无下划线链接。

---

### 4.5 Tailwind Typography 会介入 Markdown 小组件的内部布局

**现象**：Markdown 小组件已经命中自己的 CSS，但 `ul`/`ol` 仍出现意外的 margin 或 padding；提高组件选择器权重后计算样式仍不改变。File Tree 曾把嵌套目录设为 `padding-inline-start: 8px`，浏览器实际仍得到 Typography 注入的约 `1.625em`。

**根因**：`Markdown.astro` 的根容器带有 `.prose`，`@tailwindcss/typography` 会为正文列表、标题、链接等后代生成排版规则。同时 `src/styles/markdown.css` 通过 `@import ... layer(components)` 接入；当冲突规则处于不同 cascade layer 时，层顺序先于选择器 specificity 决定胜负，所以继续堆叠 class 不一定有效。

**解法**：

- 对拥有完整内部排版的生成式组件，在组件根节点添加 `not-prose`，明确退出 Typography 管理；
- 组件 CSS 继续显式声明其根列表与嵌套列表的 `margin`、`padding`、`list-style`，不要依赖浏览器或 prose 默认值；
- 只有正文型扩展继续继承 `.prose`；不要为了对抗 layer 使用 `!important`，也不要无止境提高选择器权重；
- 在 SSR 单元测试中断言 `not-prose` 输出，在 Playwright 中断言关键 computed style 和无横向溢出。

**排障顺序**：先看 DOM 是否为新版本，再看规则是否已进入样式表，最后看 computed style 的实际获胜声明。DOM 旧走 §4.1；规则缺失查样式入口；规则存在但值被覆盖才查 Typography、cascade layer 与 scope。

完整契约见 `docs/markdown-extensions.md`。

---

### 4.6 页面级 Markdown CSS 不能依赖 `?url` 静态导入或预渲染后的 `import.meta.url`

**现象**：树语法的 CSS 已从 `markdown.css` 移出，普通文章也没有对应的 `<link>`，但开发工具仍会请求 `trees.css?url`；改用 `import.meta.url` 读取同一份 CSS 后，开发环境正常，`pnpm.cmd build` 却在 `dist/.prerender` 下报源文件不存在。

**根因**：Astro 页面中的静态或动态 `?url` 导入会进入浏览器可见的 Vite 模块图，在开发期仍可能形成 URL 模块请求，因此不满足未命中语法的零资源请求。静态预渲染会把服务器模块放入 `dist/.prerender`，使相对 `import.meta.url` 不再指向仓库中的 `src/styles`。

**解法**：
- 对纯 SSR、会影响布局且需要随 Swup 页面离开的样式，在服务器端按特征快照读取 CSS 源文件，并只在命中页 `<head>` 输出带 `data-swup-optional` 的内联 `<style>`；不要为加载 CSS 新增客户端脚本。
- 服务器读取源码时使用 `resolve(process.cwd(), "src/styles/...")`。构建命令必须从仓库根目录执行；不要把预渲染模块路径当作源码定位依据。
- `updateHead.persistTags` 必须同时排除 `link[data-swup-optional]` 与 `style[data-swup-optional]`，否则离开命中页后内联规则会遗留在持久外壳中。
- 回归测试同时断言普通文章没有目标 CSS/JS 请求和可选样式节点，命中页只有一个样式节点且 computed style 生效；最后执行 `pnpm.cmd build` 覆盖预渲染路径。

**教训**：`?url` 没有插入 stylesheet 并不等于没有网络负担；开发期的 URL 模块请求同样属于未命中语法的额外成本。路径方案必须同时经过 dev、Swup 和静态构建验证。

---

### 4.7 按页样式测试的“普通文章”基线可能本身命中待迁移语法

**现象**：为新的 Markdown 语法添加“普通文章无可选样式”断言时，起始页已经存在目标 `data-swup-optional` 样式块，导致禁用态断言失败；此前未按页拆分的全局 CSS 会掩盖这个错误的测试前提。

**根因**：运行时测试中的路径常量可能因历史命名或最初的演示页面用途被误认为普通 Markdown 页面。迁移某个语法后，该页面自身的特征快照开始正确触发对应样式包，测试失败并不表示 Swup 的样式持久化规则有误。

**解法**：

- 每个语法的禁用态测试使用明确的 `*_FREE_POST_PATH`，并选择经内容检查确认不含该语法的文章；
- 保留已有测试的基线，除非它们也需要证明不命中同一个语法，避免无关路径替换扩大回归面；
- 失败时先检查目标页的 `remarkPluginFrontmatter.markdownSyntaxes` 和实际 Markdown 内容，再检查 `<head>`、Swup 生命周期与请求记录。

**教训**：测试基线是资源隔离契约的一部分。变量名中的 `PLAIN` 不足以证明页面没有命中待测语法。

---

### 4.8 Swup 样式回归夹具不能混入无关的外部运行时

**现象**：目标语法页同时包含 Mermaid、GitHub 卡片等额外运行时；卡片请求失败后，从该页面返回基线页的 Swup 导航可能无法收敛，掩盖了实际已正确注入和移除的可选样式。

**根因**：页面级样式迁移测试需要只验证一个语法包的生命周期，但复杂演示页会同时启动网络请求和其他页面运行时。它们的失败、重试或销毁时序会扩大测试的不确定性。

**解法**：为每个语法同时维护经过内容检查的 `*_FREE_POST_PATH`，并让往返两端都避开无关的网络组件与重型运行时；复杂综合演示页保留给组件自身的集成测试。

**教训**：Swup 回归夹具不仅要“不命中待测语法”，还要隔离与该生命周期断言无关的运行时副作用。

---

### 4.9 第三方 Markdown 集成可能在特征快照前改写节点

**现象**：共享 Remark 处理器的 fenced code 探测单测通过，但 Astro 页面中的 `remarkPluginFrontmatter` 仍未标记 Expressive Code，按页样式包因此没有注入。

**根因**：第三方集成可能在 Astro 的内容处理链中先消费或改写节点；独立处理器与页面渲染链并不一定保留相同的中间节点类型。

**解法**：保留共享特征探测，并为受集成处理顺序影响的 Expressive Code 使用独立的构建期源 AST 探针。该探针复用 Markdown 指令及代码语法归一化，排除 Mermaid、file-tree 与 code-tree；路由只消费其结构化结果，不得回退为正文正则或运行时 DOM 探测。

**教训**：特征探测新增后必须验证最终 `remarkPluginFrontmatter` 和 `<head>` 输出，不能只依赖独立处理器单测。

---

### 4.10 Node 原生 TypeScript 测试不会隐式加载 JSON 模块

**现象**：在 Astro/Vite 中可用的 JSON 默认导入，被 Node 的 `node --test` 直接执行时以 `ERR_IMPORT_ATTRIBUTE_MISSING` 失败。

**根因**：Vite 会处理 JSON 模块导入；Node 的原生 ESM 加载器要求每个 JSON 导入显式声明模块类型，二者的默认行为不同。

**解法**：供 Node 直接执行的 `.ts`/`.mjs` 工具模块统一写成 `import manifest from "./manifest.json" with { type: "json" };`。不要只依赖 Astro 开发服务器或构建通过来证明独立工具可运行。

**教训**：共享构建期工具新增 JSON 依赖后，至少运行一次对应的 Node 单测或脚本入口。

---

### 4.11 嵌套代码块不能同时触发容器语法和 Expressive Code

**现象**：`code-tree` 内的 fenced code 同时被记录为 `code-tree` 与 `expressive-code`，使文章额外注入 Expressive Code 的页面级样式包。

**根因**：共享 AST 遍历按节点类型标记普通 code fence 时，没有排除已被容器语法拥有的子节点；同一个源节点因此落入两个互斥的语法分类。

**解法**：探针标记普通 fenced code 前，检查其父节点是否为 `code-tree` 容器；容器内部代码只记录为 `code-tree`。源 AST 回退探针使用相同排除条件，并保留两条回归用例。

**教训**：语法快照应记录最终 DOM 所有权，而不是只按 AST 节点类型累加；嵌套语法必须明确分类优先级。

---

### 4.12 `.mjs` 的同名 `.d.ts` 不会自动成为 TypeScript 模块声明

**现象**：TypeScript 文件从 `./module.mjs` 导入类型时，即使目录中存在 `module.d.ts`，Astro check 仍报告该类型不是模块导出成员。

**根因**：带扩展名的 ESM 导入按实际 `.mjs` 模块解析，TypeScript 不会把同名 `.d.ts` 自动当作其声明覆盖；该行为与无扩展名模块解析不同。

**解法**：为 `.mjs` 运行时模块提供同名 `.d.mts` 声明，并让 TypeScript/Astro 消费者使用显式 `.mjs` 导入；简单局部数据契约也可在消费者中声明最小结构类型。不要为了仅有的类型信息改变可被 Node 直接执行的运行时导入。

**教训**：新增 Node 原生可执行的 `.mjs` 工具模块后，必须运行 Astro check 验证 TypeScript 消费端，而不只运行 Node 单测。

---

### 4.13 KaTeX 渲染器与页面 CSS 必须使用同一版本

**现象**：`\boxed` 方框、`\neq` / `\notin` 否定符号和 `\vec` 箭头错位（issue #44）。

**根因**：`rehype-katex@7` 使用 KaTeX 0.16，而页面从顶层 KaTeX 0.18 导入 CSS。新版本重命名了 `vbox`、`thinbox`、`overlay` 等内部 class，旧 HTML 无法匹配新 CSS。

**解法**：顶层 `katex` 依赖与 `rehype-katex` 实际解析的版本保持一致，升级时同步检查渲染器、CSS 和字体；不要用主题 CSS 修补第三方版本错配。源码与 npm 包模式均消费这组依赖。

**防回归**：`tests/plugins/markdown/katex-version.test.mjs` 比较两条解析路径的实际版本；`tests/site/math.spec.ts` 检查 issue 中公式在直接加载和 Swup 导航后的计算样式与方框尺寸。

## 5. 测试

### 5.1 主题初始化后要等过渡收敛

**现象**：断言 computed 样式拿到动画中间帧的 rgba 混合值。

**根因**：主题引擎写入 `--mc-*` 后组件颜色带 transition。

**解法**：`openTestPage` 里已等待 `--mc-primary` 写入 + 350ms；视觉回归用 `emulateMedia({ reducedMotion: "reduce" })` 折叠动画。

---

### 5.2 axe 扫描要防「假通过」

**现象**：主题未应用、动画未收敛时扫描，可能漏报或误报。

**解法**：
- 断言页面确实处于目标模式（`document.documentElement.classList.contains("dark")`）；
- 等待 `onload-animation` 全部收敛（opacity 1）；
- 真实页面的 GitHub 卡片 API mock 固定响应，避免骨架屏误报。

---

### 5.3 视觉截图命名去掉平台后缀

**现象**：`toHaveScreenshot` 生成 `xxx-win32.png`，跨平台 CI 不一致。

**解法**（已落地）：`playwright.config.ts` 里：

```ts
snapshotPathTemplate: "{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}{ext}",
```

**注意**：黄金截图默认不入库（`.gitignore` 忽略 `tests/site/visual.spec.ts-snapshots/`），新环境首次需 `--update-snapshots` 生成。

---

## 6. 环境与命令

### 6.1 PowerShell 中文乱码

**现象**：PowerShell 读中文文件、写中文提交信息乱码。

**解法**：
- 读中文文件前 `[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)`；
- 写含中文文件用 `[System.IO.File]::WriteAllText(path, content, [System.Text.UTF8Encoding]::new($false))`；
- 提交信息含中文/引号时，写临时文件 `git commit -F`，避免命令行转义问题（直接 `git commit -m "中文 \"引号\""` 会被 PowerShell 转义搞乱）。

---

### 6.2 一律用 npx.cmd / npm.cmd / pnpm.cmd

系统 PowerShell 禁脚本执行，裸 `npx` / `pnpm` 可能失败，统一用 `.cmd` 后缀。

---

### 6.3 npm 的「Unknown project config」警告可忽略

`npx.cmd xxx` 常带 stderr 警告 `npm warn Unknown project config "manage-package-manager-versions"`，导致 `[exit code: 1]`。这是 npm 无关警告，不是命令失败——判断成败以 stdout 的实质结果为准（如 `0 errors`、`N passed`）。

---

### 6.4 改了 Svelte 组件样式不生效？先清 vite 缓存

**现象**：改了 Svelte 组件（如 Tooltip）后，页面上同一组件内 root 与子元素的 scope hash 不一致（`svelte-a` vs `svelte-b`），或新 CSS 规则不在产物里；重启 dev server 也无效。

**根因**：Astro dev 的 vite 模块缓存（`node_modules/.vite`）残留旧编译产物，新编译的 DOM 与旧编译的 CSS scope 对不上。

**解法**：删 `node_modules/.vite` + `.astro` 后重启 dev server。

**验证技巧**：怀疑样式未生效时，先遍历 `document.styleSheets` 确认规则存在、并比对元素 scope 属性是否一致，再决定清缓存还是查选择器。

---

## 7. 相册系统

### 7.1 受保护相册的布局必须和普通相册保持一致

**现象**：相册解锁后看起来不像普通相册：出现固定网格、空列、横图像竖图一样被限制，或解锁前后的容器背景/内边距冲突。

**根因**：`public/images/albums/<id>/info.json` 的 `layout` 同时传给锁定前的 `ProtectedAlbum` 和解锁后的 `AlbumGallery`。示例相册曾误写为 `"grid"`，而普通相册使用 `"masonry"`，导致解锁后切换成另一套布局。外层容器又曾按锁定态永久去掉背景和内边距，进一步放大了差异。

**解法**：
- 瀑布流相册明确写 `"layout": "masonry"`；只有确实需要等宽网格时才使用 `"grid"`；
- 解锁后的内容必须复用同一个 `AlbumGallery`，不要为受保护相册复制一套画廊 CSS；
- 外层受保护容器只在仍包含 `.password-gate` 时取消背景/内边距，解锁后恢复普通相册容器；
- 回归测试必须在输入正确密码后断言 `album-gallery--masonry`、图片方向和容器样式。

**教训**：保护机制只负责隐藏/解密数据，不应改变相册展示契约。

### 7.2 本地相册文件名会影响顺序、标题、标签和 URL

**现象**：文件名包含 SHA 哈希、混用 `1.webp` / `d1.webp` / 无规律前缀时，页面显示标题不可读，排序难以预测；批量改名后若没有沿用扫描器排序，图片顺序会改变。

**根因**：本地相册扫描器直接使用文件 basename 生成 `AlbumPhoto` 的 `alt`/`title`，并用 `localeCompare(..., { numeric: true })` 排序；basename 中的下划线还会被解析为标签。文件名也是公开图片 URL 的一部分。

**解法**：
- 本地相册图片使用统一的零填充编号，如 `01.webp`、`02.webp`；`cover.webp` 必须保留；
- 批量重名前先统计实际图片数量，不要假设数量；
- 按扫描器的完整排序函数生成映射，先临时改名再改最终名，避免 Windows 文件名冲突；
- 若需要语义标题，使用明确的 basename，并确认下划线后的片段确实应该成为标签；
- 重命名后检查所有代码/测试/文档中的具体文件 URL，并运行相册回归测试。

**教训**：相册文件名不是只影响磁盘可读性的内部细节，它是内容元数据和路由资源的一部分。

---

## 8. 本地资产流水线

### 8.1 `/_image/?href=/@fs/...` 是开发期协议，不是可持久化 URL

**现象**：直接访问 Astro 生成的 `/_image/` 地址时报 `MissingSharp`，或者把其中的 Windows 绝对路径误认为生产站点泄漏了错误资源地址。

**根因**：Astro dev 用 `/_image` 路由和 `/@fs` 标识读取工作区文件，并调用 Sharp 转码。这是内部协议；Sharp 未安装、原生包未正确解析或 dev server 未重启都会使该路由失败。

**解法**：
- `sharp` 保持为项目直接依赖，安装或锁文件变化后重启 dev server；
- 配置只保存源资产路径，组件通过 `resolveImageAsset()` / `getImage()` 产生 URL；
- 禁止在配置、内容、测试快照中保存 `/_image`、`/@fs` 或绝对磁盘路径；
- 最终结论以 `pnpm.cmd build` + production preview 为准。

### 8.2 原图、派生图和构建缓存不能混放

**现象**：优化后的临时图片散落在根目录或原图目录，`git status` 出现大量二进制文件；删掉原图后旧缩略图仍被页面引用。

**根因**：没有区分可编辑源文件、可重复生成的派生文件和框架缓存，也没有让生成器负责过期产物清理。

**解法**：
- 原始资产放 `src/assets/` 或 `public/images/`；
- 可重复生成的公开派生图放 `public/assets/<domain>/`，忽略目录内容并只跟踪 `.gitkeep`；
- 生成器必须幂等、跳过有效输出并删除孤立产物；
- `.astro/`、`dist/` 和 Lighthouse 报告始终保持忽略；
- 完整目录契约见 `docs/asset-pipeline.md`。

### 8.3 本地音乐封面必须在服务端解析后保留到客户端数据

**现象**：配置了本地封面，但播放器显示空白、远端封面或未经优化的原图。

**根因**：字符串相对路径没有进入 Astro 资产管线，或者 Meting 返回的数据在客户端合并时覆盖了已解析的本地 `cover` / `srcset`。

**解法**：服务端先用 `resolveImageAsset()` 解析本地封面并生成 64/128 像素候选，再把完整封面字段传给客户端；合并远端歌单时，本地配置优先。测试既要断言图片可见，也要断言 URL 来自 `/_astro/` 或图片服务且初始页面没有 Meting 请求。

---

## 9. 移动端布局与盒模型自适应

### 9.1 网格隐式轨道与原生输入框内在尺寸引发移动端溢出

**现象**：在移动端窄屏视口（如 375px、360px、320px）下，门控卡片或弹窗内的表单输入框和提交按钮无法随父容器收缩，宽度固定在特定像素（如 282.5px），导致输入框右侧边框与尾部图标超出卡片容器边界被裁切，或撑大页面产生水平滚动条。

**根因**：
1. 容器声明了网格布局但未显式定义列模板，浏览器生成隐式轨道，其尺寸默认为内容最大尺寸；
2. 网格项的最小宽度默认为自动，阻止容器向内收缩到内容尺寸以下；
3. 原生输入框标签未声明完全占满宽度，浏览器根据默认内在宽度（约 20 字符宽度）参与父级内容尺寸计算，加上前后图标、间距和内边距后形成固定下限；
4. 连锁反应导致声明了占满宽度的提交按钮被一同撑大，在卡片隐藏溢出的作用下右侧被切除。

**解法**：
- 表单网格必须显式声明列模板并允许收缩：`grid-template-columns: minmax(0, 1fr)`；
- 网格项必须显式覆盖默认限制：`min-width: 0`；
- 通用输入原子组件根元素与内部原生输入框必须声明 `width: 100%` 与 `min-width: 0`，切断原生内在尺寸对外部布局的干扰。

**防回归**：在 `tests/site/post-encryption.spec.ts` 等测试中对移动端窄屏视口进行断言，验证输入框与按钮计算宽度与表单容器完全一致，且页面整体无任何水平滚动。

---

## 10. 页面切换与文档布局宽度

### 10.1 滚动条有无会改变整页宽度：纯色背景切页横移

**现象**：纯色背景（`wallpaperMode: "none"`）下站内切换页面时整页会左右抖一下（Windows Chrome 约 15px）；Banner 模式下完全正常。

**根因**：
1. `#main-layout` 是 `w-full` 的绝对定位容器，宽度取自初始包含块，因此经典滚动条出现/消失时整页宽度整体变化一个滚动条宽度；
2. Banner 模式下 `#top-row` 的 `calc(var(--banner-stage-height) - 4.5rem)` 加上 `#main-layout` 的 `top: var(--banner-content-top)` 让文档恒高于视口，滚动条常驻，所以看不出问题；
3. 纯色模式隐藏 Banner 后文档高度只剩内容，`/categories/`、`/tags/`、文章页等短页没有滚动条；
4. `#page-height-extend`（`h-[300vh]`）在 `visit:start` 显示、`visit:end` + 200ms 隐藏，用来防止切页时滚动位置跳变，副作用是在切页边界强制开关滚动条，于是每次导航都横移一次（短→长在点击瞬间，长→短在到达后）。

**解法**：`html { scrollbar-gutter: stable }`（`src/styles/main.css` base 层）常驻预留滚动条槽位，布局宽度与滚动条状态解耦。语义上正好是「有内容可滚动才显示滚动条」：Banner 模式与所有长页与今天逐像素一致，短页不显示滚动条、只留 15px 空槽位。`#page-height-extend` 不用动——它只决定抖动发生的时刻，不是根因。

**为什么不用 `overflow-y: scroll`（滚动条常显）**：短页会多出一条无意义的滚动条，实测其轨道色与页面底色差 (2,11,3)——而空槽位本就显示页面底色，顶栏右上角 15×64px 的差异也只有这一量级（暗色实测 Δ≤0.5，无可见差异）。常显滚动条还会让所有页面永远损失一条滚动条的宽度感。代价：旧版 Safari（< 18.2）忽略 `scrollbar-gutter`，退回原行为（无回归）；macOS 默认覆盖式滚动条，本来就不受影响。

**不要顺手把满宽图层往槽位里撑**：顶栏、纹理画布这些满宽 fixed 图层的盒子宽度就是初始包含块宽度，槽位在盒子之外。直接加负 `margin-inline-end` 会连内容一起推出去（顶栏右侧图标组会横移 15px，反而是新的抖动）。真要像素级对齐，得改成「伪元素画 surface 并单独延伸」，收益只有上述 Δ≈2 的色阶，不值得。

**延伸**：以 `body.style.overflow = "hidden"` 锁定页面滚动的代码（代码树全屏、Mermaid 全屏）必须走 `src/utils/scroll-lock.ts`，不得内联直接改。该工具**不能**用 `window.innerWidth - documentElement.clientWidth` 判断是否需要补偿：槽位预留生效时该差值在锁定后会变成 0，但布局宽度根本没变，补偿会把 `#top-row` 白窄 15px（1265 → 1250）。正确做法是用 `body` 的 border box 宽度锁定前后各测一次，只在真的变宽时补等量内边距。补偿只覆盖 `body` 内容盒内的常规流元素（`#top-row`、顶部栏），绝对定位的 `#main-layout` 只能靠槽位预留兜底。

**防回归**：`tests/site/layout-stability.spec.ts`（覆盖槽位预留、长短页宽度一致、长/短页双向导航、壁纸模式切换、页面滚动锁、无槽位时的补偿）。注意 Playwright 默认带 `--hide-scrollbars`，滚动条宽度为 0 时该契约完全不可观测，spec 必须显式关掉该默认参数。

---

## 11. npm 包模式的依赖归属

### 11.1 「能不能解析」和「会不会被发现」是两件事

**现象**：想把 `@iconify-json/*` 从 peer 依赖下沉成 `shirones` 自己的依赖，这样用户 `package.json` 里就不用列图标集。把包从 `devDependencies` 挪进 `dependencies`、删掉 `package.manifest.json` 的 `extraDependencies` 条目，一切静态检查全绿，但真按包模式装出来，每个图标都抛 `Unable to locate the "material-symbols" icon set!`。

**根因**：`astro-icon` 有两个独立环节，容易被「依赖解析」的直觉混为一谈：

1. **文件解析** —— `loadCollectionFromFS` 用 `import-meta-resolve` 从 `process.cwd()` 往上找 `<set>/icons.json`。pnpm 严格布局下**这条是通的**：主题自己的依赖装在
   `.pnpm/<pkg>@<ver>/node_modules/`，与主题源码同级，Node 向上走一级就命中。实测（真实 tarball 安装后调用 astro-icon 的 loader）确认解析成功。
2. **集合发现** —— `detectInstalledCollections(root)` 读的是**用户项目的 `package.json`**，只收集其中声明过的 `@iconify-json/*`；`include` 只能往这个列表里补 `["*"]`，**不能把列表外的集合加进来**。下沉依赖后用户 `package.json` 里没有这些条目，发现列表为空，虚拟模块导出 `{}` —— 文件明明在盘上，图标却一个都不渲染。

**解法（演进，非一步到位）**：

- **短期**：`@iconify-json/*` 留在 peer 依赖里。`package.manifest.json` 的 `extraDependencies` 也不要因「主题自己 import 了」就删——真正判断某个包该放哪，按「谁需要发现它」而不是「谁能 import 它」。
- **终局（已落地）**：彻底删掉 `astro-icon`，改由 `vite/icon/collections.ts` 用
  `createRequire(import.meta.url)` 在**包内部**解析并摇出小集合，`Icon.svelte` +
  `@shirone/iconify-offline` 消费。这条链路没有发现环节，所以四个图标集现在是
  shirones 的普通 `dependencies`，用户 `package.json` 里一个都不用写。
  `src/icons/*.svg` 的 `local` 集合也由同一模块接管（`collectLocalIcons`），
  `Icon.svelte` 对裸名回退 `local:` 前缀以保持 astro-icon 时代的调用写法。
  代价是放弃 astro-icon 的 symbol/use 复用——实测全站 HTML 只涨 0.65%
  （去重本来就是每页的，跨页重复它也没解决），为这一点在 Svelte SSR 里自建
  注册表不值得。顺带 `tsconfig.json` 给 `@iconify/svelte` 加了指向主题
  `Icon.svelte` 的 path，否则 TypeScript 会解析到真包的废弃签名，28 个
  `.astro` 调用点全报 ts(2322)。

**教训（可迁移）**：pnpm 的严格布局下，「主题的依赖在主题内部能不能解析」和「消费方要不要在别处查它」是两个问题，且只有读消费方源码才能知道后者。any 依赖下沉前，先确认消费方是按文件系统走还是按清单查——按清单查的（`astro-icon` 查用户 `package.json`）永远下不去，除非把消费方换掉。

**验证方式**：不要用「`astro check` 过了 + `check:package-manifest` 过了」当下沉的证据。必须真装一次：流水线 `pnpm templates && pnpm build` 产出 tarball → 临时目录 `pnpm add file:…` → `shirones init` → `pnpm build` → 数 `dist/` 里 svg 是否渲染、数据量是否符合预期。本仓库 `icons.spec.ts` 的 5 条用例中 4 条在干净 `work` 分支上也会因 `networkidle` 点击超时而失败，**不能**用它单独证明回归；要和未改动提交跑同一 spec 对比。

### 11.2 并发跑多个重型构建会把验证阶段打成假失败

**现象**：流水线 `validate` 的 dev-server 冒烟阶段报 `[ERROR] transport invoke timed out after 60000ms` 并 `dev server returned 500 for /`，同一批日志里 `astro build` 却刚成功。

**根因**：`validate`、`override-test` 和 Playwright 各自要起 Astro dev/build，各自峰值 3–6 GB。2 核 8 GB 上并行跑，cgroup 先 OOM kill 掉其中一两个，剩下的看起来像是代码坏掉。

**解法**：这几个步骤**串行**跑，每步单独占满内存；同时跑两个必假阳性。判断「是不是我的改动引起的」—— 同一条命令在未改动提交上再跑一遍，结果一致即为环境问题。


### 11.3 `astro check` 不检查 `.svelte`，必须单独运行 `svelte-check`

**现象**：`Icon.svelte.d.ts` 曾把 `Icon` 声明成 Svelte 4 的
`SvelteComponent<IconProps>`；`astro check` 报 0 errors，而 `svelte-check` 在 64 个
`.svelte` 文件里报 164 条「not assignable to parameter of type `Component<…>`」——
也就是每一个 `<Icon>` 调用点。

**根因**：`astro check` 不会替代 Svelte language server 的类型检查。实测在 `.svelte`
里写 `const bad: number = "x"`、在 `.astro` 里写
`<Icon icon={123} notARealProp="x" />`，`astro check` 都仍是 0 errors。

**现状与门禁**：仓库将 `svelte-check` 固定为 devDependency（当前 4.7.7）；CI 用
`pnpm exec svelte-check --tsconfig ./tsconfig.json`，默认阈值就是 error，只有错误会让
它非零退出。不要再加 `--threshold error`：4.7.7 搭配 TypeScript 6 时该参数会直接抛
`Debug Failure. False expression: parameter should have errors when reporting errors`，
与代码无关。不要改回未固定的 `pnpm dlx`：那会临时联网解析工具版本，且锁文件无法
复现它。

**判断**：改 `.svelte` 或 `.svelte.d.ts` 时，`astro check` 通过**不构成**类型验证证据；
须同时运行上述固定版本的 `svelte-check`。旧的 28-error 宽限基线已过时，不能据此放行新错误。

### 11.4 Playwright 测试不在 CI，回归只能靠源码级契约兜住

**现象**：`1cd5466` 的图标迁移漏了 4 个跨行 `<Icon name=…>` 标签，导致文章卡片箭头、
相关文章条目箭头、系列卡片箭头在 `dist/` 里是空节点。这类遗漏 `icons.spec.ts` 覆盖不到
（它只检查顶栏、社交链接、复制按钮、FAB），而 `astro check` 又看不到属性名。

**根因**：`playwright.config.ts` 写死 `channel: "chrome"`，且 `ci.yml` 没有 `pnpm test`，
所以浏览器测试只能手工跑。

**解法**：对「属性名换掉会导致静默空渲染」这类问题，用**源码级契约测试**兜：
`tests/icon-call-site-contract.test.mjs` 扫描每个 `.astro`/`.svelte`，屏蔽注释与字符串
字面量后断言 `<Icon>` 带 `icon` 且不带 `name`。这比 Playwright 更早、更便宜，且
`icons.spec.ts` 只能作为渲染质量的补充。

**教训**：源码级契约测试的关键是**先屏蔽注释与字符串**。第一版没屏蔽，
`Icon.svelte` 自己的 deprecation 文案、JSDoc 里的 `<Icon … />` 示例全被当成调用点，
67 个假阳性——一条没人看的测试比没有测试更糟。

### 11.5 包发布流水线会重建 `workspace/`，必须核对同步的源码提交

**现象**：运行模板、打包和验证步骤后，产物看起来像是源码改动没有生效；手工放入
`workspace/` 的文件也消失了。

**根因**：发布流水线的模板同步步骤会整体重建 `workspace/`：从配置的源码仓库与 ref
同步到临时目录，再复制进 `workspace/` 并移除 `.git`。因此手改 `workspace/` 会被覆盖，
而包验证实际使用的是所配置的仓库/ref，不一定是正在开发的那条分支。

**解法**：先用 `workspace/.synced-sha` 确认本次包构建实际同步的提交。要验证尚未合并的
改动时，显式设置发布流水线的 `SHIRONES_UPSTREAM_REPO` 和 `SHIRONES_UPSTREAM_REF`，再运行
模板、打包与验证；不要仅凭目录名或分支名推断产物来自哪里：

```bash
SHIRONES_UPSTREAM_REPO=<repository-url> \
SHIRONES_UPSTREAM_REF=<branch-or-commit> \
pnpm templates && pnpm build && pnpm validate
```

**教训**：跨仓验证先确认源码来自哪个 ref，再看产物数字。若 ref 不对，箭头数量或
`is:inline` 计数只能说明流水线测了另一份源码，不能作为回归证据。

### 11.6 包模式 dev 冒烟在资源受限环境中超时，结果仍属未通过

**现象**：`validate` 的 dev 冒烟曾在从 `styles/main.css` 加载模块时触发
`transport invoke timed out after 60000ms`，随后 `/` 返回 500。用户在 2 核环境报告，
单独等待约 68 秒后首页才返回 HTTP 200；完整验证超过 200 秒仍未完成。用户怀疑首次
Stylus/CSS 解析在 2 核环境中太慢，这是合理假设，但目前没有证明它是唯一原因。

**对照**：在不包含本次 PR 改动的干净上游基线上也复现了同一类失败。因此，
这次失败不能单独归因于 PR 分支；但这也**不代表冒烟通过**，更不能据此保证包模式 dev
在其他环境正常。

**结论**：将该历史 smoke 状态如实记为失败/未验证。若要确认性能原因或验证修复，需在
资源充足的环境中串行运行同一包 tarball、记录完整请求时序和日志，再与基线比较；在此
之前不要把超时称作通过，也不要断言它是上游缺陷或 fork 回归。
