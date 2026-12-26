import type { MusicCoverEffect } from "../utils/music/cover-shapes.ts";

export type PlaybackMode = "sequence" | "repeat-one" | "shuffle";

export type MusicProvider = "local" | "meting" | "custom" | "mixed";

export type MetingServer =
	| "netease"
	| "tencent"
	| "kugou"
	| "xiami"
	| "baidu"
	| "kuwo"
	| (string & {});

export type MetingType = "playlist" | "song" | "album" | "artist";

export type MusicErrorCode =
	| "empty-playlist"
	| "source-unavailable"
	| "autoplay-blocked"
	| "invalid-track";

export type MusicStatus =
	| "idle"
	| "loading"
	| "ready"
	| "playing"
	| "paused"
	| "error";

export interface TrackDescriptor {
	readonly id: string;
	readonly title: string;
	readonly artist?: string;
	readonly album?: string;
	readonly lyrics?: string;
	readonly translation?: string;
	readonly source: string;
	readonly cover?: string;
	/** 完整播放器专用高清封面；本地曲目省略时沿用普通封面。 */
	readonly coverHD?: string;
	readonly coverHDSrcset?: string;
	/** 标记 Meting 返回的普通封面；只有完整播放器会识别可升级的地址。 */
	readonly metingCover?: boolean;
	/** 构建期生成的封面候选；远程 Meting 曲目保持为空。 */
	readonly coverSrcset?: string;
	readonly coverSizes?: string;
	readonly coverWidth?: number;
	readonly coverHeight?: number;
	readonly duration?: number;
}

export type MusicTrackInput = Pick<TrackDescriptor, "source"> &
	Partial<Omit<TrackDescriptor, "source">>;

export type MetingPreloadMode = "metadata" | "none";

export interface MetingMusicConfig {
	/** 音乐平台，默认 netease（网易云音乐） */
	readonly server?: MetingServer;
	/** 资源类型，默认 playlist（歌单） */
	readonly type?: MetingType;
	/** 歌单 / 单曲 / 专辑 ID */
	readonly id?: string;
	/** Meting API 地址模板，默认使用公开 API */
	readonly api?: string;
	/**
	 * 是否在音乐组件进入视口时预取歌单元数据：
	 * - "metadata"：进入视口即请求一次歌单，**仅取元信息**（曲名/歌手/封面，不预取音频流），
	 *   纯在线模式通常显示第一首曲目（随机模式除外），混合模式保留已有本地曲目；
	 * - "none"（默认）：不预取，等用户播放/展开播放列表时才请求（纯在线模式此前显示「尚未请求」占位）。
	 */
	readonly preload?: MetingPreloadMode;
}

export interface MusicConfig {
	/**
	 * 初始封面特效（默认 rotating-cookie）：rotating-cookie（曲奇轮廓旋转）、
	 * swaying-square（圆角方形轻摆）、circle（静态正圆）、rounded-square（静态圆角方形）、
	 * disc（唱片自转与轴心孔）、slanted（静态斜切圆角轮廓）。
	 * 用户可点击封面循环切换所有特效；省略或传入未知值时回退 rotating-cookie。
	 */
	readonly coverEffect?: MusicCoverEffect;
	/** 是否全局启用音乐功能 */
	readonly enable: boolean;
	/** 音频数据源模式：local（本地曲目） | meting（Meting 远端歌单） | custom（显式传入 tracks） | mixed（本地与远端歌单合并） */
	readonly provider?: MusicProvider;
	/** 本地播放列表（provider 为 local、custom、mixed 时生效；custom 必填，local / mixed 未填时默认读取 src/data/music.ts 中的 musicTracks）。 */
	readonly tracks?: readonly MusicTrackInput[];
	/** 从 public 下的音频补全缺失字段，默认关闭。 */
	readonly parseMetadata?: boolean;
	/** 有歌词来源时显示入口，省略时关闭。 */
	readonly showLyrics?: boolean;
	/** 完整播放器入口，默认开启。关闭后仍可使用侧栏播放控制、歌词和队列。 */
	readonly fullPlayer?: boolean;
	/** 按播放器曲目 ID 分别覆盖原文、译文。 */
	readonly lyricsById?: Readonly<
		Record<string, Pick<TrackDescriptor, "lyrics" | "translation">>
	>;
	/** Meting API 配置（provider 为 meting 或 mixed 时生效） */
	readonly meting?: MetingMusicConfig;
	/** 初始音量，范围 0–1 */
	readonly defaultVolume: number;
	/** 初始播放模式 */
	readonly defaultMode: PlaybackMode;
}

export interface MusicSnapshot {
	readonly playlist: readonly TrackDescriptor[];
	readonly currentIndex: number;
	readonly currentTrack: TrackDescriptor | null;
	readonly status: MusicStatus;
	readonly currentTime: number;
	readonly duration: number;
	readonly volume: number;
	readonly muted: boolean;
	readonly mode: PlaybackMode;
	readonly error: MusicErrorCode | null;
}

export interface MusicRuntime {
	initialize(): Promise<void>;
	getSnapshot(): MusicSnapshot;
	subscribe(listener: (snapshot: MusicSnapshot) => void): () => void;
	play(): Promise<void>;
	pause(): void;
	toggle(): Promise<void>;
	select(index: number): Promise<void>;
	next(): Promise<void>;
	previous(): Promise<void>;
	seek(seconds: number): void;
	setVolume(value: number): void;
	setMuted(value: boolean): void;
	setMode(mode: PlaybackMode): void;
	destroy(): void;
}
