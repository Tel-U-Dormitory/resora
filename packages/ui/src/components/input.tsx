"use client";

import type * as React from "react";
import { useState } from "react";
import { ClockTimePicker } from "./clock-time-picker";
import { DatePicker } from "./date-picker";
import { DateTimePicker } from "./date-time-picker";
import { InputBase } from "./input-base";

type InputProps = React.ComponentProps<"input">;

function changeEvent(value: string, name?: string, id?: string) {
	const target = { value, name: name ?? "", id: id ?? "" };
	return {
		target,
		currentTarget: target,
	} as unknown as React.ChangeEvent<HTMLInputElement>;
}

/**
 * Date, date-time and time inputs use the DS pickers (react-day-picker and
 * timepicker-ui) instead of the browser's native popups. Same API as
 * `<input>`: `value`/`defaultValue`, `name` for forms, `onChange(event)`.
 */
function PickerInput({
	type,
	id,
	name,
	value,
	defaultValue,
	onChange,
	min,
	max,
	disabled,
	required,
	className,
	placeholder,
	"aria-label": ariaLabel,
	"aria-invalid": ariaInvalid,
	"aria-describedby": ariaDescribedBy,
}: InputProps) {
	const controlled = value !== undefined;
	const [inner, setInner] = useState(String(defaultValue ?? ""));
	const current = controlled ? String(value ?? "") : inner;
	const update = (next: string) => {
		if (!controlled) setInner(next);
		onChange?.(changeEvent(next, name, id));
	};
	if (type === "date")
		return (
			<DatePicker
				id={id}
				name={name}
				value={current}
				onChange={update}
				min={typeof min === "string" ? min : undefined}
				max={typeof max === "string" ? max : undefined}
				disabled={disabled}
				required={required}
				className={className}
				placeholder={placeholder}
				label={ariaLabel}
				aria-invalid={ariaInvalid}
				aria-describedby={ariaDescribedBy}
			/>
		);
	const pickerId = id ?? name ?? "picker";
	return (
		<div className="min-w-0">
			{name && <input type="hidden" name={name} value={current} />}
			{type === "time" ? (
				<ClockTimePicker
					id={pickerId}
					label={ariaLabel ?? "Jam"}
					value={current}
					disabled={disabled}
					onChange={update}
				/>
			) : (
				<DateTimePicker
					id={pickerId}
					label={ariaLabel ?? "Tanggal dan waktu"}
					value={current}
					onChange={update}
					disabled={disabled}
					required={required}
					className={className}
					aria-invalid={ariaInvalid}
					aria-describedby={ariaDescribedBy}
				/>
			)}
		</div>
	);
}

function Input(props: InputProps) {
	if (
		props.type === "date" ||
		props.type === "datetime-local" ||
		props.type === "time"
	)
		return <PickerInput {...props} />;
	return <InputBase {...props} />;
}

export { Input };
