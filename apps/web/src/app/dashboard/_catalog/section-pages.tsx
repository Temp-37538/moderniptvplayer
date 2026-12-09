import {
	createPageMetadata,
	getCategoryMetadataContext,
	getPlaylistMetadataContext,
} from "@/app/metadata";
import { BreadcrumbLabel } from "@/components/breadcrumb-labels";
import { CategoryItemSearch } from "@/components/category-item-search";
import { CategoryListSearch } from "@/components/category-list-search";
import { NoPlaylistNotice } from "@/components/no-playlist-notice";
import type { CatalogSection } from "@/lib/catalog-section";
import { resolveActivePlaylistId } from "@/server/active-playlist";
import {
	assertCategoryAvailable,
	loadCategoryBrowser,
} from "@/server/category-access";
import { categoryKindForSection } from "@/server/category-preference-policy";
import { getPlaylistById } from "@/server/xtream";
import type { Metadata, Route } from "next";
import { notFound, redirect } from "next/navigation";

// The pages of /dashboard/{channels,movies,series} and their /search pages
// were identical but for these words. Each page file keeps its own route
// config and renders one of the components below.

/** "browse" lists a category's titles, "search" searches inside it. */
export type SectionMode = "browse" | "search";

type SectionTexts = {
	/** Landing (/dashboard/movies): no playlist chosen yet. */
	landing: Record<SectionMode, { title: string; description: string }>;
	/** Category list of a playlist, before and after its name is known. */
	categories: Record<
		SectionMode,
		{ title: string; description: string; inPlaylist: (name: string) => string }
	>;
	/** Search inside a category. */
	itemSearch: {
		/** Title when the category name is unknown. */
		fallbackTitle: string;
		/** "movies" in "Search movies in action from My playlist." */
		items: string;
	};
};

const TEXTS: Record<CatalogSection, SectionTexts> = {
	channels: {
		landing: {
			browse: {
				title: "Channel Categories",
				description: "Browse TV channel categories from a saved playlist.",
			},
			search: {
				title: "Search Channels",
				description:
					"Search channel categories across your playlists before drilling into individual streams.",
			},
		},
		categories: {
			browse: {
				title: "Channel Categories",
				description: "Browse TV channel categories from a saved playlist.",
				inPlaylist: (name) => `Browse live TV categories available in ${name}.`,
			},
			search: {
				title: "Search Channel Categories",
				description: "Search TV categories from a saved playlist.",
				inPlaylist: (name) =>
					`Search the live TV categories available in ${name}.`,
			},
		},
		itemSearch: { fallbackTitle: "Channel Search", items: "channels" },
	},
	movies: {
		landing: {
			browse: {
				title: "Movie Categories",
				description: "Browse movie categories from a saved playlist.",
			},
			search: {
				title: "Search Movies",
				description:
					"Search movie categories across your playlists before browsing titles in detail.",
			},
		},
		categories: {
			browse: {
				title: "Movie Categories",
				description: "Browse movie categories from a saved playlist.",
				inPlaylist: (name) => `Browse movie categories available in ${name}.`,
			},
			search: {
				title: "Search Movie Categories",
				description: "Search movie categories from a saved playlist.",
				inPlaylist: (name) => `Search movie categories available in ${name}.`,
			},
		},
		itemSearch: { fallbackTitle: "Movie Search", items: "movies" },
	},
	series: {
		landing: {
			browse: {
				title: "Series Categories",
				description: "Browse series categories from a saved playlist.",
			},
			search: {
				title: "Search Series",
				description:
					"Search series categories across your playlists before opening shows and seasons.",
			},
		},
		categories: {
			browse: {
				title: "Series Categories",
				description: "Browse series categories from a saved playlist.",
				inPlaylist: (name) => `Browse series categories available in ${name}.`,
			},
			search: {
				title: "Search Series Categories",
				description: "Search series categories from a saved playlist.",
				inPlaylist: (name) => `Search series categories available in ${name}.`,
			},
		},
		itemSearch: { fallbackTitle: "Series Search", items: "series" },
	},
};

function sectionPath(section: CatalogSection, mode: SectionMode) {
	return mode === "browse"
		? `/dashboard/${section}`
		: `/dashboard/${section}/search`;
}

// /dashboard/movies and /dashboard/movies/search: open the active playlist.

export function landingMetadata(
	section: CatalogSection,
	mode: SectionMode,
): Metadata {
	return createPageMetadata({
		...TEXTS[section].landing[mode],
		path: sectionPath(section, mode),
		noIndex: true,
	});
}

export async function SectionLanding({
	section,
	mode,
}: {
	section: CatalogSection;
	mode: SectionMode;
}) {
	const playlistId = await resolveActivePlaylistId();
	if (!playlistId) {
		return <NoPlaylistNotice />;
	}
	redirect(`${sectionPath(section, mode)}/${playlistId}` as Route);
}

// /dashboard/movies/<playlist> and /dashboard/movies/search/<playlist>.

export async function categoriesMetadata(
	section: CatalogSection,
	mode: SectionMode,
	playlistId: string,
): Promise<Metadata> {
	const texts = TEXTS[section].categories[mode];
	const playlist = await getPlaylistMetadataContext(playlistId);
	return createPageMetadata({
		title: texts.title,
		description: playlist
			? texts.inPlaylist(playlist.playlistName)
			: texts.description,
		path: `${sectionPath(section, mode)}/${playlistId}`,
		noIndex: true,
	});
}

export async function SectionCategories({
	section,
	mode,
	params,
}: {
	section: CatalogSection;
	mode: SectionMode;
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
			mode={mode}
			id={playlistId}
			playlistName={browser.playlistName}
			categories={browser.categories}
			hiddenCategories={browser.hiddenCategories}
			lockAdultCategories={browser.lockAdultCategories}
		/>
	);
}

// /dashboard/movies/search/<playlist>/<category>.

export async function itemSearchMetadata(
	section: CatalogSection,
	playlistId: string,
	categoryId: string,
): Promise<Metadata> {
	await assertCategoryAvailable(
		playlistId,
		categoryKindForSection(section),
		categoryId,
	);
	const { fallbackTitle, items } = TEXTS[section].itemSearch;
	const context = await getCategoryMetadataContext(
		section,
		playlistId,
		categoryId,
	);
	const categoryTitle = context?.categoryName ?? fallbackTitle;
	return createPageMetadata({
		title: `Search ${categoryTitle}`,
		description: context?.playlist
			? `Search ${items} in ${categoryTitle.toLowerCase()} from ${context.playlist.playlistName}.`
			: `Search ${items} within a playlist category.`,
		path: `/dashboard/${section}/search/${playlistId}/${categoryId}`,
		noIndex: true,
	});
}

export async function SectionItemSearch({
	section,
	params,
}: {
	section: CatalogSection;
	params: Promise<{ id: string; categoryId: string }>;
}) {
	const { id: playlistId, categoryId } = await params;
	const playlist = await getPlaylistById(playlistId);
	if (!playlist) {
		notFound();
	}
	await assertCategoryAvailable(
		playlistId,
		categoryKindForSection(section),
		categoryId,
	);
	const context = await getCategoryMetadataContext(
		section,
		playlistId,
		categoryId,
	);
	return (
		<>
			<BreadcrumbLabel
				href={`/dashboard/${section}/search/${playlistId}/${categoryId}`}
				label={context?.categoryName}
			/>
			<CategoryItemSearch
				section={section}
				playlistId={playlistId}
				categoryId={categoryId}
				categoryName={context?.categoryName}
			/>
		</>
	);
}
