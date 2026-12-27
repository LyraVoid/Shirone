import type { MusicTrackInput } from "@/types/musicConfig";

/**
 * 侧栏音乐本地曲目数据源。
 * 遵循「零额外负担」原则：配置与数据解耦，此处专用于管理本地曲目列表。
 *
 * local / mixed 模式未指定 tracks 时使用本清单；custom 模式直接配置 tracks。
 * 音频放在 public/ 下，按下面的示例逐首登记。目录不会被自动扫描。
 *
 * 添加曲目：在 musicTracks 中追加一项即可：
 * - 开启 parseMetadata 后，本地曲目只需 source，手动填写的字段优先。
 * - id: 唯一标识。开启解析后，本地文件可按路径生成 ID；同一文件重复使用时请手填不同 ID。
 * - title: 曲目标题。未开启解析或使用外链时，id、title 和 source 均必填。
 * - artist: 艺术家（可选）
 * - album: 专辑名称（可选，仅保存在曲目数据中）
 * - cover: 封面图地址（可选；推荐相对 /src，亦支持 /public 或绝对 URL）
 * - coverHD: 完整播放器专用高清图（可选，路径规则同 cover）。未填时沿用普通封面或内嵌缩略图。
 *   推荐将有权再分发的高清原图放到 src/assets/images/music/hd/，构建时自动生成不同尺寸；
 *   public 和外链按原地址加载。未填写 coverHD 时不会查询外部平台。
 * - source: 音频文件地址（相对 /public 或绝对 URL）
 * - duration: 曲目时长（秒，可选）
 * - lyrics: 歌词正文或 .lrc 路径（可选）。开启 showLyrics 后，未填写时优先查找音频旁同名 .lrc，
 *   若同时开启 parseMetadata，还可读取音频内嵌歌词。曲目 ID 对应的 lyricsById 配置优先。
 * - translation: 独立译文正文或 .lrc 路径（可选）。同步歌词按相同时间戳配对。
 *
 * 示例：把音频放入 public/music/demo.mp3，同名歌词放在 public/music/demo.lrc。
 * 1. 自动解析（parseMetadata: true）：{ source: "/music/demo.mp3" }
 * 2. 自动解析并覆盖部分标签：{ source: "/music/demo.mp3", artist: "自定义歌手", cover: "/music/demo.webp" }
 * 3. 完全手动指定曲目信息与双语歌词：
 *    {
 *      id: "demo", title: "示例曲目", artist: "艺术家", album: "专辑",
 *      source: "/music/demo.mp3", cover: "/music/demo.webp", duration: 180,
 *      coverHD: "/music/demo-hd.webp",
 *      lyrics: "/music/demo.lrc", translation: "/music/demo.zh.lrc",
 *    }
 */
export const musicTracks: readonly MusicTrackInput[] = [
	{
		id: "dazbee",
		title: "口笛で愛は歌えない",
		artist: "Dazbee",
		cover: "assets/images/music/dazbee.webp",
		coverHD: "assets/images/music/hd/dazbee.webp",
		source: "/assets/music/url/dazbee.mp3",
		duration: 241,
	},
	{
		id: "hitori",
		title: "ひとり上手",
		artist: "Kaya",
		cover: "assets/images/music/hitori.webp",
		coverHD: "assets/images/music/hd/hitori.webp",
		source: "/assets/music/url/hitori.mp3",
		duration: 253,
	},
	{
		id: "xryx",
		title: "眩耀夜行",
		artist: "スリーズブーケ",
		cover: "assets/images/music/xryx.webp",
		coverHD: "assets/images/music/hd/xryx.webp",
		source: "/assets/music/url/xryx.mp3",
		duration: 245,
	},
	{
		id: "cl",
		title: "春雷の頃",
		artist: "22/7",
		cover: "assets/images/music/cl.webp",
		coverHD: "assets/images/music/hd/cl.webp",
		source: "/assets/music/url/cl.mp3",
		duration: 242,
	},
];
