# API contract

Base path `/api/v1`. The complete reference, with schemas, is [`api/openapi.json`](api/openapi.json)
or `/api/docs` on a running API. Both are generated from the schemas that validate requests.

## Endpoints of the specification

| Method and path                     | Purpose                                              |
| ----------------------------------- | ---------------------------------------------------- |
| `GET, POST /products`               | List with filters and pages; create                  |
| `GET, PATCH /products/{id}`         | Read; change                                         |
| `GET /products/{id}/materials`      | Current composition                                  |
| `POST /passports`                   | First draft, or next version of a published passport |
| `GET /passports/{id}`               | Passport with its working version                    |
| `PATCH /passports/{id}/draft`       | Save a draft and state the expected revision         |
| `POST /passports/{id}/review`       | Request a review                                     |
| `POST /passports/{id}/publish`      | Publish an approved version                          |
| `GET /passports/{id}/versions`      | History                                              |
| `GET /passports/{id}/qr`            | QR code as SVG or PNG                                |
| `GET /public/passports/{reference}` | Current public version, no session                   |
| `POST /imports`                     | Import a CSV in the background                       |

## Extensions

The specification describes behaviour that needs more endpoints. Their OpenAPI descriptions start
with "Extensión del contrato".

| Area         | Paths                                                                     | Why                                              |
| ------------ | ------------------------------------------------------------------------- | ------------------------------------------------ |
| Session      | `/session`, `/session/demo-accounts`, `POST /workspaces`                  | Demo sign-in and new companies                   |
| Catalogue    | `/categories`, `/products/{id}/variants`, `/products/{id}/image`          | Filters, variants and images                     |
| References   | `/materials`, `/suppliers`, `/documents`, `/documents/{id}/content`       | Editor choices                                   |
| Review       | `/passports/{id}/approve`, `/request-changes`, `/archive`                 | States that the minimum contract could not reach |
| History      | `GET /passports`, `/passports/{id}/versions/{versionNumber}`, `/activity` | List and audit                                   |
| Portal       | `/public/passports/{reference}/image`, `/documents/{id}`, `/views`        | Published files and anonymous counts             |
| Imports      | `GET /imports`, `/imports/{id}`, `/rows`, `/retry`                        | Progress and rejected rows                       |
| Integrations | `/integrations`, `/integrations/demo-erp`, `/demo-erp/syncs`              | ERP simulator                                    |
| Jobs         | `/jobs`, `/jobs/{id}`, `/retry`, `/result`, `/exports`, `/qr-batches`     | Background files                                 |
| Business     | `/analytics/overview`, `/analytics/views`, `/subscription`                | Dashboard and plans                              |
| Operation    | `/operations`, `/health/live`, `/health/ready`                            | Monitoring                                       |

## Status codes

| Code     | Meaning                                                                     |
| -------- | --------------------------------------------------------------------------- |
| 200, 201 | Done, created                                                               |
| 202      | Accepted; the work continues in the background                              |
| 204      | Done, nothing to return                                                     |
| 400      | The request is malformed                                                    |
| 401, 403 | No session; the role does not allow it. Extensions of the specification     |
| 404      | Not found, not published, or it belongs to another company                  |
| 409      | Conflict: duplicate SKU, newer draft, or idempotency key with other content |
| 413      | The file or request is too large. Extension of the specification            |
| 422      | Well formed, but a business rule rejects it                                 |
| 500      | Unexpected error; no internal detail is returned                            |

Errors share one shape: a stable `code` for programs, a `message` for people, optional `details`
and the `requestId` that also appears in the logs.

## Saving a draft

```http
PATCH /api/v1/passports/{id}/draft

{ "expectedRevision": 7, "content": {}, "publicFields": [], "fieldSources": {} }
```

If somebody saved after revision 7 the answer is 409 and `details` carries the current draft, so
that the client can compare without another request. Nothing is overwritten.

A draft may be incomplete. Problems with its content are reported when a review is requested.
Content that cannot be stored safely, such as an unknown field, is rejected with 422 at once.

## Importing

`POST /imports` takes a multipart `file` and an `Idempotency-Key` header.

| Request                       | Answer                          |
| ----------------------------- | ------------------------------- |
| New key                       | 202 and a new job               |
| Same key and same file        | 202 and the job already created |
| Same key and a different file | 409                             |

Columns: `ProductCode` and `Description` are required. `Category`, `Material`,
`CountryOfOrigin` and `BatchNumber` are optional. Composition is written as
`Algodón 80%; Poliéster 20%`.

## Public answers

`GET /public/passports/{reference}` returns only the fields selected and approved for the current
version. It never mentions drafts, internal notes, data sources, supplier contacts or people.
