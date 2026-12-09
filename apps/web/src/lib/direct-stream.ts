/**
 * The provider's own address for a stream holds the playlist credentials, so
 * pages never embed it. They name the stream route instead (the one the proxy
 * serves) and ask that route for the address when it is really needed:
 * `resolve=redirect` for a link or a <video> source, `resolve=url` to read it
 * (copy button, desktop app).
 */
export function directStreamHref(src: string, mode: "url" | "redirect") {
	const url = new URL(src, "http://local");
	url.searchParams.set("resolve", mode);
	return `${url.pathname}${url.search}`;
}

export async function fetchDirectStreamUrl(src: string): Promise<string> {
	const response = await fetch(directStreamHref(src, "url"), {
		cache: "no-store",
	});
	const body = (await response.json().catch(() => null)) as {
		url?: unknown;
	} | null;
	const url = body?.url;
	if (!response.ok || typeof url !== "string" || !/^https?:\/\//i.test(url)) {
		throw new Error(
			`No direct address for this stream (HTTP ${response.status}).`,
		);
	}
	return url;
}

/** Container announced by a stream address ("mkv", "m3u8"...), mp4 if none. */
export function streamExtension(url: string | null | undefined) {
	return (
		url?.match(/\.([a-z0-9]{2,5})(?:\?.*)?$/i)?.[1] ?? "mp4"
	).toLowerCase();
}
