import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const FORBIDDEN_WALK_FIELDS = [
  "actual_track",
  "note",
  "favorite_moment",
  "route_snapshot",
  "reflection_tags",
];

const FORBIDDEN_PROFILE_FIELDS = [
  "email",
  "birth_date",
  "weight_kg",
  "gender",
  "avatar_path",
  "name",
  "username",
  "weight_history",
];

const FORBIDDEN_TOUR_FIELDS = [
  "start_location",
  "destination_lat",
  "destination_lng",
  "parking_lat",
  "parking_lng",
];

describe("privacy: query select lists", () => {
  it("walk queries do not request GPS or free-text fields", () => {
    const walks = read("lib/queries/walks.ts");
    const overview = read("lib/queries/overview.ts");
    const users = read("lib/queries/users.ts");

    const selectCalls = (src: string) =>
      [...src.matchAll(/\.select\(\s*([`'"][\s\S]*?[`'"]|`[\s\S]*?`)/g)].map(
        (m) => m[1],
      );

    for (const src of [walks, overview, users]) {
      for (const call of selectCalls(src)) {
        for (const field of FORBIDDEN_WALK_FIELDS) {
          expect(call).not.toContain(field);
        }
      }
    }
  });

  it("user queries do not request sensitive profile fields", () => {
    const users = read("lib/queries/users.ts");
    const selectMatch = users.match(
      /\.select\(\s*([\s\S]*?),\s*\{\s*count:\s*"exact"/,
    );
    expect(selectMatch).toBeTruthy();
    const selectClause = selectMatch![1];
    for (const field of FORBIDDEN_PROFILE_FIELDS) {
      expect(selectClause).not.toContain(field);
    }
  });

  it("special tour queries do not request coordinates", () => {
    const tours = read("lib/queries/special-tours.ts");
    const selectMatch = tours.match(/\.select\(\s*([\s\S]*?)\)/);
    expect(selectMatch).toBeTruthy();
    const selectClause = selectMatch![1];
    for (const field of FORBIDDEN_TOUR_FIELDS) {
      expect(selectClause).not.toContain(field);
    }
  });
});

describe("service role remains server-only", () => {
  it("admin client module imports server-only", () => {
    const admin = read("lib/supabase/admin.ts");
    expect(admin).toContain('import "server-only"');
    expect(admin).toContain("getServiceRoleKey");
    expect(admin).not.toContain("NEXT_PUBLIC_SUPABASE_SERVICE");
  });

  it("service role key is not referenced from client modules", () => {
    const client = read("lib/supabase/client.ts");
    const login = read("components/auth/LoginForm.tsx");
    const publicEnv = read("lib/env/public.ts");
    expect(client).not.toContain("SERVICE_ROLE");
    expect(login).not.toContain("SERVICE_ROLE");
    expect(client).not.toContain("createAdminClient");
    expect(publicEnv).not.toContain("SERVICE_ROLE");
  });

  it("env helper does not expose service role via NEXT_PUBLIC", () => {
    const serverEnv = read("lib/env/server.ts");
    expect(serverEnv).toContain('import "server-only"');
    expect(serverEnv).toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(serverEnv).not.toMatch(/NEXT_PUBLIC_SUPABASE_SERVICE_ROLE/);
  });
});

describe("empty-table friendly query modules", () => {
  it("query modules return MetricResult shapes with empty fallbacks", () => {
    const overview = read("lib/queries/overview.ts");
    const walks = read("lib/queries/walks.ts");
    const routes = read("lib/queries/routes.ts");
    expect(overview).toContain('status: allZero ? "empty" : "ok"');
    expect(walks).toContain('status: rows.length === 0 ? "empty" : "ok"');
    expect(routes).toContain('status: rows.length === 0 ? "empty" : "ok"');
  });
});
