const jpgSizes = [480, 768, 1080];
const squareSizes = [500, 800];
const neteaseRedirects = new Map<string, string>();

function imageUrl(source: string): URL | null {
	const url = URL.parse(source.startsWith("//") ? `https:${source}` : source);
	return url?.protocol === "https:" &&
		!url.username &&
		!url.password &&
		!url.port
		? url
		: null;
}

function chooseSize(sizes: number[], current: number, target: number) {
	if (target <= current) return;
	const larger = sizes.filter((size) => size > current);
	return larger.find((size) => size >= target) ?? larger.at(-1);
}

function qqCover(url: URL, target: number) {
	const match = url.pathname.match(
		/^\/music\/photo_new\/T002R(\d+)x\1M000([a-zA-Z0-9]{14})\.jpg$/,
	);
	if (
		!match ||
		[...url.searchParams].some(
			([key, value]) => key !== "max_age" || !/^\d+$/.test(value),
		)
	)
		return;
	const size = chooseSize(squareSizes, Number(match[1]), target);
	if (!size) return;
	url.pathname = `/music/photo_new/T002R${size}x${size}M000${match[2]}.jpg`;
	return url.href;
}

export async function resolveOnlineCover(
	source: string,
	target: number,
	signal: AbortSignal,
): Promise<string | undefined> {
	let url = imageUrl(source);
	if (!url) return;
	if (url.origin === "https://api.injahow.cn" && url.pathname === "/meting/") {
		const { searchParams } = url;
		const id = searchParams.get("id");
		const server = searchParams.get("server");
		if (
			searchParams.get("type") !== "pic" ||
			!id ||
			[...searchParams].length !== 3
		)
			return;
		if (server === "tencent" && /^[a-zA-Z0-9]{14}$/.test(id)) {
			return qqCover(
				new URL(
					`https://y.gtimg.cn/music/photo_new/T002R90x90M000${id}.jpg?max_age=2592000`,
				),
				target,
			);
		}
		if (server !== "netease" || !/^\d+$/.test(id) || target <= 90) return;
		const cached = neteaseRedirects.get(url.href);
		if (cached) url = imageUrl(cached);
		else {
			const response = await fetch(url, { method: "HEAD", signal });
			if (!response.ok || signal.aborted) return;
			const redirected = imageUrl(response.url);
			if (!redirected || !/^p\d+\.music\.126\.net$/.test(redirected.hostname))
				return;
			if (neteaseRedirects.size >= 64) neteaseRedirects.clear();
			neteaseRedirects.set(url.href, redirected.href);
			url = redirected;
		}
	}
	if (!url) return;
	if (url.hostname === "y.gtimg.cn") return qqCover(url, target);
	if (/^p\d+\.music\.126\.net$/.test(url.hostname)) {
		const match = url.searchParams.get("param")?.match(/^(\d+)y\1$/);
		if (
			!match ||
			url.searchParams.size !== 1 ||
			!/\.(?:jpg|jpeg|png|webp)$/i.test(url.pathname)
		)
			return;
		const size = chooseSize(jpgSizes, Number(match[1]), target);
		if (!size) return;
		url.searchParams.set("param", `${size}y${size}`);
		return url.href;
	}
	if (url.hostname === "imge.kugou.com") {
		const match = url.pathname.match(/^\/stdmusic\/(\d+)\/(\d{8}\/\d+\.jpg)$/);
		if (!match || url.search || target <= Number(match[1])) return;
		// The sized CDN route can upscale; the unsized route returns the original.
		url.pathname = `/stdmusic/${match[2]}`;
		return url.href;
	}
	if (/^img[1-4]\.kuwo\.cn$/.test(url.hostname)) {
		const match = url.pathname.match(
			/^\/star\/albumcover\/(\d+)\/((?:s\d+s\d+|\d+)\/\d+\/\d+\.(?:jpg|png))$/,
		);
		if (!match || url.search) return;
		const size = chooseSize(squareSizes, Number(match[1]), target);
		if (!size) return;
		url.pathname = `/star/albumcover/${size}/${match[2]}`;
		return url.href;
	}
}
