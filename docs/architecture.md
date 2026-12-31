# Architecture

```mermaid
flowchart TB
  visitor([Visitor on a phone]) --> web
  team([Company team]) --> web
  web["apps/web<br/>Next.js"] -->|"/api/v1"| api["apps/api<br/>NestJS"]
  api --> pg[(PostgreSQL)]
  api --> files[(Files: disk or S3)]
  api -->|job id| redis[(Redis)]
  redis --> worker["apps/worker<br/>BullMQ"]
  worker --> pg
  worker --> files
  worker --> erp[Simulated ERP]
```

The browser talks only to the web origin, which forwards `/api/*` to the API. The session cookie
is therefore first-party and the API needs no cross-origin rules.

## Layers of an API module

| Layer            | Contains                                      | May import                      |
| ---------------- | --------------------------------------------- | ------------------------------- |
| `presentation`   | Controllers, status codes, access declaration | application, contracts          |
| `application`    | Use cases and transactions                    | domain and its interfaces       |
| `domain`         | Rules and repository interfaces               | `packages/domain` only          |
| `infrastructure` | SQL, queue, files and external adapters       | domain, to implement interfaces |

ESLint enforces the boundaries of the domain and application layers. Modules: `session`,
`products`, `materials`, `documents`, `passports`, `public-portal`, `imports`, `integrations`,
`analytics`, `activity`, `billing` and `operations`.

## Publishing

```mermaid
sequenceDiagram
  actor R as Reviewer
  participant A as API
  participant D as PostgreSQL
  R->>A: POST /passports/{id}/publish
  A->>D: BEGIN, lock the passport
  A->>A: Validate content again
  A->>D: Freeze the public snapshot
  A->>D: Archive the previous version, publish this one
  A->>D: Record who, when and which version
  A->>D: COMMIT
  A-->>R: Public link and QR
```

The change is atomic: the portal shows the old version or the new one, never a mixture.

## Background jobs

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> processing
  processing --> completed
  processing --> queued: temporary error, retry with exponential backoff
  processing --> waiting: circuit open
  waiting --> processing: pause is over
  processing --> failed: permanent error or 5 attempts
  failed --> queued: a person retries
```

- A job row is written before its id is sent to Redis. Every 30 seconds a sweeper sends again the
  jobs whose message was lost.
- Imports save each row's result, so a retry continues instead of starting again.
- Three consecutive ERP failures open the circuit for 30 seconds. One probe then decides whether
  it closes. The state is stored in PostgreSQL and shared by all workers.

## New data sources

Implement `ProductSource` (one method that returns a page of raw products and the next cursor) and
throw `TransientError` for failures worth retrying. `CsvProductSource` and `DemoErpProductSource`
are the two examples. Validation, retries, results and the operations panel are shared.

## Sessions and isolation

`SessionService` hides how a person signs in. The demo adapter signs a cookie with HMAC; a real
identity provider would replace that class only. Every private endpoint declares the permission it
needs, and an endpoint that declares nothing is refused. Repositories take the workspace of the
session, never one sent by the client. See [ADR 0002](decisions/0002-session-and-tenancy.md).
