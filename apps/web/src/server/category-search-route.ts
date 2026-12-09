import "server-only";
import { prepareCategorySearch } from "@/server/category-access";
import type { CategoryKind } from "@/server/category-preference-policy";
import { readCategoryIds } from "@/server/category-preference-policy";
import { searchInCategory } from "@/server/category-search";
import { M3U_MAX_ENTRIES } from "@/server/m3u";
import { searchQuerySchema } from "@/server/search-params-schema";
import { getPlaylistById } from "@/server/xtream";
import { type NextRequest, NextResponse } from "next/server";

type CatalogItem = { id?: unknown; name?: unknown };

/**
 * GET handler of /api/{channels,movies,series}/search: a title search inside
 * one category, with the same category rules as browsing it.
 */
export function categorySearchRoute<T extends CatalogItem>({
	kind,
	label,
	loadCategory,
	image,
}: {
	kind: CategoryKind;
	/** "movies", for logs and errors. */
	label: string;
	/** One page of the category; asked for the whole category at once. */
	loadCategory: (
		playlistId: string,
		categoryId: string,
		page: number,
		limit: number,
	) => Promise<{ items: T[] }>;
	/** The image fields a result shows: a poster, or a channel logo. */
	image: (item: T) => { poster?: string; logo?: string };
}) {
	return async function GET(request: NextRequest) {
		const parsed = searchQuerySchema.safeParse(
			Object.fromEntries(request.nextUrl.searchParams.entries()),
		);
		if (!parsed.success) {
			return NextResponse.json(
				{
					error: "Invalid search parameters.",
					details: parsed.error.flatten(),
				},
				{ status: 400 },
			);
		}

		const { playlistId, categoryId, q, limit } = parsed.data;
		const playlist = await getPlaylistById(playlistId);
		if (!playlist) {
			return NextResponse.json(
				{ error: "Playlist not found." },
				{ status: 404 },
			);
		}

		const gate = await prepareCategorySearch(playlistId, kind, categoryId);
		if (!gate.allowed) {
			return NextResponse.json(
				{ error: "Category not available." },
				{ status: 404 },
			);
		}

		try {
			// The whole category in one read: a page-by-page scan stopped early
			// and missed titles placed after the first pages.
			const { items } = await loadCategory(
				playlistId,
				categoryId,
				1,
				M3U_MAX_ENTRIES,
			);
			const result = searchInCategory<T>({
				query: q,
				limit,
				items,
				toSearchItem: (item) => {
					const id = String(item.id ?? "");
					if (!id || !gate.keep(readCategoryIds(item))) {
						return null;
					}
					return {
						id,
						name: String(item.name ?? ""),
						...image(item),
						categoryId,
					};
				},
			});
			return NextResponse.json(result);
		} catch (error) {
			console.error(`Failed to search ${label} by category:`, error);
			return NextResponse.json(
				{ error: `Unable to search ${label} right now.` },
				{ status: 500 },
			);
		}
	};
}
