---
title: パスワード保護と記事暗号化のデモ
published: 2026-08-20
pinned: true
description: Shirone におけるクライアント側の認証付き復号、メモリ上のセッション永続化、M3E デザイントークンのデモです。
tags: ["デモ", "セキュリティ", "暗号化", "Markdown"]
category: 例
lang: ja
encrypted: true
password: "shirone-secret"
passwordHint: "ヒント：デモの解除パスワードは shirone-secret です"
hideHomeContent: true
translationKey: "encrypted-demo"
---

# パスワード保護された記事

おめでとうございます！この暗号化された記事のロックを解除しました。ブラウザーは **Web Crypto API（AES-256-GCM + PBKDF2）** を使用して、この事前コンパイル済みコンテンツをローカルで復号しました。

---

## 1. セキュリティアーキテクチャと主な機能

Shirone の記事暗号化システムは、保護されたアルバムと統一されたセキュリティ基盤を共有し、静的公開にエンタープライズグレードのセキュリティを提供します：

1. **静的 HTML ビルドにおけるゼロ平文**  
   Astro SSG のビルドパイプラインでは、記事の Markdown は HTML にコンパイルされ、ページを出力する前にすぐに AES-256-GCM で暗号化されます。公開される静的 HTML には、保護された本文やアウトラインの**平文が一切含まれません**。

2. **AAD スコープバインディングによる認証付き暗号化**  
   - 鍵導出は OWASP の推奨に従い、**310,000 回の PBKDF2 イテレーション**（SHA-256）と暗号学的にランダムな 16 バイトのソルトを使用します；
   - すべての暗号化ペイロードが独立した 12 バイトのランダム IV を生成します；
   - **追加認証データ（AAD）** が `shirone-protected-content:1:post:${slug}` をバインドし、暗号文が異なる記事やアルバム間でリプレイされることを防ぎます。

3. **セッションの永続化とディスクへのパスワード保存ゼロ**  
   - 復号されたコンテンツは、30 分の有効期限付きで一時的なブラウザーのセッションストレージにキャッシュされます；
   - 平文パスワードはディスクやストレージに書き込まれることはありません；
   - 復号状態は、同じセッション内の Swup クライアントナビゲーションとページの再読み込みをまたいでシームレスに維持されます。

4. **サイト全体の漏洩防止**  
   - **検索インデックス**：静的ページに平文が含まれないため、検索エンジンや Pagefind がプライベートなコンテンツをインデックス化するのを防ぎます；
   - **RSS フィード**：保護された記事はフィードにローカライズされたプレースホルダーを出力し、RSS アグリゲーターが機密テキストを取得するのを防ぎます；
   - **カードの概要と文字数**：`hideHomeContent: true` が設定されている場合、インデックスやアーカイブのカードで説明と文字数がマスクされます；
   - **目次（TOC）**：見出しの階層はロック解除まで非表示のままで、復号時に動的に再構築され、M3E スタイルと同期されます。

> 💡 **デモメモ**：このデモ記事のデフォルトの解除パスワードは `shirone-secret` です。

---

## 2. インタラクティブなリッチコンテンツのデモ

記事の復号はランタイムヘルパーと連携し、シンタックスハイライト、コードの折りたたみ、インタラクティブな Mermaid 図、LaTeX 数式、画像ライトボックスを動的にマウントします。

### 2.1 コードブロックとシンタックスハイライト

以下のコードブロックは Expressive Code のシンタックスハイライト、コピー操作、行デコレーションをテストします：

```typescript
import { decryptProtectedContent, type ProtectedPayload } from "@/utils/password-protection";

/**
 * Client-side post decryption example
 */
async function unlockArticle(payload: ProtectedPayload, password: string): Promise<string> {
    const scope = payload.scope;
    console.log(`[Shirone] Decrypting scope: ${scope}`);
    
    // Execute AES-256-GCM decryption with AAD verification
    const decryptedHtml = await decryptProtectedContent(payload, password, scope);
    console.log("[Shirone] Decryption successful, length:", decryptedHtml.length);
    return decryptedHtml;
}
```

```bash
# Verify build and type checking
npx.cmd astro check
pnpm.cmd type-check
pnpm.cmd test
```

### 2.2 Mermaid アーキテクチャ図

以下のフローチャートは Mermaid でレンダリングされ、復号時に動的にバインドされます：

```mermaid
flowchart TD
    subgraph build["Build Pipeline"]
        A[Markdown Source] --> B[Astro Pipeline]
        B --> C[Render HTML]
        C --> D[encryptProtectedContent]
        D --> E[ProtectedPayload]
        E --> F[Static HTML with ProtectedPost]
    end

    subgraph runtime["Client Runtime"]
        G[Reader Visits Page] --> H{Valid Session?}
        H -->|Yes| K[Render Decrypted HTML]
        H -->|No| I[Display PasswordGate]
        I --> J[User Submits Password]
        J --> L[Web Crypto AES-GCM Decrypt]
        L -->|Incorrect| M[Show Error Feedback]
        L -->|Success| N[Store Session Record]
        N --> K
        K --> O[Trigger post-decryption Coordinator]
        O --> P[Initialize Copy, Mermaid, KaTeX, and TOC]
    end
```

### 2.3 LaTeX 数式

インライン数式：オイラーの恒等式 $e^{i\pi} + 1 = 0$ とガウス積分 $\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}$。

横スクロールコンテナ付きの独立した数式：

$$
f(x) = \frac{1}{\sigma \sqrt{2\pi}} \exp\left( -\frac{(x - \mu)^2}{2\sigma^2} \right)
$$

$$
\mathcal{L}_{\text{AES-GCM}} = \text{GHASH}_H(A \parallel C \parallel L) \oplus \text{AES}_K(J_0)
$$

### 2.4 アドモニション

:::note アーキテクチャのメモ
この暗号化システムは、SSR の安定性を損なうことなく、アトミックデザインの原則と最小パッチの規約に従います。
:::

:::tip テーマ統合
ロック解除後、ライトモードとダークモードを切り替えたり、プライマリ色相を変更したりしてみてください。復号されたコンポーネントは有効なデザイントークンに動的に適応します。
:::

:::important セキュリティスコープ
静的なクライアント側暗号化は、不正な閲覧と自動インデックス化を防ぐために設計されています。ミッションクリティカルな商業秘密については、サーバー側認証を推奨します。
:::

:::warning パスワードの復旧
静的暗号化には中央集中型のサーバーデータベースがありません。パスワードを忘れた場合、暗号化されたコンテンツは復元できません。
:::

### 2.5 GitHub リポジトリカード

::github{repo="withastro/astro"}

---

## 3. 設定リファレンス

| パラメータ | 型 | 必須 | デフォルト | 説明 |
| :--- | :--- | :--- | :--- | :--- |
| `encrypted` | `boolean` | いいえ | `false` | 記事を明示的に暗号化済みとしてマークします。`password` が設定されている場合は暗黙的に `true` になります。 |
| `password` | `string` | はい | なし | ビルド時に暗号化し、実行時にロック解除するために使用する平文パスワード。 |
| `passwordHint` | `string` | いいえ | `""` | パスワード入力欄の下に表示される任意のヒント。 |
| `hideHomeContent` | `boolean` | いいえ | `true` | インデックスカード、アーカイブ、RSS フィードで記事の説明と文字数指標を非表示にします。 |

---

## 4. まとめ

このデモは Shirone における暗号化のライフサイクル全体を検証します：静的出力でのゼロ平文、堅牢な暗号学的検証、ナビゲーションとページ再読み込みをまたぐセッションの永続化、そして動的なランタイムの再ハイドレーションです。
