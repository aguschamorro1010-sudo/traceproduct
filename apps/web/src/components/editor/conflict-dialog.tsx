'use client';

import {
  diffDrafts,
  mergeDrafts,
  type FieldDifference,
  type PassportTemplate,
} from '@traceproduct/domain';
import { Button, cx, Dialog, DialogActions } from '@traceproduct/ui';
import { useState } from 'react';
import { valuesOf, type DraftValues, type SyncState } from '@/lib/draft-sync';
import { describeValue, type References } from './references';

type Conflict = Extract<SyncState, { phase: 'conflict' }>;
const PUBLIC = '$publicFields';
const SOURCES = '$fieldSources';
/** Required fields are always public: the API adds them, so they are never a choice. */
const flatten = (
  { content, publicFields, fieldSources }: DraftValues,
  template: PassportTemplate,
) => ({
  ...content,
  [PUBLIC]: template.fields
    .filter((field) => !field.required && publicFields.includes(field.key))
    .map((field) => field.key),
  [SOURCES]: fieldSources,
});

/**
 * Shows only the fields that differ. If one side changed a field, that side is preselected;
 * if both did, the person has to choose before saving.
 */
export function ConflictDialog({
  conflict,
  template,
  references,
  onResolve,
  onClose,
}: {
  conflict: Conflict;
  template: PassportTemplate;
  references: References;
  onResolve: (values: DraftValues) => void;
  onClose: () => void;
}) {
  const mine = flatten(conflict.mine, template);
  const theirs = flatten(valuesOf(conflict.current), template);
  const differences = diffDrafts(flatten(conflict.base, template), mine, theirs);
  const [choices, setChoices] = useState<Record<string, 'mine' | 'theirs'>>({});
  const choiceOf = ({ field, changedBy }: FieldDifference) =>
    choices[field] ?? (changedBy === 'both' ? undefined : changedBy);
  const undecided = differences.filter((difference) => !choiceOf(difference)).length;

  const labelOf = (key: string) =>
    key === PUBLIC
      ? 'Campos visibles en el portal'
      : key === SOURCES
        ? 'Fuentes de los datos'
        : (template.fields.find((field) => field.key === key)?.label ?? key);
  const describe = (key: string, value: unknown) => {
    if (key === PUBLIC) return (value as string[]).map(labelOf).join('\n') || 'Ninguno';
    if (key === SOURCES) {
      const sources = Object.entries(value as Record<string, string>);
      return sources.map(([name, source]) => `${labelOf(name)}: ${source}`).join('\n') || 'Vacío';
    }
    const field = template.fields.find((candidate) => candidate.key === key);
    return field ? describeValue(field, value, references) : String(value);
  };
  const resolve = () => {
    const decided = Object.fromEntries(
      differences.map((difference) => [difference.field, choiceOf(difference)!]),
    );
    const {
      [PUBLIC]: publicFields,
      [SOURCES]: fieldSources,
      ...content
    } = mergeDrafts(theirs, mine, decided);
    onResolve({
      content,
      publicFields: publicFields as string[],
      fieldSources: fieldSources as Record<string, string>,
    });
  };

  return (
    <Dialog
      open
      wide
      title="Hay una versión más reciente de este borrador"
      description={`${conflict.current.version.updatedBy} guardó cambios mientras editabas. Elige qué conservar en cada campo.`}
      onClose={onClose}
    >
      <div className="flex flex-col gap-4">
        {differences.length === 0 && (
          <p className="text-sm">Ambas versiones tienen el mismo contenido.</p>
        )}
        {differences.map((difference) => {
          const { field, changedBy } = difference;
          return (
            <fieldset key={field} className="rounded-card border border-line p-4">
              <legend className="px-1 font-medium">{labelOf(field)}</legend>
              <p className="mb-3 text-sm text-muted">
                {changedBy === 'both'
                  ? 'Cambió en los dos lados: elige uno.'
                  : changedBy === 'mine'
                    ? 'Solo lo cambiaste tú.'
                    : 'Solo cambió en la versión reciente.'}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {(['mine', 'theirs'] as const).map((side) => (
                  <label
                    key={side}
                    className={cx(
                      'flex cursor-pointer items-start gap-2 rounded-control border p-3 text-sm',
                      choiceOf(difference) === side
                        ? 'border-primary bg-primary/5'
                        : 'border-control',
                    )}
                  >
                    <input
                      type="radio"
                      name={`conflict-${field}`}
                      checked={choiceOf(difference) === side}
                      onChange={() => setChoices({ ...choices, [field]: side })}
                      className="mt-0.5 size-4 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block font-medium">
                        {side === 'mine' ? 'Tu cambio' : 'Versión reciente'}
                      </span>
                      <span className="block break-words whitespace-pre-line">
                        {describe(field, difference[side])}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      <DialogActions>
        {undecided > 0 && (
          <p className="mr-auto self-center text-sm text-warning">
            {undecided === 1
              ? 'Falta 1 campo por decidir.'
              : `Faltan ${undecided} campos por decidir.`}
          </p>
        )}
        <Button variant="secondary" onClick={onClose}>
          Seguir editando
        </Button>
        <Button disabled={undecided > 0} onClick={resolve}>
          Guardar combinación
        </Button>
      </DialogActions>
    </Dialog>
  );
}
