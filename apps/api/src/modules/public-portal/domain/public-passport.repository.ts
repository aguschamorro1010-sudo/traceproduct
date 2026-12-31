import type { Locale, PublicSnapshot } from '@traceproduct/domain';

export interface CurrentPublication {
  passportId: string;
  reference: string;
  version: number;
  publishedAt: string;
  snapshot: PublicSnapshot;
}

/** Can only see the frozen snapshot of the current version, never drafts or workspace data. */
export interface PublicPassportRepository {
  findCurrent(reference: string): Promise<CurrentPublication | null>;
  documentObject(
    id: string,
  ): Promise<{ objectKey: string; contentType: string; fileName: string } | null>;
  recordView(publication: CurrentPublication, source: 'qr' | 'link', locale: Locale): Promise<void>;
}
export const PUBLIC_PASSPORT_REPOSITORY = Symbol('PublicPassportRepository');
