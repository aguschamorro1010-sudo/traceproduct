# Operations

## Is it healthy?

| Look at                   | Tells you                                              |
| ------------------------- | ------------------------------------------------------ |
| `/api/v1/health/live`     | The API process answers                                |
| `/api/v1/health/ready`    | It also reaches PostgreSQL                             |
| Integraciones, in the app | Jobs, average times, circuit state and last error      |
| Logs                      | One JSON object per line, with `event` and `requestId` |

Every API answer that reports an error includes a `requestId`. Search for it in the logs.

## Review an import

1. Open **Importación** and choose the file.
2. Filter by **Rechazadas** to see each row and its reason.
3. Correct those rows and upload a new file. Rows already saved are updated, not duplicated.

If the import stopped, **Reanudar importación** continues from the last saved row.

## Reprocess a job

Temporary failures are retried up to five times, waiting longer each time. After that the job
is marked as failed. Fix the cause, open **Integraciones** and choose **Reintentar**.

| State     | Meaning                                                           |
| --------- | ----------------------------------------------------------------- |
| En cola   | Waiting for a worker. If it does not move, check worker and Redis |
| En curso  | Being processed                                                   |
| En espera | The circuit is open. It continues by itself at the time shown     |
| Fallido   | Needs a person                                                    |

If Redis is lost, restart it empty. The sweeper sends pending jobs again from PostgreSQL.

## Consult a version

Open the passport, **Historial**, **Consultar**. Reading an old version never changes the portal.
To bring back old content, prepare a new version, copy it and publish. Published rows cannot be
edited, not even with SQL.

## Withdraw a passport

**Retirar del portal** archives the published version. The QR code then shows that it is not
published. History is kept and a new version can be prepared.

## Backups

Back up PostgreSQL and the bucket. Redis holds nothing that must be kept.

```bash
pg_dump --format=custom --file=traceproduct.dump "$DATABASE_URL"
pg_restore --clean --if-exists --no-owner --dbname="$RESTORE_URL" traceproduct.dump
```

Enable versioning in the bucket and rehearse the restore in staging: a backup that has never been
restored is not known to work.

## Recover a failed release

1. Return the API, worker and web to the previous images. Migrations are compatible with them.
2. If a migration failed, its transaction was undone. Correct it and run `migrate` again.
3. If data was damaged, stop the API and the worker, restore the backup in a new database and
   point `DATABASE_URL` to it.
4. Check readiness, one public passport and one small import.

Do not use `db:seed -- --reset` to recover: it erases everything.
