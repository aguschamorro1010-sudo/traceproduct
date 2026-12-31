'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ImportJob, ImportRow, Page } from '@traceproduct/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  ProgressBar,
  Select,
  Table,
} from '@traceproduct/ui';
import { useState } from 'react';
import { isActive, JobBadge } from '@/components/job-badge';
import { QueryView } from '@/components/query-view';
import { api, messageOf } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useCan } from '@/lib/session';

const outcomes = {
  created: <Badge tone="success">Creado</Badge>,
  updated: <Badge tone="info">Actualizado</Badge>,
  rejected: <Badge tone="danger">Rechazado</Badge>,
};

export function ImportDetail({ id }: { id: string }) {
  const job = useQuery({
    queryKey: ['imports', id],
    queryFn: () => api<ImportJob>(`/imports/${id}`),
    refetchInterval: ({ state }) => (state.data && isActive(state.data.status) ? 800 : false),
  });
  return <QueryView query={job}>{(data) => <Detail job={data} />}</QueryView>;
}

function Detail({ job }: { job: ImportJob }) {
  const canRun = useCan('import:run');
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState('');
  const [page, setPage] = useState(1);
  const rows = useQuery({
    queryKey: ['imports', job.id, 'rows', outcome, page, job.processedRows],
    queryFn: () =>
      api<Page<ImportRow>>(
        `/imports/${job.id}/rows?page=${page}&pageSize=20${outcome && `&outcome=${outcome}`}`,
      ),
    placeholderData: keepPreviousData,
  });
  const retry = useMutation({
    mutationFn: () => api(`/imports/${job.id}/retry`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['imports', job.id] }),
  });
  const active = isActive(job.status);
  const total = job.totalRows ?? 0;

  return (
    <>
      <PageHeader
        title={job.fileName}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <JobBadge status={job.status} /> {formatDateTime(job.createdAt)}
          </span>
        }
      />
      <div className="flex flex-col gap-6">
        {job.status === 'failed' && (
          <Alert
            tone="danger"
            title="La importación se detuvo"
            action={
              canRun && (
                <Button small loading={retry.isPending} onClick={() => retry.mutate()}>
                  Reanudar importación
                </Button>
              )
            }
          >
            {job.lastError} Las filas ya procesadas se conservan y no se repetirán.
            {retry.isError && ` ${messageOf(retry.error)}`}
          </Alert>
        )}
        {active && job.lastError && (
          <Alert tone="warning" title="Se reintentará automáticamente">
            Intento {job.attempts} de 5: {job.lastError}
          </Alert>
        )}
        <Card title="Progreso">
          <ProgressBar label="Filas procesadas" value={job.processedRows} max={total || 1} />
          <p aria-live="polite" className="mt-3 text-sm">
            {job.totalRows === null
              ? 'Esperando a leer el archivo.'
              : `${job.processedRows} de ${total} filas procesadas: ${job.createdRows} creadas, ${job.updatedRows} actualizadas y ${job.failedRows} rechazadas.`}
          </p>
        </Card>
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-lg">Filas</h2>
            <Field label="Mostrar" className="w-44">
              {(props) => (
                <Select
                  {...props}
                  value={outcome}
                  onChange={(event) => {
                    setOutcome(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Todas</option>
                  <option value="rejected">Rechazadas</option>
                  <option value="created">Creadas</option>
                  <option value="updated">Actualizadas</option>
                </Select>
              )}
            </Field>
          </div>
          <QueryView query={rows}>
            {(data) =>
              data.items.length === 0 ? (
                <EmptyState title={active ? 'Aún no hay filas procesadas' : 'No hay filas'} />
              ) : (
                <div className="flex flex-col gap-4">
                  <Table caption="Filas de la importación">
                    <thead>
                      <tr>
                        <th scope="col">Fila</th>
                        <th scope="col">Resultado</th>
                        <th scope="col">SKU</th>
                        <th scope="col">Nombre</th>
                        <th scope="col">Motivo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="tabular-nums">{row.rowNumber}</td>
                          <td>{outcomes[row.outcome]}</td>
                          <td className="font-mono whitespace-nowrap">
                            {row.sku ?? row.raw['ProductCode'] ?? row.raw['sku']}
                          </td>
                          <td>{row.raw['Description'] ?? row.raw['name']}</td>
                          <td>{row.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  <Pagination {...data} onChange={setPage} />
                </div>
              )
            }
          </QueryView>
        </section>
      </div>
    </>
  );
}
