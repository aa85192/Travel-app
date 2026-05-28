import { Trip } from '../types';

/**
 * Guards against feeding malformed data into the trip store.
 *
 * `setTrip` is persisted to localStorage, so a single bad import or sync
 * payload (e.g. `{}` or an unrelated JSON file) would set `trip` to a shape
 * the pages read without optional chaining (`trip.days.map`,
 * `trip.expenses.filter`, …) — crashing on render AND on every reload, which
 * locks the user out with no recovery. Validate before applying.
 */
export function isValidTrip(data: unknown): data is Trip {
  if (typeof data !== 'object' || data === null) return false;
  const t = data as Record<string, unknown>;
  return (
    typeof t.id === 'string' &&
    typeof t.title === 'string' &&
    typeof t.startDate === 'string' &&
    typeof t.endDate === 'string' &&
    Array.isArray(t.days) &&
    Array.isArray(t.participants) &&
    Array.isArray(t.expenses)
  );
}
