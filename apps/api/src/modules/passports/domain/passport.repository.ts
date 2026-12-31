import type {
  PassportQuery,
  PassportSummary,
  PassportVersion,
  Page,
  VersionSummary,
} from '@traceproduct/contracts';
import type { PassportContent, PassportTemplate, PublicSnapshot } from '@traceproduct/domain';

export interface VersionRecord extends PassportVersion {
  id: string;
  template: PassportTemplate;
}

export interface PassportRecord {
  id: string;
  reference: string;
  product: { id: string; name: string; sku: string; imageReference: string | null };
  variantId: string | null;
  batchId: string | null;
  published: { versionId: string; versionNumber: number; publishedAt: string } | null;
  /** The version with the highest number: the open one if there is any. */
  latest: VersionRecord;
}

export interface PassportTarget {
  productId: string;
  variantId: string | null;
  batchId: string | null;
}

export interface DraftData {
  content: PassportContent;
  publicFields: string[];
  fieldSources: Record<string, string>;
}

/** Everything a passport may point to inside its workspace. */
export interface WorkspaceReferences {
  brand: { name: string; defaultLocale: string };
  materials: Map<string, { name: string }>;
  suppliers: Map<string, { name: string; country: string }>;
  documents: Map<string, { title: string; kind: string }>;
}

export interface PassportRepository {
  list(workspaceId: string, query: PassportQuery): Promise<Page<PassportSummary>>;
  find(workspaceId: string, id: string): Promise<PassportRecord | null>;
  /** Serialises changes to one passport until the surrounding transaction ends. */
  lock(workspaceId: string, id: string): Promise<PassportRecord | null>;
  /** Returns the passport of the target, creating an empty one the first time. */
  ensure(workspaceId: string, target: PassportTarget): Promise<{ id: string; created: boolean }>;
  currentTemplate(workspaceId: string, productId: string): Promise<PassportTemplate>;
  references(workspaceId: string): Promise<WorkspaceReferences>;
  insertDraft(
    passportId: string,
    versionNumber: number,
    template: PassportTemplate,
    draft: DraftData,
    author: string,
  ): Promise<void>;
  /** Saves only if the stored revision is the expected one; returns whether it did. */
  saveDraft(
    versionId: string,
    expectedRevision: number,
    draft: DraftData,
    author: string,
  ): Promise<boolean>;
  linkDocuments(versionId: string, documentIds: readonly string[]): Promise<void>;
  changeStatus(
    versionId: string,
    change: {
      status: 'draft' | 'in_review' | 'approved';
      reviewNote: string | null;
      reviewedBy: string | null;
    },
    author: string,
  ): Promise<void>;
  /** Archives the previous publication and makes this version the current one. */
  publish(
    passport: PassportRecord,
    versionId: string,
    snapshot: PublicSnapshot,
    author: string,
  ): Promise<void>;
  archive(passport: PassportRecord, author: string): Promise<void>;
  versions(passportId: string): Promise<VersionSummary[]>;
  version(passportId: string, versionNumber: number): Promise<VersionRecord | null>;
}
export const PASSPORT_REPOSITORY = Symbol('PassportRepository');
