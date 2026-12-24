"use client";

import { Popover } from "@base-ui/react/popover";
import {
	CalendarBlank,
	CaretLeft,
	CaretRight,
	Clock,
} from "@phosphor-icons/react";
import { Field } from "@resora/ui/components/field";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";
import { DayPicker } from "react-day-picker";
import { id as idLocale } from "react-day-picker/locale";

interface BasePickerProps {
	label: string;
	value: string;
	onValueChange: (value: string) => void;
	helper?: string;
	error?: string;
	required?: boolean;
	disabled?: boolean;
	className?: string;
}

const triggerClass =
	"rs-text-body flex h-full w-full min-w-0 cursor-pointer items-center justify-between gap-2 bg-transparent text-left text-[var(--rs-field-fg)] focus:outline-none";

const popupClass = cn(
	"origin-(--transform-origin) rounded-rs-lg bg-[var(--rs-glass-bg-thick)] p-3 text-[var(--rs-ink)] shadow-[var(--rs-shadow-2)] outline-none backdrop-blur-2xl backdrop-saturate-150",
	"transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
	"data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
);

function parseDate(value: string) {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	return match
		? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
		: undefined;
}

function toDateString(date: Date) {
	const mm = String(date.getMonth() + 1).padStart(2, "0");
	const dd = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${mm}-${dd}`;
}

/** Pemilih tanggal kaca RESORA (nilai `YYYY-MM-DD`), pengganti input date bawaan browser. */
export function DateField({
	label,
	value,
	onValueChange,
	helper,
	error,
	required,
	disabled,
	className,
}: BasePickerProps) {
	const fieldId = React.useId();
	const [open, setOpen] = React.useState(false);
	const selected = parseDate(value);
	const display = selected
		? selected.toLocaleDateString("id-ID", {
				day: "numeric",
				month: "short",
				year: "numeric",
			})
		: "";

	return (
		<Field
			id={fieldId}
			label={label}
			helper={helper}
			error={error}
			required={required}
			disabled={disabled}
			className={className}
			terisi={Boolean(selected)}
			leadingIcon={<CalendarBlank size={18} weight="bold" />}
		>
			<Popover.Root open={open} onOpenChange={setOpen}>
				<Popover.Trigger
					id={fieldId}
					disabled={disabled}
					className={cn(triggerClass, "@container")}
				>
					<span className="truncate">
						{/* Di kolom sempit nama harinya mengalah, supaya tahunnya terbaca. */}
						<span className="@max-[8.5rem]:hidden">
							{selected?.toLocaleDateString("id-ID", { weekday: "short" })}
							{selected && ", "}
						</span>
						{display}
					</span>
				</Popover.Trigger>
				<Popover.Portal>
					<Popover.Positioner align="start" sideOffset={6} className="z-[90]">
						<Popover.Popup className={popupClass}>
							<DayPicker
								mode="single"
								locale={idLocale}
								weekStartsOn={1}
								selected={selected}
								defaultMonth={selected}
								onSelect={(date) => {
									if (!date) return;
									onValueChange(toDateString(date));
									setOpen(false);
								}}
								components={{
									Chevron: ({ orientation }) =>
										orientation === "left" ? (
											<CaretLeft size={16} weight="bold" />
										) : (
											<CaretRight size={16} weight="bold" />
										),
								}}
								classNames={{
									root: "rs-text-body",
									months: "relative flex flex-col",
									month_caption:
										"rs-text-item flex h-10 items-center justify-center text-[var(--rs-ink)]",
									nav: "absolute inset-x-0 top-0 flex h-10 items-center justify-between",
									button_previous:
										"inline-flex size-10 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface-2)]",
									button_next:
										"inline-flex size-10 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface-2)]",
									month_grid: "border-collapse",
									weekday:
										"rs-text-meta size-10 text-center text-[var(--rs-ink-muted)]",
									day: "p-0 text-center",
									day_button:
										"rs-text-body inline-flex size-10 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink)] transition-colors hover:bg-[var(--rs-brand-tint)] focus-visible:outline-2 focus-visible:outline-[var(--rs-brand)]",
									selected:
										"[&>button]:bg-[var(--rs-btn-primary-bg)] [&>button]:text-[var(--rs-btn-primary-fg)] [&>button:hover]:bg-[var(--rs-btn-primary-hover)]",
									today: "[&>button]:text-[var(--rs-brand-ink)]",
									outside: "opacity-40",
									disabled: "opacity-30",
								}}
							/>
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			</Popover.Root>
		</Field>
	);
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));

const MINUTES = Array.from({ length: 60 }, (_, i) =>
	String(i).padStart(2, "0"),
);

function TimeColumn({
	label,
	items,
	current,
	onPick,
}: {
	label: string;
	items: readonly string[];
	current: string;
	onPick: (item: string) => void;
}) {
	const ref = React.useRef<HTMLDivElement>(null);
	React.useEffect(() => {
		ref.current
			?.querySelector<HTMLElement>('[aria-selected="true"]')
			?.scrollIntoView({ block: "center" });
	}, []);
	return (
		<div
			ref={ref}
			role="listbox"
			aria-label={label}
			className="flex max-h-56 w-16 flex-col gap-0.5 overflow-y-auto p-0.5"
		>
			{items.map((item) => (
				<button
					key={item}
					type="button"
					role="option"
					aria-selected={item === current}
					onClick={() => onPick(item)}
					className={cn(
						"rs-text-body rs-tabular h-10 shrink-0 cursor-pointer rounded-rs-full transition-colors",
						item === current
							? "bg-[var(--rs-btn-primary-bg)] text-[var(--rs-btn-primary-fg)]"
							: "text-[var(--rs-ink)] hover:bg-[var(--rs-brand-tint)]",
					)}
				>
					{item}
				</button>
			))}
		</div>
	);
}

/** Pemilih jam kaca RESORA (nilai `HH:mm`, 24 jam), pengganti input time bawaan browser. */
export function TimeField({
	label,
	value,
	onValueChange,
	helper,
	error,
	required,
	disabled,
	className,
}: BasePickerProps) {
	const fieldId = React.useId();
	const [open, setOpen] = React.useState(false);
	const [hh = "00", mm = "00"] = /^\d{2}:\d{2}$/.test(value)
		? value.split(":")
		: [];
	return (
		<Field
			id={fieldId}
			label={label}
			helper={helper}
			error={error}
			required={required}
			disabled={disabled}
			className={className}
			terisi={Boolean(value)}
			leadingIcon={<Clock size={18} weight="bold" />}
		>
			<Popover.Root open={open} onOpenChange={setOpen}>
				<Popover.Trigger
					id={fieldId}
					disabled={disabled}
					className={triggerClass}
				>
					<span className="rs-tabular truncate">
						{/^\d{2}:\d{2}$/.test(value) ? value.replace(":", ".") : ""}
					</span>
				</Popover.Trigger>
				<Popover.Portal>
					<Popover.Positioner align="start" sideOffset={6} className="z-[90]">
						<Popover.Popup className={popupClass}>
							<div className="flex items-start gap-2">
								<TimeColumn
									label="Jam"
									items={HOURS}
									current={hh}
									onPick={(next) => onValueChange(`${next}:${mm}`)}
								/>
								<TimeColumn
									label="Menit"
									items={MINUTES}
									current={mm}
									onPick={(next) => {
										onValueChange(`${hh}:${next}`);
										setOpen(false);
									}}
								/>
							</div>
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			</Popover.Root>
		</Field>
	);
}
