"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { explainApnsReason, sendApnsAlert } from "@/lib/push/apns";
import { getApnsConfig } from "@/lib/push/config";
import {
  buildApnsPayload,
  validatePushForm,
} from "@/lib/push/mask";
import {
  deactivateDeviceToken,
  fetchActiveDeviceTokenById,
  insertDeliveryLog,
} from "@/lib/push/queries";
import { checkPushRateLimit } from "@/lib/push/rate-limit";

export type SendPushResult =
  | {
      ok: true;
      mode: "sent" | "dry_run";
      message: string;
      apnsStatus: number | null;
      apnsReason: string | null;
      payload?: Record<string, unknown>;
      sentAt: string;
    }
  | {
      ok: false;
      message: string;
      apnsStatus?: number | null;
      apnsReason?: string | null;
    };

export async function sendTestPushAction(input: {
  deviceId: string;
  title: string;
  body: string;
  deepLink?: string;
  dryRun?: boolean;
}): Promise<SendPushResult> {
  const admin = await requireAdmin();
  const sentAt = new Date().toISOString();

  const validation = validatePushForm(input);
  if (!validation.ok) {
    return { ok: false, message: validation.message };
  }

  const rate = checkPushRateLimit(admin.userId);
  if (!rate.allowed) {
    return {
      ok: false,
      message: `Zu viele Versandversuche. Bitte in ${rate.retryAfterSec}s erneut versuchen.`,
    };
  }

  const title = input.title.trim();
  const body = input.body.trim();
  const deepLink = input.deepLink?.trim() || null;
  const payload = buildApnsPayload({ title, body, deepLink });
  const dryRun = Boolean(input.dryRun);

  const device = await fetchActiveDeviceTokenById(input.deviceId);
  if (!device || !device.isActive) {
    return {
      ok: false,
      message: "Gerät nicht gefunden oder nicht aktiv.",
    };
  }

  if (dryRun) {
    await insertDeliveryLog({
      devicePushTokenId: device.id,
      adminUserId: admin.userId,
      title,
      body,
      deepLink,
      status: "dry_run",
      environment: device.environment,
    });
    return {
      ok: true,
      mode: "dry_run",
      message: "Testlauf – nicht gesendet. Payload wurde validiert.",
      apnsStatus: null,
      apnsReason: null,
      payload,
      sentAt,
    };
  }

  const config = getApnsConfig();
  if (!config) {
    return {
      ok: false,
      message:
        "APNs ist nicht konfiguriert. Bitte APNS_KEY_ID, APNS_TEAM_ID und APNS_PRIVATE_KEY setzen oder einen Testlauf verwenden.",
    };
  }

  if (config.environment !== device.environment) {
    return {
      ok: false,
      message: `Umgebungs-Mismatch: Server=${config.environment}, Gerät=${device.environment}.`,
    };
  }

  const result = await sendApnsAlert({
    config,
    deviceToken: device.token,
    payload,
  });

  if (result.ok) {
    await insertDeliveryLog({
      devicePushTokenId: device.id,
      adminUserId: admin.userId,
      title,
      body,
      deepLink,
      status: "sent",
      apnsStatus: result.status,
      environment: device.environment,
    });
    return {
      ok: true,
      mode: "sent",
      message: "Push wurde von APNs akzeptiert.",
      apnsStatus: result.status,
      apnsReason: null,
      sentAt,
    };
  }

  if (result.unregistered) {
    await deactivateDeviceToken(device.id, result.reason);
  }

  await insertDeliveryLog({
    devicePushTokenId: device.id,
    adminUserId: admin.userId,
    title,
    body,
    deepLink,
    status: result.unregistered ? "rejected" : "failed",
    apnsStatus: result.status,
    apnsReason: result.reason,
    environment: device.environment,
  });

  return {
    ok: false,
    message: explainApnsReason(result.reason),
    apnsStatus: result.status,
    apnsReason: result.reason,
  };
}
