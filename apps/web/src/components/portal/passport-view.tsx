import type { PublicPassport } from '@traceproduct/contracts';
import type { Locale } from '@traceproduct/domain';
import { CompositionBand, Icon } from '@traceproduct/ui';
import type { ReactNode } from 'react';
import { countryName } from '@/lib/format';
import { fibreName, localize, portalText } from '@/lib/portal-text';

/** The consumer's page. The editor uses the same component as its preview. */
export function PassportView({
  passport,
  locale,
  headingLevel = 1,
}: {
  passport: Omit<PublicPassport, 'publishedAt' | 'version'> & {
    version: number | null;
    publishedAt: string | null;
  };
  locale: Locale;
  headingLevel?: 1 | 2;
}) {
  const text = portalText[locale];
  const Heading = headingLevel === 1 ? 'h1' : 'h2';
  const Subheading = headingLevel === 1 ? 'h2' : 'h3';
  const description = passport.details.find(({ key }) => key === 'commercialDescription');
  const intro = description && localize(description.value, locale, passport.defaultLocale);
  const { image } = passport;

  return (
    <article className="garment-label overflow-hidden rounded-card text-base" lang={locale}>
      {image && (
        <img
          src={image.url}
          srcSet={
            image.widths.length
              ? image.widths.map((width) => `${image.url}&w=${width} ${width}w`).join(', ')
              : undefined
          }
          sizes="(min-width: 640px) 544px, 100vw"
          width={1200}
          height={1200}
          alt={passport.product.name}
          fetchPriority="high"
          className="aspect-square w-full bg-canvas object-cover sm:aspect-[4/3]"
        />
      )}
      <div className="flex flex-col gap-8 p-4 sm:p-8">
        <header>
          <Heading className="text-[32px] leading-tight">{passport.product.name}</Heading>
          <p className="mt-1 text-lg text-muted">{passport.product.brand}</p>
          {intro && (
            <p className="mt-4 leading-relaxed" lang={intro.locale}>
              {intro.text}
            </p>
          )}
        </header>

        {passport.materials.length > 0 && (
          <section>
            <Subheading className="mb-3 text-xl">{text.composition}</Subheading>
            <CompositionBand
              large
              shares={passport.materials.map((share) => ({
                ...share,
                name: fibreName(share.name, locale),
                component: share.component === 'Principal' ? text.main : share.component,
              }))}
              formatPercentage={(value) =>
                new Intl.NumberFormat(locale, {
                  style: 'percent',
                  maximumFractionDigits: 3,
                }).format(value / 100)
              }
            />
          </section>
        )}

        {passport.manufacturingCountry && (
          <section>
            <Subheading className="text-xl">
              {text.madeIn}: {countryName(passport.manufacturingCountry, locale)}
            </Subheading>
            <p className="mt-1 text-muted">{text.declared}</p>
          </section>
        )}

        <div className="border-b border-line">
          {passport.details
            .filter(({ key }) => key !== 'commercialDescription')
            .map(({ key, value }) => {
              const localized = localize(value, locale, passport.defaultLocale);
              if (!localized) return null;
              return (
                <Disclosure key={key} title={text.sections[key] ?? key}>
                  {typeof value !== 'string' && localized.locale !== locale && (
                    <p className="mb-2 text-muted">{text.fallback}</p>
                  )}
                  <p className="leading-relaxed whitespace-pre-line" lang={localized.locale}>
                    {localized.text}
                  </p>
                </Disclosure>
              );
            })}
          {passport.suppliers.length > 0 && (
            <Disclosure title={text.suppliers}>
              <ul className="flex flex-col gap-2">
                {passport.suppliers.map(({ name, country }) => (
                  <li key={name}>
                    {name}, {countryName(country, locale)}
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
          {passport.documents.length > 0 && (
            <Disclosure title={text.documents}>
              <ul className="flex flex-col gap-2">
                {passport.documents.map(({ title, url }) => (
                  <li key={url}>
                    <a
                      href={url}
                      className="inline-flex min-h-11 items-center gap-2 text-primary-dark underline underline-offset-4"
                    >
                      <Icon name="import" size={18} />
                      {text.download}: {title}
                    </a>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
        </div>

        <footer className="flex flex-col gap-3 text-sm text-muted">
          <p className="font-mono text-ink">{passport.reference}</p>
          {passport.version !== null && passport.publishedAt && (
            <p>
              {text.version(
                passport.version,
                new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
                  new Date(passport.publishedAt),
                ),
              )}
            </p>
          )}
          <p className="leading-relaxed">{text.notice}</p>
        </footer>
      </div>
    </article>
  );
}

/** Native disclosure: it opens even before, or without, JavaScript. */
function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="border-t border-line">
      <summary className="flex min-h-12 items-center justify-between gap-3 text-lg font-medium">
        {title}
        <Icon name="chevron" className="text-muted transition-transform" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}
