<script lang="ts">
import IconButton from "@components/atoms/action/IconButton.svelte";
import SearchPanel from "@components/atoms/blog/SearchPanel.svelte";
import MobileSearch from "@components/molecules/MobileSearch.svelte";
import SearchBar from "@components/molecules/SearchBar.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { url } from "@utils/url-utils.ts";
import { onMount } from "svelte";
import type { SearchResult } from "@/global";

type MobileSearchStatus = "idle" | "loading" | "results" | "empty" | "error";

let keywordDesktop = "";
let keywordMobile = "";
let desktopResults: SearchResult[] = [];
let mobileResults: SearchResult[] = [];
let mobileStatus: MobileSearchStatus = "idle";
let mobileOpen = false;
const searchTokens = { desktop: 0, mobile: 0 };
let pagefindLoaded = false;
let initialized = false;
let pagefindError = false;

$: panelResults = desktopResults.map((r) => ({
	url: r.url,
	title: r.meta.title,
	excerpt: r.excerpt,
}));

$: mobilePanelResults = mobileResults.map((r) => ({
	url: r.url,
	title: r.meta.title,
	excerpt: r.excerpt,
}));

const fakeResult: SearchResult[] = [
	{
		url: url("/"),
		meta: {
			title: "This Is a Fake Search Result",
		},
		excerpt:
			"Because the search cannot work in the <mark>dev</mark> environment.",
	},
	{
		url: url("/"),
		meta: {
			title: "If You Want to Test the Search",
		},
		excerpt: "Try running <mark>npm build && npm preview</mark> instead.",
	},
];

const setPanelVisibility = (show: boolean): void => {
	const panel = document.getElementById("search-panel");
	if (!panel) return;
	panel.classList.toggle("float-panel-closed", !show);
};

const openMobileSearch = (): void => {
	mobileOpen = true;
};

const closeMobileSearch = (restoreFocus = true): void => {
	if (!mobileOpen) return;
	mobileOpen = false;
	searchTokens.mobile++;
	keywordMobile = "";
	mobileResults = [];
	mobileStatus = "idle";
	if (restoreFocus) {
		document.getElementById("search-switch")?.focus();
	}
};

const retryMobileSearch = (): void => {
	if (keywordMobile) void search(keywordMobile, false);
};

const search = async (keyword: string, isDesktop: boolean): Promise<void> => {
	const surface = isDesktop ? "desktop" : "mobile";
	const token = ++searchTokens[surface];
	if (!keyword) {
		if (isDesktop) {
			setPanelVisibility(false);
			desktopResults = [];
		} else {
			mobileResults = [];
			mobileStatus = "idle";
		}
		return;
	}

	if (!isDesktop) mobileStatus = "loading";
	if (!initialized) {
		return;
	}

	try {
		let searchResults: SearchResult[] = [];
		let failed = false;

		if (import.meta.env.PROD) {
			if (
				!window.pagefind &&
				typeof (
					window as unknown as { __loadPagefind?: () => Promise<unknown> }
				).__loadPagefind === "function"
			) {
				await (
					window as unknown as { __loadPagefind: () => Promise<unknown> }
				).__loadPagefind();
			}
			if (token !== searchTokens[surface]) return;
			if (pagefindError && !isDesktop) {
				failed = true;
			} else {
				pagefindLoaded = typeof window.pagefind?.search === "function";
				if (pagefindLoaded && window.pagefind) {
					const response = await window.pagefind.search(keyword);
					searchResults = await Promise.all(
						response.results.map((item) => item.data()),
					);
				} else {
					failed = true;
					console.error("Pagefind is not available in production environment.");
				}
			}
		} else if (import.meta.env.DEV) {
			if (window.pagefind && typeof window.pagefind.search === "function") {
				const response = await window.pagefind.search(keyword);
				searchResults = await Promise.all(
					response.results.map((item) => item.data()),
				);
			} else {
				searchResults = fakeResult;
			}
		}

		if (token !== searchTokens[surface]) return;
		if (isDesktop) {
			desktopResults = searchResults;
			setPanelVisibility(searchResults.length > 0);
		} else {
			mobileResults = searchResults;
			mobileStatus = failed
				? "error"
				: searchResults.length > 0
					? "results"
					: "empty";
		}
	} catch (error) {
		if (token !== searchTokens[surface]) return;
		console.error("Search error:", error);
		if (isDesktop) {
			desktopResults = [];
			setPanelVisibility(false);
		} else {
			mobileResults = [];
			mobileStatus = "error";
		}
	}
};

onMount(() => {
	const dismiss = () => {
		searchTokens.desktop++;
		searchTokens.mobile++;
		document
			.getElementById("search-panel")
			?.classList.add("float-panel-closed");
		if (mobileOpen) closeMobileSearch(true);
	};
	const initializeSearch = () => {
		initialized = true;
		pagefindLoaded =
			typeof window !== "undefined" &&
			!!window.pagefind &&
			typeof window.pagefind.search === "function";
		console.log("Pagefind status on init:", pagefindLoaded);
		if (keywordDesktop) void search(keywordDesktop, true);
		if (keywordMobile) void search(keywordMobile, false);
	};
	const handlePagefindReady = () => {
		pagefindError = false;
		initializeSearch();
	};
	const handlePagefindError = () => {
		pagefindError = true;
		initializeSearch();
	};

	if (import.meta.env.DEV) {
		console.log(
			"Pagefind is not available in development mode. Using mock data.",
		);
		initializeSearch();
	} else {
		document.addEventListener("pagefindready", handlePagefindReady);
		document.addEventListener("pagefindloaderror", handlePagefindError);
		initializeSearch();
	}
	document.addEventListener("swup:visit:start", dismiss);
	return () => {
		document.removeEventListener("pagefindready", handlePagefindReady);
		document.removeEventListener("pagefindloaderror", handlePagefindError);
		document.removeEventListener("swup:visit:start", dismiss);
		closeMobileSearch(false);
		searchTokens.desktop++;
		document
			.getElementById("search-panel")
			?.classList.add("float-panel-closed");
	};
});

$: if (initialized) {
	void search(keywordDesktop, true);
}

$: if (initialized) {
	void search(keywordMobile, false);
}
</script>

<!-- 桌面搜索：SearchBar 分子（40px 图标按钮，hover/点击展开成胶囊搜索条） -->
<SearchBar
    bind:value={keywordDesktop}
    id="search-input-desktop"
    name="search-desktop"
    placeholder={i18n(I18nKey.search)}
    onfocus={() => search(keywordDesktop, true)}
    oncollapse={() => setPanelVisibility(false)}
/>

<!-- toggle btn for phone/tablet view -->
<IconButton
    icon="material-symbols:search"
    label={i18n(I18nKey.search)}
    id="search-switch"
    size="small"
    shape="round"
    ariaExpanded={mobileOpen}
    ariaControls="mobile-search"
    onclick={openMobileSearch}
    class="search-switch lg:!hidden"
/>

<!-- search panel（blog/SearchPanel 原子；仅桌面宽屏使用） -->
<SearchPanel
    id="search-panel"
    class="float-panel float-panel-closed absolute md:w-[30rem] top-20 left-4 md:left-[unset] right-4"
    results={panelResults}
/>

<MobileSearch
    open={mobileOpen}
    bind:query={keywordMobile}
    status={mobileStatus}
    results={mobilePanelResults}
    onclose={() => closeMobileSearch(true)}
    onretry={retryMobileSearch}
    onresultclick={() => closeMobileSearch(true)}
/>

<style lang="stylus">
:global(.search-switch)
	min-width: 48px
	min-height: 48px
</style>
