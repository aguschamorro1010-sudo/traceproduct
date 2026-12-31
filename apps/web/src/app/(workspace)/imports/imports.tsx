'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AcceptedJob, ImportJob } from '@traceproduct/contracts';
import { Alert, Button, Card, EmptyState, FileUpload, PageHeader, Table } from '@traceproduct/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { isActive, JobBadge } from '@/components/job-badge';
import { QueryView } from '@/components/query-view';
import { api, messageOf } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useCan } from '@/lib/session';

export function Imports() {
  const canRun = useCan('import:run');
  const imports = useQuery({
    queryKey: ['imports'],
    queryFn: () => api<{ items: ImportJob[] }>('/imports'),
    refetchInterval: ({ state }) =>
      state.data?.items.some((item) => isActive(item.status)) ? 1500 : false,
  });
  return (
    <>
      <PageHeader
        title="Importación"
        description="Crea y actualiza productos desde un CSV. Las filas con errores se rechazan y las demás se guardan."
      />
      <div className="flex flex-col gap-6">
        {canRun && <UploadCard />}
        <section>
          <h2 className="mb-3 text-lg">Importaciones recientes</h2>
          <QueryView query={imports}>
            {({ items }) =>
              items.length === 0 ? (
                <EmptyState title="Todavía no hay importaciones" />
              ) : (
                <Table caption="Importaciones recientes">
                  <thead>
                    <tr>
                      <th scope="col">Archivo</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Filas</th>
                      <th scope="col">Rechazadas</th>
                      <th scope="col">Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-canvas">
                        <th scope="row" className="border-t border-line font-medium">
                          <Link
                            href={`/imports/${item.id}`}
                            className="text-primary-dark underline-offset-4 hover:underline"
                          >
                            {item.fileName}
                          </Link>
                        </th>
                        <td>
                          <JobBadge status={item.status} />
                        </td>
                        <td className="tabular-nums">
                          {item.processedRows}
                          {item.totalRows !== null && ` de ${item.totalRows}`}
                        </td>
                        <td className="tabular-nums">{item.failedRows}</td>
                        <td className="whitespace-nowrap text-muted">
                          {formatDateTime(item.createdAt)}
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

function UploadCard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  // One key per chosen file: sending it twice, or retrying after a cut, creates a single job.
  const [selection, setSelection] = useState<{ file: File; key: string } | null>(null);
  const start = useMutation({
    mutationFn: ({ file, key }: { file: File; key: string }) => {
      const form = new FormData();
      form.append('file', file);
      return api<AcceptedJob>('/imports', { form, headers: { 'Idempotency-Key': key } });
    },
    onSuccess: async ({ jobId }) => {
      await queryClient.invalidateQueries({ queryKey: ['imports'] });
      router.push(`/imports/${jobId}`);
    },
  });
  return (
    <Card title="Subir un CSV">
      <div className="flex flex-col gap-4">
        {start.isError && <Alert tone="danger">{messageOf(start.error)}</Alert>}
        <FileUpload
          label="Archivo CSV"
          help="Codificación UTF-8, hasta 5 MB y 10 000 filas."
          accept=".csv,text/csv"
          file={selection?.file ?? null}
          onSelect={(file) => {
            start.reset();
            setSelection(file && { file, key: `import-${crypto.randomUUID()}` });
          }}
        />
        <Button
          className="self-start"
          disabled={!selection}
          loading={start.isPending}
          onClick={() => selection && start.mutate(selection)}
        >
          Importar productos
        </Button>
        <div className="text-sm leading-relaxed text-muted">
          <p>
            Columnas obligatorias: <code className="font-mono">ProductCode</code> y{' '}
            <code className="font-mono">Description</code>. Opcionales:{' '}
            <code className="font-mono">Category</code>, <code className="font-mono">Material</code>{' '}
            (por ejemplo, «Algodón 80%; Poliéster 20%»),{' '}
            <code className="font-mono">CountryOfOrigin</code> y{' '}
            <code className="font-mono">BatchNumber</code>.
          </p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <a
              className="text-primary-dark underline underline-offset-4"
              href="/samples/luna-textiles-50-products.csv"
              download
            >
              Descargar ejemplo de 50 productos
            </a>
            <a
              className="text-primary-dark underline underline-offset-4"
              href="/samples/import-with-errors.csv"
              download
            >
              Descargar ejemplo con errores
            </a>
          </p>
        </div>
      </div>
    </Card>
  );
}
