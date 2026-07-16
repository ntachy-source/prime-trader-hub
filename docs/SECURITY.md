# Security model

## Authentication

- Web app: Supabase-managed Auth (email/password + Google), JWT bearer
  attached to every server function via `functionMiddleware`.
- Bridge Service: per-trading-account API key, `pck_` prefix. Only the
  SHA-256 hash is stored server-side; the plaintext is shown to the user
  exactly once at creation.

## Authorization

- Every user-owned table has RLS enabled and gates every row by
  `owns_account()` or `auth.uid()`.
- The `has_role(user_id, role)` helper is `SECURITY DEFINER` and callable
  only by `authenticated` and `service_role` (revoked from `anon`).
- Admins are granted via `public.user_roles` — never via client-side
  storage.

## Bridge endpoints

All bridge traffic goes through `/api/public/bridge/*` and is
authenticated by the `X-Api-Key` header before any DB write. Verified via
`sha256Hex(key)` compared against `api_keys.key_hash`. Revoked keys are
rejected immediately.

## Secret handling

- `SUPABASE_SERVICE_ROLE_KEY` is server-only and imported inside handler
  bodies (`await import('@/integrations/supabase/client.server')`).
- The Bridge stores its API key in `appsettings.json` on the VPS.
  Restrict access to that file to the service account and administrators.
- No secret ever reaches the browser.

## Audit

The `audit_events` table is admin-readable. Extend it with triggers on
sensitive tables (e.g. `api_keys`, `user_roles`) if you need a formal
audit trail.

## Rotation

Rotate a Bridge API key from the **Accounts & API keys** page — issue a
new key, update `appsettings.json` on the VPS, restart the service, then
revoke the old key.
