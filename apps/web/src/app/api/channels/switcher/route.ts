import type { SwitcherChannel } from "@/components/channel-switcher";
import { toSafeImageSrc } from "@/lib/image-url";
import { getCachedChannels } from "@/server/cached-content";
import {
	filterBrowsableItems,
	prepareCategorySearch,
} from "@/server/category-access";
import { getPlaylistById } from "@/server/xtream";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// The whole category in one cached call. 1000 is the largest page the Xtream
// client serves; a channel past it simply gets no previous/next.
const SWITCHER_MAX_CHANNELS = 1000;

const querySchema = z.object({
	playlistId: z
		.string()
		.trim()
		.regex(/^[\w-]{1,64}$/),
	categoryId: z.string().trim().min(1).max(256),
});

/**
 * The channel list of the player's switcher. It is read once per category by
 * the browser and kept while zapping, instead of being sent again with every
 * channel page.
 */
export async function GET(request: NextRequest) {
	const parsed = querySchema.safeParse(
		Object.fromEntries(request.nextUrl.searchParams.entries()),
	);
	if (!parsed.success) {
		return NextResponse.json({ error: "Invalid parameters." }, { status: 400 });
	}
	const { playlistId, categoryId } = parsed.data;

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

	const channels = await filterBrowsableItems(
		playlistId,
		"channel",
		categoryId,
		await getCachedChannels(
			playlistId,
			undefined,
			categoryId,
			1,
			SWITCHER_MAX_CHANNELS,
		),
	);
	const list: SwitcherChannel[] = channels.map((channel) => ({
		id: String(channel.id),
		name: channel.name,
		logo: toSafeImageSrc(channel.logo),
		number: channel.number,
	}));
	return NextResponse.json(
		{ channels: list },
		{ headers: { "Cache-Control": "private, no-store" } },
	);
}
