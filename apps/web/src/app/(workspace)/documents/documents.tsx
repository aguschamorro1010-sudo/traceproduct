'use client';

import { Button, EmptyState, PageHeader, Table, useToast } from '@traceproduct/ui';
import { useState } from 'react';
import { DocumentUploadDialog, useDocuments } from '@/components/document-upload';
import { QueryView } from '@/components/query-view';
import { formatDate, formatNumber } from '@/lib/format';
import { documentKindLabels } from '@/lib/labels';
import { useCan } from '@/lib/session';

export function Documents() {
  const documents = useDocuments();
  const canWrite = useCan('document:write');
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <>
      <PageHeader
        title="Documentos"
        description="Un documento es privado hasta que publicas un pasaporte que lo incluye."
        actions={
          canWrite && (
            <Button icon="plus" onClick={() => setOpen(true)}>
              Subir documento
            </Button>
          )
        }
      />
      <QueryView query={documents}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Todavía no hay documentos">
              Sube certificados, informes o guías y asócialos después desde el editor.
            </EmptyState>
          ) : (
            <Table caption="Documentos">
              <thead>
                <tr>
                  <th scope="col">Título</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Tamaño</th>
                  <th scope="col">Pasaportes</th>
                  <th scope="col">Subido</th>
                  <th scope="col">Archivo</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <th scope="row" className="border-t border-line font-medium">
                      {item.title}
                    </th>
                    <td>{documentKindLabels[item.kind]}</td>
                    <td className="whitespace-nowrap">
                      {formatNumber(Math.max(1, Math.round(item.sizeBytes / 1024)))} KB
                    </td>
                    <td className="tabular-nums">{item.passportCount}</td>
                    <td className="whitespace-nowrap">{formatDate(item.createdAt)}</td>
                    <td>
                      <a
                        href={`/api/v1/documents/${item.id}/content`}
                        className="text-primary-dark underline underline-offset-4"
                      >
                        Descargar<span className="sr-only"> {item.title}</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        }
      </QueryView>
      <DocumentUploadDialog
        open={open}
        onClose={() => setOpen(false)}
        onUploaded={() => {
          setOpen(false);
          toast('Documento subido.');
        }}
      />
    </>
  );
}
