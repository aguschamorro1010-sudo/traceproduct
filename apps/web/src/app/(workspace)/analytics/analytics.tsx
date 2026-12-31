'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Views } from '@traceproduct/contracts';
import { Card, EmptyState, Field, PageHeader, Select } from '@traceproduct/ui';
import Link from 'next/link';
import { ViewsChart } from '@/components/charts/views-chart';
import { QueryView } from '@/components/query-view';
import { api } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { isLocale, localeNames } from '@/lib/portal-text';
import { useUrlState } from '@/lib/use-url-state';

export function Analytics() {
  const [parameters, update] = useUrlState();
  const days = ['7', '30', '90'].find((value) => value === parameters.get('days')) ?? '30';
  const views = useQuery({
    queryKey: ['views', Number(days)],
    queryFn: () => api<Views>(`/analytics/views?days=${days}`),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title="Analítica"
        description="Consultas del portal público. Se guardan totales por día, sin datos de quien consulta."
        actions={
          <Field label="Periodo" className="w-44">
            {(props) => (
              <Select
                {...props}
                value={days}
                onChange={(event) => update({ days: event.target.value })}
              >
                <option value="7">Últimos 7 días</option>
                <option value="30">Últimos 30 días</option>
                <option value="90">Últimos 90 días</option>
              </Select>
            )}
          </Field>
        }
      />
      <QueryView query={views}>
        {(data) => {
          const total = data.days.reduce((sum, { qr, link }) => sum + qr + link, 0);
          if (total === 0) {
            return (
              <EmptyState title="Sin consultas en este periodo">
                Publica un pasaporte y comparte su código QR para empezar a recibirlas.
              </EmptyState>
            );
          }
          return (
            <div className="flex flex-col gap-6">
              <Card title={`${formatNumber(total)} consultas`} description="Por día y origen.">
                <ViewsChart data={data.days} height={300} />
              </Card>
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Card title="Pasaportes más consultados">
                  <Ranking
                    items={data.top.map(({ passportId, productName, views: value }) => ({
                      key: passportId,
                      value,
                      label: (
                        <Link
                          href={`/passports/${passportId}`}
                          className="text-primary-dark underline-offset-4 hover:underline"
                        >
                          {productName}
                        </Link>
                      ),
                    }))}
                  />
                </Card>
                <Card title="Idioma de la consulta">
                  <Ranking
                    items={data.locales.map(({ locale, views: value }) => ({
                      key: locale,
                      value,
                      label: isLocale(locale) ? localeNames[locale] : locale,
                    }))}
                  />
                </Card>
              </div>
            </div>
          );
        }}
      </QueryView>
    </>
  );
}

function Ranking({ items }: { items: { key: string; label: React.ReactNode; value: number }[] }) {
  const max = Math.max(...items.map((item) => item.value));
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {items.map(({ key, label, value }) => (
        <li key={key} className="flex flex-col gap-1">
          <div className="flex justify-between gap-4">
            <span>{label}</span>
            <span className="tabular-nums">{formatNumber(value)}</span>
          </div>
          <div
            aria-hidden="true"
            className="h-2 rounded-r-[4px] bg-primary"
            style={{ width: `${(value / max) * 100}%` }}
          />
        </li>
      ))}
    </ul>
  );
}
