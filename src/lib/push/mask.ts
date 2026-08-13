/**
 * Pure helpers for push token display — safe to unit-test.
 */

export function maskPushToken(token: string): string {
  const t = token.trim();
  if (t.length <= 8) return "••••";
  return `${t.slice(0, 4)}…${t.slice(-4)}`;
}

export function shortenId(id: string, visible = 8): string {
  if (id.length <= visible) return id;
  return `${id.slice(0, visible)}…`;
}

export const PUSH_TITLE_MAX = 80;
export const PUSH_BODY_MAX = 300;
export const PUSH_DEEPLINK_MAX = 200;

export function validatePushForm(input: {
  title: string;
  body: string;
  deepLink?: string | null;
}): { ok: true } | { ok: false; message: string } {
  const title = input.title.trim();
  const body = input.body.trim();
  const deepLink = input.deepLink?.trim() ?? "";

  if (!title) return { ok: false, message: "Titel darf nicht leer sein." };
  if (!body) return { ok: false, message: "Nachricht darf nicht leer sein." };
  if (title.length > PUSH_TITLE_MAX) {
    return {
      ok: false,
      message: `Titel darf höchstens ${PUSH_TITLE_MAX} Zeichen haben.`,
    };
  }
  if (body.length > PUSH_BODY_MAX) {
    return {
      ok: false,
      message: `Nachricht darf höchstens ${PUSH_BODY_MAX} Zeichen haben.`,
    };
  }
  if (deepLink.length > PUSH_DEEPLINK_MAX) {
    return {
      ok: false,
      message: `Deep Link darf höchstens ${PUSH_DEEPLINK_MAX} Zeichen haben.`,
    };
  }
  if (deepLink && !/^out:\/\//i.test(deepLink) && !/^https?:\/\//i.test(deepLink)) {
    return {
      ok: false,
      message: "Deep Link muss mit out:// oder https:// beginnen.",
    };
  }
  return { ok: true };
}

export function buildApnsPayload(input: {
  title: string;
  body: string;
  deepLink?: string | null;
}): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    aps: {
      alert: {
        title: input.title.trim(),
        body: input.body.trim(),
      },
      sound: "default",
    },
  };
  const deepLink = input.deepLink?.trim();
  if (deepLink) payload.deepLink = deepLink;
  return payload;
}
