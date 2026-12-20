import { onAttendanceDataChanged } from "../../utils/cache-invalidation";

type CachedEntry<T> = {
	periodId: string;
	periodStatus: string;
	configVersion: number;
	performanceThreshold: number | null;
	cachedAt: number;
	value: T;
};

const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 64;

const cache = new Map<string, CachedEntry<unknown>>();
const dbIds = new WeakMap<object, number>();
let nextDbId = 1;

const stats = {
	hits: 0,
	misses: 0,
	invalidations: 0,
};

function getDbKey(dbScope: object): number {
	let id = dbIds.get(dbScope);
	if (id === undefined) {
		id = nextDbId++;
		dbIds.set(dbScope, id);
	}
	return id;
}

function makeKey(dbScope: object, evaluationPeriodId: string): string {
	return `${getDbKey(dbScope)}::${evaluationPeriodId}`;
}

export function getCachedPeriodComputation<T>(
	dbScope: object | undefined,
	params: {
		evaluationPeriodId: string;
		periodStatus: string;
		configVersion: number;
		performanceThreshold: number | null;
	},
	now = Date.now(),
): T | null {
	if (!dbScope) return null;
	const key = makeKey(dbScope, params.evaluationPeriodId);
	const entry = cache.get(key);
	if (!entry) {
		stats.misses++;
		return null;
	}
	if (
		now - entry.cachedAt > CACHE_TTL_MS ||
		entry.periodStatus !== params.periodStatus ||
		entry.configVersion !== params.configVersion ||
		entry.performanceThreshold !== params.performanceThreshold
	) {
		cache.delete(key);
		stats.misses++;
		return null;
	}
	stats.hits++;
	return entry.value as T;
}

export function setCachedPeriodComputation<T>(
	dbScope: object | undefined,
	params: {
		evaluationPeriodId: string;
		periodStatus: string;
		configVersion: number;
		performanceThreshold: number | null;
	},
	value: T,
	now = Date.now(),
): void {
	if (!dbScope) return;
	if (cache.size >= MAX_CACHE_ENTRIES) {
		const oldestKey = cache.keys().next().value;
		if (oldestKey !== undefined) cache.delete(oldestKey);
	}
	cache.set(makeKey(dbScope, params.evaluationPeriodId), {
		periodId: params.evaluationPeriodId,
		periodStatus: params.periodStatus,
		configVersion: params.configVersion,
		performanceThreshold: params.performanceThreshold,
		cachedAt: now,
		value,
	});
}

export function invalidatePeriodRecapCache(evaluationPeriodId: string): void {
	let removed = 0;
	for (const [key, entry] of cache.entries()) {
		if (entry.periodId === evaluationPeriodId) {
			cache.delete(key);
			removed++;
		}
	}
	stats.invalidations += Math.max(1, removed);
}

export function invalidateAllPeriodRecapCache(): void {
	cache.clear();
	stats.invalidations++;
}

export function clearPeriodRecapCache(): void {
	cache.clear();
}

export function getPeriodRecapCacheStats() {
	return { ...stats, size: cache.size };
}

export function resetPeriodRecapCacheStats(): void {
	cache.clear();
	stats.hits = 0;
	stats.misses = 0;
	stats.invalidations = 0;
}

onAttendanceDataChanged(() => {
	invalidateAllPeriodRecapCache();
});
