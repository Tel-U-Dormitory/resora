"use client";

import {
	CalendarDots,
	Megaphone,
	QrCode,
	SlidersHorizontal,
	Sparkle,
	SunHorizon,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import * as React from "react";
import {
	CURRENT_APP_VERSION,
	RELEASE_NOTES,
	type ReleaseHighlight,
	WHATS_NEW_STORAGE_KEY,
} from "@/lib/whats-new";

function HighlightIcon({ icon }: { icon: ReleaseHighlight["icon"] }) {
	switch (icon) {
		case "sparkles":
			return <Sparkle size={18} weight="fill" />;
		case "scan":
			return <QrCode size={18} weight="bold" />;
		case "menu":
			return <SlidersHorizontal size={18} weight="bold" />;
		case "calendar":
			return <CalendarDots size={18} weight="bold" />;
		case "theme":
			return <SunHorizon size={18} weight="bold" />;
	}
}

function tagTone(tag: ReleaseHighlight["tag"]) {
	if (tag === "Baru") return "info" as const;
	if (tag === "Aksesibilitas") return "success" as const;
	return "neutral" as const;
}

export interface WhatsNewSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

/**
 * EISD-style "Apa yang baru" release notes sheet (draggable compact sheet).
 * Marks current version as seen in localStorage when opened.
 */
export function WhatsNewSheet({ open, onOpenChange }: WhatsNewSheetProps) {
	React.useEffect(() => {
		if (!open) return;
		try {
			window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, CURRENT_APP_VERSION);
		} catch {
			// ignore storage errors
		}
	}, [open]);

	const latest = RELEASE_NOTES[0];

	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title="Apa yang baru"
			description={
				latest
					? `RESORA ${latest.version} · ${latest.releasedAt}`
					: `RESORA ${CURRENT_APP_VERSION}`
			}
			footer={
				<Button
					variant="primary"
					block
					onClick={() => onOpenChange(false)}
				>
					Mengerti
				</Button>
			}
		>
			{latest && (
				<div className="flex flex-col gap-3.5" data-testid="whats-new-body">
					{/* Version hero summary */}
					<div className="rounded-rs-xl bg-[image:var(--rs-account-card-bg)] p-4">
						<div className="mb-2 flex items-center justify-between gap-2">
							<span className="inline-flex size-9 items-center justify-center rounded-rs-full bg-[var(--rs-surface)] text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-logo)]">
								<Megaphone size={18} weight="bold" aria-hidden="true" />
							</span>
							<span className="inline-flex items-center rounded-rs-full bg-[var(--rs-brand)] px-3 py-1 rs-text-footnote font-bold text-[var(--rs-on-brand)]">
								{latest.version}
							</span>
						</div>
						<h3 className="rs-text-headline text-[var(--rs-ink)]">
							{latest.headline}
						</h3>
						<p className="rs-text-footnote mt-1 text-[var(--rs-ink-muted)]">
							{latest.summary}
						</p>
					</div>

					{/* Release highlight list */}
					<ul className="m-0 flex list-none flex-col gap-2.5 p-0">
						{latest.highlights.map((item) => (
							<li
								key={item.id}
								className="flex items-start gap-3 rounded-rs-md bg-[var(--rs-account-row-bg)] p-3"
							>
								<span
									aria-hidden="true"
									className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
								>
									<HighlightIcon icon={item.icon} />
								</span>
								<div className="min-w-0 flex-1">
									<div className="flex flex-wrap items-center gap-1.5">
										<p className="rs-text-callout font-bold text-[var(--rs-ink)]">
											{item.title}
										</p>
										<Badge tone={tagTone(item.tag)} showDot={false}>
											{item.tag}
										</Badge>
									</div>
									<p className="rs-text-footnote mt-0.5 text-[var(--rs-ink-muted)]">
										{item.description}
									</p>
								</div>
							</li>
						))}
					</ul>
				</div>
			)}
		</Sheet>
	);
}
