# Deployment

## Environments

| Environment | Data                          | Purpose                                 |
| ----------- | ----------------------------- | --------------------------------------- |
| Development | Local demo                    | Daily work, `npm run dev`               |
| Preview     | Demo, one database per change | Review a change before merging it       |
| Staging     | Demo, permanent               | Rehearse the release and its migrations |
| Production  | Its own database and bucket   | Public address printed in the QR codes  |

Environments never share a database, Redis, bucket or `SESSION_SECRET`.

## Pipeline

`.github/workflows/ci.yml` runs on every pull request:

1. Install exactly what `package-lock.json` says.
2. Format, types, lint, unit tests, OpenAPI comparison and dependency audit.
3. Integration tests with PostgreSQL and Redis.
4. Production build, browser tests and Storybook.
5. Container images, start of the whole stack and a smoke test.

Publishing images to a registry and deploying them to staging and production are not automated:
they depend on the hosting provider, which has not been chosen.

## Images

`infrastructure/docker/Dockerfile` has four targets: `api`, `worker`, `web` and `migrate`. They run
as an unprivileged user. `docker-compose.yml` shows a complete installation.

The web image fixes the internal address of the API when it is built (`API_URL`). Use the same
internal name in every environment to promote one image, or route `/api` at the load balancer.

## Release

1. Take a backup.
2. Run the `migrate` image once and wait for it to finish.
3. Replace the API, then the worker, then the web. Each waits for its running work to end.
4. Check `/api/v1/health/ready`, one public passport and the operations panel.

Migrations must work with the previous version of the code: add first, remove in a later release.

## Configuration

[`.env.example`](../.env.example) lists every variable. Before production:

- `SESSION_SECRET`: at least 32 random characters. The API refuses the development value.
- `PUBLIC_WEB_URL`: permanent address. It is printed on garments.
- `DEMO_AUTH_ENABLED`: leave it unset. The demo sign-in stays off and a real identity provider
  has to be connected.
- `STORAGE_DRIVER=s3` with a private bucket.
- At the edge: HTTPS, rate limits for `/api/v1/session` and `/api/v1/public`, and a firewall.
- Redis with `maxmemory-policy noeviction`, as BullMQ requires.
