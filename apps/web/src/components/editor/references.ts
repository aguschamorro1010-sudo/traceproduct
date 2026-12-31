import type { Material, PassportDetail, ProductDocument, Supplier } from '@traceproduct/contracts';
import {
  buildPublicSnapshot,
  isCompositionList,
  isCountryCode,
  locales,
  Percentage,
  type LocalizedText,
  type PassportContent,
  type TemplateField,
} from '@traceproduct/domain';
import { countryName } from '@/lib/format';
import { localeNames } from '@/lib/portal-text';

export interface References {
  materials: Material[];
  suppliers: Supplier[];
  documents: ProductDocument[];
}

const nameIn = (items: { id: string }[], id: string, key: 'name' | 'title') =>
  (items.find((item) => item.id === id) as Record<string, string> | undefined)?.[key] ??
  'Elemento desconocido';

/** Plain text for comparing two versions of a field. */
export function describeValue(
  field: Pick<TemplateField, 'type'>,
  value: unknown,
  references: References,
): string {
  if (value === undefined || value === null || value === '') return 'Vacío';
  switch (field.type) {
    case 'country':
      return countryName(String(value));
    case 'materialList':
      if (!isCompositionList(value) || value.length === 0) return 'Vacío';
      return value
        .map(
          ({ materialId, percentage, component }) =>
            `${materialId ? nameIn(references.materials, materialId, 'name') : 'Sin material'} ${percentage || '?'} % (${component})`,
        )
        .join('\n');
    case 'supplierList':
    case 'documentList': {
      const ids = value as string[];
      if (ids.length === 0) return 'Vacío';
      return ids
        .map((id) =>
          field.type === 'supplierList'
            ? nameIn(references.suppliers, id, 'name')
            : nameIn(references.documents, id, 'title'),
        )
        .join('\n');
    }
    case 'richText': {
      const localized = value as LocalizedText;
      const texts = locales.flatMap((locale) =>
        localized[locale] ? [[locale, localized[locale]] as const] : [],
      );
      return texts.map(([locale, text]) => `${localeNames[locale]}: ${text}`).join('\n') || 'Vacío';
    }
    default:
      return String(value);
  }
}

/** What the portal would show if this unfinished draft were published now. */
export function buildPreview(
  passport: PassportDetail,
  brand: { name: string; defaultLocale: string },
  content: PassportContent,
  publicFields: string[],
  references: References,
) {
  const index = <T extends { id: string }>(items: T[]) => new Map(items.map((i) => [i.id, i]));
  const materials = index(references.materials);
  const suppliers = index(references.suppliers);
  const documents = index(references.documents);
  const composition = content['fiberComposition'];
  const known = (value: unknown, map: Map<string, unknown>) =>
    Array.isArray(value) ? value.filter((id: string) => map.has(id)) : [];
  const snapshot = buildPublicSnapshot({
    template: passport.template,
    publicFields,
    content: {
      ...content,
      fiberComposition: isCompositionList(composition)
        ? composition.filter(
            (entry) => materials.has(entry.materialId) && Percentage.isValid(entry.percentage),
          )
        : [],
      manufacturingCountry: isCountryCode(String(content['manufacturingCountry'] ?? ''))
        ? content['manufacturingCountry']
        : null,
      suppliers: known(content['suppliers'], suppliers),
      documents: known(content['documents'], documents),
    },
    product: { name: passport.product.name, imageReference: null },
    brand,
    materials,
    suppliers,
    documents,
  });
  return {
    ...snapshot,
    reference: passport.reference,
    version: null,
    publishedAt: null,
    legalNotice: '',
    image: passport.product.imageUrl
      ? { url: passport.product.imageUrl, widths: [320, 640] }
      : null,
    documents: snapshot.documents.map(({ id, title, kind }) => ({
      title,
      kind,
      url: `/api/v1/documents/${id}/content`,
    })),
  };
}
