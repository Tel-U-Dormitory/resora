import { Loader2 } from "lucide-react";

/** Crisp single-ring inline spinner matching RESORA's Lucide icon set. */
export function Spinner() {
	return (
		<Loader2
			aria-hidden="true"
			className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
		/>
	);
}
