CREATE TABLE import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  idempotency_key text NOT NULL,
  payload_hash text NOT NULL,
  file_name text NOT NULL,
  object_key text NOT NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  total_rows integer,
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  UNIQUE (workspace_id, idempotency_key)
);

CREATE TABLE import_rows (
  import_job_id uuid NOT NULL REFERENCES import_jobs (id),
  row_number integer NOT NULL,
  raw jsonb NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('created', 'updated', 'rejected')),
  reason text,
  sku text,
  product_id uuid REFERENCES products (id),
  PRIMARY KEY (import_job_id, row_number)
);

CREATE TABLE integration_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  system text NOT NULL,
  simulation_mode text NOT NULL DEFAULT 'healthy'
    CHECK (simulation_mode IN ('healthy', 'flaky', 'timeout', 'down')),
  circuit_state text NOT NULL DEFAULT 'closed'
    CHECK (circuit_state IN ('closed', 'open', 'half_open')),
  consecutive_failures integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  UNIQUE (workspace_id, system)
);

CREATE TABLE integration_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  type text NOT NULL CHECK (type IN ('erp_sync', 'qr_batch', 'export')),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'waiting', 'completed', 'failed')),
  payload jsonb NOT NULL DEFAULT '{}',
  processed_items integer NOT NULL DEFAULT 0,
  failed_items integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz,
  last_error text,
  result_key text,
  result_name text,
  result_type text,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX integration_jobs_workspace_idx ON integration_jobs (workspace_id, created_at DESC);

CREATE TABLE external_references (
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  system text NOT NULL,
  external_id text NOT NULL,
  product_id uuid NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, system, external_id),
  FOREIGN KEY (product_id, workspace_id) REFERENCES products (id, workspace_id)
);

CREATE TABLE subscriptions (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces (id),
  plan_code text NOT NULL CHECK (plan_code IN ('starter', 'business', 'enterprise')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE usage_records (
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  metric text NOT NULL,
  period date NOT NULL,
  quantity integer NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, metric, period)
);
