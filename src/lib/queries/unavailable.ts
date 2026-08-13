import type { UnavailableMetric } from "@/types/admin";

/**
 * Explicit catalogue of metrics that are intentionally unavailable in Phase 1.
 * No fake values — each entry documents the technical blocker.
 */
export const UNAVAILABLE_METRICS: UnavailableMetric[] = [
  {
    name: "Aktive Premium-Nutzer",
    reason:
      "Kein RevenueCat-Webhook-Mirror / keine servergespeicherte Subscription-Tabelle.",
  },
  {
    name: "Premium Conversion",
    reason:
      "Abhängig von Premium-Status-Spiegel; RevenueCat-Integration serverseitig noch nicht vorhanden.",
  },
  {
    name: "Aktive Walks",
    reason:
      "Keine Live-Walk-Session-Tabelle; walk_activities speichert nur abgeschlossene Historie.",
  },
  {
    name: "Aktuell aktive Nutzer",
    reason: "Keine User-Heartbeat- oder Presence-Telemetrie.",
  },
  {
    name: "Generierte Routen heute",
    reason:
      "route_generation_usage speichert nur einen Lifetime-Zähler je User, keine tagesbasierten Events.",
  },
  {
    name: "App-Versionen",
    reason: "Kein Client-Version-Reporting / keine Versions-Tabelle.",
  },
  {
    name: "Push Tokens",
    reason:
      "Infrastruktur angelegt (device_push_tokens). Tokens erscheinen erst nach Migration + iOS-Sync und Push-Capability.",
  },
  {
    name: "Experimenteller Beauty Score",
    reason:
      "Beauty-Score-Telemetrie wird aktuell nicht produktiv in Supabase persistiert.",
  },
  {
    name: "Gespeicherte Routen (Live)",
    reason:
      "Lokale Migration 20260801210000_saved_routes.sql existiert, public.saved_routes ist in der Live-DB jedoch noch nicht angelegt (PostgREST PGRST205).",
  },
];
