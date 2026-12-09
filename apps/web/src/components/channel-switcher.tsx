"use client";

import { FallbackImage } from "@/components/fallback-image";
import { ChannelSwitcherSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { channelNeighbors } from "@/lib/channel-neighbors";
import { isTypingTarget } from "@/lib/player/shortcuts";
import { cn } from "@/lib/utils";
import { ChevronLeftIcon, ChevronRightIcon, Radio } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export type SwitcherChannel = {
	id: string;
	name: string;
	/** Already proxied. */
	logo?: string;
	number: number;
};

const PREVIOUS_KEYS = new Set(["p", "P", "ChannelDown", "MediaTrackPrevious"]);
const NEXT_KEYS = new Set(["n", "N", "ChannelUp", "MediaTrackNext"]);

// Every row has the same height, the current one a little more for its
// "Now playing" line: rows can be placed without measuring them.
const ROW_HEIGHT = 44;
const CURRENT_ROW_HEIGHT = 52;
// Rows drawn above and below the visible part of the list.
const OVERSCAN = 8;
// Used before the list has a size (first render, print).
const DEFAULT_VIEW_HEIGHT = 640;

// One list per category for the whole visit: zapping changes the page, not
// the category, so the list is fetched once.
const listCache = new Map<string, Promise<SwitcherChannel[]>>();

function loadChannels(playlistId: string, categoryId: string) {
	const key = `${playlistId}:${categoryId}`;
	let pending = listCache.get(key);
	if (!pending) {
		const query = new URLSearchParams({ playlistId, categoryId });
		pending = fetch(`/api/channels/switcher?${query}`)
			.then(async (response) => {
				if (!response.ok) {
					throw new Error(`HTTP ${response.status}`);
				}
				const body = (await response.json()) as { channels: SwitcherChannel[] };
				return body.channels;
			})
			.catch((error: unknown) => {
				// A failure is not kept: the next channel page tries again.
				listCache.delete(key);
				throw error;
			});
		listCache.set(key, pending);
	}
	return pending;
}

function useCategoryChannels(playlistId: string, categoryId: string) {
	const key = `${playlistId}:${categoryId}`;
	const [loaded, setLoaded] = useState<{
		key: string;
		channels: SwitcherChannel[];
	}>();

	useEffect(() => {
		let cancelled = false;
		loadChannels(playlistId, categoryId).then(
			(channels) => {
				if (!cancelled) {
					setLoaded({ key, channels });
				}
			},
			() => {
				if (!cancelled) {
					setLoaded({ key, channels: [] });
				}
			},
		);
		return () => {
			cancelled = true;
		};
	}, [key, playlistId, categoryId]);

	return loaded?.key === key ? loaded.channels : null;
}

/**
 * Zapping from the player: previous and next channel of the category, P and
 * N (or a remote's channel keys), and the category's list. Links are not
 * prefetched: each channel page asks the provider for its stream.
 */
export function ChannelSwitcher({
	playlistId,
	categoryId,
	currentId,
}: {
	playlistId: string;
	categoryId: string;
	currentId: string;
}) {
	const channels = useCategoryChannels(playlistId, categoryId);
	if (channels === null) {
		return <ChannelSwitcherSkeleton />;
	}
	if (channels.length === 0) {
		return null;
	}
	return (
		<SwitcherList
			channels={channels}
			currentId={currentId}
			baseHref={`/dashboard/channels/${encodeURIComponent(playlistId)}/${encodeURIComponent(categoryId)}`}
		/>
	);
}

function SwitcherList({
	channels,
	currentId,
	baseHref,
}: {
	channels: SwitcherChannel[];
	currentId: string;
	/** `/dashboard/channels/<playlist>/<category>` */
	baseHref: string;
}) {
	const router = useRouter();
	const listRef = useRef<HTMLDivElement>(null);
	const [view, setView] = useState({
		top: 0,
		height: DEFAULT_VIEW_HEIGHT,
	});
	const neighbors = channelNeighbors(channels, currentId);
	const hrefOf = (channel: SwitcherChannel) =>
		`${baseHref}/${encodeURIComponent(channel.id)}` as Route;
	const previousHref = neighbors ? hrefOf(neighbors.previous) : null;
	const nextHref = neighbors ? hrefOf(neighbors.next) : null;
	const position = channels.findIndex((channel) => channel.id === currentId);

	// Rows after the current one are pushed down by its extra height.
	const extra = CURRENT_ROW_HEIGHT - ROW_HEIGHT;
	const rowTop = (index: number) =>
		index * ROW_HEIGHT + (position >= 0 && index > position ? extra : 0);
	const totalHeight = rowTop(channels.length);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (
				event.defaultPrevented ||
				// Holding the key would start a navigation per repeat.
				event.repeat ||
				event.altKey ||
				event.ctrlKey ||
				event.metaKey ||
				isTypingTarget(event.target instanceof Element ? event.target : null)
			) {
				return;
			}
			const href = PREVIOUS_KEYS.has(event.key)
				? previousHref
				: NEXT_KEYS.has(event.key)
					? nextHref
					: null;
			if (href) {
				event.preventDefault();
				router.push(href);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [previousHref, nextHref, router]);

	// The visible part of the list decides which rows exist.
	useEffect(() => {
		const list = listRef.current;
		if (!list) {
			return;
		}
		const update = () =>
			setView({ top: list.scrollTop, height: list.clientHeight });
		update();
		list.addEventListener("scroll", update, { passive: true });
		const observer = new ResizeObserver(update);
		observer.observe(list);
		return () => {
			list.removeEventListener("scroll", update);
			observer.disconnect();
		};
	}, []);

	// Keeps the current channel near the middle of the list, without
	// scrolling the page.
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs again for each channel
	useEffect(() => {
		const list = listRef.current;
		if (!list || position < 0) {
			return;
		}
		const rowsAbove = Math.max(
			0,
			Math.floor((list.clientHeight / ROW_HEIGHT - 1) / 2),
		);
		list.scrollTop = Math.max(0, rowTop(position) - rowsAbove * ROW_HEIGHT);
	}, [currentId, position]);

	const first = Math.max(0, Math.floor(view.top / ROW_HEIGHT) - OVERSCAN);
	const last = Math.min(
		channels.length,
		Math.ceil((view.top + view.height) / ROW_HEIGHT) + OVERSCAN,
	);

	return (
		<nav aria-label="Channels in this category">
			{neighbors && (
				<div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2">
					<Button
						variant="ghost"
						size="sm"
						nativeButton={false}
						className="-ml-2.5 text-muted-foreground hover:text-foreground"
						aria-label={`Previous channel: ${neighbors.previous.name}`}
						title="Previous channel (P)"
						render={<Link href={hrefOf(neighbors.previous)} prefetch={false} />}
					>
						<ChevronLeftIcon />
						Previous
					</Button>
					{position >= 0 && (
						<span className="text-xs tabular-nums text-muted-foreground">
							{position + 1} of {channels.length}
						</span>
					)}
					<Button
						variant="ghost"
						size="sm"
						nativeButton={false}
						className="-mr-2.5 text-muted-foreground hover:text-foreground"
						aria-label={`Next channel: ${neighbors.next.name}`}
						title="Next channel (N)"
						render={<Link href={hrefOf(neighbors.next)} prefetch={false} />}
					>
						Next
						<ChevronRightIcon />
					</Button>
				</div>
			)}
			{/* Only the rows in view are drawn: a category can hold 1000 channels. */}
			<div
				ref={listRef}
				className="-mx-2 max-h-96 overflow-y-auto xl:max-h-[min(70svh,40rem)]"
			>
				<ul className="relative" style={{ height: totalHeight }}>
					{channels.slice(first, last).map((channel, offset) => {
						const index = first + offset;
						const current = index === position;
						return (
							<li
								key={channel.id}
								className="absolute inset-x-0"
								style={{
									top: rowTop(index),
									height: current ? CURRENT_ROW_HEIGHT : ROW_HEIGHT,
								}}
							>
								<Link
									href={hrefOf(channel)}
									prefetch={false}
									aria-current={current ? "page" : undefined}
									// Plain list: the current channel gets a square muted row
									// and a bold name, no accent color or bar.
									className={cn(
										"flex h-full items-center gap-3 px-2 text-sm text-foreground/85 outline-none transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
										current &&
											"bg-muted font-semibold text-foreground hover:bg-muted",
									)}
								>
									<span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-muted/60">
										{channel.logo ? (
											<FallbackImage
												src={channel.logo}
												alt=""
												width={32}
												height={32}
												className="size-full object-contain p-0.5"
												fallback={
													<Radio className="size-4 text-muted-foreground/50" />
												}
											/>
										) : (
											<Radio className="size-4 text-muted-foreground/50" />
										)}
									</span>
									<span className="min-w-0 flex-1 truncate">
										{channel.name}
										{current && (
											<span className="block text-xs font-normal text-muted-foreground">
												Now playing
											</span>
										)}
									</span>
									{channel.number > 0 && (
										<span className="text-xs text-muted-foreground tabular-nums">
											{channel.number}
										</span>
									)}
								</Link>
							</li>
						);
					})}
				</ul>
			</div>
		</nav>
	);
}
