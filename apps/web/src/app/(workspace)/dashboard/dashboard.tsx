'use client';

import { useQuery } from '@tanstack/react-query';
import type { Overview, Page, PassportSummary, Views } from '@traceproduct/contracts';
import { buttonClass, Card, PageHeader } from '@traceproduct/ui';
import Link from 'next/link';
import { ViewsChart } from '@/components/charts/views-chart';
import { PassportTable } from '@/components/passport-table';
import { QueryView } from '@/components/query-view';
import { api } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { useCan } from '@/lib/session';

export function Dashboard() {
  const canImport = useCan('import:run');
  const overview = useQuery({
    queryKey: ['overview'],
    queryFn: () => api<Overview>('/analytics/overview'),
    refetchInterval: 15_000,
  });
  const views = useQuery({
    queryKey: ['views', 30],
    queryFn: () => api<Views>('/analytics/views?days=30'),
  });
  const recent = useQuery({
    queryKey: ['passports', 'recent'],
    queryFn: () => api<Page<PassportSummary>>('/passports?pageSize=6'),
  });

  return (
    <>
      <PageHeader
        title="Resumen de productos"
        actions={
          canImport && (
            <Link href="/imports" className={buttonClass('secondary')}>
              Importar catálogo
            </Link>
          )
        }
      />
      <div className="flex flex-col gap-6">
        <QueryView query={overview}>
          {(data) => (
            <dl className="grid grid-cols-2 overflow-hidden rounded-card border border-line bg-line [gap:1px] md:grid-cols-3 xl:grid-cols-6">
              <Figure label="Productos" value={data.products} href="/products" />
              <Figure
                label="Pasaportes publicados"
                value={data.published}
                href="/passports?status=published"
              />
              <Figure label="Borradores" value={data.drafts} href="/passports?status=draft" />
              <Figure
                label="En revisión"
                value={data.inReview}
                href="/passports?status=in_review"
              />
              <Figure label="Consultas en 30 días" value={data.viewsLast30Days} href="/analytics" />
              <Figure label="Trabajos pendientes" value={data.pendingJobs} href="/integrations" />
            </dl>
          )}
        </QueryView>
        <Card title="Consultas del portal" description="Últimos 30 días, por origen de la visita.">
          <QueryView query={views}>{(data) => <ViewsChart data={data.days} />}</QueryView>
        </Card>
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg">Pasaportes recientes</h2>
            <Link
              href="/passports"
              className="text-sm text-primary-dark underline underline-offset-4"
            >
              Ver todos
            </Link>
          </div>
          <QueryView query={recent}>{(data) => <PassportTable items={data.items} />}</QueryView>
        </section>
      </div>
    </>
  );
}

function Figure({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <div className="relative flex flex-col-reverse justify-end bg-surface p-4 hover:bg-canvas">
      <dt className="text-sm text-muted">
        <Link href={href} className="after:absolute after:inset-0">
          {label}
        </Link>
      </dt>
      <dd className="font-display text-[28px] leading-tight font-semibold">
        {formatNumber(value)}
      </dd>
    </div>
  );
}
