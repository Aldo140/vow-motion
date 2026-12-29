-- Planner connections: one outbound webhook per wedding, so every RSVP can
-- land in a Google Sheet, Slack, or a CRM through Zapier / Make / n8n.
-- The signing secret is needed in full to compute each HMAC, so it is stored
-- like the TOTP secrets are, and it is only ever returned once (on create or
-- rotate). Delivery rows keep the outcome of each send, never the payload,
-- so the log itself holds no guest details.
CREATE TABLE IF NOT EXISTS webhooks (
  id text PRIMARY KEY,
  wedding_id text NOT NULL UNIQUE REFERENCES weddings(id) ON DELETE CASCADE,
  url text NOT NULL,
  secret text NOT NULL,
  events jsonb NOT NULL DEFAULT '[]',
  include_contact boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT true,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  secret_rotated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id text PRIMARY KEY,
  webhook_id text NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  wedding_id text NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
  event text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','delivered','failed','simulated','skipped')),
  test boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 0,
  response_status integer,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS webhook_deliveries_recent
  ON webhook_deliveries(webhook_id, created_at DESC);
