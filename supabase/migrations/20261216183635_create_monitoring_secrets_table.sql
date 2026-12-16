-- Store external monitoring credentials server-side only.
-- This migration is already applied to production (20261216183635).
-- CREATE TABLE IF NOT EXISTS keeps production replay safe while allowing
-- Supabase preview databases to build the same schema from Git history.

CREATE TABLE IF NOT EXISTS public.monitoring_secrets (
  key text PRIMARY KEY CHECK (
    key IN (
      'vercel_api_token',
      'sentry_auth_token',
      'gsc_service_account_json'
    )
  ),
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.monitoring_secrets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.monitoring_secrets
  FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.monitoring_secrets
  TO service_role;
