import "server-only";

export type ApnsEnvironment = "sandbox" | "production";

export type ApnsConfig = {
  keyId: string;
  teamId: string;
  /** PEM contents of the .p8 key (BEGIN PRIVATE KEY). */
  privateKeyPem: string;
  bundleId: string;
  environment: ApnsEnvironment;
};

function normalizePrivateKey(raw: string): string {
  // Support env values with escaped newlines.
  return raw.replace(/\\n/g, "\n").trim();
}

/**
 * Returns APNs config when all required env vars are present; otherwise null.
 * Never logs the private key.
 */
export function getApnsConfig(): ApnsConfig | null {
  const keyId = process.env.APNS_KEY_ID?.trim();
  const teamId = process.env.APNS_TEAM_ID?.trim();
  const privateKeyRaw = process.env.APNS_PRIVATE_KEY?.trim();
  const bundleId =
    process.env.APNS_BUNDLE_ID?.trim() || "app.10x.out";
  const environmentRaw = (
    process.env.APNS_ENVIRONMENT?.trim() || "sandbox"
  ).toLowerCase();

  if (!keyId || !teamId || !privateKeyRaw) return null;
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
  return {
    configured: config != null,
    bundleId: config?.bundleId ?? process.env.APNS_BUNDLE_ID?.trim() ?? "app.10x.out",
    environment: (config?.environment ??
      (process.env.APNS_ENVIRONMENT?.trim().toLowerCase() === "production"
        ? "production"
        : "sandbox")) as ApnsEnvironment,
  };
}
