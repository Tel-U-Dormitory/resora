import { useEffect, useState } from "react";

// Delays a value used in a query input so typing does not send one request per key.
export function useDebouncedValue<T>(value: T, delayMs = 300) {
	const [debounced, setDebounced] = useState(value);
	useEffect(() => {
		const timer = setTimeout(() => setDebounced(value), delayMs);
		return () => clearTimeout(timer);
	}, [value, delayMs]);
	return debounced;
}
