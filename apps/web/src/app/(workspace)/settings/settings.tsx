'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { legalNotice, type Subscription } from '@traceproduct/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  cx,
  PageHeader,
  ProgressBar,
  useToast,
} from '@traceproduct/ui';
import { QueryView } from '@/components/query-view';
import { api, messageOf } from '@/lib/api';
import { countryName, formatNumber } from '@/lib/format';
import { isLocale, localeNames } from '@/lib/portal-text';
import { useCan, useSession } from '@/lib/session';

const metrics = {
  products: 'Productos',
  published: 'Pasaportes publicados',
  users: 'Usuarios',
  importedRows: 'Filas importadas este mes',
} as const;

export function Settings() {
  const { workspace } = useSession();
  const canManage = useCan('workspace:manage');
  const queryClient = useQueryClient();
  const toast = useToast();
  const subscription = useQuery({
    queryKey: ['subscription'],
    queryFn: () => api<Subscription>('/subscription'),
  });
  const change = useMutation({
    mutationFn: (planCode: string) =>
      api<Subscription>('/subscription', { method: 'PUT', json: { planCode } }),
    onSuccess: (data) => {
      queryClient.setQueryData(['subscription'], data);
      toast('Plan de demostración cambiado.');
    },
    onError: (error) => toast(messageOf(error), 'danger'),
  });
  return (
    <>
      <PageHeader title="Configuración" />
      <div className="flex flex-col gap-6">
        <Card title="Empresa">
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted">Nombre</dt>
              <dd>{workspace.name}</dd>
            </div>
            <div>
              <dt className="text-muted">País</dt>
              <dd>{countryName(workspace.country)}</dd>
            </div>
            <div>
              <dt className="text-muted">Idioma de los pasaportes</dt>
              <dd>
                {isLocale(workspace.defaultLocale)
                  ? localeNames[workspace.defaultLocale]
                  : workspace.defaultLocale}
              </dd>
            </div>
          </dl>
        </Card>
        <Card
          title="Plan y consumo"
          description="Planes de demostración: no generan cobros y sus límites no bloquean ninguna función."
        >
          <QueryView query={subscription}>
            {(data) => {
              const current = data.plans.find((plan) => plan.code === data.planCode)!;
              return (
                <div className="flex flex-col gap-8">
                  <dl className="grid gap-6 text-sm sm:grid-cols-2 xl:grid-cols-4">
                    {(Object.keys(metrics) as (keyof typeof metrics)[]).map((key) => {
                      const limit = current.limits[key];
                      return (
                        <div key={key} className="flex flex-col gap-2">
                          <dt className="text-muted">{metrics[key]}</dt>
                          <dd>
                            {formatNumber(data.usage[key])}{' '}
                            {limit === null ? 'sin límite' : `de ${formatNumber(limit)}`}
                          </dd>
                          {limit !== null && (
                            <dd>
                              <ProgressBar
                                label={metrics[key]}
                                value={data.usage[key]}
                                max={limit}
                              />
                            </dd>
                          )}
                        </div>
                      );
                    })}
                  </dl>
                  <ul className="grid gap-4 lg:grid-cols-3">
                    {data.plans.map((plan) => {
                      const selected = plan.code === data.planCode;
                      return (
                        <li
                          key={plan.code}
                          className={cx(
                            'flex flex-col items-start gap-3 rounded-card border p-4',
                            selected ? 'border-primary bg-primary/5' : 'border-line',
                          )}
                        >
                          <div className="flex w-full items-center justify-between">
                            <h3 className="text-lg">{plan.name}</h3>
                            {selected && <Badge tone="success">Plan actual</Badge>}
                          </div>
                          <p className="text-sm text-muted">{plan.audience}</p>
                          <ul className="flex-1 list-disc pl-5 text-sm leading-relaxed">
                            {plan.features.map((feature) => (
                              <li key={feature}>{feature}</li>
                            ))}
                          </ul>
                          {!selected && canManage && (
                            <Button
                              variant="secondary"
                              small
                              loading={change.isPending && change.variables === plan.code}
                              onClick={() => change.mutate(plan.code)}
                            >
                              Probar {plan.name}
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            }}
          </QueryView>
        </Card>
        <Alert tone="neutral" title="Alcance regulatorio">
          {legalNotice}
        </Alert>
      </div>
    </>
  );
}
