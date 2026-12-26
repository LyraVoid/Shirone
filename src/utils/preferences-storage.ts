const sessionValues = new Map<string, string | null>();

export function readPreference(key: string): string | null {
	if (sessionValues.has(key)) return sessionValues.get(key) ?? null;
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

export function writePreference(key: string, value: string): void {
	try {
		localStorage.setItem(key, value);
		sessionValues.delete(key);
	} catch {
		if (typeof window !== "undefined") sessionValues.set(key, value);
	}
}

export function clearPreference(key: string): void {
	try {
		localStorage.removeItem(key);
		sessionValues.delete(key);
	} catch {
		if (typeof window !== "undefined") sessionValues.set(key, null);
	}
}
