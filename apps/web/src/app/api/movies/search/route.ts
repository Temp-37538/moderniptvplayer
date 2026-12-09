import { getCachedMoviesPage } from "@/server/cached-content";
import { categorySearchRoute } from "@/server/category-search-route";

export const GET = categorySearchRoute({
	kind: "movie",
	label: "movies",
	loadCategory: getCachedMoviesPage,
	image: (movie) => ({ poster: movie.poster || undefined }),
});
