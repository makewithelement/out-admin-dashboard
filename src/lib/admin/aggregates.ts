/**
 * Pure aggregation helpers — unit-tested without a database.
 */

export function averageNumbers(
  values: Array<number | null | undefined>,
): number | null {
  const nums = values.filter(
    (v): v is number => typeof v === "number" && Number.isFinite(v),
  );
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Average scenery scores, ignoring null/undefined (not zero — 0 is a valid score). */
export function averageSceneryScore(
  values: Array<number | null | undefined>,
): number | null {
  return averageNumbers(values);
}

export function shortenUserId(id: string, visible = 8): string {
  if (id.length <= visible) return id;
  return `${id.slice(0, visible)}…`;
}

export type RouteJsonScalars = {
  distanceMeters: number | null;
  sceneryScore: number | null;
  greenPercentage: number | null;
};

/**
 * Extract only scalar metrics from GeneratedRoute JSON.
 * Ignores polyline / steps / coordinates.
 */
export function extractRouteJsonScalars(routeJson: unknown): RouteJsonScalars {
  if (!routeJson || typeof routeJson !== "object") {
    return { distanceMeters: null, sceneryScore: null, greenPercentage: null };
  }
  const obj = routeJson as Record<string, unknown>;
  return {
    distanceMeters: finiteOrNull(obj.distanceMeters),
    sceneryScore: finiteOrNull(obj.sceneryScore),
    greenPercentage: finiteOrNull(obj.greenPercentage),
  };
}

function finiteOrNull(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return v;
}

/** Soft-deleted routes are those with a non-null deleted_at. */
export function isSoftDeleted(deletedAt: string | null | undefined): boolean {
  return deletedAt != null && deletedAt !== "";
}

export function countByDay(
  isoTimestamps: string[],
  dayKeys: string[],
  timeZone: string,
  formatDayKey: (date: Date, timeZone: string) => string,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of dayKeys) result[key] = 0;
  for (const iso of isoTimestamps) {
    const key = formatDayKey(new Date(iso), timeZone);
    if (key in result) result[key] += 1;
  }
  return result;
}
