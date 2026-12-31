# Data model

```mermaid
erDiagram
  workspaces ||--o{ members : has
  workspaces ||--o{ products : owns
  workspaces ||--o{ materials : owns
  workspaces ||--o{ suppliers : owns
  workspaces ||--o{ documents : owns
  categories ||--o{ products : classifies
  categories ||--o{ category_schemas : "has versions of"
  suppliers |o--o{ materials : provides
  products ||--o{ variants : has
  variants ||--o{ batches : has
  products ||--o{ product_materials : contains
  materials ||--o{ product_materials : "is part of"
  products ||--o{ passports : has
  passports ||--|{ passport_versions : has
  category_schemas ||--o{ passport_versions : structures
  passport_versions ||--o{ document_links : cites
  documents ||--o{ document_links : "is cited by"
  passport_versions ||--o{ publication_events : records
  passports ||--o{ passport_view_stats : counts
  integration_jobs ||--o| import_jobs : details
  import_jobs ||--o{ import_rows : reports
  products ||--o{ external_references : "is known as"
  workspaces ||--o{ integration_connections : has
  workspaces ||--|| subscriptions : has
```

`activity_events` holds the audit history and `usage_records` the monthly consumption.

## Guarantees kept by the database

| Rule                                         | Mechanism                                          |
| -------------------------------------------- | -------------------------------------------------- |
| SKU unique in a company, whatever its case   | Unique constraint with `workspace_id`              |
| No reference crosses companies               | Composite foreign keys that include `workspace_id` |
| One open version for each passport           | Partial unique index                               |
| One published version for each passport      | Partial unique index                               |
| Published and archived content never changes | Trigger on update and delete                       |
| One import for each idempotency key          | Unique constraint with `workspace_id`              |

## Choices worth knowing

- **Percentages** are exact decimals, never floating point. 33.333 + 33.333 + 33.334 is 100.
- **`content`** is JSONB whose structure is given by a versioned template in `category_schemas`.
  A version keeps the template version it was written with.
- **`public_content`** is the frozen copy that the portal reads. Drafts have none.
- **`revision`** increases with every save and drives conflict detection.
- **View statistics** are daily totals by passport, language and origin. No address, device or
  identifier of the visitor is stored.

## Migrations

Files in `database/migrations` run in order, each in a transaction. The runner records a checksum
and refuses to continue if an applied file has changed. Add a new file; never edit an old one.
