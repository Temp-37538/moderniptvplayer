"use client";

import { Tooltip, TooltipContent } from "@/components/ui/tooltip";
import { type FocusEvent, type PointerEvent, useEffect, useState } from "react";

type ListTooltipProps = {
	className?: string;
	children: React.ReactNode;
};

/**
 * One tooltip for every `[data-tooltip]` element inside: a long list, such as
 * episodes, would otherwise mount a tooltip component per button.
 */
export function ListTooltip({ className, children }: ListTooltipProps) {
	// The last element stays the anchor while the tooltip fades out.
	const [target, setTarget] = useState<HTMLElement | null>(null);
	const [open, setOpen] = useState(false);
	const [text, setText] = useState("");

	// A button can change its label while hovered ("Copied").
	useEffect(() => {
		if (!target) {
			return;
		}
		const read = () => setText(target.dataset.tooltip ?? "");
		read();
		const observer = new MutationObserver(read);
		observer.observe(target, { attributeFilter: ["data-tooltip"] });
		return () => observer.disconnect();
	}, [target]);

	function show(
		event: PointerEvent<HTMLDivElement> | FocusEvent<HTMLDivElement>,
	) {
		const element = (event.target as Element).closest<HTMLElement>(
			"[data-tooltip]",
		);
		if (element && event.currentTarget.contains(element)) {
			setTarget(element);
			setOpen(true);
		} else {
			setOpen(false);
		}
	}

	function hide() {
		setOpen(false);
	}

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: the listeners only follow the buttons inside, which keep their own roles
		<div
			className={className}
			onPointerOver={show}
			onPointerLeave={hide}
			onFocus={show}
			onBlur={hide}
		>
			{children}
			<Tooltip open={open}>
				<TooltipContent anchor={target}>{text}</TooltipContent>
			</Tooltip>
		</div>
	);
}
