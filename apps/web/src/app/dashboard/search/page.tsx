import { createPageMetadata } from "@/app/metadata";
import { NoPlaylistNotice } from "@/components/no-playlist-notice";
import { parseSearchKind, searchQueryString } from "@/lib/global-search-url";
import { resolveActivePlaylistId } from "@/server/active-playlist";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";

export const instant = false;

export const metadata: Metadata = createPageMetadata({
	title: "Search",
	description: "Search channels, movies, and series across a playlist.",
	path: "/dashboard/search",
	noIndex: true,
});

async function Page({
	searchParams,
}: {
	searchParams: Promise<{ q?: string; kind?: string }>;
}) {
	const playlistId = await resolveActivePlaylistId();

	if (!playlistId) {
		return <NoPlaylistNotice />;
	}

	// The text and the filter follow, so /dashboard/search?kind=movies opens
	// the search of the active playlist already filtered.
	const { q, kind } = await searchParams;
	const query = searchQueryString("", {
		q: typeof q === "string" ? q : "",
		kind: parseSearchKind(kind),
	});
	redirect(`/dashboard/search/${playlistId}${query}` as Route);
}

export default Page;
