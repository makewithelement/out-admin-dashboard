-- OUT. device push tokens + delivery logs (Phase 1 admin test push).
-- Additive only. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.device_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  token text NOT NULL,
  platform text NOT NULL DEFAULT 'ios'
    CHECK (platform IN ('ios')),
  environment text NOT NULL
    CHECK (environment IN ('sandbox', 'production')),
  app_bundle_id text NOT NULL,
  device_name text,
  app_version text,
  is_active boolean NOT NULL DEFAULT true,
  last_seen_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  deactivated_at timestamptz,
  deactivation_reason text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (token, environment, app_bundle_id)
);

CREATE INDEX IF NOT EXISTS device_push_tokens_user_active_idx
  ON public.device_push_tokens (user_id, is_active, last_seen_at DESC);

CREATE INDEX IF NOT EXISTS device_push_tokens_active_seen_idx
  ON public.device_push_tokens (is_active, last_seen_at DESC)
  WHERE is_active = true;

DROP TRIGGER IF EXISTS device_push_tokens_set_updated_at ON public.device_push_tokens;
CREATE TRIGGER device_push_tokens_set_updated_at
  BEFORE UPDATE ON public.device_push_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.device_push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS device_push_tokens_select_own ON public.device_push_tokens;
CREATE POLICY device_push_tokens_select_own ON public.device_push_tokens
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS device_push_tokens_insert_own ON public.device_push_tokens;
CREATE POLICY device_push_tokens_insert_own ON public.device_push_tokens
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS device_push_tokens_update_own ON public.device_push_tokens;
CREATE POLICY device_push_tokens_update_own ON public.device_push_tokens
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- No DELETE for clients — soft-deactivate via is_active instead.

COMMENT ON TABLE public.device_push_tokens IS
  'APNs device tokens per auth user. Owner-only RLS. Admin reads via service role only.';

CREATE TABLE IF NOT EXISTS public.push_delivery_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_push_token_id uuid REFERENCES public.device_push_tokens (id) ON DELETE SET NULL,
  admin_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  title text NOT NULL,
  body text NOT NULL,
  deep_link text,
  status text NOT NULL
    CHECK (status IN ('sent', 'failed', 'rejected', 'dry_run')),
  apns_status integer,
  apns_reason text,
  environment text,
  sent_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS push_delivery_logs_sent_at_idx
  ON public.push_delivery_logs (sent_at DESC);

ALTER TABLE public.push_delivery_logs ENABLE ROW LEVEL SECURITY;

-- No client policies: only service role / backend writes & reads delivery logs.

COMMENT ON TABLE public.push_delivery_logs IS
  'Admin test-push delivery attempts. Never stores full device tokens. Service-role only.';

NOTIFY pgrst, 'reload schema';
