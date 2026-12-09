import { getCachedChannelsPage } from "@/server/cached-content";
import { categorySearchRoute } from "@/server/category-search-route";

export const GET = categorySearchRoute({
	kind: "channel",
	label: "channels",
	loadCategory: getCachedChannelsPage,
	image: (channel) => ({ logo: channel.logo || undefined }),
});
