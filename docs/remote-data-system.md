# Shirone 远程数据与扩展基础设施规范 (Remote Data System)

> **状态**：正式规范（Frozen Specification）  
> **适用范围**：全站所有涉及外部网络请求、远端 API、构建期数据抓取、运行时客户端拉取与未来字体远程子集化分析的统一契约。  
> **核心原则**：严格遵循「零额外负担」原则——当功能禁用或未配置时，保证**零外部网络请求、零占位 DOM、零性能损耗、零主包体积膨胀**。

---

## 1. 架构定位与双平面模型

Shirone 将全站所有远程数据流严格划分为两个独立的物理平面：

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ 1. 构建期快照平面 (Build-time Snapshot Plane)                            │
│    - 典型场景：Bangumi / Bilibili 追番数据抓取、构建期全量字符集分析      │
│    - 链路：CLI/CI → Remote API → Schema 校验与清洗 → JSON 快照 → Astro 构建 │
│    - 约束：纯静态化、严禁运行时轮询、私密凭据仅限 Node 构建环境               │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│ 2. 运行时按需平面 (Runtime On-Demand Plane)                               │
│    - 典型场景：Meting 侧栏音乐歌单、Twikoo 评论按需加载、第三方搜索/统计    │
│    - 链路：用户交互/视口触发 → Client Island → Remote Data Client → 状态管理│
│    - 约束：必须支持 AbortController 取消、请求去重、Swup 页面切换代际隔离     │
└─────────────────────────────────────────────────────────────────────────┘
```

两平面严禁混淆职责：**构建期快照不得泄漏任何 Token 到浏览器；运行时按需平面不得阻塞首屏 SSR 渲染。**

---

## 2. 通用网络与请求契约

全站所有需要发起网络请求的模块（无论客户端还是 Node 脚本），必须统一遵循以下核心规范：

### 2.1 请求生命周期与代际保护
1. **超时熔断**：每个请求必须设定显式 `timeout`（客户端按需平面默认 ≤ 8s，构建期 API 默认 ≤ 15s），超时必须使用标准 `AbortSignal.timeout()` 或 `AbortController` 彻底终止底层套接字。
2. **Swup 站内导航代际保护（Generation Lock）**：
   - 客户端发起的异步请求必须绑定当前页面代际 ID（`generation`）。
   - 当 Swup 触发 `content:replace` 或页面切换时，尚未返回的旧页面请求必须被自动 `abort()`；若请求已在链路中无法取消，返回时检测到代际过期必须丢弃响应，**严禁跨页面回写 DOM 或污染新页面状态**。
3. **并发去重（In-flight Deduplication）**：
   - 同一 URL 与参数的并发请求必须共享同一个 `Promise`，防止短时间内高频触发多个相同请求。
   - 多订阅方共享请求时应按消费者计数：单个订阅方中止只取消自身，全部订阅方中止时才中止底层共享请求；已全部中止但 Promise 清理尚未完成的 entry 不得被新订阅方复用，且注册 `abort` 监听后必须立即复查一次 `signal.aborted`。

### 2.2 响应校验与字段白名单
1. **HTTP 状态与 Content-Type**：必须显式验证 `response.ok` 与符合预期的 `Content-Type`（如 `application/json`）。
2. **Schema 安全解析**：必须对返回数据做运行时 Schema 验证（或字段白名单清洗），过滤非法字段与未知超长字符，保证进入 UI 组件的数据完全类型化且不可变。
3. **响应体体积上限**：客户端单个 JSON 响应体不得超过 512KB；构建期 API 响应体不得超过 5MB。

### 2.3 失败降级与重试机制
1. **指数退避重试**：网络抖动时允许最多重试 1 次，重试间隔须采用指数退避（Backoff），严禁死循环重试。
2. **静默降级原则**：
   - 音乐：远端 API 失败时，无感降级为本地曲目（`src/data/music.ts`），绝不破版。
   - 番剧：抓取失败或返回空列表时，默认保留上一次成功的版本化快照（`snapshot.keepLastValid`；`anime:sync` 跳过覆盖、打印警告并以退出码 0 结束，设为 `false` 关闭保护）或显示友好空状态。
   - 评论：服务不可用时，优雅提示并提供重试入口，不得影响文章主体渲染与滚动。
   - 动态（Memos 公开源，`momentsConfig.provider` 为 `memos` / `mixed` 且 `resolveMomentsMemosOptions()` 返回非空时启用）：
     - **重试边界**：4xx、非 JSON `Content-Type`、JSON 解析失败、缺少 `memos` 数组的响应结构以及超过 512 KB 预算均不重试；网络错误、5xx 和内部超时（8s）允许退避重试最多 1 次；调用方主动 `abort()`（含 Swup 切页与组件卸载）绝不重试。
     - **回退与降级**：`mixed` 或 `memos` 且 `fallbackToLocal: true`（默认）时，本地动态作为 SSR 初始内容与兜底——后台拉取期间不遮挡本地列表，失败时已有本地条目则静默保留本地；只有完全无可展示内容且拉取失败时才显示本地化错误空态与重试按钮（`fallbackToLocal: false` 时构建期不注入本地列表，直接等待远端或展示错误重试）。

---

## 3. 字体子集化与远程数据的边界规范

字体系统（`docs/font-system.md`）涉及字形提取与子集压缩，针对远程数据的介入，制定以下铁律：

### 3.1 默认离线输入原则
- 默认情况下，字体子集化只能使用**本地确定性输入**：
  1. `src/content/` 下全部 Markdown / MDX 文章正文；
  2. `src/i18n/languages/` 下全部 10 种语言词典；
  3. `src/config/` 中的站点名称、描述、导航等静态配置；
  4. 通用基础标点与高频字符集。

### 3.2 远程数据参与子集化的边界
- 字体子集化会读取远端文本，但仅限一类数据：Meting 云端歌单的曲目标题，
  且必须同时满足 `allowRemoteText` 为 `true`、`musicConfig.enable` 为真、
  provider 为 `meting` 或 `mixed`。除此之外不发起任何远程请求。
- **番剧名称、动态内容等其余远端数据不得参与字体子集化。** 它们要先通过独立的数据拉取
  命令（如 `pnpm fetch:remote-data`）抓取并清洗为版本化的本地 JSON 快照
  （如 `src/data/snapshots/*.json`），子集化脚本只读取落盘快照。
- 该抓取的失败只产生告警并退化为仅使用本地文本，不会中断构建。

---

## 4. 安全、隐私与脱敏规范

1. **凭据安全**：API Key、Private Token、Webhook Secret 等必须通过服务端环境变量（`process.env.*`）传递，**严禁直接暴露在客户端代码、公开配置或 Git 提交中**。
   - **浏览器端配置 props 序列化边界**：随 Astro island props 传入客户端的 URL（如 `momentsConfig.memos.apiUrl` / `assetBaseUrl`）会直接写入 SSR HTML。此类运行时公开读取配置只面向匿名公开端点，resolver 必须拒绝携带 basic auth（`user:pass@`）或凭据类查询参数（`token`、`access_token`、`api_key`、`secret`、`password` 等）的 URL，使其短路为 `null`，不得把 token 发给浏览器。
2. **URL 脱敏**：请求日志、错误堆栈和控制台警告中，必须对包含 `access_token`、`secret`、`password` 等 Query 参数的 URL 统一执行正则表达式脱敏。
3. **零追踪原则**：不引入未经用户许可的第三方重型追踪脚本。

---

## 5. 目录与分层规划（供未来统一重构参考）

当未来全站全面抽取通用远程数据工具层时，推荐按以下结构统一组织，避免在各个组件内各自实现 `fetch`：

```text
src/utils/remote-data/
  client.ts          # 统一 fetch 请求执行、超时与 AbortSignal 管理
  cache.ts           # 内存 LRU 请求缓存与并发去重
  errors.ts          # 结构化错误类型，不硬编码 UI 文案
  lifecycle.ts       # 代际计数器与 Swup 路由切换自动取消
  policy.ts          # 白名单策略与响应体预算
  index.ts           # 导出统一 client 接口
```

---

## 6. 验收与质量基准

任何基于本规范新增或接入的远程数据模块，必须通过以下验收清单。以下状态只记录仓库中真实存在、可复现的验证，已覆盖范围与剩余边界分开说明。

- [x] **开关短路测试**：当 `enable: false` 时，构建产物中 0 请求、0 相关 DOM、0 额外依赖。
  - 构建产物审计：`pnpm check:remote-data-disabled` 使用 `tests/fixtures/content/remote-disabled` 内容仓覆盖（`music.enable=false`、`comment.enable=false`、`umami.enable=false`，并显式关闭番剧 provider）同步 `src/user/user-config.ts`，执行 `astro build --outDir .shirone/verify/disabled-dist` 构建 47 页，然后扫描全部产物 HTML/JS/CSS；脚本在 `finally` 中恢复 `src/user/user-config.ts`。实测通过：47 HTML、224 JS、24 CSS，无音乐/评论 provider 运行时 chunk 或样式，无 `data-music-player`、`sidebar-music-player`、`data-comment-section`、`data-shirone-umami` 等 DOM 标记，也无 `/assets/music/`、`.lrc` 或 provider 脚本 URL 引用（审计前会剥离 `<pre>`/`<code>` 代码示例，避免把文章中的配置文档误判）。评论 provider 组件被 `CommentSection.astro` 动态引用时 Rollup 仍会生成孤立 chunk，`src/integration/index.ts` 的 `createCommentProviderPlugin` 与 `src/config/integrationsConfig.ts` 的 `isDisabledCommentBundleFile` 按当前生效 provider 剔除；`tests/remote-data-disabled-audit.test.mjs` 固定审计规则与代码示例豁免。
  - 浏览器运行态：`pnpm test:remote-data-disabled` 在同一 fixture 下运行 `music-widget`、`umami`、`comments`、`waline` 四个 Playwright spec，实测 37 passed / 48 skipped（启用态专属用例按配置跳过）。原先因本地配置启用音乐而跳过的 `tests/site/music-widget.spec.ts` “default-disabled site emits zero music DOM, CSS, JS chunks, and media requests” 现实际运行，断言无音乐 DOM、样式、播放器/歌词/封面请求；Umami、评论与 Waline 的禁用态用例同样运行，断言无 analytics/评论 DOM、样式与外部请求。CI 的 `build` job 运行 `pnpm check:remote-data-disabled`，`comment-tests` 矩阵新增 `remote-disabled` 模式运行 `pnpm test:remote-data-disabled`。
  - 既有 resolver 证据保留：Umami 默认关闭时不输出 analytics DOM、样式、脚本或请求（`tests/site/umami.spec.ts`）；评论默认关闭时 Twikoo、Giscus、Waline 均无 DOM、样式或外部请求，`resolveCommentOptions` 对未启用/缺配置返回 `null`（`tests/site/comments.spec.ts`、`tests/site/waline.spec.ts`）；音乐 `resolveMusicOptions` 在未启用或无有效曲目时返回 `null`，番剧 provider 关闭时 `getAnimeList` 返回空列表（`tests/site/music-core.spec.ts`、`tests/site/anime-source.spec.ts`）。
  - 环境限制与未证明边界：构建审计是静态扫描产物文件，不是把生产预览服务器放进浏览器做网络捕获；浏览器用例运行在 Playwright 默认的 Astro dev server，不是 `astro preview` 的 `dist`。共享客户端基础设施 `config.*.js` 与 `translation.*.js` 仍包含所有配置默认值与文案（例如 `musicConfig` 默认 Meting 配置、评论 provider 默认 URL、音乐 i18n 文案），这是 `@/config` barrel 与 i18n 打包结构导致的基线 chunk，不包含可选功能运行时 DOM/请求；若要求关闭态共享 chunk 中连默认配置字符串也不存在，需要重构配置 barrel/按需拆分，本次未做。`public/` 下的静态文件（如 `public/assets/music/**`）会被 Astro 原样复制到 `dist/`，关闭态页面不引用、不请求它们，审计只验证引用与运行时 chunk。Markdown 内容驱动的 GitHub 卡片等不经过 `enable` 开关，仍按内容触发请求，不在此项覆盖范围内。
- [x] **断网降级测试**：在完全无网络连接状态下运行 `pnpm build` 与启动站点，页面必须正常渲染且无未捕获异常。
  - 构建：在无外部网络的 Linux 用户命名空间中执行 `unshare -rn bash -lc 'cd /home/youxi/project/Shirone && pnpm build'`，退出码 0，生成 47 页、Pagefind 索引 22 页并通过字体检查。
  - 运行时：`tests/site/offline-fallback.spec.ts` 在 Playwright 中阻断全部非 localhost 请求，访问 `/about/`、`/posts/guide/`、`/`；GitHub 卡片降级为 SSR 链接且 `data-github-state="error"`，正文与顶栏搜索入口正常渲染，未捕获 `pageerror`。
  - 环境限制：离线构建命令依赖 Linux 非特权用户命名空间，Windows 开发机与 CI 未接入该步骤；运行时用例是在浏览器层阻断外网（DEV 服务器），不是把生产预览服务器放入无网命名空间后再执行浏览器测试。
- [x] **Swup 代际切换测试**：在弱网慢速请求未完成时快速点击站内导航，旧请求必须被成功中断，新页面不受旧请求影响。
  - 已实测：`tests/site/markdown-runtime.spec.ts` 的 “aborts an in-flight GitHub request when Swup replaces the page” 用门控路由保持 `api.github.com` 请求未返回，`swup.navigate` 跳转后断言请求 `signal` 触发 abort，新页面无 GitHub 卡片，放行迟到响应后无 `pageerror`。
  - 边界：Waline 运行时也在 `disconnectedCallback` 中递增 `generation` 并 abort 请求（`src/utils/waline-runtime.ts`），对应 `tests/site/waline.spec.ts` 的真实 Swup 重挂载与迟到 SDK 用例需要启用 Waline 配置才会运行，默认配置下自动跳过，本次未实测该 provider 的启用态路径。
- [x] **Moments Memos 数据源短路、降级与竞态测试**：默认 `provider: "local"` 不传入 `remote` prop、不请求 Memos 也不加载适配器 chunk；启用态验证字段过滤与降级恢复。
  - Node 单元测试 `tests/moments-memos.test.mjs`（由 `checks` job 的 `node --test "tests/**/*.test.mjs"` 执行）：覆盖 `local`/关闭/非法 URL/内嵌凭据短路、`pageSize` 归一与 `assetBaseUrl` 双版本推导、HTML 转义与 `http(s)` 链接白名单、日志脱敏、`PUBLIC`/`NORMAL`/顶层（非空 `parent` 过滤）过滤、新旧附件路由（`/file/attachments/` 与 `/o/r/`）、合并排序、并发去重与部分中止、全部中止后不复用已中止 entry、5xx/内部超时重试与 4xx/非法 JSON/结构异常不重试、流式与 `Content-Length` 双重 512 KB 预算。
  - Playwright 启用态 `tests/site/moments-memos.spec.ts` + 内容覆盖 fixture `tests/fixtures/content/moments-memos`：CI 在浏览器回归矩阵的 `moments-memos` 模式（`.github/workflows/ci.yml`）中同步 fixture 并运行，用 `page.route` mock API 与图片路由，覆盖公开顶层过滤与 HTML 转义、新版附件图片真实加载、搜索联动、503 重试与 Retry 按钮恢复、Swup 切页中止底层请求且迟到响应不回写。该 spec 同时被默认样式分片自动发现，在默认 `local` 配置下运行其「本地零 Memos 请求与适配器加载」用例。
  - 环境边界：浏览器用例使用 Playwright dev server 加网络 mock，不连接真实 Memos 实例；Mock 地址与版本路径契约以 Memos 官方 API 文档核对。
- [x] **静态类型与代码质量**：通过 `npx.cmd astro check`、`pnpm.cmd exec biome ci ./src`。
  - 本地通过 `pnpm exec astro check`（0 errors，2 hints）、`pnpm exec biome ci ./src`（退出码 0，3 条既有 warning 均位于未改动文件）、`pnpm type-check`（仅保留文档中记录的 `src/content.config.ts` TS9013 例外）与 `pnpm check:manifest`。
