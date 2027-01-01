/**
 * 时间线页数据源（纯内容）。
 * 页面展示与筛选规则由 src/config/timelineConfig.ts 控制。
 */
import type { TimelineItem } from "@/types/timelineConfig";

export const timelineData: TimelineItem[] = [
	{
		title: "Shirone Theme M3E Major Architecture Upgrade",
		date: "2026.08",
		category: "milestone",
		subtitle: "Open Source Project",
		description:
			"Refactored the entire blog theme into a Material 3 Expressive atomic component system with token-driven styling, complete keyboard navigation, and full accessibility compliance.",
		highlights: [
			"Implemented dynamic HCT palette calculation and state layer tokens",
			"Added multi-page capabilities: Timeline, Skills, Projects, and Protected Albums",
			"Zero-error strict type-checking and automated visual regression locks",
		],
		tags: ["Astro", "Svelte 5", "M3E", "Tailwind 4"],
		links: [
			{
				label: "GitHub Repository",
				url: "https://github.com/LyraVoid/Shirone",
				icon: "fa7-brands:github",
			},
		],
		icon: "material-symbols:rocket-launch-rounded",
		featured: true,
		i18n: {
			zh_CN: {
				title: "Shirone 主题 M3E 架构大升级",
				subtitle: "开源项目",
				description:
					"将整个博客主题重构为 Material 3 Expressive 原子组件系统，采用令牌驱动样式、完整键盘导航与全面无障碍合规。",
				highlights: [
					"实现动态 HCT 调色板计算与状态层令牌",
					"新增时间线、技能、项目与受保护相册等多页面能力",
					"零错误严格类型检查与自动化视觉回归锁定",
				],
				links: [
					{
						label: "GitHub 仓库",
						url: "https://github.com/LyraVoid/Shirone",
						icon: "fa7-brands:github",
					},
				],
			},
			ja: {
				title: "Shirone テーマ M3E アーキテクチャ大幅刷新",
				subtitle: "オープンソースプロジェクト",
				description:
					"ブログテーマ全体を Material 3 Expressive のアトミックコンポーネントシステムへと刷新。トークン駆動のスタイル、完全なキーボードナビゲーション、アクセシビリティ準拠を実現。",
				highlights: [
					"動的 HCT パレット計算とステートレイヤートークンを実装",
					"タイムライン、スキル、プロジェクト、保護アルバムなど複数ページ機能を追加",
					"ゼロエラーの厳格な型チェックと自動ビジュアル回帰ロック",
				],
				links: [
					{
						label: "GitHub リポジトリ",
						url: "https://github.com/LyraVoid/Shirone",
						icon: "fa7-brands:github",
					},
				],
			},
		},
	},
	{
		title: "Senior Frontend Engineer",
		date: "2025.03 – Present",
		category: "career",
		subtitle: "Technology Lab",
		location: "Tokyo, Japan",
		description:
			"Leading frontend architecture, web performance optimization, and interactive design system development for modern web platforms.",
		highlights: [
			"Spearheaded design system unification across web products",
			"Reduced core bundle load times by 40% using modern SSR and asset pipelines",
		],
		tags: ["TypeScript", "Architecture", "Performance", "Design System"],
		icon: "material-symbols:work-rounded",
		featured: true,
		i18n: {
			zh_CN: {
				title: "高级前端工程师",
				date: "2025.03 – 至今",
				subtitle: "科技实验室",
				location: "日本东京",
				description:
					"负责现代 Web 平台的前端架构、Web 性能优化与交互式设计系统开发。",
				highlights: [
					"主导 Web 产品设计系统统一",
					"利用现代 SSR 与资源管线将核心包加载时间降低 40%",
				],
				tags: ["TypeScript", "架构", "性能", "设计系统"],
			},
			ja: {
				title: "シニアフロントエンドエンジニア",
				date: "2025.03 – 現在",
				subtitle: "テクノロジーラボ",
				location: "日本・東京",
				description:
					"モダン Web プラットフォームのフロントエンドアーキテクチャ、Web パフォーマンス最適化、インタラクティブデザインシステム開発をリード。",
				highlights: [
					"Web 製品全体のデザインシステム統合を主導",
					"モダンな SSR とアセットパイプラインでコアバンドルの読み込み時間を 40% 削減",
				],
				tags: [
					"TypeScript",
					"アーキテクチャ",
					"パフォーマンス",
					"デザインシステム",
				],
			},
		},
	},
	{
		title: "Full-Stack Web Application Launch",
		date: "2024.11",
		category: "project",
		subtitle: "Independent Creation",
		description:
			"Designed and built an end-to-end creative workflow application with real-time collaboration and cloud synchronization.",
		highlights: [
			"Designed intuitive fluid canvas interface with low-latency interaction",
			"Built serverless backend APIs with edge caching and relational persistence",
		],
		tags: ["Svelte", "Node.js", "PostgreSQL", "Cloudflare"],
		icon: "material-symbols:deployed-code-outline-rounded",
		i18n: {
			zh_CN: {
				title: "全栈 Web 应用发布",
				subtitle: "独立创作",
				description: "设计并构建端到端创意工作流应用，支持实时协作与云端同步。",
				highlights: [
					"设计低延迟、直观流畅的画布界面",
					"构建具备边缘缓存与关系型持久化的无服务器后端 API",
				],
			},
			ja: {
				title: "フルスタック Web アプリケーション公開",
				subtitle: "個人制作",
				description:
					"リアルタイム共同編集とクラウド同期を備えたエンドツーエンドのクリエイティブワークフローアプリを設計・開発。",
				highlights: [
					"低遅延で直感的なフルードキャンバス UI を設計",
					"エッジキャッシュとリレーショナル永続化を備えたサーバーレス API を構築",
				],
			},
		},
	},
	{
		title: "Computer Science & Engineering Degree",
		date: "2020.09 – 2024.06",
		category: "education",
		subtitle: "University of Technology",
		location: "Hangzhou, China",
		description:
			"Focused on computer systems, software engineering, human-computer interaction, and distributed architectures.",
		highlights: [
			"Graduated with honors and outstanding graduate thesis award",
			"Led university open source student community and hackathons",
		],
		tags: ["Computer Science", "Algorithms", "Software Engineering"],
		icon: "material-symbols:school-rounded",
		i18n: {
			zh_CN: {
				title: "计算机科学与工程学位",
				subtitle: "理工大学",
				location: "中国杭州",
				description: "专注计算机系统、软件工程、人机交互与分布式架构。",
				highlights: [
					"以荣誉毕业并获得优秀毕业论文奖",
					"带领高校开源学生社区与黑客马拉松",
				],
				tags: ["计算机科学", "算法", "软件工程"],
			},
			ja: {
				title: "コンピュータ科学・工学の学位",
				subtitle: "工科大学",
				location: "中国・杭州",
				description:
					"コンピュータシステム、ソフトウェア工学、ヒューマンコンピュータインタラクション、分散アーキテクチャを専攻。",
				highlights: [
					"優等で卒業し優秀卒業論文賞を受賞",
					"大学のオープンソース学生コミュニティとハッカソンをリード",
				],
				tags: ["コンピュータ科学", "アルゴリズム", "ソフトウェア工学"],
			},
		},
	},
	{
		title: "Started Personal Blog & Tech Notes",
		date: "2022.04",
		category: "life",
		subtitle: "First Step into Tech Writing",
		description:
			"Published my first article online and began documenting frontend exploration, creative coding, and personal reflections.",
		tags: ["Blogging", "Writing", "Open Web"],
		icon: "material-symbols:edit-note-rounded",
		i18n: {
			zh_CN: {
				title: "开始写个人博客与技术笔记",
				subtitle: "迈出技术写作第一步",
				description:
					"在网上发布第一篇文章，开始记录前端探索、创意编程与个人思考。",
				tags: ["博客", "写作", "开放网络"],
			},
			ja: {
				title: "個人ブログと技術メモを開始",
				subtitle: "技術ライティングへの第一歩",
				description:
					"初めての記事を公開し、フロントエンドの探究、クリエイティブコーディング、日々の考えを書き始める。",
				tags: ["ブログ", "執筆", "オープンウェブ"],
			},
		},
	},
];

/** 获取所有时间线数据列表 */
export function getTimelineList(): TimelineItem[] {
	return timelineData;
}
