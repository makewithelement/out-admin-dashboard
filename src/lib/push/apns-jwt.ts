import { SignJWT, importPKCS8 } from "jose";
import type { ApnsConfig } from "@/lib/push/apns-env";

/**
 * Mint an APNs provider JWT.
 *
 * Apple accepts only:
 *   header { alg: "ES256", kid }
 *   payload { iss, iat }
 * An `exp` claim (or other extras) is a common cause of InvalidProviderToken.
 */
export async function signApnsProviderJwt(
  config: ApnsConfig,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<string> {
  const key = await importPKCS8(config.privateKeyPem, "ES256");
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: config.keyId })
    .setIssuer(config.teamId)
    .setIssuedAt(nowSec)
    .sign(key);
}
