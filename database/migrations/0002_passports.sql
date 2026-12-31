CREATE TABLE documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces (id),
  title text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('certificate', 'test_report', 'care_guide', 'other')),
  file_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes integer NOT NULL,
  object_key text NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, workspace_id)
);

CREATE SEQUENCE passport_reference_seq START 1000;

CREATE TABLE passports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  product_id uuid NOT NULL,
  variant_id uuid,
  batch_id uuid,
  public_reference text NOT NULL UNIQUE
    DEFAULT 'TP-' || to_char(nextval('passport_reference_seq'), 'FM999999999000000'),
  current_version_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, workspace_id),
  UNIQUE NULLS NOT DISTINCT (product_id, variant_id, batch_id),
  CHECK (batch_id IS NULL OR variant_id IS NOT NULL),
  FOREIGN KEY (product_id, workspace_id) REFERENCES products (id, workspace_id),
  FOREIGN KEY (variant_id, product_id) REFERENCES variants (id, product_id),
  FOREIGN KEY (batch_id, variant_id) REFERENCES batches (id, variant_id)
);
CREATE INDEX passports_workspace_idx ON passports (workspace_id);

CREATE TABLE passport_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  passport_id uuid NOT NULL REFERENCES passports (id),
  version_number integer NOT NULL,
  template_category text NOT NULL,
  schema_version text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}',
  field_sources jsonb NOT NULL DEFAULT '{}',
  public_fields text[] NOT NULL DEFAULT '{}',
  public_content jsonb,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  -- Optimistic concurrency: grows with every saved change to the version.
  revision integer NOT NULL DEFAULT 1,
  review_note text,
  reviewed_by text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL,
  UNIQUE (passport_id, version_number),
  UNIQUE (id, passport_id),
  FOREIGN KEY (template_category, schema_version)
    REFERENCES category_schemas (template_category, schema_version),
  CHECK (status NOT IN ('published', 'archived')
    OR (published_at IS NOT NULL AND public_content IS NOT NULL))
);
CREATE UNIQUE INDEX passport_versions_one_open ON passport_versions (passport_id)
  WHERE status IN ('draft', 'in_review', 'approved');
CREATE UNIQUE INDEX passport_versions_one_published ON passport_versions (passport_id)
  WHERE status = 'published';

ALTER TABLE passports ADD CONSTRAINT passports_current_version_fk
  FOREIGN KEY (current_version_id, id) REFERENCES passport_versions (id, passport_id);

CREATE FUNCTION protect_published_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('published', 'archived') THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'published passport versions cannot be deleted';
    END IF;
    -- The only change allowed is published -> archived.
    IF NEW.status NOT IN (OLD.status, 'archived')
      OR (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status') THEN
      RAISE EXCEPTION 'published passport versions are immutable';
    END IF;
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER passport_versions_immutable BEFORE UPDATE OR DELETE ON passport_versions
  FOR EACH ROW EXECUTE FUNCTION protect_published_version();

CREATE TABLE document_links (
  passport_version_id uuid NOT NULL REFERENCES passport_versions (id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES documents (id),
  PRIMARY KEY (passport_version_id, document_id)
);

CREATE TABLE publication_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event text NOT NULL CHECK (event IN ('passport.published', 'passport.archived')),
  passport_id uuid NOT NULL REFERENCES passports (id),
  version integer NOT NULL,
  actor_reference text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

-- Daily totals. No address, device or visitor identifier is stored.
CREATE TABLE passport_view_stats (
  passport_id uuid NOT NULL REFERENCES passports (id),
  version integer NOT NULL,
  day date NOT NULL,
  source text NOT NULL CHECK (source IN ('qr', 'link')),
  locale text NOT NULL,
  views integer NOT NULL DEFAULT 0,
  PRIMARY KEY (passport_id, day, version, source, locale)
);
