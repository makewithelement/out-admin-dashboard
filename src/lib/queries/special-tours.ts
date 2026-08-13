import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { toAdminErrorMessage } from "@/lib/queries/errors";
import type { MetricResult, SpecialTourRow } from "@/types/admin";

/**
 * Read-only special tours list.
 * Never selects geography / lat-lng coordinate columns.
 */
export async function fetchSpecialTours(): Promise<
  MetricResult<SpecialTourRow[]>
> {
  try {
    const admin = createAdminClient();

    const { data, error } = await admin
      .from("special_tours")
      .select(
        "id, title, is_published, is_premium, distance_km, duration_minutes, difficulty, start_name, gpx_path",
      )
      .order("title", { ascending: true });

    if (error) {
      return {
        status: "error",
        message: toAdminErrorMessage(error, "special-tours"),
      };
    }

    const rows: SpecialTourRow[] = (data ?? []).map((t) => ({
      id: t.id as string,
      title: (t.title as string) || "—",
      isPublished: Boolean(t.is_published),
      isPremium: Boolean(t.is_premium),
      distanceKm: Number(t.distance_km) || 0,
      durationMinutes: Number(t.duration_minutes) || 0,
      difficulty: (t.difficulty as string) || "—",
      startName: (t.start_name as string) || "—",
      hasGpxPath: Boolean(t.gpx_path && String(t.gpx_path).trim().length > 0),
    }));

    return {
      status: rows.length === 0 ? "empty" : "ok",
      data: rows,
    };
  } catch (error) {
    return {
      status: "error",
      message: toAdminErrorMessage(error, "special-tours"),
    };
  }
}
