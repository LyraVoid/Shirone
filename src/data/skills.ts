/**
 * 技能页数据源（纯内容）。
 * 页面展示与筛选规则由 src/config/skillsConfig.ts 控制。
 */
import type { SkillItem } from "@/types/skillsConfig";

export const skillsData: SkillItem[] = [
	{
		name: "JavaScript",
		description:
			"ES2020+ syntax, async plumbing, and event-driven browser code.",
		icon: "simple-icons:javascript",
		category: "frontend",
		level: "advanced",
		i18n: {
			zh_CN: { description: "ES2020+ 语法、异步流程与事件驱动的浏览器代码。" },
			ja: {
				description:
					"ES2020+ の構文、非同期処理、イベント駆動のブラウザコード。",
			},
		},
	},
	{
		name: "TypeScript",
		description: "Typed application code and maintainable contracts.",
		icon: "simple-icons:typescript",
		category: "frontend",
		level: "expert",
		i18n: {
			zh_CN: { description: "带类型的应用代码与易维护的接口契约。" },
			ja: {
				description:
					"型付きのアプリケーションコードと保守しやすいコントラクト。",
			},
		},
	},
	{
		name: "Astro",
		description: "Content-focused sites with fast server-rendered output.",
		icon: "simple-icons:astro",
		category: "frontend",
		level: "advanced",
		i18n: {
			zh_CN: { description: "面向内容、快速服务端渲染输出的站点。" },
			ja: {
				description: "コンテンツ中心で高速にサーバーレンダリングできるサイト。",
			},
		},
	},
	{
		name: "Svelte",
		description: "Focused interactive islands and component systems.",
		icon: "simple-icons:svelte",
		category: "frontend",
		level: "advanced",
		i18n: {
			zh_CN: { description: "专注交互的群岛组件与组件系统。" },
			ja: {
				description:
					"インタラクションに特化したアイランドとコンポーネントシステム。",
			},
		},
	},
	{
		name: "React",
		description: "Composable component trees with hooks and client state.",
		icon: "simple-icons:react",
		category: "frontend",
		level: "intermediate",
		i18n: {
			zh_CN: { description: "使用 Hooks 与客户端状态的可组合组件树。" },
			ja: {
				description:
					"Hooks とクライアント状態を備えた構成可能なコンポーネントツリー。",
			},
		},
	},
	{
		name: "Vue",
		description: "Progressive component authoring for rapid single-page apps.",
		icon: "simple-icons:vuedotjs",
		category: "frontend",
		level: "intermediate",
		i18n: {
			zh_CN: { description: "用于快速构建单页应用的渐进式组件开发。" },
			ja: {
				description:
					"高速なシングルページアプリのためのプログレッシブなコンポーネント開発。",
			},
		},
	},
	{
		name: "Tailwind CSS",
		description: "Utility-first styling for rapidly composed interfaces.",
		icon: "simple-icons:tailwindcss",
		category: "frontend",
		level: "advanced",
		i18n: {
			zh_CN: { description: "实用优先的样式方案，快速组合界面。" },
			ja: {
				description:
					"ユーティリティファーストで UI を素早く組み立てるスタイリング。",
			},
		},
	},
	{
		name: "Sass",
		description: "Nesting, variables, and mixins for maintainable stylesheets.",
		icon: "simple-icons:sass",
		category: "frontend",
		level: "intermediate",
		i18n: {
			zh_CN: { description: "通过嵌套、变量与混入维护样式表。" },
			ja: {
				description:
					"ネスト、変数、ミックスインで保守しやすいスタイルシートを記述。",
			},
		},
	},
	{
		name: "Node.js",
		description: "Build tooling, services, and content pipelines.",
		icon: "simple-icons:nodedotjs",
		category: "backend",
		level: "advanced",
		i18n: {
			zh_CN: { description: "构建工具、服务与内容流水线。" },
			ja: { description: "ビルドツール、サービス、コンテンツパイプライン。" },
		},
	},
	{
		name: "Python",
		description: "Scripting, data wrangling, and service automation.",
		icon: "simple-icons:python",
		category: "backend",
		level: "intermediate",
		i18n: {
			zh_CN: { description: "脚本、数据处理与服务自动化。" },
			ja: { description: "スクリプト、データ処理、サービス自動化。" },
		},
	},
	{
		name: "Java",
		description: "Typed OO code for larger service and tooling layers.",
		icon: "simple-icons:openjdk",
		category: "backend",
		level: "intermediate",
		i18n: {
			zh_CN: { description: "用于大型服务与工具层的类型化面向对象代码。" },
			ja: {
				description:
					"大規模なサービスやツール層のための型付きオブジェクト指向コード。",
			},
		},
	},
	{
		name: "Go",
		description: "Concurrent services and small high-performance tools.",
		icon: "simple-icons:go",
		category: "backend",
		level: "beginner",
		i18n: {
			zh_CN: { description: "并发服务与轻量高性能工具。" },
			ja: { description: "並行サービスと小さく高性能なツール。" },
		},
	},
	{
		name: "Rust",
		description: "Memory-safe systems code and performance-critical paths.",
		icon: "simple-icons:rust",
		category: "backend",
		level: "beginner",
		i18n: {
			zh_CN: { description: "内存安全的系统代码与性能关键路径。" },
			ja: { description: "メモリ安全なシステムコードと性能重視の処理。" },
		},
	},
	{
		name: "C++",
		description: "Native modules and performance-sensitive components.",
		icon: "simple-icons:cplusplus",
		category: "backend",
		level: "beginner",
		i18n: {
			zh_CN: { description: "原生模块与性能敏感组件。" },
			ja: { description: "ネイティブモジュールと性能が重要なコンポーネント。" },
		},
	},
	{
		name: "C",
		description: "Low-level systems work close to the runtime.",
		icon: "simple-icons:c",
		category: "backend",
		level: "beginner",
		i18n: {
			zh_CN: { description: "贴近运行时底层的系统开发。" },
			ja: { description: "ランタイムに近い低レベルシステム開発。" },
		},
	},
	{
		name: "Kotlin",
		description: "Concise JVM/Android code with modern null safety.",
		icon: "simple-icons:kotlin",
		category: "backend",
		level: "beginner",
		i18n: {
			zh_CN: { description: "具备现代空安全性的简洁 JVM/Android 代码。" },
			ja: {
				description: "モダンな null 安全を備えた簡潔な JVM/Android コード。",
			},
		},
	},
	{
		name: "Swift",
		description: "Native Apple-platform code and small CLIs.",
		icon: "simple-icons:swift",
		category: "backend",
		level: "beginner",
		i18n: {
			zh_CN: { description: "原生 Apple 平台代码与小工具。" },
			ja: {
				description:
					"ネイティブ Apple プラットフォーム向けコードと小規模 CLI。",
			},
		},
	},
	{
		name: "Ruby",
		description: "Readable scripting and quick automation.",
		icon: "simple-icons:ruby",
		category: "backend",
		level: "beginner",
		i18n: {
			zh_CN: { description: "易读的脚本与快速自动化。" },
			ja: { description: "読みやすいスクリプトと素早い自動化。" },
		},
	},
	{
		name: "PHP",
		description: "Server-rendered web code and content platforms.",
		icon: "simple-icons:php",
		category: "backend",
		level: "beginner",
		i18n: {
			zh_CN: { description: "服务端渲染的 Web 代码与内容平台。" },
			ja: {
				description:
					"サーバーサイドレンダリングの Web コードとコンテンツプラットフォーム。",
			},
		},
	},
	{
		name: "PostgreSQL",
		description: "Relational data modeling and application queries.",
		icon: "simple-icons:postgresql",
		category: "backend",
		level: "intermediate",
		i18n: {
			zh_CN: { description: "关系数据建模与应用查询。" },
			ja: {
				description: "リレーショナルデータモデリングとアプリケーションクエリ。",
			},
		},
	},
	{
		name: "Playwright",
		description: "User-facing regression and accessibility testing.",
		icon: "simple-icons:playwright",
		category: "tooling",
		level: "advanced",
		i18n: {
			zh_CN: { description: "面向用户的回归测试与无障碍测试。" },
			ja: { description: "ユーザー視点の回帰テストとアクセシビリティテスト。" },
		},
	},
];

/** 获取所有技能数据列表 */
export function getSkillsList(): SkillItem[] {
	return skillsData;
}
