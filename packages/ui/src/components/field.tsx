"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { Select as BaseSelect } from "@base-ui/react/select";
import { CaretDown, Check, Warning } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva } from "class-variance-authority";
import * as React from "react";
import { useEffect } from "react";

export interface FieldProps {
	id?: string;
	name?: string;
	label: string;
	helper?: string;
	error?: string;
	counter?: string;
	leadingIcon?: React.ReactNode;
	trailing?: React.ReactNode;
	required?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	className?: string;
	children?: React.ReactNode;
}

export interface TextFieldProps
	extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "className"> {
	label: string;
	helper?: string;
	error?: string;
	counter?: string;
	leadingIcon?: React.ReactNode;
	trailing?: React.ReactNode;
	className?: string;
	inputClassName?: string;
}

export interface TextAreaFieldProps
	extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> {
	label: string;
	helper?: string;
	error?: string;
	counter?: string;
	className?: string;
	textareaClassName?: string;
}

export interface SelectOption {
	value: string;
	label: string;
	disabled?: boolean;
}

export interface SelectFieldProps {
	id?: string;
	name?: string;
	label: string;
	options: readonly SelectOption[];
	value?: string;
	/** Bentuk event dipertahankan agar pemakai lama tetap `e.target.value`. */
	onChange?: (event: { target: { value: string } }) => void;
	placeholder?: string;
	helper?: string;
	error?: string;
	required?: boolean;
	disabled?: boolean;
	className?: string;
}

const fieldControlShell = cva(
	[
		"k-isian flex w-full items-center gap-2 rounded-[var(--rs-field-radius)] px-3.5",
		"transition-[border-color,background-color,box-shadow]",
		"duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
	],
	{
		variants: {
			state: {
				default:
					"border border-[var(--rs-field-border)] bg-[var(--rs-field-bg)] focus-within:border-[var(--rs-field-border-focus)]",
				error:
					"border-[1.5px] border-[var(--rs-field-border-error)] bg-[var(--rs-field-bg)]",
				readonly: "border-0 bg-[var(--rs-field-readonly-bg)]",
				disabled:
					"border border-[var(--rs-line)] bg-[var(--rs-surface-2)] opacity-45",
			},
			multiline: {
				true: "min-h-24 items-start py-3",
				false: "h-12 min-h-12",
			},
		},
		defaultVariants: {
			state: "default",
			multiline: false,
		},
	},
);

export function Field({
	id,
	name,
	label,
	helper,
	error,
	counter,
	leadingIcon,
	trailing,
	required,
	disabled,
	readOnly,
	className,
	children,
}: FieldProps) {
	const shellState = disabled
		? "disabled"
		: readOnly
			? "readonly"
			: error
				? "error"
				: "default";
	useFokusGalat(error);
	return (
		<BaseField.Root
			name={name}
			invalid={Boolean(error)}
			disabled={disabled}
			className={cn("flex w-full flex-col gap-1.5", className)}
		>
			<BaseField.Label
				htmlFor={id}
				className="rs-text-label text-[var(--rs-ink)]"
			>
				{label}
				{required && (
					<span
						className="ml-0.5 text-[var(--rs-danger-ink)]"
						aria-hidden="true"
					>
						*
					</span>
				)}
			</BaseField.Label>
			<div className={fieldControlShell({ state: shellState })}>
				{leadingIcon && (
					<span
						className="inline-flex shrink-0 items-center text-[var(--rs-ink-muted)]"
						aria-hidden="true"
					>
						{leadingIcon}
					</span>
				)}
				{children}
				{trailing && (
					<span className="inline-flex shrink-0 items-center text-[var(--rs-ink-muted)]">
						{trailing}
					</span>
				)}
			</div>
			{(error || helper || counter) && (
				<div className="flex items-start justify-between gap-2">
					{error ? (
						<BaseField.Error
							match
							className="rs-text-meta inline-flex items-center gap-1 text-[var(--rs-danger-ink)]"
						>
							<Warning
								size={14}
								weight="fill"
								className="shrink-0"
								aria-hidden="true"
							/>
							<span>{error}</span>
						</BaseField.Error>
					) : helper ? (
						<BaseField.Description className="rs-text-meta text-[var(--rs-ink-subtle)]">
							{helper}
						</BaseField.Description>
					) : (
						<span />
					)}
					{counter && (
						<span className="rs-text-meta rs-tabular shrink-0 text-[var(--rs-ink-subtle)]">
							{counter}
						</span>
					)}
				</div>
			)}
		</BaseField.Root>
	);
}

/** Setelah tombol ditekan dan ada isian salah, bawa pengguna ke yang pertama. */
let tundaFokus: ReturnType<typeof setTimeout> | undefined;

function useFokusGalat(error?: string) {
	const salah = Boolean(error);
	useEffect(() => {
		if (!salah) return;
		clearTimeout(tundaFokus);
		tundaFokus = setTimeout(() => {
			if (document.activeElement?.matches("input, textarea")) return;
			const akar =
				[...document.querySelectorAll("[role=dialog]")].at(-1) ?? document;
			const el = akar.querySelector<HTMLElement>(
				"[aria-invalid=true]:not([aria-hidden=true])",
			);
			el?.focus({ preventScroll: true });
			el?.scrollIntoView({ block: "center", behavior: "smooth" });
		}, 60);
	}, [salah]);
}

export function TextField({
	id,
	name,
	label,
	helper,
	error,
	counter,
	leadingIcon,
	trailing,
	required,
	disabled,
	readOnly,
	className,
	inputClassName,
	...inputProps
}: TextFieldProps) {
	return (
		<Field
			id={id}
			name={name}
			label={label}
			helper={helper}
			error={error}
			counter={counter}
			leadingIcon={leadingIcon}
			trailing={trailing}
			required={required}
			disabled={disabled}
			readOnly={readOnly}
			className={className}
		>
			<BaseField.Control
				id={id}
				name={name}
				required={required}
				disabled={disabled}
				readOnly={readOnly}
				aria-invalid={Boolean(error) || undefined}
				className={cn(
					"rs-text-body w-full min-w-0 bg-transparent text-[var(--rs-field-fg)]",
					"placeholder:text-[var(--rs-field-placeholder)] focus:outline-none",
					inputClassName,
				)}
				{...inputProps}
			/>
		</Field>
	);
}

export function TextAreaField({
	id: idProp,
	name,
	label,
	helper,
	error,
	counter,
	required,
	disabled,
	readOnly,
	className,
	textareaClassName,
	...textareaProps
}: TextAreaFieldProps) {
	// Tanpa id eksplisit, label tetap terhubung ke textarea (aksesibilitas).
	const autoId = React.useId();
	const id = idProp ?? autoId;
	const shellState = disabled
		? "disabled"
		: readOnly
			? "readonly"
			: error
				? "error"
				: "default";
	useFokusGalat(error);
	return (
		<BaseField.Root
			name={name}
			invalid={Boolean(error)}
			disabled={disabled}
			className={cn("flex w-full flex-col gap-1.5", className)}
		>
			<BaseField.Label
				htmlFor={id}
				className="rs-text-label text-[var(--rs-ink)]"
			>
				{label}
				{required && (
					<span
						className="ml-0.5 text-[var(--rs-danger-ink)]"
						aria-hidden="true"
					>
						*
					</span>
				)}
			</BaseField.Label>
			<div
				className={fieldControlShell({ state: shellState, multiline: true })}
			>
				<textarea
					id={id}
					name={name}
					required={required}
					disabled={disabled}
					readOnly={readOnly}
					aria-invalid={Boolean(error) || undefined}
					className={cn(
						"rs-text-body w-full min-w-0 resize-y bg-transparent text-[var(--rs-field-fg)]",
						"placeholder:text-[var(--rs-field-placeholder)] focus:outline-none",
						textareaClassName,
					)}
					{...textareaProps}
				/>
			</div>
			{(error || helper || counter) && (
				<div className="flex items-start justify-between gap-2">
					{error ? (
						<BaseField.Error
							match
							className="rs-text-meta inline-flex items-center gap-1 text-[var(--rs-danger-ink)]"
						>
							<Warning
								size={14}
								weight="fill"
								className="shrink-0"
								aria-hidden="true"
							/>
							<span>{error}</span>
						</BaseField.Error>
					) : helper ? (
						<BaseField.Description className="rs-text-meta text-[var(--rs-ink-subtle)]">
							{helper}
						</BaseField.Description>
					) : (
						<span />
					)}
					{counter && (
						<span className="rs-text-meta rs-tabular shrink-0 text-[var(--rs-ink-subtle)]">
							{counter}
						</span>
					)}
				</div>
			)}
		</BaseField.Root>
	);
}

/** Pilihan kaca RESORA (Base UI Select), pengganti `<select>` bawaan browser. */
export function SelectField({
	id: idProp,
	name,
	label,
	options,
	value,
	onChange,
	placeholder = "Pilih…",
	helper,
	error,
	required,
	disabled,
	className,
}: SelectFieldProps) {
	const autoId = React.useId();
	const id = idProp ?? autoId;
	const items = options.map((o) => ({ value: o.value, label: o.label }));
	return (
		<Field
			id={id}
			name={name}
			label={label}
			helper={helper}
			error={error}
			required={required}
			disabled={disabled}
			className={className}
		>
			<BaseSelect.Root
				items={items}
				value={value === "" ? null : (value ?? null)}
				onValueChange={(next) =>
					onChange?.({ target: { value: (next as string | null) ?? "" } })
				}
				disabled={disabled}
				name={name}
			>
				<BaseSelect.Trigger
					id={id}
					aria-invalid={Boolean(error) || undefined}
					className="rs-text-body flex h-full w-full min-w-0 cursor-pointer items-center justify-between gap-2 bg-transparent text-left text-[var(--rs-field-fg)] focus:outline-none"
				>
					<BaseSelect.Value placeholder={placeholder} className="truncate" />
					<BaseSelect.Icon className="text-[var(--rs-ink-muted)]">
						<CaretDown size={16} weight="bold" aria-hidden="true" />
					</BaseSelect.Icon>
				</BaseSelect.Trigger>
				<BaseSelect.Portal>
					<BaseSelect.Positioner
						sideOffset={6}
						alignItemWithTrigger={false}
						className="z-[90]"
					>
						<BaseSelect.Popup
							className={cn(
								"max-h-72 min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-rs-lg bg-[var(--rs-glass-bg-thick)] p-1.5 text-[var(--rs-ink)] shadow-[var(--rs-shadow-2)] outline-none backdrop-blur-2xl backdrop-saturate-150",
								"transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
								"data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
							)}
						>
							<BaseSelect.List>
								{options.map((opt) => (
									<BaseSelect.Item
										key={opt.value}
										value={opt.value}
										disabled={opt.disabled}
										className="rs-text-item flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-rs-md px-3 text-[var(--rs-ink)] outline-none data-[highlighted]:bg-[var(--rs-brand-tint)] data-[disabled]:opacity-40"
									>
										<BaseSelect.ItemText>{opt.label}</BaseSelect.ItemText>
										<BaseSelect.ItemIndicator>
											<Check size={16} weight="bold" aria-hidden="true" />
										</BaseSelect.ItemIndicator>
									</BaseSelect.Item>
								))}
							</BaseSelect.List>
						</BaseSelect.Popup>
					</BaseSelect.Positioner>
				</BaseSelect.Portal>
			</BaseSelect.Root>
		</Field>
	);
}
