import { getCachedShowsPage } from "@/server/cached-content";
import { categorySearchRoute } from "@/server/category-search-route";

export const GET = categorySearchRoute({
	kind: "series",
	label: "series",
	loadCategory: getCachedShowsPage,
	image: (show) => ({ poster: show.poster || undefined }),
});
