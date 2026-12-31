CREATE TABLE workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  country char(2) NOT NULL,
  default_locale text NOT NULL DEFAULT 'es',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Demonstration identities. A production identity provider replaces this table.
CREATE TABLE members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  reference text NOT NULL,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN
    ('admin', 'product_manager', 'materials_lead', 'reviewer', 'integration_operator', 'consumer')),
  UNIQUE (workspace_id, reference)
);

CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  template_category text NOT NULL
);

CREATE TABLE category_schemas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_category text NOT NULL,
  schema_version text NOT NULL,
  definition jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (template_category, schema_version)
);

-- UNIQUE (id, workspace_id) lets other tables use composite foreign keys, so the database
-- itself refuses a reference that crosses workspaces.
CREATE TABLE suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  name text NOT NULL,
  country char(2) NOT NULL,
  contact_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, workspace_id)
);
CREATE UNIQUE INDEX suppliers_name_key ON suppliers (workspace_id, lower(name));

CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  sku text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category_id uuid NOT NULL REFERENCES categories (id),
  manufacturing_country char(2),
  image_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, sku),
  UNIQUE (id, workspace_id)
);
CREATE INDEX products_updated_idx ON products (workspace_id, updated_at DESC);

CREATE TABLE variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products (id),
  color text NOT NULL,
  size text NOT NULL,
  variant_sku text NOT NULL,
  UNIQUE (product_id, variant_sku),
  UNIQUE (id, product_id)
);

CREATE TABLE batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id uuid NOT NULL REFERENCES variants (id),
  batch_number text NOT NULL,
  UNIQUE (variant_id, batch_number),
  UNIQUE (id, variant_id)
);

CREATE TABLE materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  name text NOT NULL,
  origin_country char(2),
  supplier_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, workspace_id),
  FOREIGN KEY (supplier_id, workspace_id) REFERENCES suppliers (id, workspace_id)
);
CREATE UNIQUE INDEX materials_name_key ON materials (workspace_id, lower(name));

CREATE TABLE product_materials (
  product_id uuid NOT NULL,
  material_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  percentage numeric(6, 3) NOT NULL CHECK (percentage > 0 AND percentage <= 100),
  component text NOT NULL DEFAULT 'Principal',
  PRIMARY KEY (product_id, component, material_id),
  FOREIGN KEY (product_id, workspace_id) REFERENCES products (id, workspace_id),
  FOREIGN KEY (material_id, workspace_id) REFERENCES materials (id, workspace_id)
);

CREATE TABLE activity_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  event text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  version integer,
  actor_reference text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}',
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_events_workspace_idx ON activity_events (workspace_id, id DESC);
CREATE INDEX activity_events_entity_idx ON activity_events (entity_id, id DESC);
