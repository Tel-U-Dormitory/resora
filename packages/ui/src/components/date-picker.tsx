"use client";

import { cn } from "@resora/ui/lib/utils";
import { CalendarDays } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { id as localeId } from "react-day-picker/locale";
import { Calendar } from "./calendar";
import { formatPickerDate, parsePickerDate } from "./date-time-picker";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

const display = new Intl.DateTimeFormat("id-ID", {
	day: "numeric",
	month: "short",
	year: "numeric",
});

/**
 * Date field (DS v2): a field-shaped trigger that opens the react-day-picker
 * calendar in a popover, instead of the browser's native date popup.
 * Value format stays `YYYY-MM-DD` like `<input type="date">`.
 */
export function DatePicker({
	id,
	name,
	value,
	onChange,
	min,
	max,
	disabled,
	required,
	placeholder = "Pilih tanggal",
	className,
	label,
	"aria-invalid": invalid,
	"aria-describedby": describedBy,
}: {
	id?: string;
	name?: string;
	value: string;
	onChange: (value: string) => void;
	min?: string;
	max?: string;
	disabled?: boolean;
	required?: boolean;
	placeholder?: string;
	className?: string;
	label?: string;
	"aria-invalid"?: React.AriaAttributes["aria-invalid"];
	"aria-describedby"?: string;
}) {
	const [open, setOpen] = useState(false);
	const anchor = useRef<HTMLSpanElement>(null);
	const [container, setContainer] = useState<HTMLElement | null>(null);
	useEffect(() => {
		setContainer(anchor.current?.closest("dialog") ?? null);
	}, []);
	const selected = parsePickerDate(value);
	const from = min ? parsePickerDate(min) : undefined;
	const to = max ? parsePickerDate(max) : undefined;
	return (
		<span ref={anchor} className="relative block min-w-0">
			{name && (
				<input type="hidden" name={name} value={value} required={required} />
			)}
			<Popover open={open && !disabled} onOpenChange={setOpen}>
				<PopoverTrigger
					id={id}
					disabled={disabled}
					aria-invalid={invalid}
					aria-describedby={describedBy}
					aria-label={
						label
							? `${label}: ${selected ? display.format(selected) : placeholder}`
							: undefined
					}
					data-slot="date-picker"
					className={cn(
						"focus-ring flex h-11 w-full min-w-0 cursor-pointer items-center gap-2 rounded-xl border border-input bg-surface px-3 text-left text-body text-foreground tabular-nums transition-colors hover:border-ring disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-destructive data-popup-open:border-ring lg:h-9 lg:rounded-lg dark:bg-input/30",
						className,
					)}
				>
					<span
						className={cn(
							"min-w-0 flex-1 truncate",
							!selected && "text-muted-foreground",
						)}
					>
						{selected ? display.format(selected) : placeholder}
					</span>
					<CalendarDays
						className="size-4 shrink-0 text-muted-foreground"
						aria-hidden="true"
					/>
				</PopoverTrigger>
				<PopoverContent
					container={container ?? undefined}
					align="start"
					aria-label={label ? `Kalender ${label}` : "Kalender"}
					className="w-auto max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-surface p-2 shadow-lg"
				>
					<Calendar
						mode="single"
						locale={localeId}
						selected={selected}
						defaultMonth={selected ?? to ?? from}
						disabled={[
							...(from ? [{ before: from }] : []),
							...(to ? [{ after: to }] : []),
						]}
						onSelect={(next) => {
							if (next) {
								onChange(formatPickerDate(next));
								setOpen(false);
							}
						}}
						autoFocus
					/>
					{!required && value && (
						<button
							type="button"
							className="mt-1 w-full rounded-xl py-2 text-label text-muted-foreground hover:bg-surface-subtle"
							onClick={() => {
								onChange("");
								setOpen(false);
							}}
						>
							Hapus tanggal
						</button>
					)}
				</PopoverContent>
			</Popover>
		</span>
	);
}
