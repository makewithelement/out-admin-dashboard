import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { getApnsPublicStatus } from "@/lib/push/config";
import { isMissingRelationError, logAdminQueryError } from "@/lib/queries/errors";
import { maskPushToken, shortenId } from "@/lib/push/mask";

export type PushDeviceRow = {
  id: string;
  userIdShort: string;
  tokenMasked: string;
  environment: string;
  appVersion: string | null;
  deviceName: string | null;
  lastSeenAt: string;
  isActive: boolean;
};

export type PushDeliveryRow = {
  id: string;
  title: string;
  body: string;
  status: string;
  apnsStatus: number | null;
  apnsReason: string | null;
  sentAt: string;
};

export type PushPageData = {
  tablesAvailable: boolean;
  tablesUnavailableReason: string | null;
  apns: ReturnType<typeof getApnsPublicStatus>;
  devices: PushDeviceRow[];
  activeDeviceCount: number;
  lastRegisteredAt: string | null;
  lastDelivery: PushDeliveryRow | null;
};

export async function fetchPushPageData(): Promise<PushPageData> {
  const apns = getApnsPublicStatus();
  const empty: PushPageData = {
    tablesAvailable: false,
    tablesUnavailableReason: null,
    apns,
    devices: [],
    activeDeviceCount: 0,
    lastRegisteredAt: null,
    lastDelivery: null,
  };

  try {
    const admin = createAdminClient();

    const devicesRes = await admin
      .from("device_push_tokens")
      .select(
        "id, user_id, token, environment, app_version, device_name, last_seen_at, is_active",
      )
      .order("last_seen_at", { ascending: false })
      .limit(100);

    if (devicesRes.error) {
      logAdminQueryError("push.devices", devicesRes.error);
      if (isMissingRelationError(devicesRes.error)) {
        return {
          ...empty,
          tablesUnavailableReason:
            "Tabelle device_push_tokens fehlt live. Migration 20260804120000_device_push_tokens.sql anwenden.",
        };
      }
      return {
        ...empty,
        tablesUnavailableReason:
          "Gerätetokens konnten nicht geladen werden.",
      };
    }

    const rows = devicesRes.data ?? [];
    const devices: PushDeviceRow[] = rows.map((r) => ({
      id: r.id as string,
      userIdShort: shortenId(r.user_id as string),
      tokenMasked: maskPushToken(r.token as string),
      environment: r.environment as string,
      appVersion: (r.app_version as string | null) ?? null,
      deviceName: (r.device_name as string | null) ?? null,
      lastSeenAt: r.last_seen_at as string,
      isActive: Boolean(r.is_active),
    }));

    const active = devices.filter((d) => d.isActive);
    const lastRegisteredAt = devices[0]?.lastSeenAt ?? null;

    let lastDelivery: PushDeliveryRow | null = null;
    const logsRes = await admin
      .from("push_delivery_logs")
      .select("id, title, body, status, apns_status, apns_reason, sent_at")
      .order("sent_at", { ascending: false })
      .limit(1);

    if (logsRes.error) {
      logAdminQueryError("push.logs", logsRes.error);
      // Table may be missing together with tokens; already handled above for tokens.
    } else if (logsRes.data?.[0]) {
      const log = logsRes.data[0];
      lastDelivery = {
        id: log.id as string,
        title: log.title as string,
        body: log.body as string,
        status: log.status as string,
        apnsStatus: (log.apns_status as number | null) ?? null,
        apnsReason: (log.apns_reason as string | null) ?? null,
        sentAt: log.sent_at as string,
      };
    }

    return {
      tablesAvailable: true,
      tablesUnavailableReason: null,
      apns,
      devices,
      activeDeviceCount: active.length,
      lastRegisteredAt,
      lastDelivery,
    };
  } catch (error) {
    logAdminQueryError("push.page", error);
    return {
      ...empty,
      tablesUnavailableReason: "Unerwarteter Fehler beim Laden der Push-Daten.",
    };
  }
}

/** Fetch full token server-side only for sending — never return to client. */
export async function fetchActiveDeviceTokenById(id: string): Promise<{
  id: string;
  token: string;
  environment: string;
  isActive: boolean;
} | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("device_push_tokens")
    .select("id, token, environment, is_active")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    if (error) logAdminQueryError("push.deviceById", error);
    return null;
  }

  return {
    id: data.id as string,
    token: data.token as string,
    environment: data.environment as string,
    isActive: Boolean(data.is_active),
  };
}

export async function deactivateDeviceToken(
  id: string,
  reason: string,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("device_push_tokens")
    .update({
      is_active: false,
      deactivated_at: new Date().toISOString(),
      deactivation_reason: reason,
    })
    .eq("id", id);

  if (error) logAdminQueryError("push.deactivate", error);
}

export async function insertDeliveryLog(input: {
  devicePushTokenId: string | null;
  adminUserId: string;
  title: string;
  body: string;
  deepLink?: string | null;
  status: "sent" | "failed" | "rejected" | "dry_run";
  apnsStatus?: number | null;
  apnsReason?: string | null;
  environment?: string | null;
}): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from("push_delivery_logs").insert({
    device_push_token_id: input.devicePushTokenId,
    admin_user_id: input.adminUserId,
    title: input.title,
    body: input.body,
    deep_link: input.deepLink ?? null,
    status: input.status,
    apns_status: input.apnsStatus ?? null,
    apns_reason: input.apnsReason ?? null,
    environment: input.environment ?? null,
  });
  if (error) logAdminQueryError("push.insertLog", error);
}
