import {
	createPageMetadata,
	getCategoryMetadataContext,
	getShowMetadataContext,
} from "@/app/metadata";
import { FallbackImage } from "@/components/fallback-image";
import { BreadcrumbLabel } from "@/components/breadcrumb-labels";
import { ItemActionButtons } from "@/components/item-action-buttons";
import { ResumeEpisodeButton } from "@/components/resume-episode-button";
import { SeasonsList } from "@/components/seasons-list";
import { YoutubeTrailer } from "@/components/youtube-trailer";
import type { PageProps } from "@/components/types";
import { streamExtension } from "@/lib/direct-stream";
import { toSafeImageSrc } from "@/lib/image-url";
import {
	formatEpisodeCode,
	formatTimestamp,
	pickResumeEpisode,
	readPlayableSeasons,
} from "@/lib/series-resume";
import { parseYoutubeId } from "@/lib/youtube";
import { getCachedShow } from "@/server/cached-content";
import {
	assertCategoryAvailable,
	assertItemInCategory,
} from "@/server/category-access";
import { getItemStatus } from "@/server/user-items";
import { getEpisodeProgress } from "@/server/watch-progress";
import { getPlaylistById } from "@/server/xtream";
import { PlayIcon, RotateCcwIcon, Tv } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const instant = false;

export async function generateMetadata({
	params,
}: PageProps): Promise<Metadata> {
	const { id, categoryId, showId } = await params;
	await assertCategoryAvailable(id, "series", categoryId);
	const context = await getShowMetadataContext(id, showId);
	await assertItemInCategory(id, "series", categoryId, showId, context?.show);
	const showTitle = context?.show?.name ?? "Series Details";
	const description = context?.show?.plot?.trim();

	return createPageMetadata({
		title: showTitle,
		description:
			description && description.length > 0
				? description
				: context?.playlist
					? `View seasons, episodes, and actions for ${showTitle} from ${context.playlist.playlistName}.`
					: "View details for this series.",
		path: `/dashboard/series/${id}/${categoryId}/${showId}`,
		noIndex: true,
	});
}

export default function ShowDetailPage({ params }: PageProps) {
	return <ShowDetailContent params={params} />;
}

async function ShowDetailContent({ params }: PageProps) {
	const { id, categoryId, showId } = await params;

	if (!id || !showId) {
		notFound();
	}

	const playlist = await getPlaylistById(id);

	if (!playlist) {
		notFound();
	}

	await assertCategoryAvailable(id, "series", categoryId);

	const show = await getCachedShow(id, playlist, showId);

	if (!show) {
		notFound();
	}

	await assertItemInCategory(id, "series", categoryId, showId, show);
	const categoryContext = await getCategoryMetadataContext(
		"series",
		id,
		categoryId,
	);

	const itemStatus = await getItemStatus(id, showId, "series");
	const safePosterSrc = toSafeImageSrc(show.poster);
	const episodeProgress = await getEpisodeProgress(id, showId);

	// Resume target for the button under the poster. Same watching order as
	// Continue Watching: only episodes that have a stream.
	const playable = readPlayableSeasons(show);
	const resumeTarget = pickResumeEpisode(
		playable.map((episode) => episode.id),
		episodeProgress,
	);
	const resumeEntry = resumeTarget
		? playable.find((episode) => episode.id === resumeTarget.episodeId)
		: undefined;
	const resumeLabel = resumeEntry
		? formatEpisodeCode(resumeEntry.seasonName, resumeEntry.number)
		: null;
	const resumeText =
		!resumeTarget || !resumeEntry
			? ""
			: resumeTarget.kind === "resume"
				? `Resume at ${formatTimestamp(episodeProgress[resumeEntry.id]?.positionSec ?? 0)}`
				: resumeTarget.kind === "next"
					? "Next episode"
					: resumeTarget.kind === "rewatch"
						? "Watch again"
						: "Play";
	// The provider's value is untrusted: only a valid YouTube id gets an embed.
	const trailerId = parseYoutubeId(show.youtubeId);
	// Only what the list shows goes to the browser. Episode addresses hold the
	// playlist credentials: it only learns that an episode has a stream, in
	// which container, and whether the stream route can give its address.
	const seasons = (show.seasons ?? []).map((season) => ({
		id: season.id,
		name: season.name,
		episodeCount: season.episodeCount,
		voteAverage: season.voteAverage,
		episodes: season.episodes?.map((episode) => {
			const address = episode.url?.trim();
			return {
				id: episode.id,
				number: episode.number,
				title: episode.title,
				plot: episode.plot,
				durationFormatted: episode.durationFormatted,
				stream: address
					? {
							extension: streamExtension(address),
							direct: /^https?:\/\//i.test(address),
						}
					: undefined,
			};
		}),
	}));

	return (
		<div className="h-full overflow-y-auto scrollbar-thin scrollbar-thumb-rounded-lg scrollbar-thumb-border/50 scrollbar-track-border/20">
			<BreadcrumbLabel
				href={`/dashboard/series/${id}/${categoryId}`}
				label={categoryContext?.categoryName}
			/>
			<BreadcrumbLabel
				href={`/dashboard/series/${id}/${categoryId}/${showId}`}
				label={show.name}
			/>
			<div className="w-full pb-6">
				<div className="grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[19rem_minmax(0,1fr)] xl:gap-14">
					<div className="w-full space-y-5 md:mx-auto md:max-w-xs xl:sticky xl:top-0 xl:mx-0 xl:max-w-none xl:self-start">
						<div className="relative">
							{safePosterSrc ? (
								<FallbackImage
									src={safePosterSrc}
									alt={show.name}
									width={304}
									height={456}
									priority
									className="w-full rounded-2xl border border-border/40 object-cover shadow-2xl shadow-black/50"
									fallback={
										<div className="flex aspect-2/3 w-full items-center justify-center rounded-2xl border border-border/40 bg-muted">
											<Tv className="size-12 text-muted-foreground/40" />
										</div>
									}
								/>
							) : (
								<div className="flex aspect-2/3 w-full items-center justify-center rounded-2xl border border-border/40 bg-muted">
									<Tv className="size-12 text-muted-foreground/40" />
								</div>
							)}
							<div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
						</div>

						<dl className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium tracking-wide tabular-nums">
							{show.releaseDate && (
								<div className="flex items-center gap-1.5 text-muted-foreground">
									<dt className="sr-only">Year</dt>

									<dd>{new Date(show.releaseDate).getFullYear()}</dd>
								</div>
							)}
							{show.seasons && show.seasons.length > 0 && (
								<div className="flex items-center gap-1.5 text-muted-foreground">
									<dt className="sr-only">Seasons</dt>

									<dd>
										{show.seasons.length} season
										{show.seasons.length > 1 ? "s" : ""}
									</dd>
								</div>
							)}
						</dl>

						<div className="mt-5 flex items-center justify-center gap-2 border-t border-border/50 pt-5">
							<ItemActionButtons
								playlistId={id}
								itemId={showId}
								itemType="series"
								itemName={show.name}
								itemUrl={`/dashboard/series/${id}/${categoryId}/${showId}`}
								isWatchLater={itemStatus.isWatchLater}
								isFavorite={itemStatus.isFavorite}
							/>
						</div>
						{resumeEntry && (
							<ResumeEpisodeButton
								episodeId={resumeEntry.id}
								className="mt-5 block w-full overflow-hidden rounded-md border border-border/40 text-left transition-colors hover:bg-muted/40"
							>
								<span className="flex items-center gap-3 px-3 py-2.5">
									<PlayIcon className="size-4 shrink-0 text-primary" />
									<span className="min-w-0 flex-1">
										<span className="block text-xs text-muted-foreground">
											{resumeText}
										</span>
										<span className="block truncate text-sm font-medium">
											{resumeLabel}
										</span>
									</span>
								</span>
								{resumeTarget?.kind === "resume" && (
									<span className="block h-px w-full bg-border/60">
										<span
											className="block h-full bg-primary"
											style={{
												width: `${Math.min(
													100,
													((episodeProgress[resumeEntry.id]?.positionSec ?? 0) /
														(episodeProgress[resumeEntry.id]?.durationSec ||
															1)) *
														100,
												)}%`,
											}}
										/>
									</span>
								)}
							</ResumeEpisodeButton>
						)}
						{resumeEntry && resumeTarget?.kind === "resume" && (
							<ResumeEpisodeButton
								episodeId={resumeEntry.id}
								fromStart
								className="-mt-3 flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
							>
								<RotateCcwIcon className="size-3.5" />
								Start over
							</ResumeEpisodeButton>
						)}
					</div>

					<div className="min-w-0 max-w-4xl">
						<header>
							<h1
								dir="auto"
								className="font-serif text-4xl leading-[1.05] tracking-tight text-balance wrap-break-word md:text-5xl"
							>
								{show.name}
							</h1>
							{show.genre && show.genre.length > 0 && (
								<p className="mt-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
									{show.genre.join(" · ")}
								</p>
							)}
						</header>

						{show.plot && (
							<p className="mt-6 max-w-prose text-[0.975rem] leading-relaxed text-foreground/80">
								{show.plot}
							</p>
						)}

						<dl className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-4 border-y border-border/50 py-6 wrap-break-word sm:grid-cols-2">
							{show.director?.some((name) => name !== "") && (
								<div>
									<dt className="font-serif text-base font-medium text-foreground/80">
										Director
									</dt>
									<dd className="mt-1.5 text-sm">
										{show.director.filter((name) => name !== "").join(", ")}
									</dd>
								</div>
							)}
							{show.cast && show.cast.length > 0 && (
								<div>
									<dt className="font-serif text-base font-medium text-foreground/80">
										Cast
									</dt>
									<dd className="mt-1.5 text-sm">{show.cast.join(", ")}</dd>
								</div>
							)}
						</dl>

						{show.seasons && show.seasons.length === 0 && (
							<p className="mt-10 text-sm text-muted-foreground">
								No seasons available.
							</p>
						)}

						{show.seasons && show.seasons.length > 0 && (
							<SeasonsList
								seasons={seasons}
								playlistId={id}
								categoryId={categoryId}
								showId={showId}
								showName={show.name}
								showPoster={show.poster}
								posterSrc={safePosterSrc}
								progress={episodeProgress}
							/>
						)}

						{trailerId && (
							<section className="mt-14">
								<h2 className="flex items-center gap-2 font-serif text-2xl tracking-tight">
									Trailer
								</h2>
								<div className="mt-4 aspect-video w-full max-w-2xl overflow-hidden rounded-xl border border-border/40 shadow-xl shadow-black/40">
									<YoutubeTrailer
										className="size-full"
										videoId={trailerId}
										title={`${show.name} trailer`}
									/>
								</div>
							</section>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
