import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { openPassport, signIn } from './support';

// Mandatory scenario 6.
test('consulting an old version leaves the published one alone', async ({ browser }) => {
  const page = await signIn(browser, 'Tomás Reis');
  const reference = await openPassport(page, 'LUN-TS-001');
  const published = async () =>
    (await page.request.get(`/api/v1/public/passports/${reference}`)).json();
  const before: unknown = await published();
  await page.getByRole('tab', { name: 'Historial' }).click();
  await page.getByRole('button', { name: 'Consultar versión 1' }).click();
  await expect(page.getByRole('dialog').getByText('Composición de fibras')).toBeVisible();
  expect(await published()).toEqual(before);
});

test('an empty result offers clearing the filters', async ({ browser }) => {
  const page = await signIn(browser, 'Marco Silva');
  await page.goto('/products?search=no-existe');
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(page.getByRole('link', { name: 'Pañuelo Lirio' })).toBeVisible();
});

const screens = {
  catalogue: ['/dashboard', '/products', '/products?view=cards', '/materials', '/documents'],
  passports: [
    '/login',
    '/passports',
    '{passport}',
    '{passport}?tab=publication',
    '{passport}?tab=history',
    '/p/{reference}',
  ],
  operations: ['/imports', '/integrations', '/analytics', '/activity', '/settings'],
};
for (const [area, paths] of Object.entries(screens)) {
  test(`${area}: automatic WCAG checks pass and every screen fits a phone`, async ({ browser }) => {
    const page = await signIn(browser, 'Inés Duarte');
    const reference = await openPassport(page, 'LUN-TS-001');
    const passport = new URL(page.url()).pathname;
    const problems: string[] = [];
    for (const template of paths) {
      const path = template.replace('{passport}', passport).replace('{reference}', reference);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 844 });
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        problems.push(
          ...violations.map(({ id, nodes }) => `${path} ${width}: ${id} ${nodes[0]!.html}`),
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        if (overflow > 0) problems.push(`${path} ${width}: ${overflow}px too wide`);
      }
    }
    expect(problems).toEqual([]);
  });
}
