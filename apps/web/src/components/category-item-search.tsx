"use client";

import { EmptyState } from "@/components/empty-state";
import { FallbackImage } from "@/components/fallback-image";
import { Input } from "@/components/ui/input";
import { toSafeImageSrc } from "@/lib/image-url";
import type { CatalogSection } from "@/lib/catalog-section";
import { Film, Loader2, Radio, SearchIcon, Tv } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 20;

type SearchResultItem = {
	id: string;
	name: string;
	categoryId: string;
	score: number;
	poster?: string;
	logo?: string;
};

type SearchResponse = {
	items: SearchResultItem[];
	error?: string;
};

/** What the last finished request answered, and for which query. */
type SearchOutcome = {
	query: string;
	items: SearchResultItem[];
	error: string | null;
};

type CategoryItemSearchProps = {
	section: CatalogSection;
	playlistId: string;
	categoryId: string;
	/** The category's own page of titles, shown while nothing is searched. */
	children: ReactNode;
};

type ImageWithFallbackProps = {
	src?: string;
	alt: string;
	className: string;
	fallback: ReactNode;
};

function ImageWithFallback({
	src,
	alt,
	className,
	fallback,
}: ImageWithFallbackProps) {
	if (!src) {
		return <>{fallback}</>;
	}
	return (
		<FallbackImage
			src={src}
			alt={alt}
			className={className}
			width={128}
			height={128}
			fallback={fallback}
		/>
	);
}

const PLACEHOLDERS: Record<CatalogSection, string> = {
	channels: "Search channels in this category",
	movies: "Search movies in this category",
	series: "Search series in this category",
};

async function readErrorMessage(response: Response) {
	try {
		const payload = (await response.json()) as SearchResponse;
		if (payload.error) {
			return payload.error;
		}
	} catch {}
	return "Search request failed.";
}

/**
 * The search field of a category page. While a search is typed, its results
 * take the place of the page's own titles (the children).
 */
export function CategoryItemSearch({
	section,
	playlistId,
	categoryId,
	children,
}: CategoryItemSearchProps) {
	const pathname = usePathname();
	const searchParams = useSearchParams();
	// Back from a result or a reload starts from the search in the address.
	const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
	const [debouncedQuery, setDebouncedQuery] = useState("");
	const [outcome, setOutcome] = useState<SearchOutcome | null>(null);

	const placeholder = PLACEHOLDERS[section];
	const normalizedQuery = query.trim();
	const isQueryValid = normalizedQuery.length >= MIN_QUERY_LENGTH;
	// Until the answer for what is typed now arrives (debounce included),
	// the search is pending: no "No results" for an answer not given yet.
	const isPending = isQueryValid && outcome?.query !== normalizedQuery;
	const items = outcome?.items ?? [];
	const error = isPending ? null : (outcome?.error ?? null);

	useEffect(() => {
		if (!isQueryValid) {
			setDebouncedQuery("");
			return;
		}

		const timeoutId = window.setTimeout(() => {
			setDebouncedQuery(normalizedQuery);
		}, SEARCH_DEBOUNCE_MS);

		return () => {
			window.clearTimeout(timeoutId);
		};
	}, [isQueryValid, normalizedQuery]);

	useEffect(() => {
		if (!debouncedQuery) {
			return;
		}

		const abortController = new AbortController();
		const params = new URLSearchParams({
			playlistId,
			categoryId,
			q: debouncedQuery,
			limit: String(MAX_RESULTS),
		});

		fetch(`/api/${section}/search?${params.toString()}`, {
			signal: abortController.signal,
			cache: "no-store",
		})
			.then(async (response) => {
				if (!response.ok) {
					throw new Error(await readErrorMessage(response));
				}

				return (await response.json()) as SearchResponse;
			})
			.then((payload) => {
				setOutcome({
					query: debouncedQuery,
					items: Array.isArray(payload.items) ? payload.items : [],
					error: null,
				});
			})
			.catch((fetchError: unknown) => {
				if (
					fetchError &&
					typeof fetchError === "object" &&
					"name" in fetchError &&
					fetchError.name === "AbortError"
				) {
					return;
				}

				setOutcome({
					query: debouncedQuery,
					items: [],
					error:
						fetchError instanceof Error
							? fetchError.message
							: "Search request failed.",
				});
			});

		return () => {
			abortController.abort();
		};
	}, [categoryId, debouncedQuery, playlistId, section]);

	// Replaces the entry instead of adding one per key press.
	function updateQuery(next: string) {
		setQuery(next);
		const params = new URLSearchParams(window.location.search);
		if (next.trim()) {
			params.set("q", next);
		} else {
			params.delete("q");
		}
		const value = params.toString();
		window.history.replaceState(
			null,
			"",
			value ? `${pathname}?${value}` : pathname,
		);
	}

	return (
		<>
			<div className="flex flex-col gap-3">
				<div className="relative w-full md:max-w-md">
					<SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 opacity-50 select-none" />
					<Input
						type="search"
						value={query}
						onChange={(event) => updateQuery(event.target.value)}
						placeholder={placeholder}
						aria-label={placeholder}
						className="h-10 pl-9"
					/>
				</div>
				{isQueryValid ? (
					<output aria-live="polite" className="min-h-5 text-sm">
						{isPending ? (
							<span className="inline-flex items-center gap-2 text-muted-foreground">
								<Loader2 className="size-4 animate-spin" />
								Searching...
							</span>
						) : error ? (
							<span className="text-red-500">{error}</span>
						) : items.length > 0 ? (
							// No count above "No results": the empty block says it.
							<span className="text-muted-foreground">
								{items.length} result{items.length === 1 ? "" : "s"}
							</span>
						) : null}
					</output>
				) : null}
			</div>

			{!isQueryValid ? (
				children
			) : (
				<div
					aria-busy={isPending}
					className={`transition-opacity ${isPending ? "opacity-60" : ""}`}
				>
					{items.length === 0 ? (
						isPending || error ? null : (
							<EmptyState
								title="No results"
								description="Try another term in this category."
							/>
						)
					) : section === "channels" ? (
						<ul className="grid grid-cols-2 gap-x-4 gap-y-6 min-[480px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
							{items.map((item) => {
								const safeLogoSrc = toSafeImageSrc(item.logo);
								return (
									<li key={item.id}>
										<Link
											href={
												`/dashboard/channels/${playlistId}/${item.categoryId}/${item.id}` as Route
											}
											className="group block outline-none"
										>
											<div className="flex aspect-video items-center justify-center overflow-hidden rounded-md bg-muted/40 transition-colors group-hover:bg-muted/80 group-focus-visible:ring-2 group-focus-visible:ring-ring">
												<ImageWithFallback
													src={safeLogoSrc}
													alt=""
													className="size-full object-contain p-[18%]"
													fallback={
														<Radio className="size-6 text-muted-foreground/50" />
													}
												/>
											</div>
											<h3 className="mt-2 truncate text-sm font-medium">
												{item.name}
											</h3>
										</Link>
									</li>
								);
							})}
						</ul>
					) : (
						<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
							{items.map((item) => {
								const safePosterSrc = toSafeImageSrc(item.poster);
								return (
									<Link
										key={item.id}
										href={
											`/dashboard/${section}/${playlistId}/${item.categoryId}/${item.id}` as Route
										}
										className="group"
									>
										<div className="relative aspect-2/3 overflow-hidden rounded-xl bg-muted border border-border/30">
											<ImageWithFallback
												src={safePosterSrc}
												alt={item.name}
												className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
												fallback={
													<div className="flex items-center justify-center size-full text-muted-foreground">
														{section === "movies" ? (
															<Film className="size-10 opacity-50" />
														) : (
															<Tv className="size-10 opacity-50" />
														)}
													</div>
												}
											/>
										</div>
										<h3 className="mt-2 text-sm font-medium leading-tight line-clamp-2 group-hover:text-primary transition-colors">
											{item.name}
										</h3>
									</Link>
								);
							})}
						</div>
					)}
				</div>
			)}
		</>
	);
}
