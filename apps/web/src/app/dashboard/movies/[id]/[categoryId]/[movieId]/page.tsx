import {
	createPageMetadata,
	getCategoryMetadataContext,
	getMovieMetadataContext,
} from "@/app/metadata";
import { FallbackImage } from "@/components/fallback-image";
import { BreadcrumbLabel } from "@/components/breadcrumb-labels";
import { CopyStreamButton } from "@/components/copy-stream-button";
import { ExternalStreamLink } from "@/components/external-stream-link";
import { ItemActionButtons } from "@/components/item-action-buttons";
import { MovieWatchSection } from "@/components/movie-watch-section";
import type { MovieDetailPageProps as PageProps } from "@/components/types";
import { directStreamHref, streamExtension } from "@/lib/direct-stream";
import { toSafeImageSrc } from "@/lib/image-url";
import { withStreamCategory } from "@/lib/stream-category";
import { toYoutubeEmbedUrl } from "@/lib/youtube";
import { getCachedMovie } from "@/server/cached-content";
import {
	assertCategoryAvailable,
	assertItemInCategory,
} from "@/server/category-access";
import { getItemStatus } from "@/server/user-items";
import { getResumeInfo } from "@/server/watch-progress";
import { getPlaylistById } from "@/server/xtream";
import { Film } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const instant = false;

function safeHref(url: string): string | undefined {
	try {
		const parsed = new URL(url);
		return parsed.protocol === "http:" || parsed.protocol === "https:"
			? url
			: undefined;
	} catch {
		return undefined;
	}
}

export async function generateMetadata({
	params,
}: PageProps): Promise<Metadata> {
	const { id, categoryId, movieId } = await params;
	await assertCategoryAvailable(id, "movie", categoryId);
	const context = await getMovieMetadataContext(id, movieId);
	await assertItemInCategory(id, "movie", categoryId, movieId, context?.movie);
	const movieTitle = context?.movie?.name ?? "Movie Details";
	const description = context?.movie?.plot?.trim();

	return createPageMetadata({
		title: movieTitle,
		description:
			description && description.length > 0
				? description
				: context?.playlist
					? `View details, trailers, and actions for ${movieTitle} from ${context.playlist.playlistName}.`
					: "View details for this movie.",
		path: `/dashboard/movies/${id}/${categoryId}/${movieId}`,
		noIndex: true,
	});
}

export default function MovieDetailPage({ params }: PageProps) {
	return <MovieDetailContent params={params} />;
}

async function MovieDetailContent({ params }: PageProps) {
	const { id, categoryId, movieId } = await params;

	const playlist = await getPlaylistById(id);

	if (!playlist) {
		notFound();
	}

	await assertCategoryAvailable(id, "movie", categoryId);

	const movie = await getCachedMovie(id, playlist, movieId);

	if (!movie) {
		notFound();
	}

	await assertItemInCategory(id, "movie", categoryId, movieId, movie);
	const categoryContext = await getCategoryMetadataContext(
		"movies",
		id,
		categoryId,
	);

	const itemStatus = await getItemStatus(id, movieId, "movie");
	const resume = await getResumeInfo(id, movieId, "movie");
	const resumeAt = resume && !resume.completed ? resume.positionSec : 0;
	// The container (mkv, mp4...) is the one the provider announces.
	const extension = streamExtension(movie.url);
	// The provider's address (with the credentials) stays on the server: the
	// page only names the stream route, which also gives that address on demand.
	const streamSrc = withStreamCategory(
		`/api/stream/vod/${encodeURIComponent(id)}/movie/${encodeURIComponent(movieId)}?ext=${encodeURIComponent(extension)}`,
		categoryId,
	);
	const hasStream = playlist.source !== "M3U" || Boolean(movie.url);
	const hasDirectUrl = Boolean(safeHref(movie.url ?? ""));
	const safePosterSrc = toSafeImageSrc(movie.poster);
	// The provider's value is untrusted: only a valid YouTube id gets an embed.
	const trailerUrl = toYoutubeEmbedUrl(movie.youtubeId);
	return (
		<div className="h-full overflow-y-auto scrollbar-thin scrollbar-thumb-rounded-lg scrollbar-thumb-border/50 scrollbar-track-border/20">
			<BreadcrumbLabel
				href={`/dashboard/movies/${id}/${categoryId}`}
				label={categoryContext?.categoryName}
			/>
			<BreadcrumbLabel
				href={`/dashboard/movies/${id}/${categoryId}/${movieId}`}
				label={movie.name}
			/>
			<div className="w-full pb-6">
				<div className="grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-[19rem_minmax(0,1fr)] xl:gap-14">
					<div className="w-full space-y-5 md:mx-auto md:max-w-xs xl:sticky xl:top-0 xl:mx-0 xl:max-w-none xl:self-start">
						{safePosterSrc ? (
							<FallbackImage
								src={safePosterSrc}
								alt={movie.name}
								width={304}
								height={456}
								unoptimized
								className="w-full rounded-2xl border border-border/40 object-cover shadow-2xl shadow-black/50"
								fallback={
									<div className="flex aspect-2/3 w-full items-center justify-center rounded-2xl border border-border/40 bg-muted">
										<Film className="size-12 text-muted-foreground/40" />
									</div>
								}
							/>
						) : (
							<div className="flex aspect-2/3 w-full items-center justify-center rounded-2xl border border-border/40 bg-muted">
								<Film className="size-12 text-muted-foreground/40" />
							</div>
						)}
						<dl className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium tabular-nums text-muted-foreground">
							{movie.durationFormatted ? (
								<div className="flex items-center gap-1.5">
									<span>{movie.durationFormatted}</span>
								</div>
							) : null}
							{movie.releaseDate ? (
								<div className="flex items-center gap-1.5">
									<span>{new Date(movie.releaseDate).getFullYear()}</span>
								</div>
							) : null}
						</dl>
						{hasStream ? (
							<div className="mt-5 flex items-center justify-center gap-2 border-t border-border/50 pt-5">
								<CopyStreamButton src={streamSrc} />
								{hasDirectUrl ? (
									<ExternalStreamLink
										href={directStreamHref(streamSrc, "redirect")}
										label="Read the content in another player"
									/>
								) : null}
								<ItemActionButtons
									playlistId={id}
									itemId={movieId}
									itemType="movie"
									itemName={movie.name}
									itemUrl={`/dashboard/movies/${id}/${categoryId}/${movieId}`}
									isWatchLater={itemStatus.isWatchLater}
									isFavorite={itemStatus.isFavorite}
								/>
							</div>
						) : null}
					</div>

					<div className="min-w-0 max-w-4xl">
						<header>
							<h1
								dir="auto"
								className="font-serif text-4xl leading-[1.05] tracking-tight text-balance wrap-break-word md:text-5xl"
							>
								{movie.name}
							</h1>
							{movie.originalName && movie.originalName !== movie.name ? (
								<p className="mt-2 text-sm text-muted-foreground italic">
									{movie.originalName}
								</p>
							) : null}
							{movie.genre && movie.genre.length > 0 ? (
								<p className="mt-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
									{movie.genre.join(" · ")}
								</p>
							) : null}
						</header>

						{movie.plot ? (
							<p className="mt-6 max-w-prose text-[0.975rem] leading-relaxed text-foreground/80">
								{movie.plot}
							</p>
						) : null}

						<MovieWatchSection
							className="rounded-2xl border-border/40 shadow-2xl shadow-black/50"
							// The wide backdrop fits the 16:9 frame; the portrait poster
							// is the fallback when the provider has none.
							poster={toSafeImageSrc(movie.cover) ?? safePosterSrc}
							resumeAt={resumeAt}
							completed={resume?.completed ?? false}
							progress={{
								playlistId: id,
								itemId: movieId,
								itemType: "movie",
								itemName: movie.name,
								itemUrl: `/dashboard/movies/${id}/${categoryId}/${movieId}`,
								itemImage: movie.poster,
							}}
							sources={[
								{
									kind: extension === "m3u8" ? "hls" : "native",
									src: streamSrc,
								},
								// Fallback for providers that refuse the server's IP.
								...(hasDirectUrl
									? [
											{
												kind: "direct" as const,
												src: directStreamHref(streamSrc, "redirect"),
												key: id,
											},
										]
									: []),
							]}
						/>

						<dl className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-4 border-y border-border/50 py-6 wrap-break-word sm:grid-cols-2">
							{movie.director && movie.director.length > 0 ? (
								<div>
									<dt className="font-serif text-base font-medium text-foreground/80">
										Director
									</dt>
									<dd className="mt-1.5 text-sm">
										{movie.director.join(", ")}
									</dd>
								</div>
							) : null}
							{movie.cast && movie.cast.length > 0 ? (
								<div>
									<dt className="font-serif text-base font-medium text-foreground/80">
										Cast
									</dt>
									<dd className="mt-1.5 text-sm">{movie.cast.join(", ")}</dd>
								</div>
							) : null}
							{movie.subtitles && movie.subtitles.length > 0 ? (
								<div>
									<dt className="font-serif text-base font-medium text-foreground/80">
										Subtitles
									</dt>
									<dd className="mt-1.5 text-sm">
										{movie.subtitles.join(", ")}
									</dd>
								</div>
							) : null}
							{movie.country ? (
								<div>
									<dt className="font-serif text-base font-medium text-foreground/80">
										Country
									</dt>
									<dd className="mt-1.5 text-sm">{movie.country}</dd>
								</div>
							) : null}
						</dl>

						{trailerUrl ? (
							<div className="mt-10 space-y-3">
								<h2 className="font-serif text-2xl tracking-tight">Trailer</h2>
								<div className="overflow-hidden rounded-2xl border border-border/40 shadow-2xl shadow-black/50">
									<div className="relative aspect-video">
										<iframe
											className="absolute inset-0 size-full"
											src={trailerUrl}
											title={`${movie.name} trailer`}
											allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
											allowFullScreen
										/>
									</div>
								</div>
							</div>
						) : null}
					</div>
				</div>
			</div>
		</div>
	);
}
