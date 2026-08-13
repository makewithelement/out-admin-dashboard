import "server-only";

import {
  averageNumbers,
  averageSceneryScore,
  countByDay,
} from "@/lib/admin/aggregates";
import {
  dayKeysBetween,
  formatDayKey,
  last7DaysRange,
} from "@/lib/admin/dates";
import { moodDistribution } from "@/lib/admin/mood";
import { getAdminTimezone } from "@/lib/env/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { toAdminErrorMessage } from "@/lib/queries/errors";
import type { MetricResult, WalksAnalytics } from "@/types/admin";

/**
 * Aggregated walk analytics.
 * Selects only: status, ended_at, walked_distance_meters, duration_seconds,
 * scenery_score, mood_raw.
 * Never selects: actual_track, note, favorite_moment, route_snapshot, GPS.
 */
export async function fetchWalksAnalytics(
  now = new Date(),
): Promise<MetricResult<WalksAnalytics>> {
  const timezone = getAdminTimezone();
  const { start, end } = last7DaysRange(now, timezone);
  const dayKeys = dayKeysBetween(start, end, timezone);

  try {
    const admin = createAdminClient();

    const { data, error } = await admin
      .from("walk_activities")
      .select(
        "status, ended_at, walked_distance_meters, duration_seconds, scenery_score, mood_raw",
      );

    if (error) {
      return {
        status: "error",
        message: toAdminErrorMessage(error, "walks"),
      };
    }

    const rows = data ?? [];
    const completed = rows.filter((r) => r.status === "completed");
    const completedInWindow = completed.filter((r) => {
      const t = new Date(r.ended_at as string).getTime();
      return t >= start.getTime() && t < end.getTime();
    });

    const completedByDay = countByDay(
      completedInWindow.map((r) => r.ended_at as string),
      dayKeys,
      timezone,
      formatDayKey,
    );

    const statusDistribution = {
      completed: rows.filter((r) => r.status === "completed").length,
      cancelled: rows.filter((r) => r.status === "cancelled").length,
      interrupted: rows.filter((r) => r.status === "interrupted").length,
    };

    const feelingDistribution = moodDistribution(
      completed.map((r) => r.mood_raw as string | null),
    );

    const analytics: WalksAnalytics = {
      completedByDay,
      avgDistanceMeters: averageNumbers(
        completed.map((r) => r.walked_distance_meters as number | null),
      ),
      avgDurationSeconds: averageNumbers(
        completed.map((r) => r.duration_seconds as number | null),
      ),
      avgSceneryScore: averageSceneryScore(
        completed.map((r) => r.scenery_score as number | null),
      ),
      statusDistribution,
      feelingDistribution,
      timezone,
      dayKeys,
    };

    return {
      status: rows.length === 0 ? "empty" : "ok",
      data: analytics,
    };
  } catch (error) {
    return {
      status: "error",
      message: toAdminErrorMessage(error, "walks"),
    };
  }
}
