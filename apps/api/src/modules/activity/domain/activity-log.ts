import type { ActivityEvent, Page } from '@traceproduct/contracts';
import type { Actor } from '../../../shared/actor.js';

export interface ActivityRecord {
  event: `${string}.${string}`;
  entityType: 'passport' | 'product' | 'import' | 'document' | 'material' | 'supplier' | 'job';
  entityId: string;
  version?: number;
  details?: Record<string, unknown>;
}

export interface ActivityLog {
  record(actor: Actor, activity: ActivityRecord): Promise<void>;
  /**
   * Autosave would fill the history, so consecutive edits of a version by the same person
   * within ten minutes extend one entry instead of adding more.
   */
  recordEdit(actor: Actor, activity: ActivityRecord & { fields: string[] }): Promise<void>;
  list(
    workspaceId: string,
    query: { page: number; pageSize: number; entityId?: string | undefined },
  ): Promise<Page<ActivityEvent>>;
}

export const ACTIVITY_LOG = Symbol('ActivityLog');
