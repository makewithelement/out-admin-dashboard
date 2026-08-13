import "server-only";

import http2 from "node:http2";
import { SignJWT, importPKCS8 } from "jose";
import type { ApnsConfig, ApnsEnvironment } from "@/lib/push/config";

export type ApnsSendResult =
  | {
      ok: true;
      status: number;
      apnsId: string | null;
    }
  | {
      ok: false;
      status: number | null;
      reason: string;
      unregistered: boolean;
    };

const hostFor = (env: ApnsEnvironment) =>
  env === "production"
    ? "api.push.apple.com"
    : "api.sandbox.push.apple.com";

let cachedJwt: { token: string; expiresAt: number; keyId: string } | null =
  null;

async function getProviderToken(config: ApnsConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (
    cachedJwt &&
    cachedJwt.keyId === config.keyId &&
    cachedJwt.expiresAt - 60 > now
  ) {
    return cachedJwt.token;
  }

  const key = await importPKCS8(config.privateKeyPem, "ES256");
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: config.keyId })
    .setIssuer(config.teamId)
    .setIssuedAt(now)
    .setExpirationTime(now + 50 * 60)
    .sign(key);

  cachedJwt = {
    token,
    expiresAt: now + 50 * 60,
    keyId: config.keyId,
  };
  return token;
}

/**
 * Send one alert notification via APNs HTTP/2.
 * Requires Node.js runtime (not Edge).
 */
export async function sendApnsAlert(input: {
  config: ApnsConfig;
  deviceToken: string;
  payload: Record<string, unknown>;
}): Promise<ApnsSendResult> {
  const { config, deviceToken, payload } = input;
  const token = deviceToken.trim().replace(/\s+/g, "");
  if (!/^[0-9a-fA-F]+$/.test(token) || token.length < 64) {
    return {
      ok: false,
      status: null,
      reason: "BadDeviceToken",
      unregistered: false,
    };
  }

  let providerToken: string;
  try {
    providerToken = await getProviderToken(config);
  } catch {
    return {
      ok: false,
      status: null,
      reason: "InvalidProviderToken",
      unregistered: false,
    };
  }

  const host = hostFor(config.environment);
  const path = `/3/device/${token}`;
  const body = JSON.stringify(payload);

  return await new Promise<ApnsSendResult>((resolve) => {
    const client = http2.connect(`https://${host}`);
    const timeout = setTimeout(() => {
      client.close();
      resolve({
        ok: false,
        status: null,
        reason: "Timeout",
        unregistered: false,
      });
    }, 15_000);

    client.on("error", () => {
      clearTimeout(timeout);
      resolve({
        ok: false,
        status: null,
        reason: "NetworkError",
        unregistered: false,
      });
    });

    const req = client.request({
      ":method": "POST",
      ":path": path,
      authorization: `bearer ${providerToken}`,
      "apns-topic": config.bundleId,
      "apns-push-type": "alert",
      "apns-priority": "10",
      "content-type": "application/json",
    });

    let status: number | null = null;
    let apnsId: string | null = null;
    const chunks: Buffer[] = [];

    req.on("response", (headers) => {
      status = Number(headers[":status"] ?? 0) || null;
      const id = headers["apns-id"];
      apnsId = typeof id === "string" ? id : null;
    });

    req.on("data", (chunk: Buffer) => chunks.push(chunk));

    req.on("end", () => {
      clearTimeout(timeout);
      client.close();
      const text = Buffer.concat(chunks).toString("utf8");
      let reason = "";
      if (text) {
        try {
          const parsed = JSON.parse(text) as { reason?: string };
          reason = parsed.reason ?? text.slice(0, 200);
        } catch {
          reason = text.slice(0, 200);
        }
      }

      if (status === 200) {
        resolve({ ok: true, status: 200, apnsId });
        return;
      }

      const unregistered =
        reason === "Unregistered" || reason === "BadDeviceToken";
      resolve({
        ok: false,
        status,
        reason: reason || `HTTP_${status ?? "unknown"}`,
        unregistered,
      });
    });

    req.on("error", () => {
      clearTimeout(timeout);
      client.close();
      resolve({
        ok: false,
        status: null,
        reason: "NetworkError",
        unregistered: false,
      });
    });

    req.end(body);
  });
}

export function explainApnsReason(reason: string): string {
  switch (reason) {
    case "BadDeviceToken":
      return "Das Gerätetoken ist ungültig oder gehört nicht zu dieser Umgebung.";
    case "DeviceTokenNotForTopic":
      return "Token und Bundle-ID passen nicht zusammen.";
    case "Unregistered":
      return "Das Gerät hat die App deinstalliert oder Push abgemeldet. Token wurde deaktiviert.";
    case "ExpiredProviderToken":
    case "InvalidProviderToken":
      return "APNs-Auth fehlgeschlagen. Key-ID, Team-ID oder .p8-Key prüfen.";
    case "TopicDisallowed":
      return "Diese Bundle-ID ist für den APNs-Key nicht freigeschaltet.";
    case "Timeout":
      return "Zeitüberschreitung bei der Verbindung zu APNs.";
    case "NetworkError":
      return "Netzwerkfehler beim Erreichen von APNs.";
    default:
      return reason || "Unbekannter APNs-Fehler.";
  }
}
