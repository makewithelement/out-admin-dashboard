import "server-only";

import { shortenUserId } from "@/lib/admin/aggregates";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isMissingRelationError,
  logAdminQueryError,
  toAdminErrorMessage,
} from "@/lib/queries/errors";
import type { AdminUserRow, MetricResult, UsersPageData } from "@/types/admin";

const DEFAULT_PAGE_SIZE = 25;

/**
 * Privacy-light user directory.
 *
 * Sources:
 * - profiles (owner_id, created_at, onboarding_completed_at, deletion_requested_at)
 * - walk_activities (completed count + last ended_at) via user_id
 * - saved_routes (active count, deleted_at IS NULL) via user_id — optional if
 *   the live DB has not applied the saved_routes migration yet
 *
 * Never selects email, birth_date, weight, gender, avatar, GPS, free text,
 * route_json, actual_track, or route_snapshot.
 */
export async function fetchUsersPage(
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<MetricResult<UsersPageData>> {
  const safePage = Math.max(1, page);
  const safeSize = Math.min(100, Math.max(1, pageSize));
  const from = (safePage - 1) * safeSize;
  const to = from + safeSize - 1;

  try {
    const admin = createAdminClient();

    const { data, error, count } = await admin
      .from("profiles")
      .select(
        "owner_id, created_at, onboarding_completed_at, deletion_requested_at",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .range(from, to);

    if (error) {
      return {
        status: "error",
        message: toAdminErrorMessage(error, "users"),
      };
    }

    const profiles = data ?? [];
    const ownerIds = profiles.map((p) => p.owner_id as string);

    const walkCounts = new Map<string, number>();
    const lastWalk = new Map<string, string>();
    const routeCounts = new Map<string, number>();
    let savedRoutesAvailable = true;
    let savedRoutesUnavailableReason: string | null = null;

    if (ownerIds.length > 0) {
      const walksRes = await admin
        .from("walk_activities")
        .select("user_id, ended_at, status")
        .in("user_id", ownerIds)
        .eq("status", "completed");

      if (walksRes.error) {
        return {
          status: "error",
          message: toAdminErrorMessage(walksRes.error, "users.walks"),
        };
      }

      for (const w of walksRes.data ?? []) {
        const uid = w.user_id as string;
        walkCounts.set(uid, (walkCounts.get(uid) ?? 0) + 1);
        const ended = w.ended_at as string;
        const prev = lastWalk.get(uid);
        if (!prev || ended > prev) lastWalk.set(uid, ended);
      }

      // Optional metric: public.saved_routes may be missing until migration applied.
      if (process.env.NODE_ENV === "development") {
        console.info("[admin-query] users.routes.request", {
          table: "saved_routes",
          relation: "user_id → auth.users.id",
          userCount: ownerIds.length,
          select: "user_id",
          filter: "deleted_at IS NULL",
        });
      }

      const routesRes = await admin
        .from("saved_routes")
        .select("user_id")
        .in("user_id", ownerIds)
        .is("deleted_at", null);

      if (routesRes.error) {
        logAdminQueryError("users.routes", routesRes.error);

        if (isMissingRelationError(routesRes.error)) {
          savedRoutesAvailable = false;
          savedRoutesUnavailableReason =
            "Tabelle public.saved_routes fehlt in der Live-Datenbank (Migration noch nicht angewendet).";
          if (process.env.NODE_ENV === "development") {
            console.info("[admin-query] users.routes.unavailable", {
              reason: savedRoutesUnavailableReason,
            });
          }
        } else {
          // Unexpected query failure: keep the page usable, mark metric unavailable.
          savedRoutesAvailable = false;
          savedRoutesUnavailableReason =
            "Gespeicherte Routen konnten nicht geladen werden.";
        }
      } else {
        for (const r of routesRes.data ?? []) {
          const uid = r.user_id as string;
          routeCounts.set(uid, (routeCounts.get(uid) ?? 0) + 1);
        }
      }
    }

    const rows: AdminUserRow[] = profiles.map((p) => {
      const ownerId = p.owner_id as string;
      return {
        ownerId,
        ownerIdShort: shortenUserId(ownerId),
        registeredAt: p.created_at as string,
        onboardingCompleted: p.onboarding_completed_at != null,
        completedWalks: walkCounts.get(ownerId) ?? 0,
        savedRoutes: savedRoutesAvailable
          ? (routeCounts.get(ownerId) ?? 0)
          : null,
        lastCompletedWalkAt: lastWalk.get(ownerId) ?? null,
        deletionRequested: p.deletion_requested_at != null,
      };
    });

    const result: UsersPageData = {
      rows,
      page: safePage,
      pageSize: safeSize,
      total: count ?? 0,
      savedRoutesAvailable,
      savedRoutesUnavailableReason,
    };

    return {
      status: result.total === 0 ? "empty" : "ok",
      data: result,
    };
  } catch (error) {
    return {
      status: "error",
      message: toAdminErrorMessage(error, "users"),
    };
  }
}
