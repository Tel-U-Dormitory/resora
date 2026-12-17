"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { Warning } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva } from "class-variance-authority";
import type * as React from "react";

const fieldControlShell = cva(
	[
		"flex w-full items-center gap-2 rounded-[var(--rs-field-radius)] px-3.5",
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

	return (
		<BaseField.Root
			name={name}
			invalid={Boolean(error)}
			disabled={disabled}
			className={cn("flex w-full flex-col gap-1.5", className)}
		>
			<BaseField.Label
				htmlFor={id}
				className="rs-text-subhead text-[var(--rs-ink)]"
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
							match={true}
							className="rs-text-footnote inline-flex items-center gap-1 text-[var(--rs-danger-ink)]"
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
						<BaseField.Description className="rs-text-footnote text-[var(--rs-ink-subtle)]">
							{helper}
						</BaseField.Description>
					) : (
						<span />
					)}
					{counter && (
						<span className="rs-text-footnote rs-tabular shrink-0 text-[var(--rs-ink-subtle)]">
							{counter}
						</span>
					)}
				</div>
			)}
		</BaseField.Root>
	);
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

export interface TextAreaFieldProps
	extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> {
	label: string;
	helper?: string;
	error?: string;
	counter?: string;
	className?: string;
	textareaClassName?: string;
}

export function TextAreaField({
	id,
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
	const shellState = disabled
		? "disabled"
		: readOnly
			? "readonly"
			: error
				? "error"
				: "default";

	return (
		<BaseField.Root
			name={name}
			invalid={Boolean(error)}
			disabled={disabled}
			className={cn("flex w-full flex-col gap-1.5", className)}
		>
			<BaseField.Label
				htmlFor={id}
				className="rs-text-subhead text-[var(--rs-ink)]"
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
							match={true}
							className="rs-text-footnote inline-flex items-center gap-1 text-[var(--rs-danger-ink)]"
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
						<BaseField.Description className="rs-text-footnote text-[var(--rs-ink-subtle)]">
							{helper}
						</BaseField.Description>
					) : (
						<span />
					)}
					{counter && (
						<span className="rs-text-footnote rs-tabular shrink-0 text-[var(--rs-ink-subtle)]">
							{counter}
						</span>
					)}
				</div>
			)}
		</BaseField.Root>
	);
}

export interface SelectOption {
	value: string;
	label: string;
	disabled?: boolean;
}

export interface SelectFieldProps
	extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "className"> {
	label: string;
	options: readonly SelectOption[];
	helper?: string;
	error?: string;
	className?: string;
	selectClassName?: string;
}

export function SelectField({
	id,
	name,
	label,
	options,
	helper,
	error,
	required,
	disabled,
	className,
	selectClassName,
	...selectProps
}: SelectFieldProps) {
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
			<select
				id={id}
				name={name}
				required={required}
				disabled={disabled}
				aria-invalid={Boolean(error) || undefined}
				className={cn(
					"rs-text-body w-full min-w-0 cursor-pointer bg-transparent text-[var(--rs-field-fg)] focus:outline-none",
					selectClassName,
				)}
				{...selectProps}
			>
				{options.map((opt) => (
					<option key={opt.value} value={opt.value} disabled={opt.disabled}>
						{opt.label}
					</option>
				))}
			</select>
		</Field>
	);
}
