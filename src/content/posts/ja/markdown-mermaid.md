---
title: Mermaid ダイアグラムギャラリー
published: 2024-05-02
description: プロセス、やり取り、データモデル、スケジュール、プロジェクト履歴を扱った Mermaid ダイアグラムのギャラリーです。
tags: [デモ, 例, Markdown, Mermaid]
category: 例
lang: ja
translationKey: "markdown-mermaid"
draft: false
---

Mermaid は Markdown のテキスト記述をダイアグラムに変換します。以下の例では Shirone のコンテンツワークフローを用いて、技術記事やプロジェクトノートでよく使われるダイアグラムの種類を紹介します。

## フローチャート

フローチャートは、判断や以前のステップに戻る経路を含むプロセスを記述します。

```mermaid
flowchart TD
    accTitle: Article publishing workflow
    accDescr: An article moves through writing, validation, preview, and build before publication. Failed validation returns it for revision.
    Draft[Write Markdown] --> Check{Validation passed?}
    Check -->|No| Revise[Revise article]
    Revise --> Check
    Check -->|Yes| Preview[Preview locally]
    Preview --> Build[Build static page]
    Build --> Publish[Publish]
```

## シーケンス図

シーケンス図は、参加者間の協調を時系列順に示します。この例は、リクエストから Mermaid のレンダリングまでの Swup ナビゲーションを追います。

```mermaid
sequenceDiagram
    accTitle: Diagram rendering after in-site navigation
    accDescr: A reader starts navigation, Swup replaces the article content, and the Mermaid renderer enhances diagrams on the new page.
    actor Reader
    participant Browser
    participant Swup
    participant Content as Article region
    participant Renderer as Mermaid renderer
    Reader->>Browser: Open another article
    Browser->>Swup: Start in-site navigation
    Swup->>Content: Replace page content
    Swup-->>Renderer: Emit content:replace
    Renderer->>Content: Find Mermaid containers
    Renderer-->>Browser: Insert themed SVGs
```

## ER 図

ER 図は、構造化データと、著者、投稿、タグ、コメント間の関連をモデル化します。

```mermaid
erDiagram
    accTitle: Blog content relationships
    accDescr: Authors write posts, posts receive comments, and join records connect posts to multiple tags.
    AUTHOR ||--o{ POST : writes
    POST ||--o{ COMMENT : receives
    POST ||--o{ POST_TAG : classified_by
    TAG ||--o{ POST_TAG : groups
    AUTHOR {
        string id PK
        string display_name
    }
    POST {
        string slug PK
        string title
        datetime published_at
        string author_id FK
    }
    COMMENT {
        string id PK
        string post_slug FK
        string body
    }
    TAG {
        string id PK
        string label
    }
    POST_TAG {
        string post_slug FK
        string tag_id FK
    }
```

## クラス図

クラス図は、ソフトウェア設計における責務、公開メソッド、依存関係の方向を伝えます。

```mermaid
classDiagram
    accTitle: Markdown rendering modules
    accDescr: The content pipeline uses a Mermaid plugin to create fallback markup, which the client renderer later enhances into an SVG.
    class ContentPipeline {
        +render(markdown)
        +collectMetadata()
    }
    class MermaidPlugin {
        +transform(codeFence)
        +createFallback()
    }
    class DiagramRenderer {
        +initialize()
        +renderAll()
        +refreshTheme()
    }
    class ThemeTokens {
        +primary
        +surface
        +outline
    }
    ContentPipeline --> MermaidPlugin : uses
    DiagramRenderer --> MermaidPlugin : enhances output
    DiagramRenderer --> ThemeTokens : reads
```

## 状態図

状態図は、オブジェクトのライフサイクルと、状態間を遷移させるイベントを示します。

```mermaid
stateDiagram-v2
    accTitle: Article lifecycle
    accDescr: An article moves from draft to review and publication. It may return for revision or eventually be archived.
    [*] --> Draft
    Draft --> InReview : submit
    InReview --> Draft : request changes
    InReview --> Published : approve
    Published --> Draft : retract
    Published --> Archived : archive
    Archived --> [*]
```

## XY チャート

XY チャートは棒と折れ線を組み合わせ、共通の軸上で値と傾向を比較します。

```mermaid
xychart-beta
    accTitle: Six weeks of content performance
    accDescr: Bars show normalized weekly publishing volume, while the line shows normalized reading completion.
    title "Six weeks of content performance"
    x-axis "Week" [1, 2, 3, 4, 5, 6]
    y-axis "Relative score" 0 --> 100
    bar [36, 52, 44, 68, 76, 84]
    line [48, 55, 62, 61, 73, 81]
```

## 円グラフ

円グラフは、カテゴリが全体にどれだけ寄与するかをコンパクトに比較します。

```mermaid
pie showData
    accTitle: Article topics by share
    accDescr: Engineering accounts for forty percent, design systems for twenty-five percent, and the remainder is split between guides and essays.
    title Article topics by share
    "Engineering" : 40
    "Design systems" : 25
    "Guides" : 20
    "Essays" : 15
```

## ガントチャート

ガントチャートは、タスク、依存関係、マイルストーンをカレンダーのタイムライン上に配置します。

```mermaid
gantt
    accTitle: Theme release plan
    accDescr: The release plan moves from requirements and interaction design through component development, testing, and release.
    title Theme release plan
    dateFormat YYYY-MM-DD
    axisFormat %m/%d
    section Design
    Confirm requirements :done, brief, 2024-05-06, 2d
    Refine interactions :done, interaction, after brief, 3d
    section Implementation
    Develop components :active, components, after interaction, 6d
    Write examples :examples, after interaction, 4d
    section Validation
    Automated tests :tests, after components, 3d
    Release :milestone, release, after tests, 0d
```

## マインドマップ

マインドマップは、中心テーマを関連領域と補足的な概念に展開します。

```mermaid
mindmap
  root((Shirone))
    Content experience
      Markdown
      Search
      Diagrams
    Interface system
      M3E tokens
      Responsive layout
      Color schemes
    Engineering quality
      Astro Check
      Playwright
      Accessibility
```

## タイムライン

タイムラインは、正確なカレンダー期間を必要とせずに、重要なイベントやフェーズを要約します。

```mermaid
timeline
    title Mermaid support evolution
    Pipeline design : Detect Mermaid fences
                    : Preserve source fallback
    Client enhancement : Load the runtime on demand
                       : Apply theme tokens
    Reliability : Support Swup navigation
                : Verify responsive and accessible output
```

## ユーザージャーニー

ユーザージャーニー図は、タスクの各段階における行動、参加者、体験スコアを組み合わせます。

```mermaid
journey
    accTitle: A reader understanding a technical article
    accDescr: The reader discovers an article, combines prose with diagrams to understand it, and then explores related topics.
    title A reader understanding a technical article
    section Discover
      Browse the article list: 4: Reader
      Choose a topic: 5: Reader
    section Understand
      Read the article: 4: Reader
      Inspect a relationship diagram: 5: Reader
    section Continue
      Open a related article: 4: Reader
      Bookmark the page: 3: Reader
```

## Git グラフ

Git グラフは、機能ブランチでの作業がメインラインにマージされる前にどのように進むかを示します。

```mermaid
gitGraph
    accTitle: Mermaid feature branch history
    accDescr: A feature branch adds the renderer and tests before merging into the main branch for release.
    commit id: "base"
    branch mermaid
    checkout mermaid
    commit id: "add-renderer"
    commit id: "add-tests"
    checkout main
    merge mermaid id: "merge-mermaid"
    commit id: "release"
```

## カンバンボード

カンバンボードはタスクをワークフローの状態ごとにグループ化し、現在の進捗を一目で把握できるようにします。

```mermaid
kanban
  backlog[Backlog]
    docs[Write author documentation]
    examples[Expand example data]
  active[In progress]
    themes[Verify theme adaptation]
  complete[Complete]
    fallback[Source fallback]
    rendering[Client rendering]
```

## サンキーダイアグラム

サンキーダイアグラムは、リンクの幅を使って、トラフィックやその他の量がノード間をどのように流れるかを示します。

```mermaid
sankey-beta
Landing,Reading,720
Discovery,Reading,430
Reading,Explore,360
Reading,Topics,210
Reading,Outbound,140
```

## ラベル内の改行

HTML ラベルは改行を受け付けるため、ダイアグラムを横に広げずにラベルを折り返せます。

```mermaid
flowchart LR
  A[First line<br>Second line] --> B[Plain label]
```

各例は標準的な `mermaid` コードフェンスを使用しています。サーバーは読みやすいソースマークアップを保持し、ブラウザーがそれをアクティブなテーマに従う SVG に拡張します。テーマが変わったとき、または Swup がこの記事にナビゲートしたときに、ダイアグラムが再びレンダリングされます。
