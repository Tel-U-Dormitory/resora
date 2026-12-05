"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { cn } from "@resora/ui/lib/utils";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import * as React from "react";

type OptionItem = { value: string; label: string; disabled?: boolean };

function textOf(node: React.ReactNode): string {
	if (node === null || node === undefined || typeof node === "boolean")
		return "";
	if (typeof node === "string" || typeof node === "number") return String(node);
	if (Array.isArray(node)) return node.map(textOf).join("");
	if (React.isValidElement<{ children?: React.ReactNode }>(node))
		return textOf(node.props.children);
	return "";
}

/** Collects `<option>` children (also inside fragments and arrays). */
function collectOptions(children: React.ReactNode): OptionItem[] {
	const items: OptionItem[] = [];
	React.Children.forEach(children, (child) => {
		if (!React.isValidElement<Record<string, unknown>>(child)) return;
		if (child.type === React.Fragment) {
			items.push(...collectOptions(child.props.children as React.ReactNode));
			return;
		}
		if (child.type !== "option") return;
		const label = textOf(child.props.children as React.ReactNode);
		items.push({
			value: String(child.props.value ?? label),
			label,
			disabled: Boolean(child.props.disabled),
		});
	});
	return items;
}

type SelectProps = Omit<
	React.ComponentProps<"select">,
	"value" | "defaultValue" | "onChange"
> & {
	value?: string | number | readonly string[];
	defaultValue?: string | number | readonly string[];
	onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
};

/**
 * Dropdown (DS v2) built on Base UI Select instead of the browser's native
 * `<select>` popup. Keeps the native API: pass `<option>` children, `value`
 * or `defaultValue`, `name` (form submission) and `onChange(event)` reading
 * `event.target.value`.
 */
function Select({
	className,
	children,
	value,
	defaultValue,
	onChange,
	name,
	id,
	disabled,
	required,
	form,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledBy,
	"aria-describedby": ariaDescribedBy,
	"aria-invalid": ariaInvalid,
	title,
}: SelectProps) {
	const items = collectOptions(children);
	const controlled = value !== undefined;
	const [inner, setInner] = React.useState(
		defaultValue === undefined ? (items[0]?.value ?? "") : String(defaultValue),
	);
	const current = controlled ? String(value) : inner;
	const selected = items.find((item) => item.value === current);
	const placeholder = items.find((item) => item.value === "")?.label;
	// Inside a modal <dialog> (sheets, dialogs) the popup must live in that
	// dialog's top layer, otherwise it opens behind it.
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	const [container, setContainer] = React.useState<HTMLElement | null>(null);
	React.useEffect(() => {
		setContainer(triggerRef.current?.closest("dialog") ?? null);
	}, []);

	return (
		<SelectPrimitive.Root
			items={items}
			value={selected ? current : null}
			name={name}
			form={form}
			disabled={disabled}
			required={required}
			onValueChange={(next) => {
				const nextValue = next === null ? "" : String(next);
				if (!controlled) setInner(nextValue);
				const target = { value: nextValue, name: name ?? "", id: id ?? "" };
				onChange?.({
					target,
					currentTarget: target,
				} as unknown as React.ChangeEvent<HTMLSelectElement>);
			}}
		>
			<SelectPrimitive.Trigger
				ref={triggerRef}
				id={id}
				data-slot="select"
				aria-label={ariaLabel}
				aria-labelledby={ariaLabelledBy}
				aria-describedby={ariaDescribedBy}
				aria-invalid={ariaInvalid}
				title={title}
				className={cn(
					"focus-ring flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-input bg-surface px-3 py-2 text-left text-body text-foreground transition-colors hover:border-ring disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-destructive data-popup-open:border-ring lg:h-9 lg:min-h-9 lg:rounded-lg lg:py-1.5 dark:bg-input/30",
					className,
				)}
			>
				<SelectPrimitive.Value
					className={cn(
						"w-0 min-w-0 flex-1 truncate",
						!selected && "text-muted-foreground",
					)}
					placeholder={placeholder ?? "Pilih…"}
				/>
				<SelectPrimitive.Icon className="shrink-0 text-muted-foreground transition-transform data-popup-open:rotate-180">
					<ChevronDownIcon className="size-4" aria-hidden="true" />
				</SelectPrimitive.Icon>
			</SelectPrimitive.Trigger>
			<SelectPrimitive.Portal container={container ?? undefined}>
				<SelectPrimitive.Positioner
					className="isolate z-[80] outline-none"
					alignItemWithTrigger={false}
					sideOffset={6}
				>
					<SelectPrimitive.Popup
						data-slot="select-content"
						className="data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:fade-in-0 data-open:zoom-in-95 data-closed:fade-out-0 data-closed:zoom-out-95 max-h-[min(var(--available-height),22rem)] min-w-(--anchor-width) max-w-[calc(100vw-1.5rem)] origin-(--transform-origin) overflow-y-auto rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none duration-100 data-closed:animate-out data-open:animate-in"
					>
						<SelectPrimitive.List>
							{items.map((item) => (
								<SelectPrimitive.Item
									key={item.value || "__empty"}
									value={item.value}
									label={item.label}
									disabled={item.disabled}
									className="relative flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-xl py-2 pr-9 pl-3 text-body outline-none data-disabled:pointer-events-none data-highlighted:bg-surface-subtle data-selected:font-semibold data-selected:text-[var(--primary-text)] data-disabled:opacity-50 lg:min-h-9"
								>
									<SelectPrimitive.ItemText className="min-w-0 flex-1">
										{item.label}
									</SelectPrimitive.ItemText>
									<SelectPrimitive.ItemIndicator className="absolute right-3 flex items-center">
										<CheckIcon className="size-4" aria-hidden="true" />
									</SelectPrimitive.ItemIndicator>
								</SelectPrimitive.Item>
							))}
						</SelectPrimitive.List>
					</SelectPrimitive.Popup>
				</SelectPrimitive.Positioner>
			</SelectPrimitive.Portal>
		</SelectPrimitive.Root>
	);
}

export { Select };
