"use client";

import { PlayIcon } from "lucide-react";
import { useState } from "react";

type YoutubeTrailerProps = {
	/** A validated 11-character video id (lib/youtube parseYoutubeId). */
	videoId: string;
	title: string;
	className?: string;
};

/**
 * The YouTube player weighs about 1 MB of script and calls third parties: it
 * is only loaded when the trailer is asked for. Until then, its thumbnail.
 */
export function YoutubeTrailer({
	videoId,
	title,
	className,
}: YoutubeTrailerProps) {
	const [playing, setPlaying] = useState(false);

	if (playing) {
		return (
			<iframe
				className={className}
				src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
				title={title}
				allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
				allowFullScreen
			/>
		);
	}

	return (
		<button
			type="button"
			onClick={() => setPlaying(true)}
			aria-label={`Play ${title}`}
			className={`group relative cursor-pointer overflow-hidden bg-black ${className ?? ""}`}
		>
			{/* biome-ignore lint/performance/noImgElement: a fixed YouTube thumbnail, lazy and below the fold */}
			<img
				src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
				alt=""
				loading="lazy"
				decoding="async"
				className="size-full object-cover opacity-80 transition-opacity duration-200 group-hover:opacity-100"
			/>
			<span className="absolute inset-0 flex items-center justify-center">
				<span className="flex size-16 items-center justify-center rounded-full bg-black/70 text-white transition-transform duration-200 group-hover:scale-110">
					<PlayIcon className="size-7 translate-x-0.5" />
				</span>
			</span>
		</button>
	);
}
