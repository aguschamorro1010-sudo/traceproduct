# TraceProduct

Digital product passports for textile brands. A team gathers the composition, origin and care of
each garment, reviews it, publishes it and prints a QR code. Anyone who scans the code reads the
approved version, on a phone and without an account.

> **Demonstration project.** Every company, person and product is fictional. The example template
> and its rules are product decisions. They do not certify compliance with Regulation (EU)
> 2024/1781 or any other standard.

![Passport editor with the composition of a T-shirt and a live preview of the public page](docs/images/editor.webp)

## What it does

- **Catalogue** with search, filters, table and card views, images, variants and batches.
- **Passport editor** with autosave, a local copy when the connection drops, live preview, and a
  field-by-field comparison when two people edit the same draft.
- **Review and publication.** Published versions never change. A new version is prepared while the
  current one stays online.
- **Public portal** in Spanish, English and Portuguese that shows only the approved public fields.
- **CSV import** that is safe to repeat and explains each rejected row.
- **Simulated ERP** that can be told to fail, to show retries and the circuit breaker.
- **History, analytics, exports, QR batches and demonstration plans.**

## Screens

The interface is in Spanish; the public portal is also available in English and Portuguese.

<table>
  <tr>
    <td width="70%" valign="top">
      <strong>Dashboard.</strong> Catalogue, publication state and portal visits.<br /><br />
      <img src="docs/images/dashboard.webp" alt="Dashboard with totals, a chart of daily visits by QR code and link, and recent passports" />
      <br /><br />
      <strong>Two people, one draft.</strong> Nothing is overwritten: each field is compared.<br /><br />
      <img src="docs/images/conflict.webp" alt="Dialog that compares two versions of a field and asks which one to keep" />
    </td>
    <td width="30%" valign="top">
      <strong>Public portal.</strong> What the QR code opens.<br /><br />
      <img src="docs/images/portal.webp" alt="Public passport on a phone, with 85 percent cotton and 15 percent polyester" />
    </td>
  </tr>
</table>

## Run it

Needs Node.js 24 and `redis-server`. PostgreSQL comes with the development dependencies.

```bash
npm ci
npm run dev
```

Open <http://localhost:3000> and choose a profile; there is no password. The API reference is at
<http://localhost:4000/api/docs>. The first start creates the database and the Luna Textiles demo.
If `redis-server` is not on the `PATH`, set `REDIS_SERVER_PATH`.

With containers instead:

```bash
docker compose up --build
```

### A five-minute tour

1. Enter as **Marco Silva** and open the passport of _Camiseta Luna_. Version 2 is public
   (85 % cotton) while version 3 is a draft (80 %).
2. Edit it, watch it save, and request a review.
3. Enter as **Tomás Reis**, approve it and publish it. Open the public link.
4. Enter as **Nadia Costa**, import the sample CSV with errors, then make the ERP fail and
   synchronise.

## Checks

| Command                    | What it covers                                            |
| -------------------------- | --------------------------------------------------------- |
| `npm run typecheck`        | Every package and application                             |
| `npm run lint`             | Code style and the boundaries between layers              |
| `npm run test:unit`        | Domain rules, draft synchronisation, CSV reading          |
| `npm run test:integration` | API and jobs with real PostgreSQL and Redis               |
| `npm run build`            | Production build, needed before the end-to-end tests      |
| `npm run test:e2e`         | Main journeys, accessibility and phone width in a browser |
| `npm run storybook`        | Component catalogue                                       |

The end-to-end tests start their own copy with throwaway data. Stop `npm run dev` first: both use
ports 3000 and 4000.

## Layout

```
apps/web                Next.js: private application, public portal, Storybook, browser tests
apps/api                NestJS modules: presentation, application, domain, infrastructure
apps/worker             BullMQ: imports, ERP synchronisation, QR batches, exports
packages/domain         Pure rules: states, composition, templates, permissions, circuit breaker
packages/contracts      Zod schemas shared by the web and the API; OpenAPI is derived from them
packages/ui             Design tokens and accessible components
packages/configuration  Validated environment variables
packages/storage        Local disk or S3-compatible files
database                Versioned SQL migrations and demo data
infrastructure          Container images and local services
```

## Documentation

- [Product overview and case study](docs/product-overview.md)
- [Architecture](docs/architecture.md) and [decisions](docs/decisions/)
- [Data model](docs/data-model.md)
- [API contract](docs/api-contract.md) and [OpenAPI file](docs/api/openapi.json)
- [Design system](docs/design-system.md)
- [Deployment](docs/deployment.md) and [operations](docs/operations.md)
- [Test scenarios](docs/test-scenarios.md)

## Known limits

- The demo sign-in proves nothing about who you are. Replace it before using real data.
- Rate limiting and a web application firewall belong at the edge and are not included.
- Plans show usage but do not block anything.
