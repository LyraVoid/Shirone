/**
 * 设备展示页数据源（纯内容）。
 * 页面展示与筛选规则由 src/config/devicesConfig.ts 控制。
 */
import type { DeviceItem } from "@/types/devicesConfig";

export const devicesData: DeviceItem[] = [
	{
		id: "macbook-pro-16",
		name: 'MacBook Pro 16"',
		brand: "Apple",
		category: "desk",
		status: "active",
		specs: "M3 Max / 64GB / 2TB",
		description:
			"Primary workstation for development, design, and heavy rendering workloads.",
		icon: "material-symbols:laptop-mac-rounded",
		featured: true,
		year: "2024",
		link: "https://www.apple.com/macbook-pro/",
		i18n: {
			zh_CN: { description: "用于开发、设计与重度渲染的主力工作站。" },
			ja: {
				description:
					"開発、デザイン、高負荷レンダリングのためのメインワークステーション。",
			},
		},
	},
	{
		id: "iphone-16-pro",
		name: "iPhone 16 Pro",
		brand: "Apple",
		category: "mobile",
		status: "active",
		specs: "Natural Titanium / 256GB",
		description:
			"Daily driver smartphone with outstanding cameras and a smooth 120Hz ProMotion display.",
		icon: "material-symbols:phone-iphone",
		featured: true,
		year: "2024",
		i18n: {
			zh_CN: {
				description:
					"日常主力手机，拥有出色相机与流畅的 120Hz ProMotion 屏幕。",
			},
			ja: {
				description:
					"優れたカメラと滑らかな 120Hz ProMotion ディスプレイを備えたメインスマートフォン。",
			},
		},
	},
	{
		id: "sony-wh1000xm5",
		name: "Sony WH-1000XM5",
		brand: "Sony",
		category: "audio",
		status: "active",
		specs: "Silver / ANC / LDAC",
		description:
			"Industry-leading noise-canceling headphones for immersive coding sessions and travels.",
		icon: "material-symbols:headphones-rounded",
		year: "2023",
		i18n: {
			zh_CN: { description: "行业领先的降噪耳机，适合沉浸式编程与出行。" },
			ja: {
				description:
					"没入感のあるコーディングや移動に最適な業界トップクラスのノイズキャンセリングヘッドホン。",
			},
		},
	},
	{
		id: "custom-keyboard-75",
		name: "Custom 75% Mechanical Keyboard",
		brand: "Custom",
		category: "peripheral",
		status: "active",
		specs: "Anodized Aluminum / Linear Switches",
		description:
			"Custom gasket-mounted keyboard tuned for deep, quiet typing acoustics.",
		icon: "material-symbols:keyboard-outline-rounded",
		year: "2025",
		i18n: {
			zh_CN: { description: "客制化垫片结构键盘，调校出深沉安静的敲击声学。" },
			ja: {
				description:
					"深く静かな打鍵音に調整されたカスタムガスケットマウントキーボード。",
			},
		},
	},
	{
		id: "ipad-pro-11",
		name: 'iPad Pro 11"',
		brand: "Apple",
		category: "mobile",
		status: "backup",
		specs: "Space Gray / 128GB",
		description:
			"Secondary mobile screen and digital notepad for sketching ideas and reading papers.",
		icon: "material-symbols:tablet-mac-rounded",
		year: "2021",
		i18n: {
			zh_CN: {
				description: "辅助移动屏幕与数字记事本，用于速写创意与阅读论文。",
			},
			ja: {
				description:
					"アイデアのスケッチや論文読書のためのサブモバイル画面兼デジタルノート。",
			},
		},
	},
];

/** 获取所有设备数据列表 */
export function getDevicesList(): DeviceItem[] {
	return devicesData;
}
