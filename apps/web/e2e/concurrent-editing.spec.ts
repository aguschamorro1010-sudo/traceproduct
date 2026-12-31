import { expect, test } from '@playwright/test';
import { openPassport, section, signIn } from './support';

// Mandatory scenario 5.
test('two people edit the same draft and both changes survive', async ({ browser }) => {
  const [marco, ines] = await Promise.all([
    signIn(browser, 'Marco Silva'),
    signIn(browser, 'Inés Duarte'),
  ]);
  await openPassport(marco, 'LUN-PU-004');
  await openPassport(ines, 'LUN-PU-004');
  const description = { name: 'Descripción comercial' };
  await expect(ines.getByRole('textbox', description)).toBeVisible();

  await marco.getByRole('textbox', description).fill('Texto de Marco');
  await expect(marco.getByText(/Guardado a las/)).toBeVisible();

  await section(ines, 'Reparación');
  await ines.getByRole('textbox', { name: 'Reparación' }).fill('Texto de Inés sobre reparación');
  const dialog = ines.getByRole('dialog', { name: /versión más reciente/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Texto de Marco')).toBeVisible();
  // Only the two fields that somebody changed.
  await expect(dialog.getByRole('group')).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Guardar combinación' }).click();
  await expect(ines.getByText('Cambios combinados y guardados.')).toBeVisible();

  await marco.reload();
  await expect(marco.getByRole('textbox', description)).toHaveValue('Texto de Marco');
  await section(marco, 'Reparación');
  await expect(marco.getByRole('textbox', { name: 'Reparación' })).toHaveValue(
    'Texto de Inés sobre reparación',
  );
});

test('a draft written without connection is kept and can be recovered', async ({ browser }) => {
  const page = await signIn(browser, 'Marco Silva');
  await openPassport(page, 'LUN-TS-006');
  const description = page.getByRole('textbox', { name: 'Descripción comercial' });
  await description.waitFor();
  await page.route('**/draft', (route) => route.abort('internetdisconnected'));
  await description.fill('Escrito sin conexión');
  await expect(page.getByText(/Sin conexión/)).toBeVisible();

  page.on('dialog', (dialog) => void dialog.accept());
  await page.unroute('**/draft');
  await page.reload();
  await page.getByRole('button', { name: 'Recuperar cambios' }).click();
  await expect(description).toHaveValue('Escrito sin conexión');
  await expect(page.getByText(/Guardado a las/)).toBeVisible();
  await page.reload();
  await expect(description).toHaveValue('Escrito sin conexión');
  await expect(page.getByRole('button', { name: 'Recuperar cambios' })).toHaveCount(0);
});
