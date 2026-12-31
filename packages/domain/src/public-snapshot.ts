import { Percentage } from './percentage.js';
import {
  isCompositionList,
  isEmptyValue,
  resolvePublicFields,
  type LocalizedText,
  type PassportContent,
  type PassportTemplate,
} from './template.js';

/**
 * What the public may see, frozen when a version is published. Later changes to the product,
 * a material or a supplier do not alter it.
 */
export interface PublicSnapshot {
  product: { name: string; brand: string };
  defaultLocale: string;
  imageReference: string | null;
  materials: { name: string; percentage: number; component: string }[];
  manufacturingCountry: string | null;
  details: { key: string; section: string; value: string | LocalizedText }[];
  suppliers: { name: string; country: string }[];
  documents: { id: string; title: string; kind: string }[];
}

export interface SnapshotSource {
  template: PassportTemplate;
  content: PassportContent;
  publicFields: readonly string[];
  product: { name: string; imageReference: string | null };
  brand: { name: string; defaultLocale: string };
  materials: ReadonlyMap<string, { name: string }>;
  suppliers: ReadonlyMap<string, { name: string; country: string }>;
  documents: ReadonlyMap<string, { title: string; kind: string }>;
}

export function buildPublicSnapshot(source: SnapshotSource): PublicSnapshot {
  const { template, content } = source;
  const snapshot: PublicSnapshot = {
    product: { name: source.product.name, brand: source.brand.name },
    defaultLocale: source.brand.defaultLocale,
    imageReference: source.product.imageReference,
    materials: [],
    manufacturingCountry: null,
    details: [],
    suppliers: [],
    documents: [],
  };
  const visible = new Set(resolvePublicFields(template, source.publicFields));

  for (const field of template.fields) {
    const value = content[field.key];
    if (!visible.has(field.key) || isEmptyValue(value)) continue;
    switch (field.type) {
      case 'materialList':
        if (isCompositionList(value)) {
          snapshot.materials = value.map((entry) => ({
            name: source.materials.get(entry.materialId)!.name,
            percentage: Number(Percentage.parse(entry.percentage).toString()),
            component: entry.component,
          }));
        }
        break;
      case 'country':
        snapshot.manufacturingCountry = value as string;
        break;
      case 'supplierList':
        // Only name and country: contact details stay inside the workspace.
        snapshot.suppliers = (value as string[]).map((id) => {
          const { name, country } = source.suppliers.get(id)!;
          return { name, country };
        });
        break;
      case 'documentList':
        snapshot.documents = (value as string[]).map((id) => {
          const { title, kind } = source.documents.get(id)!;
          return { id, title, kind };
        });
        break;
      case 'text':
      case 'richText':
        snapshot.details.push({
          key: field.key,
          section: field.section,
          value: value as string | LocalizedText,
        });
    }
  }
  return snapshot;
}
