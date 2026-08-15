import { decodeJwt, decodeProtectedHeader } from "jose";
import {
  PKCS8_BEGIN,
  PKCS8_END,
  type ApnsEnvironment,
} from "@/lib/push/apns-env";

export type ApnsDiagnosticLog = {
  "APNS_KEY_ID vorhanden": boolean;
  "Länge von APNS_KEY_ID": number;
  "APNS_TEAM_ID vorhanden": boolean;
  "Länge von APNS_TEAM_ID": number;
  "APNS_PRIVATE_KEY vorhanden": boolean;
  'beginnt mit "-----BEGIN PRIVATE KEY-----"': boolean;
  'endet mit "-----END PRIVATE KEY-----"': boolean;
  "Anzahl Zeichen des Private Keys": number;
  APNS_BUNDLE_ID: string;
  APNS_ENVIRONMENT: string;
  "verwendeter APNs-Host": string;
  "verwendeter JWT-Algorithmus": string | null;
  "kid im JWT entspricht APNS_KEY_ID": boolean | null;
  "iss im JWT entspricht APNS_TEAM_ID": boolean | null;
  "Alter des JWT in Sekunden": number | null;
};

export function inspectPrivateKeyPem(pem: string | undefined): {
  present: boolean;
  startsWithBegin: boolean;
  endsWithEnd: boolean;
  charCount: number;
} {
  const value = pem ?? "";
  return {
    present: value.length > 0,
    startsWithBegin: value.startsWith(PKCS8_BEGIN),
    endsWithEnd: value.endsWith(PKCS8_END),
    charCount: value.length,
  };
}

export function inspectSignedProviderJwt(
  token: string,
  expectedKeyId: string,
  expectedTeamId: string,
  nowSec = Math.floor(Date.now() / 1000),
): {
  alg: string | null;
  kidMatches: boolean;
  issMatches: boolean;
  ageSeconds: number | null;
} {
  const header = decodeProtectedHeader(token);
  const payload = decodeJwt(token);
  return {
    alg: typeof header.alg === "string" ? header.alg : null,
    kidMatches:
      typeof header.kid === "string" && header.kid === expectedKeyId,
    issMatches:
      typeof payload.iss === "string" && payload.iss === expectedTeamId,
    ageSeconds:
      typeof payload.iat === "number" ? nowSec - payload.iat : null,
  };
}

export function buildApnsDiagnosticLog(input: {
  keyId: string | undefined;
  teamId: string | undefined;
  privateKeyPem: string | undefined;
  bundleId: string;
  environment: ApnsEnvironment | string;
  apnsHost: string;
  jwt?: {
    alg: string | null;
    kidMatches: boolean | null;
    issMatches: boolean | null;
    ageSeconds: number | null;
  } | null;
}): ApnsDiagnosticLog {
  const key = inspectPrivateKeyPem(input.privateKeyPem);
  return {
    "APNS_KEY_ID vorhanden": Boolean(input.keyId),
    "Länge von APNS_KEY_ID": input.keyId?.length ?? 0,
    "APNS_TEAM_ID vorhanden": Boolean(input.teamId),
    "Länge von APNS_TEAM_ID": input.teamId?.length ?? 0,
    "APNS_PRIVATE_KEY vorhanden": key.present,
    'beginnt mit "-----BEGIN PRIVATE KEY-----"': key.startsWithBegin,
    'endet mit "-----END PRIVATE KEY-----"': key.endsWithEnd,
    "Anzahl Zeichen des Private Keys": key.charCount,
    APNS_BUNDLE_ID: input.bundleId,
    APNS_ENVIRONMENT: input.environment,
    "verwendeter APNs-Host": input.apnsHost,
    "verwendeter JWT-Algorithmus": input.jwt?.alg ?? null,
    "kid im JWT entspricht APNS_KEY_ID": input.jwt?.kidMatches ?? null,
    "iss im JWT entspricht APNS_TEAM_ID": input.jwt?.issMatches ?? null,
    "Alter des JWT in Sekunden": input.jwt?.ageSeconds ?? null,
  };
}

/** Temporary — do not log tokens, key material, Key-ID or Team-ID values. */
export function logApnsDiagnostics(log: ApnsDiagnosticLog): void {
  console.info("[APNs diagnostics]", log);
}
