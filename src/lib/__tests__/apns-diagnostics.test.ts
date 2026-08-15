import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  decodeJwt,
  decodeProtectedHeader,
  exportPKCS8,
  generateKeyPair,
} from "jose";
import {
  APNS_JWT_MAX_AGE_SECONDS,
  APNS_JWT_REUSE_SECONDS,
  PKCS8_BEGIN,
  PKCS8_END,
  apnsHostFor,
  isPkcs8EcPem,
  normalizePrivateKey,
  unwrapEnvQuotes,
} from "@/lib/push/apns-env";
import {
  buildApnsDiagnosticLog,
  inspectPrivateKeyPem,
  inspectSignedProviderJwt,
  logApnsDiagnostics,
} from "@/lib/push/apns-diagnostics";
import { signApnsProviderJwt } from "@/lib/push/apns-jwt";

const KEY_ID = "ABCDEF1234";
const TEAM_ID = "TEAM10CHAR";

async function samplePkcs8Pem(): Promise<string> {
  const { privateKey } = await generateKeyPair("ES256", { extractable: true });
  return exportPKCS8(privateKey);
}

describe("APNs private key normalization", () => {
  it("turns escaped newlines into real line breaks", () => {
    const pem = normalizePrivateKey(
      `${PKCS8_BEGIN}\\nLINE\\n${PKCS8_END}`,
    );
    expect(pem).toBe(`${PKCS8_BEGIN}\nLINE\n${PKCS8_END}`);
    expect(pem.includes("\\n")).toBe(false);
  });

  it("strips wrapping quotes and surrounding spaces", () => {
    const inner = `${PKCS8_BEGIN}\nKEY\n${PKCS8_END}`;
    expect(normalizePrivateKey(`  "${inner}"  `)).toBe(inner);
    expect(normalizePrivateKey(`'${inner}'`)).toBe(inner);
    expect(unwrapEnvQuotes(`  "ABCDE12345"  `)).toBe("ABCDE12345");
  });

  it("does not keep an extra quote as part of the key", () => {
    const pem = normalizePrivateKey(
      `"${PKCS8_BEGIN}\\nBODY\\n${PKCS8_END}"`,
    );
    expect(pem.startsWith('"')).toBe(false);
    expect(pem.endsWith('"')).toBe(false);
    expect(isPkcs8EcPem(pem)).toBe(true);
  });
});

describe("APNs JWT", () => {
  it("signs ES256 PKCS#8 with iss/iat only and current unix iat", async () => {
    const pem = await samplePkcs8Pem();
    expect(pem.startsWith(PKCS8_BEGIN)).toBe(true);
    expect(isPkcs8EcPem(pem)).toBe(true);

    const now = Math.floor(Date.now() / 1000);
    const token = await signApnsProviderJwt(
      {
        keyId: KEY_ID,
        teamId: TEAM_ID,
        privateKeyPem: pem,
        bundleId: "app.10x.out",
        environment: "sandbox",
      },
      now,
    );

    const header = decodeProtectedHeader(token);
    const payload = decodeJwt(token);
    expect(header.alg).toBe("ES256");
    expect(header.kid).toBe(KEY_ID);
    expect(payload.iss).toBe(TEAM_ID);
    expect(payload.iat).toBe(now);
    expect(payload.exp).toBeUndefined();
    expect(Object.keys(payload).sort()).toEqual(["iat", "iss"]);
  });

  it("reuses JWTs for less than 60 minutes", () => {
    expect(APNS_JWT_REUSE_SECONDS).toBeLessThanOrEqual(APNS_JWT_MAX_AGE_SECONDS);
    expect(APNS_JWT_REUSE_SECONDS).toBeLessThanOrEqual(60 * 60);
    expect(APNS_JWT_REUSE_SECONDS).toBeGreaterThanOrEqual(20 * 60);

    const jwtSrc = fs.readFileSync(
      path.resolve(__dirname, "../push/apns-jwt.ts"),
      "utf8",
    );
    expect(jwtSrc).toContain('alg: "ES256"');
    expect(jwtSrc).toContain("importPKCS8");
    expect(jwtSrc).not.toContain("setExpirationTime");
  });
});

describe("APNs diagnostic log", () => {
  it("logs only metadata, never secrets or full identifiers", async () => {
    const pem = await samplePkcs8Pem();
    const now = Math.floor(Date.now() / 1000);
    const jwt = await signApnsProviderJwt(
      {
        keyId: KEY_ID,
        teamId: TEAM_ID,
        privateKeyPem: pem,
        bundleId: "app.10x.out",
        environment: "production",
      },
      now,
    );
    const inspected = inspectSignedProviderJwt(jwt, KEY_ID, TEAM_ID, now);
    const log = buildApnsDiagnosticLog({
      keyId: KEY_ID,
      teamId: TEAM_ID,
      privateKeyPem: pem,
      bundleId: "app.10x.out",
      environment: "production",
      apnsHost: apnsHostFor("production"),
      jwt: {
        alg: inspected.alg,
        kidMatches: inspected.kidMatches,
        issMatches: inspected.issMatches,
        ageSeconds: inspected.ageSeconds,
      },
    });

    expect(log).toEqual({
      "APNS_KEY_ID vorhanden": true,
      "Länge von APNS_KEY_ID": 10,
      "APNS_TEAM_ID vorhanden": true,
      "Länge von APNS_TEAM_ID": 10,
      "APNS_PRIVATE_KEY vorhanden": true,
      'beginnt mit "-----BEGIN PRIVATE KEY-----"': true,
      'endet mit "-----END PRIVATE KEY-----"': true,
      "Anzahl Zeichen des Private Keys": pem.length,
      APNS_BUNDLE_ID: "app.10x.out",
      APNS_ENVIRONMENT: "production",
      "verwendeter APNs-Host": "api.push.apple.com",
      "verwendeter JWT-Algorithmus": "ES256",
      "kid im JWT entspricht APNS_KEY_ID": true,
      "iss im JWT entspricht APNS_TEAM_ID": true,
      "Alter des JWT in Sekunden": 0,
    });

    const serialized = JSON.stringify(log);
    expect(serialized).not.toContain(KEY_ID);
    expect(serialized).not.toContain(TEAM_ID);
    expect(serialized).not.toContain(jwt);
    expect(serialized).not.toContain(pem.split("\n")[1] ?? "NOBODY");
    expect(serialized).not.toMatch(/BEGIN PRIVATE KEY-----\n/);

    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    logApnsDiagnostics(log);
    expect(info).toHaveBeenCalledWith("[APNs diagnostics]", log);
    const logged = JSON.stringify(info.mock.calls[0]);
    expect(logged).not.toContain(KEY_ID);
    expect(logged).not.toContain(TEAM_ID);
    expect(logged).not.toContain(jwt);
    info.mockRestore();
  });

  it("inspects missing keys without emitting values", () => {
    const pem = inspectPrivateKeyPem(undefined);
    expect(pem).toEqual({
      present: false,
      startsWithBegin: false,
      endsWithEnd: false,
      charCount: 0,
    });
    expect(apnsHostFor("sandbox")).toBe("api.sandbox.push.apple.com");
  });
});
