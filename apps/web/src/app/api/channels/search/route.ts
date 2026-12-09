import { getCachedChannelsPage } from "@/server/cached-content";
import { prepareCategorySearch } from "@/server/category-access";
import { readCategoryIds } from "@/server/category-preference-policy";
import { searchInCategory } from "@/server/category-search";
import { M3U_MAX_ENTRIES } from "@/server/m3u";
import { searchQuerySchema } from "@/server/search-params-schema";
import { getPlaylistById } from "@/server/xtream";
import type { StandardXtreamChannel } from "@iptv/xtream-api/standardized";
import { type NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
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
		return NextResponse.json({ error: "Playlist not found." }, { status: 404 });
	}

	const gate = await prepareCategorySearch(playlistId, "channel", categoryId);
	if (!gate.allowed) {
		return NextResponse.json(
			{ error: "Category not available." },
			{ status: 404 },
		);
	}

	try {
		// The whole category in one read: a page-by-page scan stopped early and
		// missed titles placed after the first pages.
		const { items } = await getCachedChannelsPage(
			playlistId,
			categoryId,
			1,
			M3U_MAX_ENTRIES,
		);
		const result = searchInCategory<StandardXtreamChannel>({
			query: q,
			limit,
			items,
			toSearchItem: (channel) => {
				const id = String(channel.id ?? "");
				if (!id) {
					return null;
				}
				if (!gate.keep(readCategoryIds(channel))) {
					return null;
				}

				return {
					id,
					name: String(channel.name ?? ""),
					logo: channel.logo || undefined,
					categoryId,
				};
			},
		});

		return NextResponse.json(result);
	} catch (error) {
		console.error("Failed to search channels by category:", error);
		return NextResponse.json(
			{ error: "Unable to search channels right now." },
			{ status: 500 },
		);
	}
}
