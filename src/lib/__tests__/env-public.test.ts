import { describe, expect, it } from "vitest";
import { normalizeSupabaseUrl } from "@/lib/env/public";

describe("normalizeSupabaseUrl", () => {
  it("accepts a project API URL", () => {
    expect(normalizeSupabaseUrl("https://abc123.supabase.co/")).toBe(
      "https://abc123.supabase.co",
    );
  });

  it("rejects the Supabase dashboard UI URL", () => {
    expect(() =>
      normalizeSupabaseUrl(
        "https://supabase.com/dashboard/project/abc123",
      ),
    ).toThrow(/Dashboard UI/);
  });

  it("rejects invalid URLs", () => {
    expect(() => normalizeSupabaseUrl("not-a-url")).toThrow(/invalid/i);
  });
});
