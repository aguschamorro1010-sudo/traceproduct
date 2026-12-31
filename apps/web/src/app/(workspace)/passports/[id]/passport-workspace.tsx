'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ActivityEvent,
  Page,
  PassportDetail,
  PassportVersion,
  VersionSummary,
} from '@traceproduct/contracts';
import { isEmptyValue } from '@traceproduct/domain';
import {
  Alert,
  Button,
  Card,
  Dialog,
  DialogActions,
  EmptyState,
  ExternalLink,
  Field,
  PageHeader,
  PassportBadge,
  QrView,
  Steps,
  Table,
  Tabs,
  Textarea,
  useToast,
} from '@traceproduct/ui';
import Link from 'next/link';
import { useState } from 'react';
import { ActivityList } from '@/components/activity-list';
import { useDocuments } from '@/components/document-upload';
import { PassportEditor } from '@/components/editor/passport-editor';
import { describeValue, type References } from '@/components/editor/references';
import { QueryView } from '@/components/query-view';
import { api, messageOf } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useCan } from '@/lib/session';
import { useUrlState } from '@/lib/use-url-state';
import { useMaterials, useSuppliers } from '../../materials/materials';

const tabs = [
  { value: 'content', label: 'Contenido' },
  { value: 'publication', label: 'Publicación y QR' },
  { value: 'history', label: 'Historial' },
] as const;
type Tab = (typeof tabs)[number]['value'];

const steps = ['Borrador', 'En revisión', 'Aprobado', 'Publicado'];
const stepOf = { draft: 0, in_review: 1, approved: 2, published: 3, archived: 3 } as const;

export function PassportWorkspace({ id }: { id: string }) {
  const passport = useQuery({
    queryKey: ['passports', 'detail', id],
    queryFn: () => api<PassportDetail>(`/passports/${id}`),
    // The editor owns the draft while it is open; a silent refresh could confuse both.
    refetchOnWindowFocus: false,
  });
  const materials = useMaterials();
  const suppliers = useSuppliers();
  const documents = useDocuments();
  return (
    <QueryView query={passport}>
      {(data) => (
        <QueryView query={materials}>
          {({ items: materialItems }) => (
            <QueryView query={suppliers}>
              {({ items: supplierItems }) => (
                <QueryView query={documents}>
                  {({ items: documentItems }) => (
                    <Workspace
                      passport={data}
                      references={{
                        materials: materialItems,
                        suppliers: supplierItems,
                        documents: documentItems,
                      }}
                    />
                  )}
                </QueryView>
              )}
            </QueryView>
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

function Workspace({ passport, references }: { passport: PassportDetail; references: References }) {
  const [parameters, update] = useUrlState();
  const tab: Tab = tabs.find(({ value }) => value === parameters.get('tab'))?.value ?? 'content';
  const canEdit = useCan('passport:edit');
  const { version } = passport;
  return (
    <>
      <PageHeader
        title={passport.product.name}
        description={
          <span className="flex flex-wrap items-center gap-3">
            <PassportBadge state={version.status} />
            <span>Versión {version.versionNumber}</span>
            <span className="font-mono">{passport.reference}</span>
            <Link
              href={`/products/${passport.product.id}`}
              className="text-primary-dark underline underline-offset-4"
            >
              Ver producto
            </Link>
          </span>
        }
        actions={<LifecycleActions passport={passport} />}
      />
      {version.status !== 'archived' && (
        <div className="mb-6">
          <Steps label="Estado de la versión" steps={steps} current={stepOf[version.status]} />
        </div>
      )}
      <Tabs
        label="Pasaporte"
        tabs={tabs}
        value={tab}
        onChange={(value) => update({ tab: value === 'content' ? null : value })}
      >
        {tab === 'content' &&
          (version.status === 'draft' && canEdit ? (
            <PassportEditor
              key={version.versionNumber}
              passport={passport}
              references={references}
            />
          ) : (
            <Card title={`Contenido de la versión ${version.versionNumber}`}>
              <VersionContent
                version={version}
                template={passport.template}
                references={references}
              />
            </Card>
          ))}
        {tab === 'publication' && <Publication passport={passport} />}
        {tab === 'history' && <History passport={passport} references={references} />}
      </Tabs>
      <p className="mt-8 max-w-prose text-sm text-muted">
        La plantilla textil {version.schemaVersion} es un ejemplo. Completarla no certifica el
        cumplimiento del Reglamento (UE) 2024/1781 ni de otras normas.
      </p>
    </>
  );
}

type Action = 'approve' | 'request-changes' | 'publish' | 'archive' | 'new-version';
const messages: Record<Action, string> = {
  approve: 'Versión aprobada.',
  'request-changes': 'Cambios solicitados. La versión vuelve a borrador.',
  publish: 'Pasaporte publicado. El portal ya muestra esta versión.',
  archive: 'Pasaporte retirado del portal.',
  'new-version': 'Nueva versión en borrador. El portal no cambia hasta que la publiques.',
};

function LifecycleActions({ passport }: { passport: PassportDetail }) {
  const canEdit = useCan('passport:edit');
  const canReview = useCan('passport:review');
  const canPublish = useCan('passport:publish');
  const [dialog, setDialog] = useState<'request-changes' | 'archive' | null>(null);
  const [note, setNote] = useState('');
  const [, update] = useUrlState();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { status } = passport.version;

  const run = useMutation({
    mutationFn: (action: Action) =>
      action === 'new-version'
        ? api<PassportDetail>('/passports', {
            json: {
              productId: passport.product.id,
              variantId: passport.variantId,
              batchId: passport.batchId,
            },
          })
        : api<PassportDetail>(`/passports/${passport.id}/${action}`, {
            method: 'POST',
            ...(action === 'request-changes' ? { json: { note } } : {}),
          }),
    onSuccess: async (saved, action) => {
      queryClient.setQueryData(['passports', 'detail', passport.id], saved);
      setDialog(null);
      setNote('');
      toast(messages[action]);
      if (action === 'publish') update({ tab: 'publication' });
      if (action === 'new-version') update({ tab: null });
      await Promise.all(
        ['passports', 'products', 'overview', 'activity'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
    onError: (error) => toast(messageOf(error), 'danger'),
  });
  const pending = (action: Action) => run.isPending && run.variables === action;

  return (
    <>
      {canReview && (status === 'in_review' || status === 'approved') && (
        <Button variant="secondary" onClick={() => setDialog('request-changes')}>
          Solicitar cambios
        </Button>
      )}
      {canReview && status === 'in_review' && (
        <Button loading={pending('approve')} onClick={() => run.mutate('approve')}>
          Aprobar versión
        </Button>
      )}
      {canPublish && status === 'approved' && (
        <Button loading={pending('publish')} onClick={() => run.mutate('publish')}>
          Publicar versión {passport.version.versionNumber}
        </Button>
      )}
      {canPublish && passport.published && status === 'published' && (
        <Button variant="secondary" onClick={() => setDialog('archive')}>
          Retirar del portal
        </Button>
      )}
      {canEdit && (status === 'published' || status === 'archived') && (
        <Button loading={pending('new-version')} onClick={() => run.mutate('new-version')}>
          Preparar nueva versión
        </Button>
      )}
      <Dialog
        open={dialog === 'request-changes'}
        title="Solicitar cambios"
        description="La versión vuelve a borrador y quien la edita verá tu nota."
        onClose={() => setDialog(null)}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            run.mutate('request-changes');
          }}
        >
          <Field label="Qué debe cambiar" required>
            {(props) => (
              <Textarea
                {...props}
                required
                minLength={3}
                maxLength={1000}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            )}
          </Field>
          <DialogActions>
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Cancelar
            </Button>
            <Button type="submit" loading={pending('request-changes')}>
              Solicitar cambios
            </Button>
          </DialogActions>
        </form>
      </Dialog>
      <Dialog
        open={dialog === 'archive'}
        title="Retirar este pasaporte del portal"
        onClose={() => setDialog(null)}
      >
        <p className="text-sm leading-relaxed">
          Quien escanee el QR de {passport.product.name} verá que no está publicado. La versión se
          conserva en el historial y podrás preparar otra.
        </p>
        <DialogActions>
          <Button variant="secondary" onClick={() => setDialog(null)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            loading={pending('archive')}
            onClick={() => run.mutate('archive')}
          >
            Retirar del portal
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function Publication({ passport }: { passport: PassportDetail }) {
  const { published, publicUrl } = passport;
  if (!published || !publicUrl) {
    return (
      <EmptyState title="Este pasaporte no está publicado">
        Cuando una versión se apruebe y se publique, aquí tendrás su enlace y su código QR.
      </EmptyState>
    );
  }
  const base = `/api/v1/passports/${passport.id}/qr`;
  return (
    <Card
      title={`El portal muestra la versión ${published.versionNumber}`}
      description={`Publicada el ${formatDateTime(published.publishedAt)}.`}
    >
      <div className="flex flex-col gap-6">
        <p>
          <ExternalLink href={publicUrl} className="break-all">
            {publicUrl}
          </ExternalLink>
        </p>
        <QrView
          reference={passport.reference}
          svgUrl={`${base}?format=svg`}
          pngUrl={`${base}?format=png`}
        />
        <Alert tone="info">
          El QR abre siempre la versión vigente. No hace falta reimprimir etiquetas al publicar
          otra.
        </Alert>
      </div>
    </Card>
  );
}

function History({ passport, references }: { passport: PassportDetail; references: References }) {
  const [selected, setSelected] = useState<number | null>(null);
  const versions = useQuery({
    queryKey: ['passports', passport.id, 'versions'],
    queryFn: () => api<{ items: VersionSummary[] }>(`/passports/${passport.id}/versions`),
  });
  const activity = useQuery({
    queryKey: ['activity', passport.id],
    queryFn: () => api<Page<ActivityEvent>>(`/activity?entityId=${passport.id}&pageSize=50`),
  });
  const detail = useQuery({
    queryKey: ['passports', passport.id, 'versions', selected],
    queryFn: () => api<PassportVersion>(`/passports/${passport.id}/versions/${selected}`),
    enabled: selected !== null,
  });
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-lg">Versiones</h2>
        <QueryView query={versions}>
          {({ items }) => (
            <Table caption="Versiones del pasaporte">
              <thead>
                <tr>
                  <th scope="col">Versión</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Aprobada por</th>
                  <th scope="col">Publicada</th>
                  <th scope="col">Contenido</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.versionNumber}>
                    <th scope="row" className="border-t border-line font-medium">
                      {item.versionNumber}
                    </th>
                    <td>
                      <PassportBadge state={item.status} />
                    </td>
                    <td className="font-mono">{item.reviewedBy ?? ''}</td>
                    <td className="whitespace-nowrap">
                      {item.publishedAt ? formatDateTime(item.publishedAt) : 'Sin publicar'}
                    </td>
                    <td>
                      <Button
                        variant="quiet"
                        small
                        aria-label={`Consultar versión ${item.versionNumber}`}
                        onClick={() => setSelected(item.versionNumber)}
                      >
                        Consultar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </QueryView>
      </section>
      <section>
        <h2 className="mb-3 text-lg">Actividad</h2>
        <QueryView query={activity}>{({ items }) => <ActivityList items={items} />}</QueryView>
      </section>
      <Dialog
        side
        open={selected !== null}
        title={`Versión ${selected}`}
        description="Consultar una versión no cambia lo que muestra el portal."
        onClose={() => setSelected(null)}
      >
        <QueryView query={detail}>
          {(version) => (
            <VersionContent
              version={version}
              template={passport.template}
              references={references}
            />
          )}
        </QueryView>
      </Dialog>
    </div>
  );
}

function VersionContent({
  version,
  template,
  references,
}: {
  version: PassportVersion;
  template: PassportDetail['template'];
  references: References;
}) {
  const filled = template.fields.filter((field) => !isEmptyValue(version.content[field.key]));
  if (filled.length === 0) return <p className="text-sm text-muted">Esta versión está vacía.</p>;
  return (
    <dl className="flex flex-col divide-y divide-line text-sm">
      {filled.map((field) => (
        <div key={field.key} className="py-3 first:pt-0 last:pb-0">
          <dt className="font-medium">{field.label}</dt>
          <dd className="mt-1 leading-relaxed whitespace-pre-line">
            {describeValue(field, version.content[field.key], references)}
          </dd>
          <dd className="mt-1 text-muted">
            {version.publicFields.includes(field.key) ? 'Visible en el portal' : 'Uso interno'}
            {version.fieldSources[field.key] && `. Fuente: ${version.fieldSources[field.key]}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}
