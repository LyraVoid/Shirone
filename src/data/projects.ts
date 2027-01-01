/**
 * 项目页数据源（纯内容）。
 * 页面展示与筛选规则由 src/config/projectsConfig.ts 控制。
 */
import type { ProjectItem } from "@/types/projectsConfig";

export const projectsData: ProjectItem[] = [
	{
		key: "shirone",
		title: "Shirone",
		summary:
			"An Astro blog theme shaped around an M3E component system, expressive content, and resilient client navigation.",
		category: "theme",
		phase: "building",
		technologies: ["Astro", "Svelte", "TypeScript", "Tailwind CSS"],
		icon: "material-symbols:deployed-code-outline-rounded",
		cover: "/assets/projects/shirone.webp",
		coverAlt: "Shirone theme homepage preview",
		featured: true,
		repository: "https://github.com/LyraVoid/Shirone",
		year: "2026",
		i18n: {
			zh_CN: {
				summary:
					"围绕 M3E 组件系统、表现力丰富的内容与稳健客户端导航打造的 Astro 博客主题。",
				coverAlt: "Shirone 主题首页预览",
			},
			ja: {
				summary:
					"M3E コンポーネントシステム、表現力豊かなコンテンツ、堅牢なクライアントナビゲーションを中心に設計された Astro ブログテーマ。",
				coverAlt: "Shirone テーマのホームページプレビュー",
			},
		},
	},
	{
		key: "folkpatch",
		title: "FolkPatch",
		summary: "A kernel-level root solution for Android, built on APatch.",
		category: "android",
		phase: "building",
		technologies: ["Kotlin", "APatch", "Android"],
		icon: "material-symbols:terminal-rounded",
		repository: "https://github.com/LyraVoid/FolkPatch",
		i18n: {
			zh_CN: { summary: "基于 APatch 的内核级 Android Root 方案。" },
			ja: {
				summary:
					"APatch をベースにした Android 向けカーネルレベルの Root ソリューション。",
			},
		},
	},
	{
		key: "kernelpatch",
		title: "KernelPatch",
		summary:
			"A kernel patch framework that powers APatch-style root on Android by loading code into the running kernel.",
		category: "android",
		phase: "shipped",
		technologies: ["C", "Linux Kernel", "Android"],
		icon: "material-symbols:extension-outline-rounded",
		repository: "https://github.com/lyravoid/KernelPatch",
		i18n: {
			zh_CN: {
				summary:
					"通过向运行中的内核加载代码，为 APatch 风格 Root 提供支持的内核补丁框架。",
			},
			ja: {
				summary:
					"実行中のカーネルにコードをロードして APatch 形式の Root を実現するカーネルパッチフレームワーク。",
			},
		},
	},
];

/** 获取所有项目数据列表 */
export function getProjectsList(): ProjectItem[] {
	return projectsData;
}
