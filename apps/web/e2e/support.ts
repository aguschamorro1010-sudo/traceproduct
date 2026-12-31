import { expect, type Browser, type Page } from '@playwright/test';

export type Person = 'Inés Duarte' | 'Marco Silva' | 'Tomás Reis' | 'Nadia Costa';

/** A separate browser profile for each person, as if each used their own computer. */
export async function signIn(browser: Browser, person: Person): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/login');
  await page.getByRole('button', { name: person }).click();
  await expect(page.getByRole('heading', { name: 'Resumen de productos' })).toBeVisible();
  return page;
}

export async function openPassport(page: Page, sku: string): Promise<string> {
  const response = await page.request.get(`/api/v1/passports?search=${sku}`);
  const { items } = (await response.json()) as { items: { id: string; reference: string }[] };
  await page.goto(`/passports/${items[0]!.id}`);
  return items[0]!.reference;
}

export const section = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Secciones del pasaporte' })
    .getByRole('button', { name })
    .click();
