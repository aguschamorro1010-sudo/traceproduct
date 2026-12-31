import type { PublicPassport } from '@traceproduct/contracts';
import { locales } from '@traceproduct/domain';
import { cx, Logo } from '@traceproduct/ui';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { PassportView } from '@/components/portal/passport-view';
import { ViewBeacon } from '@/components/portal/view-beacon';
import { isLocale, localeNames, portalText, preferredLocale } from '@/lib/portal-text';

interface Props {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ lang?: string; s?: string }>;
}

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:4000';

const load = cache(async (reference: string): Promise<PublicPassport> => {
  if (!/^TP-\d{6,15}$/.test(reference)) notFound();
  const response = await fetch(`${apiUrl}/api/v1/public/passports/${reference}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`The API answered ${response.status}`);
  return response.json();
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { product } = await load((await params).reference);
  return { title: `${product.name}, ${product.brand}` };
}

export default async function PublicPassportPage({ params, searchParams }: Props) {
  const { reference } = await params;
  const { lang, s } = await searchParams;
  const passport = await load(reference);
  const locale = isLocale(lang)
    ? lang
    : preferredLocale((await headers()).get('accept-language'), passport.defaultLocale);

  return (
    <div className="mx-auto max-w-[38rem] px-3 pb-12 sm:px-4">
      <header className="flex items-center justify-between gap-4 py-3">
        <span className="flex items-center gap-2 font-display font-semibold text-primary-dark">
          <Logo size={24} /> TraceProduct
        </span>
        <nav aria-label={portalText[locale].language} className="flex">
          {locales.map((option) => (
            // Plain links: changing language works without JavaScript.
            <a
              key={option}
              href={`/p/${reference}?lang=${option}`}
              lang={option}
              aria-current={option === locale ? 'true' : undefined}
              className={cx(
                'relative flex size-11 items-center justify-center rounded-control uppercase',
                option === locale ? 'font-semibold underline underline-offset-4' : 'text-muted',
              )}
            >
              {option}
              <span className="sr-only"> {localeNames[option]}</span>
            </a>
          ))}
        </nav>
      </header>
      <main>
        <PassportView passport={passport} locale={locale} />
      </main>
      {/* Switching language is not another visit. */}
      {!lang && (
        <ViewBeacon reference={reference} source={s === 'qr' ? 'qr' : 'link'} locale={locale} />
      )}
    </div>
  );
}
