/**
 * 游戏展示页数据源（纯内容）。
 * 页面展示与筛选规则由 src/config/gamesConfig.ts 控制。
 *
 * 封面支持三种写法：
 * - src/assets 相对路径（如本文件所用，走 Astro 图片管线自动优化为 webp/avif）；
 * - /public 绝对路径（如 "/assets/games/xxx.webp"，原样输出）；
 * - 远程 URL（https://…）。
 *
 * 注：以下为演示条目——评分 / 时长 / 状态是占位数值，请按自己的实际情况调整；
 * 封面取自各游戏官方商店页或官网主视觉。
 */
import type { GameItem } from "@/types/gamesConfig";

export const gamesData: GameItem[] = [
	{
		id: "nte-neverness-to-everness",
		name: "NTE: Neverness to Everness",
		developer: "Hotta Studio",
		category: "open-world",
		status: "playing",
		cover: "assets/games/yihuan-hero.jpg",
		icon: "material-symbols:explore-outline-rounded",
		rating: 4.5,
		hours: 86,
		platform: "PC",
		year: "2026",
		tags: ["Open World", "Urban", "Supernatural"],
		description:
			"A supernatural urban open-world RPG. As an anomaly-user who senses the “waves” of people and anomalies, you join E.T.D Squad Six and investigate the city's paranormal events.",
		link: "https://yh.wanmei.com/main.html",
		featured: true,
		i18n: {
			zh_CN: {
				description:
					"超自然都市开放世界 RPG。作为能感知人类与异常「波动」的异象使用者，你加入 E.T.D 第六小队，调查城市的超自然事件。",
				tags: ["开放世界", "都市", "超自然"],
			},
			ja: {
				description:
					"超自然都市オープンワールド RPG。人や異常の「波」を感じ取れる異能者として E.T.D 第六小隊に加わり、街の怪奇事件を調査する。",
				tags: ["オープンワールド", "都市", "超自然"],
			},
		},
	},
	{
		id: "minecraft",
		name: "Minecraft",
		developer: "Mojang Studios",
		category: "sandbox",
		status: "playing",
		cover: "assets/games/minecraft-hero.jpg",
		icon: "material-symbols:widgets-rounded",
		rating: 5,
		hours: 420,
		platform: "PC",
		year: "2011",
		tags: ["Sandbox", "Survival", "Building"],
		description:
			"A blocky sandbox where you mine, craft and build across procedurally generated worlds. Survive the night, or just keep building — alone or with friends.",
		link: "https://www.minecraft.net/",
		i18n: {
			zh_CN: {
				description:
					"方块沙盒，在程序生成的世界中挖掘、合成与建造。夜晚生存下去，或者只管继续建造——独自一人或与朋友一起。",
				tags: ["沙盒", "生存", "建造"],
			},
			ja: {
				description:
					"ブロックのサンドボックス。手続き生成された世界で採掘し、クラフトし、建築する。夜を生き延びても、ただ建て続けてもいい——一人でも友達とでも。",
				tags: ["サンドボックス", "サバイバル", "建築"],
			},
		},
	},
];
