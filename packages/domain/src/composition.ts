import { ruleViolation } from './errors.js';
import { Percentage } from './percentage.js';

export interface CompositionEntry {
  materialId: string;
  /** Part of the garment: main fabric, lining, trim. Each part adds up to 100 %. */
  component: string;
  percentage: string;
}

export interface CompositionIssue {
  code:
    | 'composition_empty'
    | 'invalid_percentage'
    | 'duplicate_material'
    | 'composition_total'
    | 'component_required'
    | 'material_required';
  message: string;
  index?: number;
  component?: string;
  total?: string;
}

export function validateComposition(entries: readonly CompositionEntry[]): CompositionIssue[] {
  if (entries.length === 0) {
    return [{ code: 'composition_empty', message: 'Agrega al menos un material.' }];
  }
  const issues: CompositionIssue[] = [];
  const byComponent = new Map<string, Percentage[]>();
  const incomplete = new Set<string>();
  const seen = new Set<string>();

  entries.forEach((entry, index) => {
    const component = entry.component.trim();
    if (!component) {
      issues.push({ code: 'component_required', message: 'Indica la parte de la prenda.', index });
      return;
    }
    const key = `${component.toLowerCase()}|${entry.materialId}`;
    if (!entry.materialId) {
      issues.push({
        code: 'material_required',
        message: 'Selecciona un material.',
        index,
        component,
      });
    } else if (seen.has(key)) {
      issues.push({
        code: 'duplicate_material',
        message: `El material se repite en «${component}».`,
        index,
        component,
      });
    }
    seen.add(key);
    if (!Percentage.isValid(entry.percentage)) {
      incomplete.add(component);
      issues.push({
        code: 'invalid_percentage',
        message: 'Usa un porcentaje entre 0 y 100 con hasta 3 decimales.',
        index,
        component,
      });
      return;
    }
    byComponent.set(component, [
      ...(byComponent.get(component) ?? []),
      Percentage.parse(entry.percentage),
    ]);
  });

  for (const [component, values] of byComponent) {
    const total = Percentage.sum(values);
    if (!incomplete.has(component) && !total.equals(Percentage.HUNDRED)) {
      issues.push({
        code: 'composition_total',
        message: `La composición de «${component}» suma ${total.toString()} % y debe sumar 100 %.`,
        component,
        total: total.toString(),
      });
    }
  }
  return issues;
}

export interface NamedShare {
  name: string;
  percentage: string;
}

/** Reads the CSV and ERP notation "Algodón 80%; Poliéster 20%". */
export function parseCompositionText(text: string): NamedShare[] {
  return text
    .split(/[;|]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = /^(.+?)\s*[: ]\s*(\d{1,3}(?:[.,]\d{1,3})?)\s*%$/.exec(part);
      if (!match) {
        throw ruleViolation(
          'invalid_composition_text',
          `No se pudo leer «${part}». Usa el formato «Algodón 80%; Poliéster 20%».`,
        );
      }
      return {
        name: match[1]!.trim(),
        percentage: Percentage.parse(match[2]!.replace(',', '.')).toString(),
      };
    });
}
