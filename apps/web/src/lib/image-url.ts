import type { ImageLoader } from "next/image";

const IMAGE_PROXY_PATH = "/api/image-proxy?url=";

function parseUrl(raw: string) {
	try {
		return new URL(raw);
	} catch {
		return undefined;
	}
}

export function toSafeImageSrc(raw: string | undefined): string | undefined {
	const trimmed = raw?.trim();
	if (!trimmed) {
		return undefined;
	}

	const candidate = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;

	if (candidate.startsWith("/")) {
		return candidate;
	}

	const parsed = parseUrl(candidate);
	if (!parsed) {
		return undefined;
	}

	if (parsed.protocol === "http:" || parsed.protocol === "https:") {
		return `${IMAGE_PROXY_PATH}${encodeURIComponent(parsed.toString())}`;
	}

	return undefined;
}

/**
 * next/image cannot optimize the proxy itself (its optimizer would fetch it
 * without the session cookie), so the proxy resizes: this loader asks it for
 * the width the browser picked from `sizes`.
 */
export const proxyImageLoader: ImageLoader = ({ src, width }) =>
	`${src}&w=${width}`;

/** A provider image outside next/image, asked from the proxy at this width. */
export function sizedImageSrc(src: string, width: number): string {
	return src.startsWith(IMAGE_PROXY_PATH) ? `${src}&w=${width}` : src;
}

/** Props for a provider image: resized through the proxy when proxied. */
export function providerImageProps(src: unknown) {
	return typeof src === "string" && src.startsWith(IMAGE_PROXY_PATH)
		? { loader: proxyImageLoader, unoptimized: false }
		: { unoptimized: true };
}
