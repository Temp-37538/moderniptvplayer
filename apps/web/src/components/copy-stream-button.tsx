"use client";

import type { CopyStreamButtonProps } from "@/components/types";
import { fetchDirectStreamUrl } from "@/lib/direct-stream";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { Clipboard, ClipboardCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

// The address is fetched on click, never rendered into the page. Safari only
// lets a click write to the clipboard after an await through a ClipboardItem
// that receives the pending text.
async function copyText(text: Promise<string>) {
	if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
		try {
			await navigator.clipboard.write([
				new ClipboardItem({
					"text/plain": text.then(
						(value) => new Blob([value], { type: "text/plain" }),
					),
				}),
			]);
			return;
		} catch {
			// Older engines reject a promise in a ClipboardItem: copy below.
		}
	}
	const value = await text;
	try {
		await navigator.clipboard.writeText(value);
		return;
	} catch {}
	const textArea = document.createElement("textarea");
	textArea.value = value;
	textArea.style.position = "fixed";
	textArea.style.left = "-9999px";
	document.body.appendChild(textArea);
	textArea.focus();
	textArea.select();
	const copied = document.execCommand("copy");
	document.body.removeChild(textArea);
	if (!copied) {
		throw new Error("Copy refused.");
	}
}

export function CopyStreamButton({
	src,
	tooltip = true,
}: CopyStreamButtonProps) {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return;
		const timeoutId = window.setTimeout(() => {
			setCopied(false);
		}, 1500);
		return () => window.clearTimeout(timeoutId);
	}, [copied]);

	async function handleCopy() {
		try {
			await copyText(fetchDirectStreamUrl(src));
			setCopied(true);
		} catch {
			toast.error("Could not copy the stream link");
		}
	}

	const label = copied ? "Copied" : "Copy link to read in another player";
	const button = (
		<button
			type="button"
			aria-label={label}
			data-tooltip={tooltip ? undefined : label}
			className="inline-flex cursor-pointer items-center justify-center size-8 rounded-[min(var(--radius-md),10px)] hover:bg-muted transition-colors"
			onClick={() => {
				void handleCopy();
			}}
		>
			{copied ? (
				<ClipboardCheck className="size-4 transition-transform duration-150 scale-110" />
			) : (
				<Clipboard className="size-4 transition-transform duration-150" />
			)}
		</button>
	);
	if (!tooltip) {
		return button;
	}
	return (
		<Tooltip>
			<TooltipTrigger render={button} />
			<TooltipContent>
				<p>{label}</p>
			</TooltipContent>
		</Tooltip>
	);
}
