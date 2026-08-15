export type ApnsEnvironment = "sandbox" | "production";

export type ApnsConfig = {
  keyId: string;
  teamId: string;
  /** PEM contents of the .p8 key (BEGIN PRIVATE KEY). */
  privateKeyPem: string;
  bundleId: string;
  environment: ApnsEnvironment;
};

export const PKCS8_BEGIN = "-----BEGIN PRIVATE KEY-----";
export const PKCS8_END = "-----END PRIVATE KEY-----";

/** Apple rejects provider JWTs whose `iat` is older than one hour. */
export const APNS_JWT_MAX_AGE_SECONDS = 60 * 60;

/**
 * Reuse window for a minted provider JWT. Must stay below Apple's 60-minute
 * limit and above the 20-minute "don't rotate too often" guidance.
 */
export const APNS_JWT_REUSE_SECONDS = 50 * 60;

export function apnsHostFor(environment: ApnsEnvironment): string {
  return environment === "production"
    ? "api.push.apple.com"
    : "api.sandbox.push.apple.com";
}

/** Strip a single matching pair of wrapping quotes from an env value. */
export function unwrapEnvQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length < 2) return trimmed;
  const start = trimmed[0];
  const end = trimmed[trimmed.length - 1];
  if ((start === '"' && end === '"') || (start === "'" && end === "'")) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Prepare a .p8 / PKCS#8 PEM from env:
 * wrapping quotes removed, escaped \\n turned into real newlines, trimmed.
 */
export function normalizePrivateKey(raw: string): string {
  return unwrapEnvQuotes(raw)
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .trim();
}

export function isPkcs8EcPem(pem: string): boolean {
  return pem.startsWith(PKCS8_BEGIN) && pem.endsWith(PKCS8_END);
}
