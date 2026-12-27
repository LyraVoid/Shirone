export type SearchStatus = "idle" | "loading" | "results" | "empty" | "error";

export interface SearchResultItem {
	url: string;
	title: string;
	excerpt: string;
}
