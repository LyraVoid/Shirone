export type LocalizedOverrides = Partial<
	Record<string, Record<string, unknown>>
>;

export interface LocalizableItem {
	i18n?: LocalizedOverrides;
}
