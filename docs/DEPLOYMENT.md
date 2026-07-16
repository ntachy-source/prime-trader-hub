# Deployment guide

## Web app

1. Publish from Lovable. Your app is served at
   `https://project--<project-id>.lovable.app` (stable) and any custom
   domain you attach.
2. The backend (Lovable Cloud) is provisioned automatically. No manual
   setup is needed.

## First-time setup

1. Open the published URL and **Sign up**. Verify your email.
2. Sign in → **Accounts & API keys** → **Add a trading account**
   (label, broker, MT server, account number, MT4/MT5, demo/live, currency).
3. Under **Bridge API keys**, click **Issue new key**. Copy the key
   immediately — it is only displayed once.
4. Install and configure the Bridge Service on the VPS
   ([`BRIDGE_SETUP.md`](BRIDGE_SETUP.md)).

## Making yourself an admin

The very first user gets the `user` role by default. To grant admin, an
existing admin can run this from the Cloud SQL editor (or the first user
can run it once against their own row):

```sql
INSERT INTO public.user_roles (user_id, role)
VALUES ('<your auth user id>', 'admin')
ON CONFLICT DO NOTHING;
```

## Environment

The web app requires no configuration in Lovable — Lovable Cloud provisions
all keys automatically. The Bridge Service only needs the published web-app
URL and its API key.
