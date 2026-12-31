import { locales, type Locale, type LocalizedText } from '@traceproduct/domain';

export const localeNames: Record<Locale, string> = {
  es: 'Español',
  en: 'English',
  pt: 'Português',
};

export const isLocale = (value: string | undefined): value is Locale =>
  (locales as readonly (string | undefined)[]).includes(value);

/** Picks the first supported language of an Accept-Language header. */
export function preferredLocale(header: string | null, fallback: string): Locale {
  for (const part of (header ?? '').split(',')) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLocale(code)) return code;
  }
  return isLocale(fallback) ? fallback : 'es';
}

export function localize(
  value: string | LocalizedText,
  locale: Locale,
  fallback: string,
): { text: string; locale: string } | null {
  if (typeof value === 'string') return { text: value, locale: fallback };
  for (const candidate of [locale, fallback, ...locales] as Locale[]) {
    const text = value[candidate]?.trim();
    if (text) return { text, locale: candidate };
  }
  return null;
}

/** Common fibre names, which brands write in their own language. Others appear as written. */
const fibres: Record<string, Record<'en' | 'pt', string>> = {
  algodón: { en: 'Cotton', pt: 'Algodão' },
  'algodón orgánico': { en: 'Organic cotton', pt: 'Algodão orgânico' },
  poliéster: { en: 'Polyester', pt: 'Poliéster' },
  'poliéster reciclado': { en: 'Recycled polyester', pt: 'Poliéster reciclado' },
  lino: { en: 'Linen', pt: 'Linho' },
  lana: { en: 'Wool', pt: 'Lã' },
  elastano: { en: 'Elastane', pt: 'Elastano' },
};
export const fibreName = (name: string, locale: Locale): string =>
  locale === 'es' ? name : (fibres[name.toLowerCase()]?.[locale] ?? name);

interface PortalText {
  language: string;
  composition: string;
  main: string;
  madeIn: string;
  declared: string;
  suppliers: string;
  documents: string;
  download: string;
  version: (version: number, date: string) => string;
  fallback: string;
  notice: string;
  sections: Record<string, string>;
}

export const portalText: Record<Locale, PortalText> = {
  es: {
    language: 'Idioma',
    composition: 'Composición',
    main: 'Principal',
    madeIn: 'Fabricación',
    declared: 'Origen declarado por la marca',
    suppliers: 'Proveedores',
    documents: 'Documentos',
    download: 'Descargar',
    version: (version, date) => `Versión ${version}, publicada el ${date}`,
    fallback: 'Este texto no está disponible en español.',
    notice:
      'Contenido de demostración con datos ficticios. No constituye una certificación de cumplimiento del Reglamento (UE) 2024/1781 ni de otras normas.',
    sections: {
      commercialDescription: 'Descripción',
      fabricWeight: 'Tejido',
      manufacturingNotes: 'Cómo se fabrica',
      careInstructions: 'Cuidado',
      repairInstructions: 'Reparación',
      recyclingInstructions: 'Reciclaje y fin de vida',
    },
  },
  en: {
    language: 'Language',
    composition: 'Composition',
    main: 'Main fabric',
    madeIn: 'Made in',
    declared: 'Origin declared by the brand',
    suppliers: 'Suppliers',
    documents: 'Documents',
    download: 'Download',
    version: (version, date) => `Version ${version}, published on ${date}`,
    fallback: 'This text is not available in English.',
    notice:
      'Demonstration content with fictional data. It does not certify compliance with Regulation (EU) 2024/1781 or any other rule.',
    sections: {
      commercialDescription: 'Description',
      fabricWeight: 'Fabric',
      manufacturingNotes: 'How it is made',
      careInstructions: 'Care',
      repairInstructions: 'Repair',
      recyclingInstructions: 'Recycling and end of life',
    },
  },
  pt: {
    language: 'Idioma',
    composition: 'Composição',
    main: 'Principal',
    madeIn: 'Fabrico',
    declared: 'Origem declarada pela marca',
    suppliers: 'Fornecedores',
    documents: 'Documentos',
    download: 'Transferir',
    version: (version, date) => `Versão ${version}, publicada em ${date}`,
    fallback: 'Este texto não está disponível em português.',
    notice:
      'Conteúdo de demonstração com dados fictícios. Não constitui uma certificação de conformidade com o Regulamento (UE) 2024/1781 nem com outras normas.',
    sections: {
      commercialDescription: 'Descrição',
      fabricWeight: 'Tecido',
      manufacturingNotes: 'Como é fabricado',
      careInstructions: 'Cuidados',
      repairInstructions: 'Reparação',
      recyclingInstructions: 'Reciclagem e fim de vida',
    },
  },
};
