import { type CollectionEntry, getCollection } from "astro:content";
import { getSiteLocalization } from "@i18n/current";
import type { LocaleName } from "@i18n/locale-aliases";

export type SpecEntry = CollectionEntry<"spec">;

export interface AboutVersion {
	entry: SpecEntry;
	fromLocaleDir: boolean;
}

/**
 * Real `about` content versions per locale. Non-default locales only count
 * when a file exists inside that locale's directory under `content/spec/`.
 */
export async function getAboutVersions(): Promise<
	Map<LocaleName, AboutVersion>
> {
	const localization = getSiteLocalization();
	const entries = await getCollection("spec");
	const versions = new Map<LocaleName, AboutVersion>();
	for (const entry of entries) {
		const segments = entry.id.split("/");
		if (segments.length > 1) {
			const dir = segments[0].toLowerCase();
			const rest = segments.slice(1).join("/");
			if (rest !== "about") continue;
			const locale = localization.locales.find((item) =>
				item.dirNames.includes(dir),
			);
			if (!locale) continue;
			versions.set(locale.code, { entry, fromLocaleDir: true });
			continue;
		}
		if (entry.id === "about") {
			const existing = versions.get(localization.defaultLocale);
			if (!existing || !existing.fromLocaleDir) {
				versions.set(localization.defaultLocale, {
					entry,
					fromLocaleDir: false,
				});
			}
		}
	}
	return versions;
}
