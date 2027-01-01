import { localizeItems } from "../i18n/localized-content.ts";
import type { LocalizedOverrides } from "../types/localizedContent.ts";
/**
 * 站点罗盘数据（本地数据源）。
 * 用途：src/pages/compass.astro → organisms/CompassSection → molecules/CompassTile。
 * 添加站点：往对应 Shelf.entries 追加一项；数组顺序即展示顺序。
 * - icon：Iconify 名（material-symbols:xxx）或图片 URL（http(s)/绝对路径）；
 *   省略时瓷砖显示 label 首字母 tonal 块（不自动抓取 favicon）。
 * - image：用户自定义图片 URL（http(s)/绝对路径），优先于 icon 渲染；
 *   加载失败自动降级为首字母块。
 */

/** 单条站点记录 */
export interface CompassEntry {
	i18n?: LocalizedOverrides;
	/** 站点名（瓷砖标题） */
	label: string;
	/** 外链地址 */
	href: string;
	/** 一句话说明（瓷砖副行；省略则显示域名） */
	note?: string;
	/** 图标：Iconify 名或图片 URL；省略 = 首字母兜底 */
	icon?: string;
	/** 用户自定义图片（http(s)/绝对路径）：优先于 icon 渲染；省略则走 icon/首字母 */
	image?: string;
}

/** 分组（Shelf = 罗盘上的收纳格） */
export interface CompassShelf {
	i18n?: LocalizedOverrides;
	/** 锚点 id（字母数字，作分组定位与跳转） */
	key: string;
	/** 分组名 */
	name: string;
	/** 分组图标（Iconify 名，SectionTitle 行首） */
	icon?: string;
	/** 分组副文案（标题下弱文本，可选） */
	blurb?: string;
	entries: CompassEntry[];
}

export const compassData: CompassShelf[] = [
	{
		key: "dev",
		name: "Development",
		icon: "material-symbols:code-rounded",
		blurb: "Sites I keep open while writing code",
		entries: [
			{
				label: "GitHub",
				href: "https://github.com",
				note: "Code hosting & collaboration",
				icon: "fa7-brands:github",
				i18n: {
					zh_CN: { note: "代码托管与协作" },
					ja: { note: "コードホスティングとコラボレーション" },
				},
			},
			{
				label: "MDN",
				href: "https://developer.mozilla.org",
				note: "Authoritative web docs",
				icon: "material-symbols:menu-book-rounded",
				i18n: {
					zh_CN: { note: "权威 Web 文档" },
					ja: { note: "信頼できる Web ドキュメント" },
				},
			},
			{
				label: "Stack Overflow",
				href: "https://stackoverflow.com",
				note: "Q&A and debugging",
				i18n: { zh_CN: { note: "问答与调试" }, ja: { note: "Q&A とデバッグ" } },
			},
		],
		i18n: {
			zh_CN: { name: "开发", blurb: "写代码时常驻的站点" },
			ja: { name: "開発", blurb: "コードを書くときによく開くサイト" },
		},
	},
	{
		key: "design",
		name: "Design",
		icon: "material-symbols:palette-outline-rounded",
		blurb: "Colors, icons and inspiration",
		entries: [
			{
				label: "Iconify",
				href: "https://icon-sets.iconify.design",
				note: "Searchable open-source icon sets",
				i18n: {
					zh_CN: { note: "可搜索的开源图标集" },
					ja: { note: "検索可能なオープンソースアイコンセット" },
				},
			},
			{
				label: "Material Symbols",
				href: "https://fonts.google.com/icons",
				note: "Official M3 icon set",
				icon: "material-symbols:star-rounded",
				i18n: {
					zh_CN: { note: "官方 M3 图标集" },
					ja: { note: "公式 M3 アイコンセット" },
				},
			},
			{
				label: "Excalidraw",
				href: "https://excalidraw.com",
				note: "Hand-drawn whiteboard collaboration",
				i18n: {
					zh_CN: { note: "手绘白板协作" },
					ja: { note: "手書き風ホワイトボード共同編集" },
				},
			},
		],
		i18n: {
			zh_CN: { name: "设计", blurb: "颜色、图标与灵感" },
			ja: { name: "デザイン", blurb: "色、アイコン、インスピレーション" },
		},
	},
	{
		key: "tools",
		name: "Tools",
		icon: "material-symbols:build-outline-rounded",
		entries: [
			{
				label: "Squoosh",
				href: "https://squoosh.app",
				note: "Image compression & conversion",
				i18n: {
					zh_CN: { note: "图片压缩与格式转换" },
					ja: { note: "画像圧縮と変換" },
				},
			},
			{
				label: "Regex101",
				href: "https://regex101.com",
				note: "Regex testing & debugging",
				i18n: {
					zh_CN: { note: "正则测试与调试" },
					ja: { note: "正規表現テストとデバッグ" },
				},
			},
		],
		i18n: { zh_CN: { name: "工具" }, ja: { name: "ツール" } },
	},
	{
		key: "reads",
		name: "Reading",
		icon: "material-symbols:auto-stories-outline-rounded",
		entries: [
			{ label: "Hacker News", href: "https://news.ycombinator.com" },
			{ label: "V2EX", href: "https://www.v2ex.com" },
			{
				label: "Solidot",
				href: "https://www.solidot.org",
				note: "Tech and culture news",
				i18n: {
					zh_CN: { note: "科技与文化新闻" },
					ja: { note: "テクノロジーとカルチャーのニュース" },
				},
			},
		],
		i18n: { zh_CN: { name: "阅读" }, ja: { name: "リーディング" } },
	},
];

export function getCompassShelves(locale?: string): CompassShelf[] {
	return localizeItems(compassData, locale).map((shelf, index) => ({
		...shelf,
		entries: localizeItems(compassData[index].entries, locale),
	}));
}
