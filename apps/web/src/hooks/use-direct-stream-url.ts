"use client";

import { fetchDirectStreamUrl } from "@/lib/direct-stream";
import { useEffect, useState } from "react";

export type DirectStreamUrl =
	| { status: "idle" }
	| { status: "pending" }
	| { status: "ready"; url: string }
	| { status: "failed" };

/** Asks the stream route `src` for the provider's address; idle without src. */
export function useDirectStreamUrl(src: string | undefined): DirectStreamUrl {
	const [result, setResult] = useState<{
		src: string;
		value: DirectStreamUrl;
	}>();

	useEffect(() => {
		if (!src) {
			return;
		}
		let cancelled = false;
		fetchDirectStreamUrl(src).then(
			(url) => {
				if (!cancelled) {
					setResult({ src, value: { status: "ready", url } });
				}
			},
			() => {
				if (!cancelled) {
					setResult({ src, value: { status: "failed" } });
				}
			},
		);
		return () => {
			cancelled = true;
		};
	}, [src]);

	if (!src) {
		return { status: "idle" };
	}
	return result?.src === src ? result.value : { status: "pending" };
}
