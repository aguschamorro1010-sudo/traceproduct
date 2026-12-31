'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Integration, Job, Operations, SimulationMode } from '@traceproduct/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  PageHeader,
  Select,
  Table,
  useToast,
} from '@traceproduct/ui';
import { isActive, JobBadge } from '@/components/job-badge';
import { QueryView } from '@/components/query-view';
import { api, messageOf } from '@/lib/api';
import { formatDateTime, formatDuration, formatNumber, formatTime } from '@/lib/format';
import { jobTypeLabels } from '@/lib/labels';
import { useCan } from '@/lib/session';

const modes: Record<SimulationMode, string> = {
  healthy: 'Responde con normalidad',
  flaky: 'Falla dos veces y se recupera',
  timeout: 'No responde a tiempo',
  down: 'Rechaza todas las conexiones',
};

const circuits = {
  closed: <Badge tone="success">Circuito cerrado</Badge>,
  open: <Badge tone="danger">Circuito abierto</Badge>,
  half_open: <Badge tone="warning">Probando la recuperación</Badge>,
};

export function Integrations() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const canManage = useCan('integration:manage');
  const canExport = useCan('export:run');
  const jobs = useQuery({
    queryKey: ['jobs'],
    queryFn: () => api<{ items: Job[] }>('/jobs'),
    refetchInterval: ({ state }) =>
      state.data?.items.some((item) => isActive(item.status)) ? 1000 : 10_000,
  });
  const busy = jobs.data?.items.some((item) => isActive(item.status)) ?? false;
  const integrations = useQuery({
    queryKey: ['integrations'],
    queryFn: () => api<{ items: Integration[] }>('/integrations'),
    refetchInterval: busy ? 1000 : 10_000,
  });
  const operations = useQuery({
    queryKey: ['operations'],
    queryFn: () => api<Operations>('/operations'),
    refetchInterval: busy ? 2000 : 15_000,
  });
  const refresh = () =>
    Promise.all(
      ['jobs', 'integrations', 'operations'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
  const start = useMutation({
    mutationFn: ({ path, json }: { path: string; json?: unknown }) =>
      api(path, { method: 'POST', json }),
    onSuccess: async () => {
      await refresh();
      toast('Trabajo en cola. Verás aquí su progreso.', 'info');
    },
    onError: (error) => toast(messageOf(error), 'danger'),
  });
  const setMode = useMutation({
    mutationFn: (simulationMode: SimulationMode) =>
      api('/integrations/demo-erp', { method: 'PATCH', json: { simulationMode } }),
    onSuccess: refresh,
    onError: (error) => toast(messageOf(error), 'danger'),
  });
  const syncing = jobs.data?.items.some(
    (item) => item.type === 'erp_sync' && isActive(item.status),
  );

  return (
    <>
      <PageHeader
        title="Integraciones y trabajos"
        description="Las tareas largas se ejecutan en segundo plano. Puedes salir de esta página sin interrumpirlas."
      />
      <div className="flex flex-col gap-6">
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <QueryView query={integrations}>
            {({ items }) => (
              <>
                {items.map((connection) => (
                  <Card
                    key={connection.system}
                    title="ERP de demostración"
                    description="Un simulador con productos ficticios."
                    action={circuits[connection.circuitState]}
                  >
                    <div className="flex flex-col gap-4">
                      {connection.circuitState !== 'closed' && connection.nextAttemptAt && (
                        <Alert tone="warning" title="Llamadas en pausa">
                          Hubo {connection.consecutiveFailures} fallos seguidos. Próximo intento a
                          las {formatTime(connection.nextAttemptAt)}.
                        </Alert>
                      )}
                      <dl className="grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-muted">Última respuesta correcta</dt>
                          <dd>
                            {connection.lastSuccessAt
                              ? formatDateTime(connection.lastSuccessAt)
                              : 'Ninguna todavía'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Último error</dt>
                          <dd>{connection.lastError ?? 'Ninguno'}</dd>
                        </div>
                      </dl>
                      {canManage && (
                        <>
                          <Field
                            label="Comportamiento simulado"
                            help="Elige un fallo para ver los reintentos y el circuito."
                          >
                            {(props) => (
                              <Select
                                {...props}
                                value={connection.simulationMode}
                                onChange={(event) =>
                                  setMode.mutate(event.target.value as SimulationMode)
                                }
                              >
                                {Object.entries(modes).map(([value, label]) => (
                                  <option key={value} value={value}>
                                    {label}
                                  </option>
                                ))}
                              </Select>
                            )}
                          </Field>
                          <Button
                            className="self-start"
                            disabled={syncing}
                            onClick={() => start.mutate({ path: '/integrations/demo-erp/syncs' })}
                          >
                            {syncing ? 'Sincronizando' : 'Sincronizar productos'}
                          </Button>
                        </>
                      )}
                    </div>
                  </Card>
                ))}
              </>
            )}
          </QueryView>
          <Card title="Panel operativo" description="Trabajos de los últimos 30 días.">
            <QueryView query={operations}>
              {(data) => (
                <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
                  {[
                    ['Activos', formatNumber(data.jobs.active)],
                    ['Completados', formatNumber(data.jobs.completed)],
                    ['Fallidos', formatNumber(data.jobs.failed)],
                    ['Importación, media', formatDuration(data.averageImportMs)],
                    ['Sincronización, media', formatDuration(data.averageSyncMs)],
                    ['Respuesta de la API, p95', formatDuration(data.http.p95Ms)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-muted">{label}</dt>
                      <dd className="font-display text-lg font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </QueryView>
          </Card>
        </div>

        {canExport && (
          <Card title="Generar archivos">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => start.mutate({ path: '/exports', json: { format: 'products_csv' } })}
              >
                Exportar productos (CSV)
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  start.mutate({ path: '/exports', json: { format: 'passports_json' } })
                }
              >
                Exportar pasaportes publicados (JSON)
              </Button>
              <Button variant="secondary" onClick={() => start.mutate({ path: '/qr-batches' })}>
                Generar todos los QR (ZIP)
              </Button>
            </div>
          </Card>
        )}

        <section>
          <h2 className="mb-3 text-lg">Trabajos recientes</h2>
          <QueryView query={jobs}>
            {({ items }) =>
              items.length === 0 ? (
                <EmptyState title="Todavía no hay trabajos" />
              ) : (
                <Table caption="Trabajos recientes">
                  <thead>
                    <tr>
                      <th scope="col">Trabajo</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Completados</th>
                      <th scope="col">Rechazados</th>
                      <th scope="col">Intentos</th>
                      <th scope="col">Detalle</th>
                      <th scope="col">Inicio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((job) => (
                      <tr key={job.id}>
                        <th scope="row" className="border-t border-line font-medium">
                          {jobTypeLabels[job.type]}
                        </th>
                        <td>
                          <JobBadge status={job.status} />
                        </td>
                        <td className="tabular-nums">{job.processedItems}</td>
                        <td className="tabular-nums">{job.failedItems}</td>
                        <td className="tabular-nums">{job.attempts}</td>
                        <td className="min-w-56">
                          {job.status === 'waiting' && job.nextAttemptAt && (
                            <span className="block">
                              Próximo intento a las {formatTime(job.nextAttemptAt)}.
                            </span>
                          )}
                          {job.lastError}
                          {job.status === 'failed' && canExport && (
                            <Button
                              variant="secondary"
                              small
                              className="mt-2 flex"
                              onClick={() => start.mutate({ path: `/jobs/${job.id}/retry` })}
                            >
                              Reintentar
                            </Button>
                          )}
                          {job.resultName && canExport && (
                            <a
                              href={`/api/v1/jobs/${job.id}/result`}
                              className="text-primary-dark underline underline-offset-4"
                            >
                              Descargar {job.resultName}
                            </a>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-muted">
                          {formatDateTime(job.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )
            }
          </QueryView>
        </section>
      </div>
    </>
  );
}
