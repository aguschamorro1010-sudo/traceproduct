import { validateComposition, type CompositionEntry } from './composition.js';
import { isCountryCode } from './country.js';

export const locales = ['es', 'en', 'pt'] as const;
export type Locale = (typeof locales)[number];

export const templateSections = [
  'identity',
  'characteristics',
  'materials',
  'manufacturing',
  'suppliers',
  'documents',
  'care',
  'repair',
  'endOfLife',
] as const;
export type TemplateSection = (typeof templateSections)[number];

export type TemplateFieldType =
  'materialList' | 'country' | 'richText' | 'text' | 'supplierList' | 'documentList';

export interface TemplateField {
  key: string;
  type: TemplateFieldType;
  required: boolean;
  section: TemplateSection;
  label: string;
  help?: string;
  /** Whether the field may ever be shown on the public portal. */
  publishable: boolean;
}

export interface PassportTemplate {
  category: string;
  schemaVersion: string;
  fields: TemplateField[];
}

/** Localised plain text. It never carries HTML. */
export type LocalizedText = Partial<Record<Locale, string>>;
export type PassportContent = Record<string, unknown>;

export interface FieldIssue {
  field: string;
  section: TemplateSection;
  code: string;
  message: string;
  index?: number;
}

export interface TemplateReferences {
  materialIds: ReadonlySet<string>;
  supplierIds: ReadonlySet<string>;
  documentIds: ReadonlySet<string>;
}

export interface TemplateValidation {
  /** Problems with what was typed. */
  invalid: FieldIssue[];
  /** Required fields that are still empty. */
  missing: FieldIssue[];
  progress: { completed: number; total: number };
}

/**
 * Issues that make a draft impossible to store. Everything else, such as a composition that
 * does not add up yet, is saved and reported so that autosave never blocks unfinished work.
 */
const structuralCodes = new Set([
  'unknown_field',
  'invalid_type',
  'invalid_text',
  'too_long',
  'invalid_country',
  'unknown_material',
  'unknown_supplier',
  'unknown_document',
]);
export const isStructuralIssue = (issue: FieldIssue): boolean => structuralCodes.has(issue.code);

const TEXT_LIMIT = 5000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (isRecord(value)) return Object.values(value).every(isEmptyValue);
  return false;
}

/** Template 1.0 rules. The template is a product decision, not a certified legal checklist. */
export function validateContent(
  template: PassportTemplate,
  content: PassportContent,
  references: TemplateReferences,
): TemplateValidation {
  const invalid: FieldIssue[] = [];
  const missing: FieldIssue[] = [];
  let completed = 0;

  const known = new Set(template.fields.map((field) => field.key));
  for (const key of Object.keys(content)) {
    if (!known.has(key)) {
      invalid.push({
        field: key,
        section: 'identity',
        code: 'unknown_field',
        message: `El campo «${key}» no pertenece a la plantilla ${template.category} ${template.schemaVersion}.`,
      });
    }
  }

  for (const field of template.fields) {
    const value = content[field.key];
    if (isEmptyValue(value)) {
      if (field.required) {
        missing.push({
          field: field.key,
          section: field.section,
          code: 'required',
          message: `Completa «${field.label}».`,
        });
      }
      continue;
    }
    const issues = validateField(field, value, references);
    if (issues.length === 0) completed += 1;
    invalid.push(...issues);
  }
  return { invalid, missing, progress: { completed, total: template.fields.length } };
}

function validateField(
  field: TemplateField,
  value: unknown,
  references: TemplateReferences,
): FieldIssue[] {
  const issue = (code: string, message: string, index?: number): FieldIssue => ({
    field: field.key,
    section: field.section,
    code,
    message,
    ...(index === undefined ? {} : { index }),
  });

  switch (field.type) {
    case 'text':
      if (typeof value !== 'string') return [issue('invalid_type', 'Escribe un texto.')];
      return value.length > TEXT_LIMIT ? [issue('too_long', 'El texto es demasiado largo.')] : [];
    case 'country':
      return typeof value === 'string' && isCountryCode(value)
        ? []
        : [issue('invalid_country', 'Selecciona un país válido.')];
    case 'richText': {
      const valid =
        isRecord(value) &&
        Object.entries(value).every(
          ([locale, text]) =>
            (locales as readonly string[]).includes(locale) &&
            typeof text === 'string' &&
            text.length <= TEXT_LIMIT,
        );
      return valid ? [] : [issue('invalid_text', 'Revisa el texto y sus idiomas.')];
    }
    case 'materialList': {
      if (!isCompositionList(value)) return [issue('invalid_type', 'La composición no es válida.')];
      const unknown = value.flatMap((entry, index) =>
        !entry.materialId || references.materialIds.has(entry.materialId)
          ? []
          : [issue('unknown_material', 'Selecciona un material del catálogo.', index)],
      );
      return [
        ...unknown,
        ...validateComposition(value).map((found) => issue(found.code, found.message, found.index)),
      ];
    }
    case 'supplierList':
      return checkIds(value, references.supplierIds, (index) =>
        issue('unknown_supplier', 'El proveedor no existe en este espacio de trabajo.', index),
      );
    case 'documentList':
      return checkIds(value, references.documentIds, (index) =>
        issue('unknown_document', 'El documento no existe en este espacio de trabajo.', index),
      );
  }
}

function checkIds(
  value: unknown,
  known: ReadonlySet<string>,
  issue: (index?: number) => FieldIssue,
): FieldIssue[] {
  if (!Array.isArray(value)) return [issue()];
  return value.flatMap((id, index) =>
    typeof id === 'string' && known.has(id) ? [] : [issue(index)],
  );
}

export function isCompositionList(value: unknown): value is CompositionEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        isRecord(entry) &&
        typeof entry['materialId'] === 'string' &&
        typeof entry['percentage'] === 'string' &&
        typeof entry['component'] === 'string',
    )
  );
}

/** Required publishable fields are always public; the rest are opt-in. */
export function resolvePublicFields(
  template: PassportTemplate,
  selected: readonly string[],
): string[] {
  return template.fields
    .filter((field) => field.publishable && (field.required || selected.includes(field.key)))
    .map((field) => field.key);
}
