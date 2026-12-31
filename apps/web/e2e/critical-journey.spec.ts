import { expect, test } from '@playwright/test';
import { section, signIn } from './support';

// Mandatory scenarios 1 and 2: incomplete composition, then publication and exact version.
test('creates, reviews and publishes a passport, and the portal shows it', async ({ browser }) => {
  const marco = await signIn(browser, 'Marco Silva');
  await marco.goto('/products');
  await marco.getByRole('button', { name: 'Crear producto' }).click();
  const dialog = marco.getByRole('dialog');
  await dialog.getByLabel('Nombre').fill('Camiseta Recorrido');
  await dialog.getByLabel('SKU').fill('E2E-TS-001');
  await dialog.getByLabel('Categoría').selectOption({ label: 'Camisetas' });
  await dialog.getByRole('button', { name: 'Crear producto' }).click();
  await marco.getByRole('button', { name: 'Crear pasaporte' }).click();
  await expect(marco.getByRole('heading', { name: 'Camiseta Recorrido' }).first()).toBeVisible();

  await marco.getByRole('textbox', { name: 'Descripción comercial' }).fill('Camiseta de prueba.');
  await section(marco, 'Materiales');
  await marco.getByRole('button', { name: 'Agregar material' }).click();
  await marco.getByRole('button', { name: 'Agregar material' }).click();
  const first = marco.getByRole('group', { name: 'Material 1' });
  const second = marco.getByRole('group', { name: 'Material 2' });
  await first.getByRole('combobox', { name: 'Material' }).selectOption({ label: 'Algodón' });
  await first.getByLabel('Porcentaje').fill('80');
  await second.getByRole('combobox', { name: 'Material' }).selectOption({ label: 'Poliéster' });
  await second.getByLabel('Porcentaje').fill('15');
  await expect(
    marco.getByRole('listitem').filter({ hasText: 'Total Principal: 95 %' }),
  ).toBeVisible();

  await marco.getByRole('button', { name: 'Solicitar revisión' }).click();
  await expect(marco.getByText('Completa los campos señalados')).toBeVisible();
  await second.getByLabel('Porcentaje').fill('20');
  await expect(
    marco.getByRole('listitem').filter({ hasText: 'Total Principal: 100 %' }),
  ).toBeVisible();

  await section(marco, 'Fabricación');
  await marco.getByLabel('País de fabricación').selectOption({ label: 'Portugal' });
  await expect(marco.getByText(/Guardado a las/)).toBeVisible();
  await marco.getByRole('button', { name: 'Solicitar revisión' }).click();
  await expect(marco.getByText('Revisión solicitada.')).toBeVisible();
  await expect(marco.getByRole('button', { name: 'Aprobar versión' })).toHaveCount(0);

  const tomas = await signIn(browser, 'Tomás Reis');
  await tomas.goto(marco.url());
  await tomas.getByRole('button', { name: 'Aprobar versión' }).click();
  await tomas.getByRole('button', { name: 'Publicar versión 1' }).click();
  await expect(tomas.getByText('El portal muestra la versión 1')).toBeVisible();

  const download = tomas.waitForEvent('download');
  await tomas.getByRole('link', { name: 'Descargar PNG' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);

  // The visitor has no session and uses a phone.
  const address = await tomas.getByRole('link', { name: /\/p\/TP-/ }).getAttribute('href');
  const visitor = await (
    await browser.newContext({ viewport: { width: 390, height: 844 } })
  ).newPage();
  await visitor.goto(address!);
  await expect(visitor.getByRole('heading', { name: 'Camiseta Recorrido' })).toBeVisible();
  await expect(visitor.getByText('80 %')).toBeVisible();
  await expect(visitor.getByText(/Versión 1/)).toBeVisible();
  await expect(visitor.getByText(/No constituye una certificación/)).toBeVisible();
  await visitor.getByRole('link', { name: 'English' }).click();
  await expect(visitor.getByText('Cotton')).toBeVisible();
});
