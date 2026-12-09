export type SearchListItem = {
	id: string;
	name: string;
	categoryId: string;
	score: number;
	poster?: string;
	logo?: string;
};

type SearchItemInput = Omit<SearchListItem, "score">;

type SearchInCategoryOptions<T> = {
	query: string;
	limit: number;
	/** Every item of the category: a match can sit anywhere in it. */
	items: readonly T[];
	toSearchItem: (item: T) => SearchItemInput | null;
};

function normalizeText(value: unknown): string {
	return String(value ?? "")
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.trim();
}

function computeScore(name: string, normalizedQuery: string): number {
	const normalizedName = normalizeText(name);
	if (!normalizedName || !normalizedQuery) {
		return 0;
	}

	if (normalizedName === normalizedQuery) {
		return 1200;
	}

	if (normalizedName.startsWith(normalizedQuery)) {
		return 1000 - Math.min(normalizedName.length, 200);
	}

	const tokenScore = normalizedName
		.split(/\s+/)
		.some((token) => token.startsWith(normalizedQuery))
		? 800
		: 0;

	const index = normalizedName.indexOf(normalizedQuery);
	const includesScore = index >= 0 ? 700 - Math.min(index, 300) : 0;

	return Math.max(tokenScore, includesScore);
}

/**
 * Scores every item of the category and returns the best `limit` matches, so
 * an exact title placed anywhere in the category ranks first.
 */
export function searchInCategory<T>({
	query,
	limit,
	items,
	toSearchItem,
}: SearchInCategoryOptions<T>): { items: SearchListItem[] } {
	const normalizedQuery = normalizeText(query);
	const deduped = new Map<string, SearchListItem>();

	for (const item of items) {
		const mapped = toSearchItem(item);
		if (!mapped || !mapped.id || !mapped.name || !mapped.categoryId) {
			continue;
		}

		const score = computeScore(mapped.name, normalizedQuery);
		if (score <= 0) {
			continue;
		}

		const existing = deduped.get(mapped.id);
		if (!existing || score > existing.score) {
			deduped.set(mapped.id, { ...mapped, score });
		}
	}

	const ranked = Array.from(deduped.values())
		.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
		.slice(0, limit);

	return { items: ranked };
}
