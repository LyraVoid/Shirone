import { musicTracks } from "../data/music.ts";
import type {
	MetingMusicConfig,
	MusicConfig,
	MusicProvider,
	MusicTrackInput,
	PlaybackMode,
	TrackDescriptor,
} from "../types/musicConfig.ts";
import { withUserConfig } from "../utils/config-overlay.ts";
import { isMusicCoverEffect } from "../utils/music/cover-shapes.ts";
import {
	ABSOLUTE_MEDIA_SOURCE,
	musicTrackId,
	normalizeMediaSource,
} from "../utils/music/track-input.ts";

/**
 * 侧栏音乐配置单一真源。
 * 遵循「零额外负担」原则：禁用时不产生任何网络请求与额外 DOM。
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * 启用条件：enable 为 true，sidebarConfig.components 中的 music 条目也要启用，
 * 并且所选模式下至少有一首有效曲目或一个有效的在线资源 ID。
 * 以下示例只列出需要调整的字段。保留 defaultVolume、defaultMode 等公共配置。
 * 当前演示使用 mixed；省略 provider 时回退为 local。
 *
 * 【四种工作模式（Provider）使用指南】
 * ─────────────────────────────────────────────────────────────────────────────
 * 1. "local"（本地独立模式，默认）：
 *    - 数据源：src/data/music.ts
 *    - 特点：使用本站音频时无需访问外部歌单 API。构建时输出曲目清单，播放时仍需能访问音频文件。
 *    - 示例：
 *      provider: "local",
 *      parseMetadata: true,
 *      showLyrics: true,
 *    - 将音频放到 public/music/demo.mp3，在 musicTracks 中添加 { source: "/music/demo.mp3" }。
 *      不自动扫描目录。若显式设置 tracks（包括空数组），它会替代 musicTracks。
 *
 * 2. "custom"（自定义列表模式）：
 *    - 数据源：直接在 tracks 字段显式传入曲目数组（支持外链音频与封面）
 *    - 特点：灵活自定义，无需修改通用数据文件。
 *    - 示例：
 *      provider: "custom",
 *      tracks: [
 *        { id: "song-1", title: "Song", artist: "Artist", source: "https://.../a.mp3", cover: "https://.../c.jpg" }
 *      ]
 *
 *    - custom 只使用 tracks；外链音频需提供 id、title、source，不会下载解析标签。
 *      本站文件同样支持 parseMetadata 和同名歌词文件。
 *
 * 3. "meting"（云端歌单模式）：
 *    - 数据源：Meting API 远端歌单（网易云 / QQ音乐 / 酷狗等）
 *    - 特点：客户端按需获取歌曲名称、歌手、播放地址、封面及歌词地址，实际字段取决于接口。
 *    - 可选 `preload: "metadata"`：组件进入视口即预取歌单元数据（不含音频流），
 *      不会自动播放，也不预取歌词正文；默认 "none"（不预取，交互后才请求）。
 *    - 示例：
 *      provider: "meting",
 *      meting: { server: "netease", type: "playlist", id: "14164869977" }
 *
 *    - QQ 音乐示例：
 *      meting: { server: "tencent", type: "playlist", id: "你的QQ音乐歌单ID", preload: "metadata" }
 *    - server 默认 netease，酷狗使用 kugou。type 默认 playlist，也可按接口支持选择 song、album、artist。
 *      id 填对应资源的 ID 字符串。自定义 api 模板见下方配置；接口应允许跨域读取并返回曲目数组。
 *    - 完整播放器会尝试升级已识别的网易云、QQ、酷狗和酷我 HTTPS 封面地址；其他地址沿用原图。
 *      支持范围按实际返回的封面地址判断，不代表默认接口支持所有歌单，详见配置 README。
 *
 * 4. "mixed"（混合增强模式，推荐）：
 *    - 数据源：本地曲目（src/data/music.ts）+ Meting API 远端歌单自动合并
 *    - 特点：先展示本地曲目，按 preload 策略请求远端歌单，就绪后按 ID 去重并追加；
 *            在线请求失败时保留已有本地曲目。和 local 一样，显式填写 tracks 会覆盖本地清单。
 *    - 示例：
 *      provider: "mixed",
 *      meting: { server: "netease", type: "playlist", id: "14164869977" }
 *
 * 【歌词与翻译】
 * - showLyrics 开启后，仅当前曲目有歌词来源时显示入口。展开时才请求歌词文件。
 * - 本地：曲目 lyrics > 音频旁同名 .lrc > 内嵌歌词（需同时开启 parseMetadata）。
 * - 在线：读取歌曲的 HTTPS lrc 地址。可用 lyricsById 分别覆盖任一曲目的歌词或翻译。
 * - 绑定在线歌曲时键为 meting-平台-歌曲ID，例如 meting-netease-12345，注意区分歌曲与歌单 ID。
 * - 同步歌词可点击跳转；手动滚动后点箭头或等待 4 秒恢复跟随。纯文本仅供阅读。
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const musicConfig: MusicConfig = withUserConfig("music", {
	enable: true,
	provider: "mixed",
	// 默认关闭。开启后仅解析 public 内已登记的音频；只填 source 即可，手填字段优先。
	parseMetadata: false,
	// 省略时关闭。有来源才显示入口；同名 .lrc 可独立使用，内嵌歌词还需开启 parseMetadata。
	showLyrics: true,
	// 完整播放器：默认开启，省略时同样开启。桌面端展开双栏面板，窄屏设备全屏显示。
	// 设为 false 时不生成展开入口、完整播放器脚本、样式和高清封面候选，侧栏控制、歌单和 showLyrics 独立生效。
	fullPlayer: true,
	// 按曲目 ID 覆盖歌词或翻译，在线曲目用歌曲 ID，示例：
	// lyricsById: { "meting-netease-12345": { lyrics: "/music/demo.lrc", translation: "/music/demo.zh.lrc" } },
	// tracks: [
	// 	{
	// 		id: "custom-1",
	// 		title: "示例曲目",
	// 		artist: "艺术家",
	// 		cover: "/assets/music/cover/example.webp",
	// 		// 可选：仅打开完整播放器显示封面时加载。省略时继续使用上面的普通封面。
	// 		coverHD: "/assets/music/cover/example-hd.webp",
	// 		source: "/assets/music/url/example.mp3",
	// 		duration: 240,
	// 		lyrics: "/music/demo.lrc",
	// 		translation: "/music/demo.zh.lrc",
	// 	},
	// ],
	meting: {
		// 网易云 netease、QQ 音乐 tencent、酷狗 kugou；id 填对应平台的资源 ID 字符串。
		server: "netease",
		type: "playlist",
		id: "14164869977",
		// 自定义接口可填 api: "https://example.org/music?server=:server&type=:type&id=:id&r=:r"。
		// 进入视口时预取歌单元数据（不预取音频和歌词正文）：
		// "metadata"（取）| "none"（默认，播放或展开歌单时请求；纯在线模式在请求前显示「尚未请求」）
		preload: "none",
	},
	// 初始封面特效（点击封面可循环切换，刷新后回到此处配置；减弱动态效果时不旋转、过渡直接到位）：
	// "rotating-cookie"（默认，十二瓣曲奇轮廓 30s/圈旋转，暂停收回正圆，图片固定）
	// "swaying-square"（圆角方形轮廓 ±10° 轻摆、8s 往返，暂停收回正圆，图片固定）
	// "circle"（静态正圆） | "rounded-square"（静态 30% 比例圆角方形） | "slanted"（静态圆润斜切轮廓）
	// "disc"（唱片：图片本体 20s/圈自转，播放时展开 3% 半径轴心孔与细暗环，暂停闭合暗纹并停在当前角度）
	coverEffect: "rotating-cookie",
	// 初始音量 0–1，浏览器已保存的音量优先。
	defaultVolume: 0.7,
	// 初始模式：sequence 顺序、repeat-one 单曲循环、shuffle 随机。
	defaultMode: "sequence",
});

export interface ResolvedMusicOptions {
	readonly provider: MusicProvider;
	readonly playlist: readonly TrackDescriptor[];
	readonly meting?: MetingMusicConfig;
	readonly coverEffect?: MusicConfig["coverEffect"];
	readonly defaultVolume: number;
	readonly defaultMode: PlaybackMode;
}

function normalizeTrack(
	track: MusicTrackInput,
	usedIds: Set<string>,
	parseMetadata: boolean,
	fullPlayer: boolean,
): TrackDescriptor | null {
	const source = normalizeMediaSource(track.source);
	if (!source) return null;
	const id = musicTrackId(track, parseMetadata);
	let title = track.title?.trim();
	if (!title && parseMetadata && !ABSOLUTE_MEDIA_SOURCE.test(source)) {
		title = source
			.split(/[?#]/)[0]
			.split("/")
			.pop()
			?.replace(/\.[^.]+$/, "");
		if (title) {
			try {
				title = decodeURIComponent(title);
			} catch {
				/* Keep the original filename. */
			}
		}
	}
	if (!id || !title || usedIds.has(id)) return null;

	usedIds.add(id);
	const artist = track.artist?.trim() || undefined;
	const cover = track.cover
		? (normalizeMediaSource(track.cover) ?? undefined)
		: undefined;
	const coverHD =
		fullPlayer && track.coverHD && normalizeMediaSource(track.coverHD);
	const duration =
		typeof track.duration === "number" &&
		Number.isFinite(track.duration) &&
		track.duration > 0
			? track.duration
			: undefined;

	const album = track.album?.trim();
	return Object.freeze({
		id,
		title,
		source,
		artist,
		cover,
		...(coverHD && coverHD !== cover && { coverHD }),
		duration,
		...(album && { album }),
	});
}

export function clampMusicVolume(value: number, fallback = 0.7): number {
	if (!Number.isFinite(value)) return fallback;
	return Math.min(1, Math.max(0, value));
}

/** 补齐 meting 配置的默认值（如 preload 默认 "none"），让 ResolvedMusicOptions 自包含。 */
function resolveMetingConfig(
	meting: MetingMusicConfig | undefined,
): MetingMusicConfig | undefined {
	if (!meting) return meting;
	return Object.freeze({ ...meting, preload: meting.preload ?? "none" });
}

export function resolveMusicOptions(
	config: MusicConfig,
): ResolvedMusicOptions | null {
	if (!config.enable) return null;

	const provider: MusicProvider = config.provider ?? "local";
	const defaults = {
		coverEffect: isMusicCoverEffect(config.coverEffect)
			? config.coverEffect
			: "rotating-cookie",
		defaultVolume: clampMusicVolume(config.defaultVolume),
		defaultMode: config.defaultMode,
	};

	if (provider === "meting") {
		const id = config.meting?.id?.trim();
		if (!id) return null;
		return Object.freeze({
			provider: "meting",
			playlist: Object.freeze([]),
			meting: resolveMetingConfig(config.meting),
			...defaults,
		});
	}

	let rawTracks: readonly MusicTrackInput[] = [];
	if (provider === "local" || provider === "mixed") {
		rawTracks = config.tracks ?? musicTracks;
	} else if (provider === "custom") {
		rawTracks = config.tracks ?? [];
	}

	const usedIds = new Set<string>();
	const playlist = rawTracks
		.map((track) =>
			normalizeTrack(
				track,
				usedIds,
				config.parseMetadata === true,
				config.fullPlayer !== false,
			),
		)
		.filter((track): track is TrackDescriptor => track !== null);

	if (provider === "mixed") {
		const metingId = config.meting?.id?.trim();
		if (playlist.length === 0 && !metingId) return null;
		return Object.freeze({
			provider: "mixed",
			playlist: Object.freeze(playlist),
			meting: resolveMetingConfig(config.meting),
			...defaults,
		});
	}

	if (playlist.length === 0) return null;

	return Object.freeze({
		provider,
		playlist: Object.freeze(playlist),
		...defaults,
	});
}
