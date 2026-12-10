import { createPageMetadata } from "@/app/metadata";
import { ContinueWatching } from "@/components/continue-watching";
import {
	PlaylistCard,
	type PlaylistCardData,
} from "@/components/playlist-card";
import { SectionHeading } from "@/components/section-heading";
import { HomeSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ACTIVE_PLAYLIST_COOKIE } from "@/server/active-playlist";
import { fetchPlaylists } from "@/server/queries";
import { getContinueWatching } from "@/server/watch-progress";
import {
	describeSubscription,
	type SubscriptionTone,
} from "@/lib/subscription-status";
import { getPlaylistStatus } from "@/server/xtream";
import { BookmarkIcon, HeartIcon, PlusIcon, SearchIcon } from "lucide-react";
import type { Metadata, Route } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";

export const instant = false;

export const metadata: Metadata = createPageMetadata({
	title: "Dashboard",
	description:
		"Open your private dashboard to manage playlists and browse your library.",
	path: "/dashboard",
	noIndex: true,
});

const dateFormatter = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

const toneClasses = {
	warning: "text-amber-600 dark:text-amber-400",
	problem: "text-red-600 dark:text-red-400",
} as const;

function StatusText({
	tone,
	children,
}: {
	tone: SubscriptionTone;
	children: ReactNode;
}) {
	if (tone === "ok") {
		return <span>{children}</span>;
	}
	return <span className={toneClasses[tone]}>{children}</span>;
}

async function PlaylistSubscriptionStatus({
	playlistId,
}: {
	playlistId: string;
}) {
	try {
		const status = await getPlaylistStatus(playlistId);
		const { tone, text } = describeSubscription(status, Date.now());
		return <StatusText tone={tone}>{text}</StatusText>;
	} catch {
		// Unknown is not a problem with the subscription: keep it muted.
		return <span title="The provider did not answer">Status unavailable</span>;
	}
}

function QuickLink({
	href,
	icon,
	children,
}: {
	href: string;
	icon: ReactNode;
	children: ReactNode;
}) {
	return (
		<Link
			href={href as Route}
			className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-border/80 bg-background px-2.5 text-[0.8125rem] font-medium transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/60 sm:gap-2 sm:px-3.5 sm:text-sm [&_svg]:size-3.5 [&_svg]:text-muted-foreground sm:[&_svg]:size-4"
		>
			{icon}
			{children}
		</Link>
	);
}

function NoPlaylistsHome() {
	return (
		<section aria-labelledby="home-empty-heading" className="max-w-xl pt-6">
			<h1
				id="home-empty-heading"
				className="font-serif text-4xl leading-[1.05] tracking-tight md:text-5xl"
			>
				Welcome
			</h1>
			<p className="mt-3 text-base leading-7 text-muted-foreground">
				Add an Xtream or M3U playlist to start watching live TV, movies and
				series. You can add more later.
			</p>
			<Button
				className="mt-6"
				nativeButton={false}
				render={<Link href="/dashboard/addplaylist" />}
			>
				<PlusIcon className="size-4" />
				Add playlist
			</Button>
		</section>
	);
}

async function HomeContent() {
	// Read together so the page renders once: with nothing to continue, the
	// section is simply absent instead of a heading that appears and goes.
	const [playlists, continueItems] = await Promise.all([
		fetchPlaylists(),
		getContinueWatching(),
	]);

	if (playlists.length === 0) {
		return <NoPlaylistsHome />;
	}

	const cards: PlaylistCardData[] = playlists.map((p) => ({
		id: p.id,
		source: p.source,
		playlistName: p.playlistName,
		serverUrl: p.serverUrl,
		username: p.username,
		createdAt: dateFormatter.format(new Date(p.createdAt)),
	}));
	const playlistNames = Object.fromEntries(
		playlists.map((p) => [p.id, p.playlistName]),
	);
	const activeCookie = (await cookies()).get(ACTIVE_PLAYLIST_COOKIE)?.value;
	const activeId =
		playlists.find((p) => p.id === activeCookie)?.id ?? playlists[0].id;

	return (
		<div className="max-w-4xl space-y-10 pb-6">
			<header>
				<h1 className="font-serif text-4xl leading-[1.05] tracking-tight md:text-5xl">
					Welcome back
				</h1>
				<p className="mt-2 text-base text-muted-foreground">
					{continueItems.length > 0
						? "Pick up where you left off, or open one of your playlists."
						: "Open one of your playlists to start watching."}
				</p>
				{/* One row down to 360 px wide (tighter pills under `sm`); wraps below. */}
				<nav
					aria-label="Quick access"
					className="mt-5 flex flex-wrap gap-1.5 sm:gap-2"
				>
					<QuickLink
						href={`/dashboard/search/${activeId}`}
						icon={<SearchIcon />}
					>
						Search
					</QuickLink>
					<QuickLink href="/dashboard/favorites" icon={<HeartIcon />}>
						Favorites
					</QuickLink>
					<QuickLink href="/dashboard/watchlater" icon={<BookmarkIcon />}>
						Watch Later
					</QuickLink>
				</nav>
			</header>

			<ContinueWatching items={continueItems} playlistNames={playlistNames} />

			<section aria-labelledby="playlists-heading">
				<SectionHeading
					id="playlists-heading"
					title="Your playlists"
					description={`${playlists.length} ${playlists.length === 1 ? "source" : "sources"}`}
					action={
						<Button
							variant="outline"
							size="sm"
							nativeButton={false}
							render={<Link href="/dashboard/addplaylist" />}
						>
							<PlusIcon className="size-4" />
							Add playlist
						</Button>
					}
				/>
				<ul className="divide-y divide-border/50 border-y border-border/50">
					{cards.map((playlist) => (
						<PlaylistCard
							key={playlist.id}
							{...playlist}
							subscriptionStatus={
								playlist.source === "XTREAM" ? (
									<Suspense
										fallback={
											<Skeleton className="inline-block h-3.5 w-28 align-middle" />
										}
									>
										<PlaylistSubscriptionStatus playlistId={playlist.id} />
									</Suspense>
								) : null
							}
						/>
					))}
				</ul>
			</section>
		</div>
	);
}

function Page() {
	return (
		<div className="-my-1 -ml-1 flex h-full scroll-to-edge flex-col overflow-x-hidden overflow-y-auto py-1 pl-1">
			<Suspense fallback={<HomeSkeleton />}>
				<HomeContent />
			</Suspense>
		</div>
	);
}

export default Page;
