import "server-only";

import {
  normalizePrivateKey,
  unwrapEnvQuotes,
  type ApnsConfig,
  type ApnsEnvironment,
} from "@/lib/push/apns-env";

export type { ApnsConfig, ApnsEnvironment };

/**
 * Returns APNs config when all required env vars are present; otherwise null.
 * Never logs the private key.
 */
export function getApnsConfig(): ApnsConfig | null {
  const keyId = process.env.APNS_KEY_ID
    ? unwrapEnvQuotes(process.env.APNS_KEY_ID)
    : "";
  const teamId = process.env.APNS_TEAM_ID
    ? unwrapEnvQuotes(process.env.APNS_TEAM_ID)
    : "";
  const privateKeyRaw = process.env.APNS_PRIVATE_KEY;
  const bundleId =
    (process.env.APNS_BUNDLE_ID
      ? unwrapEnvQuotes(process.env.APNS_BUNDLE_ID)
      : "") || "app.10x.out";
  const environmentRaw = (
    (process.env.APNS_ENVIRONMENT
      ? unwrapEnvQuotes(process.env.APNS_ENVIRONMENT)
      : "") || "sandbox"
  ).toLowerCase();

  if (!keyId || !teamId || !privateKeyRaw?.trim()) return null;
  if (environmentRaw !== "sandbox" && environmentRaw !== "production") {
    return null;
  }

  return {
    keyId,
    teamId,
    privateKeyPem: normalizePrivateKey(privateKeyRaw),
    bundleId,
    environment: environmentRaw,
  };
}

export function isApnsConfigured(): boolean {
  return getApnsConfig() != null;
}

export function getApnsPublicStatus() {
  const config = getApnsConfig();
  const fallbackEnv = process.env.APNS_ENVIRONMENT
    ? unwrapEnvQuotes(process.env.APNS_ENVIRONMENT).toLowerCase()
    : "";
  const fallbackBundle = process.env.APNS_BUNDLE_ID
    ? unwrapEnvQuotes(process.env.APNS_BUNDLE_ID)
    : "";

  return {
    configured: config != null,
    bundleId: config?.bundleId || fallbackBundle || "app.10x.out",
    environment: (config?.environment ??
      (fallbackEnv === "production"
        ? "production"
        : "sandbox")) as ApnsEnvironment,
  };
}
