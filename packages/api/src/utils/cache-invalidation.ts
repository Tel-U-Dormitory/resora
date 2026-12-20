// Lightweight in-process invalidation bus so sibling modules (e.g. attendance -> penilaian)
// can invalidate derived caches without creating cross-module import cycles.
type Listener = () => void;

const attendanceListeners = new Set<Listener>();

export function onAttendanceDataChanged(listener: Listener): () => void {
	attendanceListeners.add(listener);
	return () => {
		attendanceListeners.delete(listener);
	};
}

export function notifyAttendanceDataChanged(): void {
	for (const listener of attendanceListeners) {
		try {
			listener();
		} catch {
			// Cache invalidation listeners must never break the triggering mutation.
		}
	}
}
