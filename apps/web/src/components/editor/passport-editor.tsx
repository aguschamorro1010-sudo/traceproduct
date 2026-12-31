'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { DraftResult, PassportDetail } from '@traceproduct/contracts';
import {
  isCompositionList,
  isEmptyValue,
  templateSections,
  validateContent,
  type FieldIssue,
  type TemplateSection,
} from '@traceproduct/domain';
import {
  Alert,
  Button,
  Checkbox,
  cx,
  Field,
  Icon,
  Input,
  ProgressBar,
  useToast,
} from '@traceproduct/ui';
import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { PassportView } from '@/components/portal/passport-view';
import { api, messageOf } from '@/lib/api';
import { valuesOf, type DraftValues, type SyncState } from '@/lib/draft-sync';
import { formatDateTime, formatTime } from '@/lib/format';
import { sectionLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import { ConflictDialog } from './conflict-dialog';
import { FieldEditor } from './field-editor';
import { buildPreview, type References } from './references';
import { useDraftSync } from './use-draft-sync';

/** A material that was just added is not an error yet, only something to complete. */
function isUnfinishedEntry({ code, index }: FieldIssue, value: unknown): boolean {
  if (code === 'material_required' || code === 'component_required') return true;
  return (
    code === 'invalid_percentage' &&
    index !== undefined &&
    isCompositionList(value) &&
    value[index]?.percentage === ''
  );
}

const panes = [
  { value: 'form', label: 'Editar' },
  { value: 'preview', label: 'Vista previa' },
] as const;

export function PassportEditor({
  passport,
  references,
}: {
  passport: PassportDetail;
  references: References;
}) {
  const { workspace } = useSession();
  const { template } = passport;
  const queryClient = useQueryClient();
  const toast = useToast();
  const [section, setSection] = useState<TemplateSection>('identity');
  const [pane, setPane] = useState<(typeof panes)[number]['value']>('form');
  const [showMissing, setShowMissing] = useState(false);
  const [comparing, setComparing] = useState(true);

  const key = ['passports', 'detail', passport.id];
  const onSaved = useCallback(
    (result: DraftResult) => {
      queryClient.setQueryData<PassportDetail>(['passports', 'detail', passport.id], (current) =>
        current ? { ...current, ...result } : current,
      );
    },
    [queryClient, passport.id],
  );
  const { sync, state } = useDraftSync(passport, onSaved);
  const [backup, setBackup] = useState(() => sync.pendingBackup());
  const form = useForm<DraftValues>({ defaultValues: valuesOf(passport) });
  const { control, reset } = form;
  const values = useWatch({ control }) as DraftValues;

  useEffect(() => {
    // While the person decides about a recovered copy, nothing may overwrite it.
    if (!backup) sync.change(values);
  }, [sync, values, backup]);

  const validation = validateContent(template, values.content, {
    materialIds: new Set(references.materials.map(({ id }) => id)),
    supplierIds: new Set(references.suppliers.map(({ id }) => id)),
    documentIds: new Set(references.documents.map(({ id }) => id)),
  });
  // In the order of the form, so that the person is taken to the first one.
  const pending = template.fields.flatMap(({ key: name }) =>
    [...validation.missing, ...validation.invalid].filter((issue) => issue.field === name),
  );

  const review = useMutation({
    mutationFn: async () => {
      if (!(await sync.flush())) throw new Error('Guarda el borrador antes de solicitar revisión.');
      return api<PassportDetail>(`/passports/${passport.id}/review`, { method: 'POST' });
    },
    onSuccess: async (saved) => {
      queryClient.setQueryData(key, saved);
      await queryClient.invalidateQueries({ queryKey: ['passports'] });
      toast('Revisión solicitada.');
    },
    onError: (error) => toast(messageOf(error), 'danger'),
  });
  const requestReview = () => {
    if (pending.length > 0) {
      setShowMissing(true);
      setPane('form');
      setSection(pending[0]!.section);
      toast('Completa los campos señalados antes de solicitar revisión.', 'warning');
    } else {
      review.mutate();
    }
  };

  const fields = template.fields.filter((field) => field.section === section);
  const editor = (
    <div className="flex flex-col gap-8">
      {fields.map((field) => (
        <div key={field.key} className="flex flex-col gap-4">
          <Controller
            control={control}
            name={`content.${field.key}`}
            render={({ field: { value, onChange } }) => (
              <FieldEditor
                field={field}
                value={value}
                onChange={onChange}
                references={references}
                issues={[
                  ...validation.invalid.filter(
                    (issue) =>
                      issue.field === field.key &&
                      (showMissing || !isUnfinishedEntry(issue, value)),
                  ),
                  ...(showMissing
                    ? validation.missing.filter((issue) => issue.field === field.key)
                    : []),
                ]}
              />
            )}
          />
          <div className="grid gap-4 border-l-2 border-line pl-4 sm:grid-cols-2">
            <Controller
              control={control}
              name={`fieldSources.${field.key}`}
              render={({ field: { value, onChange } }) => (
                <Field
                  label="Fuente del dato"
                  help="Uso interno. Por ejemplo: ficha del proveedor."
                >
                  {(props) => (
                    <Input
                      {...props}
                      maxLength={300}
                      value={value ?? ''}
                      onChange={(event) => onChange(event.target.value)}
                    />
                  )}
                </Field>
              )}
            />
            <Controller
              control={control}
              name="publicFields"
              render={({ field: { value, onChange } }) => (
                <div className="self-end pb-2">
                  <Checkbox
                    label="Mostrar en el portal"
                    help={
                      !field.publishable
                        ? 'Este campo es siempre interno.'
                        : field.required
                          ? 'Los campos obligatorios siempre se muestran.'
                          : undefined
                    }
                    disabled={!field.publishable || field.required}
                    checked={field.publishable && (field.required || value.includes(field.key))}
                    onChange={(event) =>
                      onChange(
                        event.target.checked
                          ? [...value, field.key]
                          : value.filter((item) => item !== field.key),
                      )
                    }
                  />
                </div>
              )}
            />
          </div>
        </div>
      ))}
    </div>
  );
  const preview = (
    <PassportView
      headingLevel={2}
      locale="es"
      passport={buildPreview(passport, workspace, values.content, values.publicFields, references)}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      {passport.version.reviewNote && (
        <Alert tone="warning" title="Se solicitaron cambios">
          {passport.version.reviewNote}
        </Alert>
      )}
      {backup && (
        <Alert
          tone="warning"
          title="Hay cambios que no llegaron a guardarse"
          action={
            <div className="flex gap-2">
              <Button
                small
                onClick={() => {
                  sync.restore(backup);
                  reset(backup.values);
                  setBackup(null);
                }}
              >
                Recuperar cambios
              </Button>
              <Button
                small
                variant="secondary"
                onClick={() => {
                  sync.discardBackup();
                  setBackup(null);
                }}
              >
                Descartar
              </Button>
            </div>
          }
        >
          Se conservaron en este dispositivo el {formatDateTime(backup.savedAt)}.
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-surface p-4">
        <div className="w-full sm:w-64">
          <p className="mb-2 text-sm">
            {validation.progress.completed} de {validation.progress.total} campos completos
          </p>
          <ProgressBar
            label="Campos completos"
            value={validation.progress.completed}
            max={validation.progress.total}
          />
        </div>
        <SaveStatus state={state} onCompare={() => setComparing(true)} />
        <div className="flex gap-2">
          <Button
            variant="secondary"
            loading={state.phase === 'saving'}
            onClick={() => void sync.flush()}
          >
            Guardar
          </Button>
          <Button loading={review.isPending} onClick={requestReview}>
            Solicitar revisión
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[12rem_minmax(0,1fr)] xl:grid-cols-[12rem_minmax(0,1fr)_22rem]">
        <nav aria-label="Secciones del pasaporte">
          <ul className="relative flex gap-1 overflow-x-auto pb-1 lg:flex-col">
            {templateSections.map((name) => {
              const own = template.fields.filter((field) => field.section === name);
              const hasIssue =
                validation.invalid.some((issue) => issue.section === name) ||
                validation.missing.some((issue) => issue.section === name);
              const complete = own.every((field) => !isEmptyValue(values.content[field.key]));
              return (
                <li key={name}>
                  <button
                    type="button"
                    aria-current={name === section ? 'true' : undefined}
                    onClick={() => {
                      setSection(name);
                      setPane('form');
                    }}
                    className={cx(
                      'flex min-h-10 w-full items-center justify-between gap-2 rounded-control px-3 text-sm whitespace-nowrap',
                      name === section
                        ? 'bg-primary-dark font-medium text-surface'
                        : 'hover:bg-line/60',
                    )}
                  >
                    {sectionLabels[name]}
                    {hasIssue ? (
                      <>
                        <Icon name="warning" size={16} />
                        <span className="sr-only">(pendiente)</span>
                      </>
                    ) : complete ? (
                      <>
                        <Icon name="check" size={16} />
                        <span className="sr-only">(completa)</span>
                      </>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <section
          aria-label={sectionLabels[section]}
          className="min-w-0 rounded-card border border-line bg-surface p-4 sm:p-6"
        >
          <div role="group" aria-label="Modo del editor" className="mb-6 flex gap-2 xl:hidden">
            {panes.map(({ value, label }) => (
              <Button
                key={value}
                small
                variant={pane === value ? 'primary' : 'secondary'}
                aria-pressed={pane === value}
                onClick={() => setPane(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          {/* One form only: two copies would repeat every label for a screen reader. */}
          <div className={cx(pane === 'preview' && 'hidden xl:block')}>
            <h2 className="mb-6 text-xl">{sectionLabels[section]}</h2>
            {editor}
          </div>
          {pane === 'preview' && <div className="xl:hidden">{preview}</div>}
        </section>

        <aside aria-label="Vista previa del portal" className="sticky top-6 hidden xl:block">
          <p className="mb-2 text-sm text-muted">Así se verá en el teléfono</p>
          <div
            tabIndex={0}
            role="region"
            aria-label="Vista previa"
            className="max-h-[calc(100dvh-6rem)] overflow-y-auto"
          >
            {preview}
          </div>
        </aside>
      </div>

      {state.phase === 'conflict' && comparing && (
        <ConflictDialog
          key={state.current.version.revision}
          conflict={state}
          template={template}
          references={references}
          onClose={() => setComparing(false)}
          onResolve={(merged) => {
            reset(merged);
            void sync.resolve(merged).then((saved) => {
              if (saved) toast('Cambios combinados y guardados.');
              setComparing(true);
            });
          }}
        />
      )}
    </div>
  );
}

function SaveStatus({ state, onCompare }: { state: SyncState; onCompare: () => void }) {
  const content = {
    saved: () => (
      <>
        <Icon name="checkCircle" size={18} className="text-success" />
        {state.phase === 'saved' && state.at
          ? `Guardado a las ${formatTime(state.at)}`
          : 'Todo está guardado'}
      </>
    ),
    pending: () => (
      <>
        <Icon name="edit" size={18} className="text-muted" /> Cambios sin guardar
      </>
    ),
    saving: () => (
      <>
        <Icon name="clock" size={18} className="text-info" /> Guardando
      </>
    ),
    offline: () => (
      <>
        <Icon name="offline" size={18} className="text-warning" /> Sin conexión. Tus cambios están
        en este dispositivo y se enviarán al volver.
      </>
    ),
    conflict: () => (
      <>
        <Icon name="warning" size={18} className="text-danger" /> Hay una versión más reciente
        <Button small variant="secondary" onClick={onCompare}>
          Comparar cambios
        </Button>
      </>
    ),
    rejected: () => (
      <>
        <Icon name="warning" size={18} className="text-danger" /> No se guardó:{' '}
        {state.phase === 'rejected' && state.message}
      </>
    ),
  }[state.phase];
  return (
    <div
      role="status"
      className="flex w-full items-center gap-2 text-sm sm:w-auto sm:flex-1 sm:flex-wrap"
    >
      {content()}
    </div>
  );
}
