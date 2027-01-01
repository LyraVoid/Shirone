import assert from "node:assert/strict";
import { join } from "node:path";
import test, { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	getPostDefaultSlug,
	isDisabledLocaleDirectoryEntry,
	resolveEntryLocaleInfo,
} from "../src/i18n/content-locale.ts";
import {
	getRootRedirectPath,
	localizedPathFor,
	matchLocalePrefix,
	resolveLocalization,
} from "../src/i18n/localization.ts";
import { localizeField, localizeItem } from "../src/i18n/localized-content.ts";
import { shironeActiveLocale } from "../src/integration/vite/active-locale.ts";

const src = fileURLToPath(new URL("../src", import.meta.url));
const target = join(src, "i18n", "active-locale.ts");
const site = (locales, prefixDefaultLocale = false, lang = "en") => ({
	lang,
	localization: { enable: true, locales, prefixDefaultLocale },
});

describe("resolveLocalization", () => {
	it("stays disabled for missing, disabled, or single-locale configuration", () => {
		for (const config of [
			{ lang: "en" },
			{ lang: "en", localization: { enable: false, locales: { en: "/", zh_CN: "/zh/" } } },
			{ lang: "en", localization: { enable: true, locales: { en: "/zh/" } } },
		]) {
			const localization = resolveLocalization(config);
			assert.equal(localization.enabled, false);
			assert.equal(localization.locales.length, 1);
			assert.equal(localization.locales[0].prefix, "/");
			assert.equal(localization.defaultLocale, "en");
		}
	});

	it("maps dictionary codes, URL prefixes, html tags, and directories", () => {
		const localization = resolveLocalization(
			site({ en: "/", zh_CN: "/zh/", ja: "/ja/" }),
		);
		assert.equal(localization.enabled, true);
		assert.deepEqual(
			localization.locales.map((locale) => [
				locale.code,
				locale.prefix,
				locale.segment,
				locale.htmlLang,
			]),
			[
				["en", "/", "", "en"],
				["zh_CN", "/zh/", "zh", "zh-CN"],
				["ja", "/ja/", "ja", "ja"],
			],
		);
		const zh = localization.byCode.get("zh_CN");
		assert.ok(zh.dirNames.includes("zh"));
		assert.ok(zh.dirNames.includes("zh_cn"));
		assert.ok(zh.dirNames.includes("zh-cn"));
	});

	it("supports prefixDefaultLocale and exposes root redirects", () => {
		const localization = resolveLocalization(
			site({ en: "/en/", zh_CN: "/zh/" }, true),
		);
		assert.equal(localization.enabled, true);
		assert.equal(
			localizedPathFor(localization, "en", "/archive/"),
			"/en/archive/",
		);
		assert.equal(
			getRootRedirectPath(localization, "/archive/"),
			"/en/archive/",
		);
		assert.equal(
			getRootRedirectPath(
				resolveLocalization(site({ en: "/", zh_CN: "/zh/" })),
				"/archive/",
			),
			undefined,
		);
	});

	it("names every conflicting party", () => {
		const cases = [
			[
				site({ en: "/", fr: "/fr/" }),
				/unknown locale "fr".*supported locales/,
			],
			[
				site({ en: "/", zh_CN: "/zh/", "zh-CN": "/zh-cn/" }),
				/locale "zh-CN" conflicts with "zh_CN"/,
			],
			[
				site({ en: "/", zh_CN: "/zh/", ja: "/zh/" }),
				/locales "zh_CN" and "ja" both use prefix "\/zh\/"/,
			],
			[
				site({ en: "/", zh_CN: "/archive/" }),
				/locale "zh_CN" prefix "\/archive\/" conflicts with the site-wide route "\/archive\/"/,
			],
			[
				site({ zh_CN: "/zh/", ja: "/ja/" }),
				/default locale "en".*missing from localization.locales/,
			],
			[
				site({ en: "/", zh_CN: "/zh/" }, true),
				/default locale "en" uses prefix "\/" but prefixDefaultLocale is true/,
			],
			[
				site({ en: "/en/", zh_CN: "/zh/" }, false),
				/default locale "en" uses prefix "\/en\/" but prefixDefaultLocale is false/,
			],
		];
		for (const [config, pattern] of cases) {
			assert.throws(() => resolveLocalization(config), pattern);
		}
	});
});

describe("locale path matching", () => {
	const localization = resolveLocalization(
		site({ en: "/", zh_CN: "/zh/", ja: "/ja/" }),
	);

	it("matches locale prefixes and keeps the rest", () => {
		assert.equal(matchLocalePrefix(localization, "/zh/").locale.code, "zh_CN");
		assert.equal(matchLocalePrefix(localization, "/zh/archive/").rest, "/archive/");
		assert.equal(matchLocalePrefix(localization, "/zh").rest, "/");
		assert.equal(matchLocalePrefix(localization, "/ja/posts/x/").rest, "/posts/x/");
		assert.equal(matchLocalePrefix(localization, "/archive/").locale.code, "en");
		assert.equal(matchLocalePrefix(localization, "/zh-topic/").locale.code, "en");
	});

	it("formats localized site paths without duplication", () => {
		assert.equal(localizedPathFor(localization, "zh_CN", "/"), "/zh/");
		assert.equal(localizedPathFor(localization, "zh_CN", "/posts/a/"), "/zh/posts/a/");
		assert.equal(localizedPathFor(localization, "en", "/posts/a/"), "/posts/a/");
	});
});

describe("resolveEntryLocaleInfo", () => {
	const localization = resolveLocalization(
		site({ en: "/", zh_CN: "/zh/", ja: "/ja/" }),
	);

	it("prefers the locale directory and strips it from slugs", () => {
		const entry = {
			id: "zh/hello",
			filePath: "src/content/posts/zh/hello.md",
			data: { lang: "", translationKey: "" },
		};
		const info = resolveEntryLocaleInfo(entry, localization);
		assert.equal(info.locale, "zh_CN");
		assert.equal(info.fromLocaleDir, true);
		assert.equal(info.relativeId, "hello");
		assert.equal(info.relativeSourcePath, "hello.md");
		assert.equal(getPostDefaultSlug(entry, localization), "hello");
	});

	it("falls back to lang and then the default locale", () => {
		const ja = resolveEntryLocaleInfo(
			{ id: "outside", data: { lang: "ja-JP" } },
			localization,
		);
		assert.equal(ja.locale, "ja");
		assert.equal(ja.fromLocaleDir, false);
		assert.equal(ja.relativeId, "outside");
		const fallback = resolveEntryLocaleInfo(
			{ id: "plain", data: {} },
			localization,
		);
		assert.equal(fallback.locale, "en");
	});

	it("reports both sides for directory/lang conflicts", () => {
		assert.throws(
			() =>
				resolveEntryLocaleInfo(
					{
						id: "zh/conflict",
						filePath: "src/content/posts/zh/conflict.md",
						data: { lang: "ja" },
					},
					localization,
				),
			/posts\/zh\/conflict\.md.*language directory "zh" \(locale "zh_CN"\).*declares lang "ja" \(locale "ja"\)/,
		);
	});

	it("reports file path and language for unsupported lang", () => {
		assert.throws(
			() =>
				resolveEntryLocaleInfo(
					{
						id: "unknown",
						filePath: "src/content/posts/unknown.md",
						data: { lang: "fr" },
					},
					localization,
				),
			/posts\/unknown\.md.*unsupported lang "fr".*en, zh_CN, ja/,
		);
	});
});

describe("disabled localization fallback", () => {
	const disabledEn = resolveLocalization({
		lang: "en",
		localization: {
			enable: false,
			locales: { en: "/", zh_CN: "/zh/", ja: "/ja/" },
			prefixDefaultLocale: false,
		},
	});

	it("keeps default-locale directory content and strips its directory prefix", () => {
		const entry = {
			id: "en/hello.md",
			filePath: "src/content/posts/en/hello.md",
			data: {},
		};
		const info = resolveEntryLocaleInfo(entry, disabledEn);
		assert.equal(info.locale, "en");
		assert.equal(info.relativeId, "hello.md");
		assert.equal(info.relativeSourcePath, "hello.md");
		assert.equal(info.fromLocaleDir, true);
		assert.equal(getPostDefaultSlug(entry, disabledEn), "hello");
		assert.equal(isDisabledLocaleDirectoryEntry(entry, disabledEn), false);
	});

	it("still excludes configured translated language directories", () => {
		const entry = {
			id: "zh/hello.md",
			filePath: "src/content/posts/zh/hello.md",
			data: {},
		};
		assert.equal(isDisabledLocaleDirectoryEntry(entry, disabledEn), true);
	});

	it("keeps legacy nested content folders when localization was never configured", () => {
		const legacy = resolveLocalization({ lang: "en" });
		const entry = {
			id: "en/note.md",
			filePath: "src/content/posts/en/note.md",
			data: {},
		};
		assert.equal(isDisabledLocaleDirectoryEntry(entry, legacy), false);
		assert.equal(
			resolveEntryLocaleInfo(entry, legacy).relativeId,
			"en/note.md",
		);
		assert.equal(
			isDisabledLocaleDirectoryEntry(
				{ id: "zh/note.md", filePath: "src/content/posts/zh/note.md", data: {} },
				legacy,
			),
			false,
		);
	});

	it("supports a Simplified Chinese default with root URLs and zh directory fallback", () => {
		const localized = resolveLocalization({
			lang: "zh_CN",
			localization: {
				enable: true,
				locales: { zh_CN: "/", en: "/en/", ja: "/ja/" },
				prefixDefaultLocale: false,
			},
		});
		assert.equal(localized.byCode.get("zh_CN")?.htmlLang, "zh-CN");
		assert.equal(localizedPathFor(localized, "zh_CN", "/posts/hello/"), "/posts/hello/");
		assert.equal(localizedPathFor(localized, "en", "/posts/hello/"), "/en/posts/hello/");
		assert.ok(localized.byCode.get("zh_CN")?.dirNames.includes("zh"));

		const disabledZh = resolveLocalization({
			lang: "zh_CN",
			localization: {
				enable: false,
				locales: { zh_CN: "/", en: "/en/", ja: "/ja/" },
				prefixDefaultLocale: false,
			},
		});
		const zhEntry = {
			id: "zh/hello.md",
			filePath: "src/content/posts/zh/hello.md",
			data: {},
		};
		assert.equal(
			resolveEntryLocaleInfo(zhEntry, disabledZh).relativeId,
			"hello.md",
		);
		assert.equal(
			isDisabledLocaleDirectoryEntry(zhEntry, disabledZh),
			false,
		);
		assert.equal(
			isDisabledLocaleDirectoryEntry(
				{ id: "en/hello.md", filePath: "src/content/posts/en/hello.md", data: {} },
				disabledZh,
			),
			true,
		);
	});
});

describe("shironeActiveLocale multilingual trimming", () => {
	it("imports only the enabled dictionaries", () => {
		const code = shironeActiveLocale(
			{ packageSrc: src },
			"en",
			["en", "zh_CN", "ja"],
		).load(target);
		assert.match(code, /import \{ en \} from "\.\/languages\/en\.ts";/);
		assert.match(code, /import \{ zh_CN \} from "\.\/languages\/zh_CN\.ts";/);
		assert.match(code, /import \{ ja \} from "\.\/languages\/ja\.ts";/);
		assert.doesNotMatch(code, /languages\/ko\.ts/);
		assert.doesNotMatch(code, /languages\/zh_TW\.ts/);
		assert.match(code, /getTranslationForLocale\(code\)/);
	});

	it("keeps the legacy single-dictionary branch for one locale", () => {
		const code = shironeActiveLocale({ packageSrc: src }, "zh_CN", [
			"zh_CN",
		]).load(target);
		assert.match(code, /import \{ zh_CN \} from "\.\/languages\/zh_CN\.ts";/);
		assert.doesNotMatch(code, /const dictionaries/);
		assert.match(code, /getTranslationForLocale/);
	});

	it("reads the active page dictionary from the document in client builds", () => {
		const plugin = shironeActiveLocale({ packageSrc: src }, "en", [
			"en",
			"zh_CN",
		]);
		const code = plugin.load.call(
			{ environment: { name: "client" } },
			target,
		);
		assert.match(code, /data-i18n-dictionary/);
		assert.doesNotMatch(code, /import .*languages/);
		assert.match(code, /getFallbackTranslation/);
	});
});

describe("localized content overrides", () => {
	const item = {
		id: "sample",
		title: "Base",
		desc: "Base description",
		tags: ["one"],
		i18n: {
			zh_CN: { title: "示例", desc: "中文说明", tags: ["一"] },
			ja: { title: "サンプル", desc: "日本語の説明" },
		},
	};

	it("merges locale overrides and falls back to base values", () => {
		assert.deepEqual(localizeItem(item, "zh_CN"), {
			id: "sample",
			title: "示例",
			desc: "中文说明",
			tags: ["一"],
		});
		assert.deepEqual(localizeItem(item, "ja"), {
			id: "sample",
			title: "サンプル",
			desc: "日本語の説明",
			tags: ["one"],
		});
		assert.deepEqual(localizeItem(item, "en"), {
			id: "sample",
			title: "Base",
			desc: "Base description",
			tags: ["one"],
		});
	});

	it("localizes single config fields", () => {
		const config = {
			title: "Base",
			i18n: { zh_CN: { title: "中文标题" }, ja: { title: "日本語タイトル" } },
		};
		assert.equal(localizeField(config, "title", config.title, "zh_CN"), "中文标题");
		assert.equal(localizeField(config, "title", config.title, "en"), "Base");
	});
});
