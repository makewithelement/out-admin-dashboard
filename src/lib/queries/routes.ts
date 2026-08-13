import "server-only";

import {
  averageNumbers,
  averageSceneryScore,
  countByDay,
  extractRouteJsonScalars,
  isSoftDeleted,
} from "@/lib/admin/aggregates";
import {
  dayKeysBetween,
  formatDayKey,
  last7DaysRange,
} from "@/lib/admin/dates";
import { getAdminTimezone } from "@/lib/env/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isMissingRelationError,
  toAdminErrorMessage,
} from "@/lib/queries/errors";
import type { MetricResult, RoutesAnalytics } from "@/types/admin";

const GENERATION_NOTE =
  "Tägliche Generierungsdaten sind noch nicht verfügbar.";

/**
 * Saved-route analytics.
 * Soft-deleted rows (deleted_at IS NOT NULL) are excluded from active totals
 * and day series; counted separately as softDeleted.
 *
 * route_json is loaded only to extract distanceMeters / sceneryScore /
 * greenPercentage — polyline/GPS fields are never rendered.
 */
export async function fetchRoutesAnalytics(
  now = new Date(),
): Promise<MetricResult<RoutesAnalytics>> {
  const timezone = getAdminTimezone();
  const { start, end } = last7DaysRange(now, timezone);
  const dayKeys = dayKeysBetween(start, end, timezone);

  try {
    const admin = createAdminClient();

    const { data, error } = await admin
      .from("saved_routes")
      .select("saved_at, deleted_at, route_json");

    if (error) {
      if (isMissingRelationError(error)) {
        return {
          status: "error",
          message:
            "Tabelle public.saved_routes fehlt in der Live-Datenbank. Bitte Migration 20260801210000_saved_routes.sql anwenden — danach sind Routen-Kennzahlen verfügbar.",
        };
      }
      return {
        status: "error",
        message: toAdminErrorMessage(error, "routes"),
      };
    }

    const rows = data ?? [];
    const active = rows.filter((r) => !isSoftDeleted(r.deleted_at as string | null));
    const softDeleted = rows.filter((r) =>
      isSoftDeleted(r.deleted_at as string | null),
    ).length;

    const inWindow = active.filter((r) => {
      const t = new Date(r.saved_at as string).getTime();
      return t >= start.getTime() && t < end.getTime();
    });

    const savedByDay = countByDay(
      inWindow.map((r) => r.saved_at as string),
      dayKeys,
      timezone,
      formatDayKey,
    );

    const scalars = active.map((r) => extractRouteJsonScalars(r.route_json));

    const analytics: RoutesAnalytics = {
      totalActive: active.length,
      softDeleted,
      savedByDay,
      avgPlannedDistanceMeters: averageNumbers(
        scalars.map((s) => s.distanceMeters),
      ),
      avgSceneryScore: averageSceneryScore(scalars.map((s) => s.sceneryScore)),
      avgGreenPercentage: averageNumbers(scalars.map((s) => s.greenPercentage)),
      timezone,
      dayKeys,
      generationNote: GENERATION_NOTE,
    };

    return {
      status: rows.length === 0 ? "empty" : "ok",
      data: analytics,
    };
  } catch (error) {
    return {
      status: "error",
      message: toAdminErrorMessage(error, "routes"),
    };
  }
}
