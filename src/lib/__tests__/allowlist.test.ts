import { describe, expect, it } from "vitest";
import {
  assertAllowlistConfigured,
  isEmailAllowlisted,
  parseAdminEmails,
} from "@/lib/admin/allowlist";

describe("admin allowlist", () => {
  it("parses comma-separated emails case-insensitively", () => {
    expect(parseAdminEmails(" Ada@Example.com , bob@out.app ")).toEqual([
      "ada@example.com",
      "bob@out.app",
    ]);
  });

  it("returns empty for missing input", () => {
    expect(parseAdminEmails(undefined)).toEqual([]);
    expect(parseAdminEmails("")).toEqual([]);
  });

  it("allows only listed emails", () => {
    const list = parseAdminEmails("admin@out.app");
    expect(isEmailAllowlisted("admin@out.app", list)).toBe(true);
    expect(isEmailAllowlisted("ADMIN@OUT.APP", list)).toBe(true);
    expect(isEmailAllowlisted("user@out.app", list)).toBe(false);
    expect(isEmailAllowlisted(null, list)).toBe(false);
    expect(isEmailAllowlisted("", list)).toBe(false);
  });

  it("rejects empty allowlist configuration", () => {
    expect(() => assertAllowlistConfigured([])).toThrow(/ADMIN_EMAILS/);
  });
});

describe("auth guard behaviour (pure)", () => {
  it("non-allowlisted users must not pass the allowlist check", () => {
    const allowlist = ["ops@out.app"];
    const attacker = "intruder@example.com";
    expect(isEmailAllowlisted(attacker, allowlist)).toBe(false);
  });

  it("authenticated allowlisted users pass", () => {
    const allowlist = ["ops@out.app"];
    expect(isEmailAllowlisted("ops@out.app", allowlist)).toBe(true);
  });
});
