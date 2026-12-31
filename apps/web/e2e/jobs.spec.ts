import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { signIn } from './support';

const sample = (name: string) =>
  fileURLToPath(new URL(`../public/samples/${name}`, import.meta.url));

// Mandatory scenario 3 (the key conflict is covered in apps/api/test/jobs.test.ts).
test('imports a CSV, explains the rejected rows and does not duplicate', async ({ browser }) => {
  const page = await signIn(browser, 'Nadia Costa');
  await page.goto('/imports');
  const requests: { key: string | undefined; id: string }[] = [];
  page.on('response', async (response) => {
    if (response.request().method() === 'POST' && response.url().endsWith('/imports')) {
      const { jobId } = (await response.json()) as { jobId: string };
      requests.push({ key: response.request().headers()['idempotency-key'], id: jobId });
    }
  });
  await page.getByLabel('Archivo CSV').setInputFiles(sample('import-with-errors.csv'));
  await page.getByRole('button', { name: 'Importar productos' }).click();
  await expect(page.getByText(/8 de 8 filas procesadas.*5 rechazadas/)).toBeVisible();
  await page.getByLabel('Mostrar').selectOption('rejected');
  await expect(page.getByRole('row')).toHaveCount(6);

  expect(requests[0]?.key).toBeTruthy();
  const { readFile } = await import('node:fs/promises');
  const repeated = await page.request.post('/api/v1/imports', {
    headers: { 'Idempotency-Key': requests[0]!.key! },
    multipart: {
      file: {
        name: 'import-with-errors.csv',
        mimeType: 'text/csv',
        buffer: await readFile(sample('import-with-errors.csv')),
      },
    },
  });
  expect(((await repeated.json()) as { jobId: string }).jobId).toBe(requests[0]!.id);
});

// Mandatory scenario 4 (closing the circuit again is covered in apps/api/test/jobs.test.ts).
test('a temporary ERP failure recovers, and a lasting one pauses the calls', async ({
  browser,
}) => {
  const page = await signIn(browser, 'Nadia Costa');
  await page.goto('/integrations');
  const mode = page.getByLabel('Comportamiento simulado');
  const sync = page.getByRole('button', { name: 'Sincronizar productos' });
  const job = page.getByRole('row', { name: /Sincronización con el ERP/ }).first();

  await mode.selectOption('flaky');
  await sync.click();
  await expect(job.getByText('Completado')).toBeVisible({ timeout: 20_000 });
  await expect(job.getByRole('cell').nth(3)).toHaveText('3');
  await expect(page.getByText('Circuito cerrado')).toBeVisible();

  await mode.selectOption('down');
  await expect(mode).toHaveValue('down');
  await sync.click();
  await expect(page.getByText('Circuito abierto')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Próximo intento a las/).first()).toBeVisible();
  await expect(job.getByText('En espera')).toBeVisible();
});
