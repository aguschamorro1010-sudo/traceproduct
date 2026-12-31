import type { ProductDocument } from '@traceproduct/contracts';

export interface StoredDocument {
  id: string;
  title: string;
  kind: ProductDocument['kind'];
  fileName: string;
  contentType: string;
  sizeBytes: number;
  objectKey: string;
  createdBy: string;
}

export interface DocumentRepository {
  list(workspaceId: string): Promise<ProductDocument[]>;
  find(workspaceId: string, id: string): Promise<StoredDocument | null>;
  insert(workspaceId: string, document: StoredDocument): Promise<void>;
}
export const DOCUMENT_REPOSITORY = Symbol('DocumentRepository');

/** File types are recognised by content; the declared type and extension are not trusted. */
export function detectDocumentType(content: Buffer): string | null {
  const starts = (...bytes: number[]) => bytes.every((byte, index) => content[index] === byte);
  if (content.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (content.includes(0)) return null;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(content);
    return 'text/plain';
  } catch {
    return null;
  }
}
