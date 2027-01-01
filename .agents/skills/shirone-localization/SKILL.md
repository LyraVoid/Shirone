---
name: shirone-localization
description: Configuring and authoring a multilingual Shirone blog - enabling static localization, mapping locale codes to URL prefixes, translating posts, moments, series, About, data pages, albums and UI copy, handling slugs, fallback and translation groups, and verifying SEO, feeds, llms, Pagefind search, 404 and deployment. Use when setting up languages, writing translations, localizing site data, or troubleshooting multilingual build errors.
---

# Shirone 多语言站点使用

此技能面向博客作者与站点配置者：如何开启多语言站点、写译文、覆盖各页面数据与 UI 文案、发布前检查什么。权威行为与边界见 `docs/localization.md`；文章通用 frontmatter/图片/加密规则见 `shirone-writing`，数据页字段见 `shirone-data`，站点配置总览见 `shirone-config`，内容仓路径与同步见 `shirone-content-config` 与 `shirone-content-workflow`。

## 开启与配置

配置文件位置：

- 源码模板：`src/config/siteConfig.ts`
- 内容分离（双仓）：内容仓 `config/site.yaml`，改完运行 `pnpm content:sync`
- npm 包模式：项目内 `shirone/config/siteConfig.ts`（或内容仓 YAML）；不要编辑 `node_modules/shirone/`

示例（TS/YAML 字段相同）：

```yaml
lang: en # 默认语言（字典代码）
localization:
  enable: true
  # 字典代码 → URL 前缀；默认语言必须在此列出
  locales:
    en: "/"
    zh_CN: "/zh/"
    ja: "/ja/"
  # 默认语言是否也带前缀，例如 { en: "/en/", zh_CN: "/zh/" } + true
  prefixDefaultLocale: false
```

规则：

- 支持的内置语言代码为 `src/i18n/locale-aliases.ts` 中的十种：`en`、`es`、`id`、`ja`、`ko`、`th`、`tr`、`vi`、`zh_CN`、`zh_TW`；代码与 URL 前缀可不同（如 `zh_CN` → `/zh/`），`<html lang>`/`hreflang` 自动派生为 `zh-CN`。想增加这十种之外的新语言需要开发新词典，不能只改配置。
- 每个前缀必须是单段、URL 安全字符，且不能重复、嵌套或占用保留路由（`archive`、`posts`、`_astro`、`sitemap-*`、`404` 等）；默认 locale 必须出现在 `locales`，`prefixDefaultLocale` 必须与默认 locale 是否使用 `/` 一致，否则构建失败并指出冲突双方。
- 未配置、`enable: false` 或只配置一种语言时保持单语模式：不生成语言路由、切换器、404 跳转与额外词典；所有 `i18n` 覆盖被忽略。已配置 `locales` 时其非默认语言目录不参与构建，默认语言目录（如 `zh/` 对应 `zh_CN`）归一化到根路径保留；完全未配置 `locales` 时旧嵌套目录按普通内容原样保留。
- `prefixDefaultLocale: true` 时默认语言也带前缀（例如 `/en/`），根路径输出静态跳转到默认语言前缀；为 `false` 时默认语言占用 `/`，其他语言使用各自前缀。
- 开启后所有页面生成对应语言版本：首页/分页、文章、归档、标签、分类、系列、About、Friends、Moments、Anime、Compass、Skills、Projects、Devices、Games、Timeline、Albums（含相册详情）、404，以及 RSS/Atom（`rss.xml`/`atom.xml`）、RSS/Atom 指南、`llms.txt`/`llms-full.txt`、日历数据 `widget-data/calendar.json`。
- 更改已发布的前缀或关闭多语言会让旧语言 URL 失效；如已对外发布需在托管侧配置重定向，或保留旧前缀。

## 默认中文站点怎么配

### 单语中文站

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

- 根路径 `/` 直接是中文；`<html lang="zh-CN">`，界面走 `zh_CN` 词典；无切换器、hreflang、多语言 404/词典/脚本。
- 中文文章可放 `src/content/posts/` 根目录或 `src/content/posts/zh/`；关闭多语言时默认语言目录会归一化到根 URL（`posts/zh/hello.md` → `/posts/hello/`），`en/`、`ja/` 继续被排除。
- 只有确认 `en/`、`ja/` 等译文目录已删除后才可删掉整个 `localization` 配置块；未保留 `locales` 时实现无法识别历史语言目录，会把它们当普通嵌套文章构建。
- 404、RSS/Atom、llms、sitemap、Pagefind（`zh-cn` 索引）均为中文单语产物；数据/相册/配置的 `i18n` 覆盖被忽略，基础字段直接展示。

### 中文默认 + 多语言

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

- 中文占 `/`（可放内容根或 `posts/zh/`），英文 `/en/`、日文 `/ja/`；译文放 `posts/en/`、`posts/ja/` 并用 `translationKey` 关联。
- `html lang` 为 `zh-CN`/`en`/`ja`，默认词典 `zh_CN`；数据/配置 `i18n` 以中文为基础字段，`en`/`ja` 写覆盖。
- 根 404 为中文并把 `/en/...`、`/ja/...` 未命中路径跳到 `/en/404/`、`/ja/404/`；各语言 RSS/Atom、llms、日历数据与 Pagefind 索引独立。
- 如需默认中文也带前缀（`/zh/`、`/en/`、`/ja/`），设 `prefixDefaultLocale: true`，根路径静态跳转到 `/zh/`，旧链接需配置重定向。

## 翻译文章

文章放在 `src/content/posts/`（包模式 `shirone/content/posts/`）：

```text
src/content/posts/
├── guide/index.md              # 默认语言（也可放 en/……）
├── en/hello.md                 # 语言目录：en
├── zh/ni-hao-shi-jie.md        # 语言目录：zh → zh_CN
└── ja/konnichiwa-sekai.md      # 语言目录：ja
```

- 语言目录优先于 frontmatter `lang`；都没有则归默认语言。目录名使用语言代码、URL 前缀或别名（`zh_CN` 接受 `zh`、`zh_CN`、`zh-cn`；其余语言同理）。目录与 `lang` 冲突、或 `lang` 不是受支持代码时构建报错并给出文件路径。
- 文章 slug 默认来自文件名/相对路径；不同语言可有不同 slug、`alias` 或 `permalink`，让 URL 各自本地化。译文至少翻译 `title`、`description`、正文，以及需要展示的 `tags`/`category` 等 frontmatter 字段。
- **译文组关联**：
  1. 显式写 `translationKey: greet`（所有语言版本用同一个值）——推荐，允许文件名和 slug 完全不同；
  2. 不写 `translationKey` 时，只有语言目录内相对源路径相同的文章自动关联（如 `en/auto-link.md` 与 `zh/auto-link.md`）；
  3. 两者都不满足时视为独立文章，不会出现在彼此的 `hreflang` 中。
- 同一译文组同语言重复、不同文章最终规范 URL 重复、文章路径与生成页面或语言前缀冲突时，构建失败并列出双方文件/路由；修正文件、`alias`/`permalink` 或 `translationKey`。
- 缺译时切换器仍显示目标语言链接但指向目标语言首页并标注“首页/Home”，该回退链接不进入 `hreflang`；没有真实译本的页面也不生成等价组。
- 草稿 `draft: true` 不参与生产构建；`hidden: true` 不进入首页、归档、标签/分类计数、系列卡、RSS/Atom、llms、Pagefind、sitemap 与译文等价组（直链仍可访问，且不是权限控制）；加密文章按既有隐私规则排除敏感输出。隐藏文章不会与对应译文组成公开等价组；需要保密用 `encrypted` + `password`。

### About 页面

在 `src/content/spec/zh/about.md`、`src/content/spec/ja/about.md` 放真实译文（默认语言为 `src/content/spec/about.md`）。只有对应语言文件存在时才生成该语言 About 页与 hreflang；没有译本时切换器回退目标语言首页。`about.md` 的 frontmatter/正文规则与普通页面一致。

## 翻译动态、系列与相册

- **Moments（动态）**：基础文件在 `src/content/moments/`（默认语言），译文放 `src/content/moments/zh/<同名文件>.md`、`src/content/moments/ja/<同名文件>.md`。各语言列表只选取该语言目录/`lang` 匹配的动态，同一语言内按相对文件名一一对应；某条动态缺少该语言版本时不会出现在该语言列表，也不会回退展示默认语言正文，需要完整译文请补齐对应文件。动态的草稿、加密、标签与图片规则见 `shirone-writing`。
- **Series（系列）**：系列实体在 `src/content/series/<slug>.md`，译文放 `src/content/series/zh/<同名文件>.md`、`src/content/series/ja/<同名文件>.md`，使用相同 slug 覆盖对应语言的系列标题/状态/总览（缺译时回退默认语言系列元数据）。系列索引与 `/zh/series/<slug>/` 详情页只在该语言存在已列出文章引用该系列时生成；要为某语言启用系列页，需同时提供该语言的文章译文与（可选的）系列译文文件。
- **Albums（相册）**：相册目录和照片 URL 保持同一 slug（如 `/zh/albums/AcgExample/`），在 `public/images/albums/<id>/info.json` 中加 `i18n` 覆盖 `title`、`description`、`location`、`tags`、`passwordHint`，外部照片条目的 `alt`/`title` 同样支持 `i18n`。本地照片文件名/目录扫描规则不变；隐藏相册不输出 hreflang。

## 数据页、配置与 UI 文案本地化

### 条目 `i18n` 覆盖

`src/data/` 的数据条目（friends、projects、skills、devices、games、timeline、compass、anime 等；包模式 `shirone/config/data/`，内容分离项目按内容仓数据挂载）可加可选 `i18n`：

```ts
i18n: {
  zh_CN: { title: "示例", summary: "中文摘要", desc: "中文说明", tags: ["中文标签"] },
  ja: { title: "サンプル", summary: "日本語の要約", tags: ["タグ"] },
}
```

- 未提供当前语言覆盖或字段缺失时回退基础字段；覆盖按字段浅合并（数组整体替换），只写要改的字段即可。`localization.enable` 关闭时覆盖完全忽略。
- 分类/筛选标签同理：在 `src/config/projectsConfig.ts` 等配置的 `categories` 条目或内容仓 `config/*.yaml` 数组元素上加 `i18n`（如 `{ zh_CN: { label: "主题" } }`）。内容仓 YAML 的数组是整体替换：修改数组时必须写全完整条目并保留 `i18n`。
- 站点副标题/博主简介/公告内容/llms 核心页等配置字段支持 `siteConfig.i18n`、`profileConfig.i18n.bio`、`announcementConfig.i18n.content`、`llmsConfig.corePages[].i18n` 这类覆盖，也会用于顶栏、抽屉、页脚、SEO 元数据与 RSS/Atom/llms；新配置字段是否支持以 `src/config/README.md` 与类型定义为准。

### 导航与界面文案

- 内置导航预设、顶栏、抽屉、页脚、分类栏、归档、搜索、日历、统计、音乐、评论、加密门控与原子组件文案按当前页面语言自动切换；新增功能页面需要开发侧接入（见 `shirone-i18n` 与 `shirone-localization-dev`），用户只需配置。
- 自定义 `nav-bar.yaml`（或 `navBarConfig`）中可直接用内置 `preset` 继承本地化名称，或用 `$t:<I18nKey>`（例如 `name: "$t:home"`）引用词典；普通字面量名称在所有语言保持原样。
- 想改内置界面词条（而不是改源码词典）：在 `src/config/i18nConfig.ts`（包模式 `shirone/config/i18nConfig.ts`）或内容仓 `config/i18n.yaml` 按语言覆盖 `I18nKey`：

```yaml
zh_CN:
  home: "首页"
  search: "搜索"
ja:
  home: "ホーム"
```

键名来自 `src/i18n/i18nKey.ts`；带 `{placeholder}` 的文案必须保留同名占位符（如 `{language}`、`{days}`），否则运行时会残留占位符或报错。只处理界面固定词条，不覆盖文章/数据内容。

## 语言切换、SEO、搜索与 404

- **切换器与切换动效**：位于顶栏搜索按钮右侧；无 JS 时 `<details>` 链接仍可切换；有译文时跳到译文 URL，缺译时跳到目标语言首页并带视觉标注；归档页切换保留 `category`、`tag`、`uncategorized` 查询与 hash。开启后所有站内导航与跨语言切换都无刷新（Swup），跨语种切换保持当前滚动位置、顶栏/侧栏/悬浮按钮原地保留不闪白、封面图立即显示，页面可见文字以分层的模糊到清晰魔法切换更新，并同步页面语言、导航/侧栏/页脚/悬浮按钮和搜索索引；开启系统“减少动效”或站点减少动效开关时会跳过文字动画直接切换。
- **SEO**：每个可索引页面输出自指 canonical；真实等价语言版本互指 `hreflang`，仅当存在默认语言版本时输出 `x-default`。`robots.txt`、`sitemap-index.xml` 在站点根（配置 `base` 时带 base），sitemap 只含可索引 URL；404、隐藏/重定向页面由 `noindex` 规则排除。
- **订阅与 llms**：每种语言生成各自的 RSS/Atom 文件、RSS/Atom 指南、`llms.txt`/`llms-full.txt`（启用时）与日历数据；链接和绝对地址均带语言前缀与 `base`（只拼一次），使用 `site` 配置作为域名基准。
- **站内搜索（Pagefind）**：正式部署用 `pnpm build`（构建后运行 Pagefind）；索引按 `<html lang>` 分离，某语言没有可索引文章时该语言搜索返回空结果，不会串到其他语言。跨语言切换后会重置搜索实例并使用新语言索引。
- **404**：构建根 `404.html`、`dist/zh/404/index.html`、`dist/ja/404/index.html`（有前缀语言的默认 locale 也包含）。静态托管需将根 `404.html` 作为未知路径的 404 页面；其内联脚本会按 `base` 和路径首段识别 `/zh/...`、`/ja/...` 并替换跳转到对应本地化 404，未匹配时显示默认语言 404；无 JS 时保留默认语言 404。404 页面全部 `noindex` 且不进 sitemap。
- **范围外**：远端 Memos API 动态、Anime 快照中的条目文字、音频内嵌元数据不会被自动翻译，仍显示来源语言；可改用本地数据/内容并加 `i18n`，或在数据源准备好译文。评论系统用户生成内容亦不翻译。

## 路径与双模式速查

| 内容 | 源码模板 | 内容分离（内容仓） | npm 包模式（项目内） |
|---|---|---|---|
| 站点/多语言配置 | `src/config/siteConfig.ts` | `config/site.yaml` → `pnpm content:sync` | `shirone/config/siteConfig.ts` |
| UI 词条覆盖 | `src/config/i18nConfig.ts` | `config/i18n.yaml` | `shirone/config/i18nConfig.ts` |
| 文章 | `src/content/posts/` | `content/posts/` | `shirone/content/posts/` |
| 动态/系列/About | `src/content/moments/`、`src/content/series/`、`src/content/spec/` | `content/moments/`、`content/series/`、`content/spec/` | `shirone/content/moments/`、`shirone/content/series/`、`shirone/content/spec/` |
| 数据页条目 | `src/data/` | `data/` | `shirone/config/data/` |
| 相册 | `public/images/albums/<id>/info.json` | 项目 `public/images/albums/` | 项目 `public/images/albums/` |

修改 YAML 配置或内容仓内容后先运行 `pnpm content:sync`（或 `pnpm content:validate` 预检），再构建；不要直接修改生成的 `src/user/user-config.ts`。

## 常见错误与排查

| 现象/报错 | 处理 |
|---|---|
| `unknown locale "xx" in localization.locales` | 改用受支持的十种语言代码，或由开发者新增语言模块 |
| `locales "..." and "..." both use prefix` / `conflicts with nested prefix` / 保留前缀错误 | 更换 URL 前缀或调整语言方案，确保互不重复、不嵌套 |
| `default locale "en" ... missing from localization.locales` 或 `prefixDefaultLocale` 不一致 | 在 `locales` 中加入默认语言，并让默认语言是否使用 `/` 与 `prefixDefaultLocale` 一致 |
| 内容目录与 `lang` 冲突 / `unsupported lang` | 移除冲突的 `lang` 或把文件移到匹配的语言目录；`lang` 只填受支持代码 |
| 同一译文组同语言重复 / 规范 URL 重复 | 检查 `translationKey`、文件名、`alias`、`permalink`，保证每语言每译文组唯一且路径不与页面冲突 |
| 某语言页面不存在或切换器显示“首页” | 该页面没有真实译文（About/系列/文章未提供该语言文件）；补译文文件或接受回退 |
| 数据/相册/UI 的 `i18n` 覆盖没生效 | 确认 `localization.enable: true`、语言键写成受支持代码、已同步内容仓/重启构建；关闭多语言时覆盖会被忽略 |
| 搜索无结果 | 确认用 `pnpm build` 生成了 Pagefind；目标语言没有已发布/可索引文章时返回空是预期；同时检查文章 `hidden`/`draft`/`encrypted` |
| 访问不存在路径仍显示默认语言 404 | 静态托管需把根 `404.html` 作为未知路径默认响应；直接访问 `/zh/404/` 或 `/ja/404/` 始终可用 |
| 改了 URL 前缀后旧链接 404 | 前缀变更会生成新 URL；在托管平台为旧前缀设置重定向，或恢复旧配置 |
| 关闭多语言后默认语言文章消失 | 默认语言内容若在语言目录内（如默认 `en` 的 `en/`、默认 `zh_CN` 的 `zh/`）会保留并归一化到根路径；检查是否删除了 `locales` 配置或把默认内容放进了非默认语言目录 |
| 删除整个 `localization` 配置后译文目录变成普通文章 | 关闭时保留 `locales` 仅设 `enable: false`，或先删除/移出 `zh/`、`ja/` 等译文目录再移除配置块 |
| 修改内容仓 YAML 不生效 | 运行 `pnpm content:sync`；`config/nav-bar.yaml` 归类为整体替换；数组字段需写全 |

## 发布前检查清单

1. `lang`、`localization.enable`、`locales` 与 `prefixDefaultLocale` 校验通过；`site`/`base` 正确。
2. 默认语言文字放在根内容路径或语言目录；所有译文有正确语言目录、`translationKey` 与本地化 slug；About/Moments/Series/相册按需补齐。
3. 数据页、分类、站点副标题/简介、`i18nConfig` 覆盖完整且占位符一致；导航自定义项使用 `preset`/`$t:` 或可接受的统一名称。
4. 草稿/隐藏/加密内容符合预期，没有把密码或私密内容写进公开仓库。
5. 运行 `npx astro check`（或 `pnpm check`）与 `pnpm build`（含 Pagefind）；源码/内容仓改动另跑 `pnpm content:validate`；关闭多语言场景可运行 `pnpm check:localization-disabled`。
6. 浏览器检查 `/`、`/zh/`、`/ja/`：切换器无刷新切换与缺译回退、canonical/hreflang、语言版 RSS/Atom/llms、Pagefind 各语言结果、本地化 404 与根 404 跳转、移动端导航抽屉/搜索。
7. 部署静态站点时保留根 `404.html` 与各语言 `404/` 目录；按需配置旧前缀重定向与缓存策略。

## 必读文档

- `docs/localization.md` — 多语言能力的完整规则与开关
- `src/config/README.md` — 各配置领域与字段说明
- `docs/content-separation/config-overlay.md` — 内容仓 YAML 覆盖规则
- `docs/npm-package-mode.md` — npm 包模式的配置/内容路径
- `src/content.config.ts` — 文章与动态 frontmatter schema
