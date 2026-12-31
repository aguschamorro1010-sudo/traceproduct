'use client';

import {
  locales,
  Percentage,
  type CompositionEntry,
  type FieldIssue,
  type Locale,
  type LocalizedText,
  type TemplateField,
} from '@traceproduct/domain';
import {
  Button,
  Checkbox,
  cx,
  Field,
  Icon,
  IconButton,
  Input,
  Select,
  Textarea,
} from '@traceproduct/ui';
import { useState } from 'react';
import { DocumentUploadDialog } from '@/components/document-upload';
import { countryName, countryOptions } from '@/lib/format';
import { documentKindLabels } from '@/lib/labels';
import { localeNames } from '@/lib/portal-text';
import { useCan } from '@/lib/session';
import type { References } from './references';

interface EditorProps {
  field: TemplateField;
  value: unknown;
  onChange: (value: unknown) => void;
  issues: FieldIssue[];
  references: References;
}

/** One control per field type, so a new template needs no new screens. */
export function FieldEditor(props: EditorProps) {
  const { field, value, onChange, issues } = props;
  const error = issues[0]?.message;
  switch (field.type) {
    case 'text':
      return (
        <Field label={field.label} help={field.help} required={field.required} error={error}>
          {(control) => (
            <Input
              {...control}
              value={(value as string | undefined) ?? ''}
              onChange={(event) => onChange(event.target.value)}
            />
          )}
        </Field>
      );
    case 'country':
      return (
        <Field label={field.label} help={field.help} required={field.required} error={error}>
          {(control) => (
            <Select
              {...control}
              value={(value as string | undefined) ?? ''}
              onChange={(event) => onChange(event.target.value || undefined)}
            >
              <option value="">Selecciona un país</option>
              {countryOptions.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      );
    case 'richText':
      return <LocalizedEditor {...props} />;
    case 'materialList':
      return <CompositionEditor {...props} />;
    case 'supplierList':
      return (
        <Choices
          {...props}
          empty="Crea proveedores en Materiales para poder seleccionarlos."
          options={props.references.suppliers.map(({ id, name, country }) => ({
            id,
            label: name,
            detail: countryName(country),
          }))}
        />
      );
    case 'documentList':
      return <DocumentChoices {...props} />;
  }
}

function LocalizedEditor({ field, value, onChange, issues }: EditorProps) {
  const [locale, setLocale] = useState<Locale>('es');
  const texts = (value ?? {}) as LocalizedText;
  return (
    <Field
      label={field.label}
      required={field.required}
      error={issues[0]?.message}
      help={
        <span className="flex flex-wrap items-center gap-2">
          {field.help}
          <span role="group" aria-label={`Idioma de ${field.label}`} className="flex gap-1">
            {locales.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={locale === option}
                onClick={() => setLocale(option)}
                className={cx(
                  'inline-flex min-h-7 items-center gap-1 rounded-control border px-2 text-xs',
                  locale === option
                    ? 'border-primary bg-primary text-surface'
                    : 'border-control bg-surface text-ink',
                )}
              >
                {localeNames[option]}
                {texts[option]?.trim() && (
                  <>
                    <Icon name="check" size={12} />
                    <span className="sr-only">(escrito)</span>
                  </>
                )}
              </button>
            ))}
          </span>
        </span>
      }
    >
      {(control) => (
        <Textarea
          {...control}
          lang={locale}
          rows={4}
          value={texts[locale] ?? ''}
          onChange={(event) => {
            const { [locale]: _previous, ...others } = texts;
            const next = event.target.value ? { ...others, [locale]: event.target.value } : others;
            onChange(Object.keys(next).length ? next : undefined);
          }}
        />
      )}
    </Field>
  );
}

function CompositionEditor({ field, value, onChange, issues, references }: EditorProps) {
  const entries = (value as CompositionEntry[] | undefined) ?? [];
  const update = (index: number, change: Partial<CompositionEntry>) =>
    onChange(entries.map((entry, i) => (i === index ? { ...entry, ...change } : entry)));
  const issueAt = (index: number, codes: string[]) =>
    issues.find((issue) => issue.index === index && codes.includes(issue.code))?.message;
  const general = issues.filter((issue) => issue.index === undefined);
  const components = [...new Set(entries.map((entry) => entry.component))];
  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      <legend className="text-sm font-medium">
        {field.label}
        {field.required && <span className="font-normal text-muted"> (obligatorio)</span>}
      </legend>
      <p className="text-sm text-muted">{field.help}</p>
      {entries.map((entry, index) => (
        <div
          key={index}
          role="group"
          aria-label={`Material ${index + 1}`}
          className="grid grid-cols-[minmax(0,1fr)_4rem_2.5rem] items-start gap-3 rounded-card border border-line p-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_7rem_2.5rem]"
        >
          <Field
            label="Material"
            className="col-span-2 sm:col-span-1"
            error={issueAt(index, ['material_required', 'unknown_material', 'duplicate_material'])}
          >
            {(control) => (
              <Select
                {...control}
                value={entry.materialId}
                onChange={(event) => update(index, { materialId: event.target.value })}
              >
                <option value="">Selecciona</option>
                {references.materials.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <IconButton
            label={`Quitar material ${index + 1}`}
            icon="trash"
            className="mt-6 sm:order-last"
            onClick={() => {
              const rest = entries.filter((_, i) => i !== index);
              onChange(rest.length ? rest : undefined);
            }}
          />
          <Field label="Parte" error={issueAt(index, ['component_required'])}>
            {(control) => (
              <Input
                {...control}
                value={entry.component}
                onChange={(event) => update(index, { component: event.target.value })}
              />
            )}
          </Field>
          <Field
            label="Porcentaje"
            className="col-span-2 sm:col-span-1"
            error={issueAt(index, ['invalid_percentage'])}
          >
            {(control) => (
              <Input
                {...control}
                inputMode="decimal"
                className="tabular-nums"
                value={entry.percentage}
                onChange={(event) =>
                  update(index, { percentage: event.target.value.replace(',', '.').trim() })
                }
              />
            )}
          </Field>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          icon="plus"
          onClick={() =>
            onChange([
              ...entries,
              {
                materialId: '',
                percentage: '',
                component: entries.at(-1)?.component ?? 'Principal',
              },
            ])
          }
        >
          Agregar material
        </Button>
        <ul aria-live="polite" className="text-sm">
          {components.map((component) => {
            const total = Percentage.sum(
              entries
                .filter((entry) => entry.component === component)
                .filter((entry) => Percentage.isValid(entry.percentage))
                .map((entry) => Percentage.parse(entry.percentage)),
            );
            const complete = total.equals(Percentage.HUNDRED);
            return (
              <li key={component} className="flex items-center gap-2">
                <Icon
                  name={complete ? 'checkCircle' : 'warning'}
                  size={16}
                  className={complete ? 'text-success' : 'text-warning'}
                />
                Total {component}:{' '}
                <span className="font-semibold tabular-nums">{total.toString()} %</span>
              </li>
            );
          })}
        </ul>
      </div>
      {general.map((issue) => (
        <p key={issue.message} className="flex items-start gap-1 text-sm text-danger">
          <Icon name="warning" size={16} className="mt-0.5" />
          {issue.message}
        </p>
      ))}
    </fieldset>
  );
}

function Choices({
  field,
  value,
  onChange,
  issues,
  options,
  empty,
}: EditorProps & { options: { id: string; label: string; detail: string }[]; empty: string }) {
  const selected = (value as string[] | undefined) ?? [];
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="text-sm font-medium">{field.label}</legend>
      <p className="text-sm text-muted">{field.help}</p>
      {options.length === 0 && <p className="text-sm">{empty}</p>}
      {options.map(({ id, label, detail }) => (
        <Checkbox
          key={id}
          label={label}
          help={detail}
          checked={selected.includes(id)}
          onChange={(event) => {
            const next = event.target.checked
              ? [...selected, id]
              : selected.filter((item) => item !== id);
            onChange(next.length ? next : undefined);
          }}
        />
      ))}
      {issues[0] && <p className="text-sm text-danger">{issues[0].message}</p>}
    </fieldset>
  );
}

function DocumentChoices(props: EditorProps) {
  const [uploading, setUploading] = useState(false);
  const canUpload = useCan('document:write');
  const selected = (props.value as string[] | undefined) ?? [];
  return (
    <div className="flex flex-col items-start gap-4">
      <Choices
        {...props}
        empty="Todavía no hay documentos en tu empresa."
        options={props.references.documents.map(({ id, title, kind }) => ({
          id,
          label: title,
          detail: documentKindLabels[kind],
        }))}
      />
      {canUpload && (
        <Button variant="secondary" icon="plus" onClick={() => setUploading(true)}>
          Subir documento
        </Button>
      )}
      <DocumentUploadDialog
        open={uploading}
        onClose={() => setUploading(false)}
        onUploaded={({ id }) => {
          setUploading(false);
          props.onChange([...selected, id]);
        }}
      />
    </div>
  );
}
