import "server-only";

import { getAdminTimezone } from "@/lib/env/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isMissingRelationError,
  logAdminQueryError,
  toAdminErrorMessage,
} from "@/lib/queries/errors";
import type { MetricResult, OverviewMetrics } from "@/types/admin";
import { averageSceneryScore } from "@/lib/admin/aggregates";
import { last7DaysRange, todayRange } from "@/lib/admin/dates";
import { averageMoodScore } from "@/lib/admin/mood";

/**
 * Overview KPIs.
 *
 * User source: `public.profiles`
 * — countable via PostgREST without paging auth.users.
 * — Auth users who have not yet created a profile row are excluded.
 *
 * saved_routes is optional until the live migration is applied.
 */
export async function fetchOverviewMetrics(
  now = new Date(),
): Promise<MetricResult<OverviewMetrics>> {
  const timezone = getAdminTimezone();

  try {
    const admin = createAdminClient();
    const { start: todayStart, end: todayEnd } = todayRange(now, timezone);
    const { start: weekStart } = last7DaysRange(now, timezone);

    const todayStartIso = todayStart.toISOString();
    const todayEndIso = todayEnd.toISOString();
    const weekStartIso = weekStart.toISOString();

    const [
      totalUsersRes,
      newTodayRes,
      newWeekRes,
      walksTodayRes,
      walksWeekRes,
      routesRes,
      toursRes,
      sceneryRes,
      moodRes,
    ] = await Promise.all([
      admin.from("profiles").select("id", { count: "exact", head: true }),
      admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .gte("created_at", todayStartIso)
        .lt("created_at", todayEndIso),
      admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .gte("created_at", weekStartIso)
        .lt("created_at", todayEndIso),
      admin
        .from("walk_activities")
        .select("id", { count: "exact", head: true })
        .eq("status", "completed")
        .gte("ended_at", todayStartIso)
        .lt("ended_at", todayEndIso),
      admin
        .from("walk_activities")
        .select("id", { count: "exact", head: true })
        .eq("status", "completed")
        .gte("ended_at", weekStartIso)
        .lt("ended_at", todayEndIso),
      admin
        .from("saved_routes")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null),
      admin
        .from("special_tours")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true),
      // Privacy: only scalar score / mood columns — no track or free-text fields
      admin.from("walk_activities").select("scenery_score"),
      admin.from("walk_activities").select("mood_raw"),
    ]);

    let savedRoutesTotal: number | null = routesRes.count ?? 0;
    if (routesRes.error) {
      logAdminQueryError("overview.saved_routes", routesRes.error);
      if (isMissingRelationError(routesRes.error)) {
        savedRoutesTotal = null;
      } else {
        return {
          status: "error",
          message: toAdminErrorMessage(
            routesRes.error,
            "overview.saved_routes",
          ),
        };
      }
    }

    const firstError =
      totalUsersRes.error ||
      newTodayRes.error ||
      newWeekRes.error ||
      walksTodayRes.error ||
      walksWeekRes.error ||
      toursRes.error ||
      sceneryRes.error ||
      moodRes.error;

    if (firstError) {
      return {
        status: "error",
        message: toAdminErrorMessage(firstError, "overview"),
      };
    }

    const sceneryScores = (sceneryRes.data ?? []).map(
      (r: { scenery_score: number | null }) => r.scenery_score,
    );
    const moods = (moodRes.data ?? []).map(
      (r: { mood_raw: string | null }) => r.mood_raw,
    );

    const data: OverviewMetrics = {
      totalUsers: totalUsersRes.count ?? 0,
      newUsersToday: newTodayRes.count ?? 0,
      newUsersLast7Days: newWeekRes.count ?? 0,
      completedWalksToday: walksTodayRes.count ?? 0,
      completedWalksLast7Days: walksWeekRes.count ?? 0,
      savedRoutesTotal,
      publishedSpecialTours: toursRes.count ?? 0,
      avgSceneryScore: averageSceneryScore(sceneryScores),
      avgWalkFeeling: averageMoodScore(moods),
      timezone,
    };

    const allZero =
      data.totalUsers === 0 &&
      data.completedWalksToday === 0 &&
      (data.savedRoutesTotal ?? 0) === 0;

    return { status: allZero ? "empty" : "ok", data };
  } catch (error) {
    return {
      status: "error",
      message: toAdminErrorMessage(error, "overview"),
    };
  }
}
