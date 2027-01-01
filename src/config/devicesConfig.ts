import type { DevicesConfig } from "@/types/devicesConfig";
import { withUserConfig } from "../utils/config-overlay.ts";

/**
 * 设备展示页行为与展示配置。
 *
 * 遵循「配置管行为，数据管内容」原则：
 * - enable：页面总开关；false 时导航入口同步隐藏，访问 /devices/ 跳转 404；
 * - categories：场景分类清单（数组顺序即页面顶部 Chips 顺序）；
 * - disabledIds：可选被禁用的设备 ID 列表；
 *
 * 注：设备的具体清单数据（设备名、品牌、规格、感受说明、图片等）请在 `src/data/devices.ts` 中维护。
 */
export const devicesConfig: DevicesConfig = withUserConfig("devices", {
	enable: true,
	title: "$t:devices",
	description: "$t:devicesBanner",
	categories: [
		{
			key: "desk",
			label: "Desk Setup",
			icon: "material-symbols:desktop-windows-outline-rounded",
			description: "Workstation & home office hardware",
			i18n: {
				zh_CN: { label: "桌面配置", description: "工作站与家庭办公硬件" },
				ja: {
					label: "デスク環境",
					description: "ワークステーションとホームオフィス機器",
				},
			},
		},
		{
			key: "mobile",
			label: "Mobile & EDC",
			icon: "material-symbols:phone-iphone",
			description: "Daily portable devices & smart gadgets",
			i18n: {
				zh_CN: {
					label: "移动与随身设备",
					description: "日常随身设备与智能小物",
				},
				ja: {
					label: "モバイル・EDC",
					description: "日常の携帯デバイスとスマートガジェット",
				},
			},
		},
		{
			key: "audio",
			label: "Audio & Visual",
			icon: "material-symbols:headphones-rounded",
			description: "Headphones, speakers & monitoring gears",
			i18n: {
				zh_CN: { label: "音频与影音", description: "耳机、音箱与监听设备" },
				ja: {
					label: "オーディオ・映像",
					description: "ヘッドホン、スピーカー、モニタリング機器",
				},
			},
		},
		{
			key: "peripheral",
			label: "Peripherals",
			icon: "material-symbols:keyboard-outline-rounded",
			description: "Keyboards, mice & desk accessories",
			i18n: {
				zh_CN: { label: "外设", description: "键盘、鼠标与桌面配件" },
				ja: {
					label: "周辺機器",
					description: "キーボード、マウス、デスクアクセサリー",
				},
			},
		},
	],
	// disabledIds: [],
});
