import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { getPublishedInstant, getUpdatedInstant } from "@utils/content-date";
import { getListedPosts } from "@utils/content-utils";
import { isEncryptedPost } from "@utils/post-encryption";
import { getPostUrl } from "@utils/url-utils";
import sanitizeHtml from "sanitize-html";
import { siteMarkdownProcessor } from "./markdown-processor.mjs";

let renderer:
	| ReturnType<typeof siteMarkdownProcessor.createRenderer>
	| undefined;
const feedPostsCache = new Map<string, Promise<FeedPostItem[]>>();

export interface FeedPostItem {
	id: string;
	title: string;
	link: string;
	pubDate: Date;
	updated: Date;
	description: string;
	contentHtml: string;
	category?: string;
	tags: string[];
	isEncrypted: boolean;
}

export function escapeXml(value: unknown): string {
	return String(value ?? "")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&apos;");
}

export function cdata(value: string): string {
	return `<![CDATA[${value.replaceAll("]]>", "]]]]><![CDATA[>")}]]>`;
}

export function sanitizeMdxForFeed(raw: string): string {
	return raw
		.replace(/^import\s+[\s\S]*?['"][^'"]*['"];?\s*$/gm, "")
		.replace(
			/^export\s+(?:const|let|var|function|class|default)\s+[\s\S]*?;/gm,
			"",
		)
		.replace(/<[A-Z][A-Za-z0-9_]*(\s+[^>]*)?\/>/g, "")
		.replace(
			/<[A-Z][A-Za-z0-9_]*(\s+[^>]*)?>([\s\S]*?)<\/[A-Z][A-Za-z0-9_]*>/g,
			"$2",
		)
		.replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
		.trim();
}

export function stripInvalidXmlChars(str: string): string {
	return str.replace(
		// biome-ignore lint/suspicious/noControlCharactersInRegex: https://www.w3.org/TR/xml/#charsets
		/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFDD0-\uFDEF\uFFFE\uFFFF]/g,
		"",
	);
}

type PreRenderedFeedPost = {
	id?: string;
	filePath?: string;
	rendered?: {
		html?: string;
	};
};

const ASTRO_IMAGE_PLACEHOLDER = /__ASTRO_IMAGE_="([^"]+)"/g;

type ResolvedFeedImage = {
	src: string;
	srcSet: {
		values: unknown[];
		attribute: string;
	};
	attributes: Record<string, unknown>;
};

function decodeAstroImagePlaceholder(value: string): Record<string, unknown> {
	return JSON.parse(
		value
			.replace(/&(?:#x22|quot);/g, '"')
			.replace(/&(?:#x27|apos);/g, "'")
			.replace(/&(?:amp|#x26|#38);/g, "&"),
	);
}

function escapeHtmlAttribute(value: unknown): string {
	return String(value)
		.replaceAll("&", "&amp;")
		.replaceAll('"', "&quot;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}

function imageImportId(src: string, filePath?: string): string {
	const importer = filePath?.replaceAll("\\", "/");
	return `${src}?astroContentImageFlag=&importer=${encodeURIComponent(importer ?? "")}`;
}

async function resolveAstroImagePlaceholders(
	html: string,
	filePath?: string,
): Promise<string> {
	const matches = [...html.matchAll(ASTRO_IMAGE_PLACEHOLDER)];
	if (matches.length === 0) return html;

	// These are the same build-time virtual modules Astro uses when it turns
	// content-layer image placeholders into final <img> attributes.
	// @ts-expect-error Astro provides this virtual module during the build.
	const { default: imageAssetMap } = await import("astro:asset-imports");
	// @ts-expect-error Astro provides this virtual module during the build.
	const { getImage } = await import("virtual:astro:get-image");
	const resolveImage = getImage as (
		options: Record<string, unknown>,
	) => Promise<ResolvedFeedImage>;
	const attributesByPlaceholder = new Map<string, string>();

	for (const match of matches) {
		const placeholder = match[0];
		if (attributesByPlaceholder.has(placeholder)) continue;

		const imageOptions = decodeAstroImagePlaceholder(match[1]);
		const src = typeof imageOptions.src === "string" ? imageOptions.src : "";
		let image: ResolvedFeedImage;
		if (URL.canParse(src)) {
			image = await resolveImage(imageOptions);
		} else {
			const imported = imageAssetMap.get(imageImportId(src, filePath));
			if (!imported) continue;
			image = await resolveImage({ ...imageOptions, src: imported });
		}

		const { index: _index, ...attributes } = image.attributes;
		const resolvedAttributes = {
			...attributes,
			src: image.src,
			...(image.srcSet.values.length > 0
				? { srcset: image.srcSet.attribute }
				: {}),
		};
		attributesByPlaceholder.set(
			placeholder,
			Object.entries(resolvedAttributes)
				.filter(([, value]) => value != null)
				.map(([key, value]) => `${key}="${escapeHtmlAttribute(value)}"`)
				.join(" "),
		);
	}

	return html.replaceAll(ASTRO_IMAGE_PLACEHOLDER, (placeholder) => {
		return attributesByPlaceholder.get(placeholder) ?? placeholder;
	});
}

/**
 * Astro's glob loader pre-renders Markdown entries, but MDX entries stay
 * deferred. Local and optimised images are also represented by an
 * `__ASTRO_IMAGE_` placeholder until Astro's content runtime resolves them.
 * Feed generation resolves those placeholders explicitly before sanitizing the
 * HTML, so the feed never publishes an internal Astro marker.
 */
export function getReusableRenderedHtml(
	post: PreRenderedFeedPost,
): string | undefined {
	const sourcePath = post.filePath ?? post.id ?? "";
	if (!/\.md$/i.test(sourcePath) || /\.mdx$/i.test(sourcePath))
		return undefined;

	const html = post.rendered?.html;
	if (!html || html.includes("__ASTRO_IMAGE_")) return undefined;
	return html;
}

export function sanitizeFeedHtml(html: string): string {
	return sanitizeHtml(html, {
		allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img"]),
		allowedAttributes: {
			...sanitizeHtml.defaults.allowedAttributes,
			img: ["src", "alt", "title", "width", "height"],
		},
	});
}

export function getFeedPosts(
	site: URL,
	locale?: string,
): Promise<FeedPostItem[]> {
	if (!import.meta.env.PROD) return renderFeedPosts(site, locale);

	const key = `${site.href}\0${locale ?? ""}`;
	let posts = feedPostsCache.get(key);
	if (!posts) {
		posts = renderFeedPosts(site, locale).catch((error) => {
			feedPostsCache.delete(key);
			throw error;
		});
		feedPostsCache.set(key, posts);
	}
	return posts;
}

async function renderFeedPosts(
	site: URL,
	locale?: string,
): Promise<FeedPostItem[]> {
	// 列出版：未列出（hidden）文章不进 RSS/Atom 订阅源
	const blog = await getListedPosts(locale);
	const translate = (key: I18nKey) => (locale ? i18n(key, locale) : i18n(key));

	return Promise.all(
		blog.map(async (post) => {
			const isEncrypted = isEncryptedPost(post.data);
			let contentHtml: string;

			if (isEncrypted) {
				const notice = translate(I18nKey.postRssEncryptedNotice);
				contentHtml = `<p><em>🔒 ${notice}</em></p>`;
			} else {
				const preRenderedHtml = getReusableRenderedHtml(post);
				if (preRenderedHtml) {
					contentHtml = sanitizeFeedHtml(
						stripInvalidXmlChars(
							await resolveAstroImagePlaceholders(
								preRenderedHtml,
								post.filePath,
							),
						),
					);
				} else {
					const isMdx =
						post.filePath?.endsWith(".mdx") || post.id.endsWith(".mdx");
					const rawContent =
						typeof post.body === "string" ? post.body : String(post.body || "");
					const contentToRender = isMdx
						? sanitizeMdxForFeed(rawContent) || post.data.description || ""
						: rawContent;
					const cleanedContent = stripInvalidXmlChars(contentToRender);
					renderer ??= siteMarkdownProcessor
						.createRenderer({})
						.catch((error) => {
							renderer = undefined;
							throw error;
						});
					const { code } = await (await renderer).render(cleanedContent, {
						fileURL: post.filePath
							? pathToFileURL(resolve(post.filePath))
							: undefined,
					});
					contentHtml = sanitizeFeedHtml(
						await resolveAstroImagePlaceholders(code, post.filePath),
					);
				}
			}

			const postUrl = new URL(getPostUrl(post), site).href;
			const pubDate = getPublishedInstant(post.data);
			const updated = getUpdatedInstant(post.data);

			return {
				id: post.id,
				title: isEncrypted ? `🔒 ${post.data.title}` : post.data.title,
				link: postUrl,
				pubDate,
				updated,
				description:
					isEncrypted && post.data.hideHomeContent
						? translate(I18nKey.postEncryptedSummary)
						: post.data.description || "",
				contentHtml,
				category: post.data.category || undefined,
				tags: post.data.tags || [],
				isEncrypted,
			};
		}),
	);
}

export interface BuildAtomXmlOptions {
	title: string;
	subtitle: string;
	lang: string;
	author: string;
	siteUrl: string;
	feedUrl: string;
	items: FeedPostItem[];
}

export function buildAtomXml({
	title,
	subtitle,
	lang,
	author,
	siteUrl,
	feedUrl,
	items,
}: BuildAtomXmlOptions): string {
	let latestUpdated = new Date(0);
	for (const item of items) {
		if (item.updated > latestUpdated) latestUpdated = item.updated;
	}

	const entries = items
		.map(
			(item) => `  <entry>
    <title>${escapeXml(item.title)}</title>
    <link href="${escapeXml(item.link)}" rel="alternate" type="text/html"/>
    <id>${escapeXml(item.link)}</id>
    <published>${item.pubDate.toISOString()}</published>
    <updated>${item.updated.toISOString()}</updated>
    <summary>${escapeXml(item.description)}</summary>
    <content type="html">${cdata(item.contentHtml)}</content>
    <author><name>${escapeXml(author)}</name></author>${
			item.category
				? `
    <category term="${escapeXml(item.category)}"/>`
				: ""
		}
  </entry>`,
		)
		.join("\n");

	return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${escapeXml(lang)}">
  <title>${escapeXml(title)}</title>
  <subtitle>${escapeXml(subtitle)}</subtitle>
  <link href="${escapeXml(siteUrl)}" rel="alternate" type="text/html"/>
  <link href="${escapeXml(feedUrl)}" rel="self" type="application/atom+xml"/>
  <id>${escapeXml(siteUrl)}</id>
  <updated>${latestUpdated.toISOString()}</updated>
${entries}
</feed>
`;
}
