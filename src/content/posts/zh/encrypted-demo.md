---
title: 密码保护与文章加密演示
published: 2026-08-20
pinned: true
description: Shirone 中客户端认证解密、内存会话持久化与 M3E 设计令牌的演示。
tags: ["演示", "安全", "加密", "Markdown"]
category: 示例
lang: zh_CN
encrypted: true
password: "shirone-secret"
passwordHint: "提示：演示解锁密码是 shirone-secret"
hideHomeContent: true
translationKey: "encrypted-demo"
---

# 密码保护文章

恭喜！你已成功解锁这篇加密文章。浏览器使用 **Web Crypto API（AES-256-GCM + PBKDF2）** 在本地解密了这份预编译内容。

---

## 1. 安全架构与核心特性

Shirone 的文章加密系统与受保护相册共享统一的安全基础，为静态发布提供企业级安全性：

1. **静态 HTML 构建中的零明文**  
   在 Astro SSG 构建管线中，文章 Markdown 会被编译为 HTML，并在输出页面前立即使用 AES-256-GCM 加密。已发布的静态 HTML 不包含受保护正文或大纲的任何**明文**。

2. **带 AAD 作用域绑定的认证加密**  
   - 密钥派生遵循 OWASP 建议，采用 **310,000 次 PBKDF2 迭代**（SHA-256）和加密安全的 16 字节随机盐；
   - 每个加密载荷都会生成独立的 12 字节随机 IV；
   - **附加认证数据（AAD）** 绑定 `shirone-protected-content:1:post:${slug}`，确保密文无法在不同文章或相册之间重放。

3. **会话持久化与零磁盘密码存储**  
   - 解密后的内容缓存在临时的浏览器会话存储中，有效期为 30 分钟；
   - 明文密码绝不会写入磁盘或存储；
   - 解密状态可在同一会话中的 Swup 客户端导航和页面重新加载之间无缝保留。

4. **全站防泄漏**  
   - **搜索索引**：静态页面不包含明文，防止搜索引擎和 Pagefind 索引私密内容；
   - **RSS 订阅**：受保护文章在订阅中输出本地化占位符，防止 RSS 聚合器抓取敏感文本；
   - **卡片摘要与字数**：配置 `hideHomeContent: true` 时，索引和归档卡片上的描述与字数会被遮盖；
   - **目录（TOC）**：标题层级在解锁前保持隐藏，解密后会动态重建并与 M3E 样式同步。

> 💡 **演示说明**：本演示文章的默认解锁密码是 `shirone-secret`。

---

## 2. 交互式富内容演示

文章解密会与运行时辅助函数协调，动态挂载语法高亮、代码折叠、交互式 Mermaid 图表、LaTeX 公式和图片灯箱。

### 2.1 代码块与语法高亮

下方代码块用于测试 Expressive Code 语法高亮、复制操作和行装饰：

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

### 2.2 Mermaid 架构图

下方流程图通过 Mermaid 渲染，并在解密时动态绑定：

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

### 2.3 LaTeX 数学公式

行内公式：欧拉恒等式 $e^{i\pi} + 1 = 0$ 与高斯积分 $\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}$。

带横向滚动容器的独立数学公式：

$$
f(x) = \frac{1}{\sigma \sqrt{2\pi}} \exp\left( -\frac{(x - \mu)^2}{2\sigma^2} \right)
$$

$$
\mathcal{L}_{\text{AES-GCM}} = \text{GHASH}_H(A \parallel C \parallel L) \oplus \text{AES}_K(J_0)
$$

### 2.4 提示块

:::note 架构说明
该加密系统遵循原子设计原则和最小补丁约定，同时不牺牲 SSR 稳定性。
:::

:::tip 主题集成
解锁后，尝试在浅色和深色模式之间切换，或更改主色调；解密后的组件会动态适配当前启用的设计令牌。
:::

:::important 安全范围
静态客户端加密旨在防止未经授权的浏览和自动索引。对于关键任务的商业机密，建议使用服务端认证。
:::

:::warning 密码恢复
静态加密没有中心化服务器数据库。如果忘记密码，加密内容将无法恢复。
:::

### 2.5 GitHub 仓库卡片

::github{repo="withastro/astro"}

---

## 3. 配置参考

| 参数 | 类型 | 必填 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| `encrypted` | `boolean` | 否 | `false` | 显式将文章标记为加密。设置 `password` 时隐式为 `true`。 |
| `password` | `string` | 是 | 无 | 构建时用于加密、运行时用于解锁的明文密码。 |
| `passwordHint` | `string` | 否 | `""` | 显示在密码输入框下方的可选提示。 |
| `hideHomeContent` | `boolean` | 否 | `true` | 在索引卡片、归档和 RSS 订阅中隐藏文章描述和字数指标。 |

---

## 4. 总结

本演示验证了 Shirone 中完整的加密生命周期：静态输出零明文、稳健的密码学验证、跨导航和页面重载的会话持久化，以及动态运行时重新水合。
