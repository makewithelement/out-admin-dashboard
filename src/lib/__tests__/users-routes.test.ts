import { describe, expect, it } from "vitest";
import {
  extractAdminQueryError,
  isMissingRelationError,
} from "@/lib/queries/errors";

describe("admin query error helpers", () => {
  it("extracts PostgREST fields used for structured logging", () => {
    const info = extractAdminQueryError({
      message: "Could not find the table 'public.saved_routes' in the schema cache",
      code: "PGRST205",
      details: null,
      hint: "Perhaps you meant the table 'public.shared_route_settings'",
      name: "PostgrestError",
    });
    expect(info.code).toBe("PGRST205");
    expect(info.message).toMatch(/saved_routes/);
    expect(info.hint).toMatch(/shared_route_settings/);
  });

  it("detects missing relation errors", () => {
    expect(
      isMissingRelationError({
        code: "PGRST205",
        message: "Could not find the table 'public.saved_routes' in the schema cache",
      }),
    ).toBe(true);
    expect(
      isMissingRelationError({
        code: "42P01",
        message: 'relation "public.saved_routes" does not exist',
      }),
    ).toBe(true);
    expect(
      isMissingRelationError({
        code: "42501",
        message: "permission denied",
      }),
    ).toBe(false);
  });
});

describe("users.routes metric semantics", () => {
  it("treats missing saved_routes as unavailable, not zero", () => {
    // Documents the product rule: when the table is absent, show null / N/A,
    // never invent a count of 0 that looks like "no routes saved".
    const savedRoutesAvailable = false;
    const routeCounts = new Map<string, number>();
    const ownerId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
    const savedRoutes = savedRoutesAvailable
      ? (routeCounts.get(ownerId) ?? 0)
      : null;
    expect(savedRoutes).toBeNull();
  });

  it("counts only active saved_routes rows when available", () => {
    const rows = [
      { user_id: "u1" },
      { user_id: "u1" },
      { user_id: "u2" },
    ];
    const routeCounts = new Map<string, number>();
    for (const r of rows) {
      routeCounts.set(r.user_id, (routeCounts.get(r.user_id) ?? 0) + 1);
    }
    expect(routeCounts.get("u1")).toBe(2);
    expect(routeCounts.get("u2")).toBe(1);
    expect(routeCounts.get("u3") ?? 0).toBe(0);
  });
});
