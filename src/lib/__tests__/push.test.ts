import { describe, expect, it } from "vitest";
import {
  buildApnsPayload,
  maskPushToken,
  validatePushForm,
} from "@/lib/push/mask";
import { checkPushRateLimit } from "@/lib/push/rate-limit";

describe("push token masking", () => {
  it("masks long tokens", () => {
    expect(maskPushToken("a82f3c00112233445566778899aabbccddeeff91de")).toBe(
      "a82f…91de",
    );
  });
});

describe("push form validation", () => {
  it("rejects empty body", () => {
    const r = validatePushForm({ title: "OUT.", body: "  " });
    expect(r.ok).toBe(false);
  });

  it("accepts defaults", () => {
    const r = validatePushForm({
      title: "OUT.",
      body: "Deine Testbenachrichtigung ist angekommen.",
    });
    expect(r.ok).toBe(true);
  });

  it("rejects bad deep links", () => {
    const r = validatePushForm({
      title: "OUT.",
      body: "Hi",
      deepLink: "ftp://x",
    });
    expect(r.ok).toBe(false);
  });
});

describe("apns payload", () => {
  it("builds alert payload without deep link", () => {
    expect(
      buildApnsPayload({ title: "OUT.", body: "Hallo" }),
    ).toEqual({
      aps: {
        alert: { title: "OUT.", body: "Hallo" },
        sound: "default",
      },
    });
  });

  it("includes deepLink when provided", () => {
    const p = buildApnsPayload({
      title: "OUT.",
      body: "Hallo",
      deepLink: "out://home",
    });
    expect(p.deepLink).toBe("out://home");
  });
});

describe("push rate limit", () => {
  it("allows initial sends then blocks", () => {
    const id = `admin-${Math.random()}`;
    for (let i = 0; i < 5; i++) {
      expect(checkPushRateLimit(id).allowed).toBe(true);
    }
    const blocked = checkPushRateLimit(id);
    expect(blocked.allowed).toBe(false);
  });
});
