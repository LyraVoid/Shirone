import type { LocalizedOverrides } from "../types/localizedContent.ts";
/**
 * 友情链接数据配置（结构与 Mizuki 同款，便于互相迁移）。
 * 用于管理友情链接页面的数据：src/pages/friends.astro → organisms/FriendSection。
 *
 * 添加友链：在 friendsData 中追加一项即可，页面 / 筛选标签自动生成。
 * tags 会聚合为页面顶部的筛选 chip（OR 命中：选中多个标签时命中任一即显示）。
 */
export interface FriendItem {
	i18n?: LocalizedOverrides;
	id: number;
	title: string;
	imgurl: string;
	desc: string;
	siteurl: string;
	tags: string[];
}

import { localizeItems } from "../i18n/localized-content.ts";

// 友情链接数据
export const friendsData: FriendItem[] = [
	{
		id: 1,
		title: "Mizuki",
		imgurl: "https://avatars.githubusercontent.com/u/225602409?v=4&s=640",
		desc: "Another Fuwari-based blog theme with docs",
		siteurl: "https://mizuki.mysqil.com",
		tags: ["Blog", "Theme"],
		i18n: {
			zh_CN: {
				desc: "另一个基于 Fuwari 的博客主题，附完整文档",
				tags: ["博客", "主题"],
			},
			ja: {
				desc: "ドキュメント付きの Fuwari ベースのもう一つのブログテーマ",
				tags: ["ブログ", "テーマ"],
			},
		},
	},
	{
		id: 2,
		title: "Astro",
		imgurl: "https://avatars.githubusercontent.com/u/44914786?v=4&s=640",
		desc: "The web framework for content-driven websites",
		siteurl: "https://astro.build",
		tags: ["Framework"],
		i18n: {
			zh_CN: { desc: "面向内容驱动网站的 Web 框架", tags: ["框架"] },
			ja: {
				desc: "コンテンツ駆動のウェブサイト向け Web フレームワーク",
				tags: ["フレームワーク"],
			},
		},
	},
	{
		id: 3,
		title: "Material 3",
		imgurl: "https://avatars.githubusercontent.com/u/19478152?v=4&s=640",
		desc: "Material Design 3 — the next generation of Material Design",
		siteurl: "https://m3.material.io",
		tags: ["Design"],
		i18n: {
			zh_CN: {
				desc: "Material Design 3——下一代 Material Design",
				tags: ["设计"],
			},
			ja: {
				desc: "Material Design 3 — 次世代の Material Design",
				tags: ["デザイン"],
			},
		},
	},
];

// 获取所有友情链接数据（稳定顺序，测试可复现）
export function getFriendsList(locale?: string): FriendItem[] {
	return localizeItems(friendsData, locale);
}

// 获取随机排序的友情链接数据（避免固定排序，按需使用）
export function getShuffledFriendsList(locale?: string): FriendItem[] {
	const shuffled = [...localizeItems(friendsData, locale)];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
	}
	return shuffled;
}
