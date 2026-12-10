import { createPageMetadata, getPlaylistMetadataContext } from "@/app/metadata";
import { CategoryListSearch } from "@/components/category-list-search";
import { NoPlaylistNotice } from "@/components/no-playlist-notice";
import type { CatalogSection } from "@/lib/catalog-section";
import { resolveActivePlaylistId } from "@/server/active-playlist";
import { loadCategoryBrowser } from "@/server/category-access";
import { categoryKindForSection } from "@/server/category-preference-policy";
import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";

// The pages of /dashboard/{channels,movies,series} were identical but for
// these words. Each page file keeps its own route config and renders one of
// the components below.

const TEXTS: Record<
	CatalogSection,
	{ title: string; description: string; inPlaylist: (name: string) => string }
> = {
	channels: {
		title: "Channel Categories",
		description: "Browse TV channel categories from a saved playlist.",
		inPlaylist: (name) => `Browse live TV categories available in ${name}.`,
	},
	movies: {
		title: "Movie Categories",
		description: "Browse movie categories from a saved playlist.",
		inPlaylist: (name) => `Browse movie categories available in ${name}.`,
	},
	series: {
		title: "Series Categories",
		description: "Browse series categories from a saved playlist.",
		inPlaylist: (name) => `Browse series categories available in ${name}.`,
	},
};

// /dashboard/movies: open the active playlist.

export function landingMetadata(section: CatalogSection): Metadata {
	const { title, description } = TEXTS[section];
	return createPageMetadata({
		title,
		description,
		path: `/dashboard/${section}`,
		noIndex: true,
	});
}

export async function SectionLanding({ section }: { section: CatalogSection }) {
	const playlistId = await resolveActivePlaylistId();
	if (!playlistId) {
		return <NoPlaylistNotice />;
	}
	redirect(`/dashboard/${section}/${playlistId}` as Route);
}

// /dashboard/movies/<playlist>.

export async function categoriesMetadata(
	section: CatalogSection,
	playlistId: string,
): Promise<Metadata> {
	const texts = TEXTS[section];
	const playlist = await getPlaylistMetadataContext(playlistId);
	return createPageMetadata({
		title: texts.title,
		description: playlist
			? texts.inPlaylist(playlist.playlistName)
			: texts.description,
		path: `/dashboard/${section}/${playlistId}`,
		noIndex: true,
	});
}

export async function SectionCategories({
	section,
	params,
}: {
	section: CatalogSection;
	params: Promise<{ id: string }>;
}) {
	const { id: playlistId } = await params;
	const browser = await loadCategoryBrowser(
		playlistId,
		categoryKindForSection(section),
	);
	if (!browser) {
		notFound();
	}
	return (
		<CategoryListSearch
			section={section}
			id={playlistId}
			playlistName={browser.playlistName}
			categories={browser.categories}
			hiddenCategories={browser.hiddenCategories}
			lockAdultCategories={browser.lockAdultCategories}
		/>
	);
}
