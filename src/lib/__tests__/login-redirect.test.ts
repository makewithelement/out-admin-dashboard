import { describe, expect, it } from "vitest";

/**
 * Mirrors LoginForm redirect-error detection without importing Next internals.
 */
function isNextRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

function serializeError(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      digest:
        "digest" in error && typeof error.digest === "string"
          ? error.digest
          : undefined,
    };
  }
  if (typeof error === "object" && error !== null) {
    const digest =
      "digest" in error && typeof (error as { digest: unknown }).digest === "string"
        ? (error as { digest: string }).digest
        : undefined;
    let value = "[unserializable]";
    try {
      value = String(error);
    } catch {
      value = "[object threw on String()]";
    }
    return {
      type: typeof error,
      keys: Object.keys(error as object),
      digest,
      value,
    };
  }
  return { type: typeof error, value: String(error) };
}

describe("login redirect error handling", () => {
  it("detects NEXT_REDIRECT digest objects that log as {}", () => {
    const redirectLike = Object.create(null) as { digest?: string };
    Object.defineProperty(redirectLike, "digest", {
      value: "NEXT_REDIRECT;replace;/dashboard;307;",
      enumerable: false,
    });
    expect(isNextRedirectError(redirectLike)).toBe(true);
    expect(Object.keys(redirectLike)).toEqual([]);
    expect(serializeError(redirectLike).digest).toContain("NEXT_REDIRECT");
  });

  it("does not treat normal Errors as redirects", () => {
    expect(isNextRedirectError(new Error("boom"))).toBe(false);
    expect(serializeError(new Error("boom")).message).toBe("boom");
  });
});
