import type { DraftResult } from '@traceproduct/contracts';
import { canonicalJson, type PassportContent } from '@traceproduct/domain';
import { ApiError, ConnectionError, messageOf } from './api';

export interface DraftValues {
  content: PassportContent;
  publicFields: string[];
  fieldSources: Record<string, string>;
}

export interface DraftBackup {
  values: DraftValues;
  base: DraftValues;
  revision: number;
  savedAt: string;
}

export type SyncState =
  | { phase: 'saved'; at: string | null }
  | { phase: 'pending' }
  | { phase: 'saving' }
  | { phase: 'offline' }
  | { phase: 'conflict'; base: DraftValues; mine: DraftValues; current: DraftResult }
  | { phase: 'rejected'; message: string };

export interface DraftSyncOptions {
  initial: DraftValues;
  revision: number;
  save: (values: DraftValues, expectedRevision: number) => Promise<DraftResult>;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  storageKey: string;
  onSaved?: (result: DraftResult) => void;
  delayMs?: number;
  retryMs?: number;
}

const same = (a: DraftValues, b: DraftValues) => canonicalJson(a) === canonicalJson(b);

/** Array order does not matter for public fields; the server returns them in template order. */
const normalise = (values: DraftValues): DraftValues => ({
  content: Object.fromEntries(Object.entries(values.content).filter(([, v]) => v !== undefined)),
  publicFields: [...values.publicFields].sort(),
  fieldSources: Object.fromEntries(Object.entries(values.fieldSources).filter(([, v]) => v)),
});

export const valuesOf = ({ version }: Pick<DraftResult, 'version'>): DraftValues => ({
  content: version.content,
  publicFields: version.publicFields,
  fieldSources: version.fieldSources,
});

/**
 * Autosave for one draft. It sends one request at a time with the revision it last saw, keeps
 * a local copy of anything not confirmed by the server, and stops on a conflict until a person
 * resolves it.
 */
export class DraftSync {
  private state: SyncState = { phase: 'saved', at: null };
  private base: DraftValues;
  private values: DraftValues;
  private revision: number;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<boolean> | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly options: DraftSyncOptions) {
    this.base = this.values = normalise(options.initial);
    this.revision = options.revision;
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  readonly getState = (): SyncState => this.state;

  /** Changes left behind by a session that could not save them. */
  pendingBackup(): DraftBackup | null {
    try {
      const text = this.options.storage.getItem(this.options.storageKey);
      const backup = text ? (JSON.parse(text) as DraftBackup) : null;
      return backup && !same(backup.values, this.base) ? backup : null;
    } catch {
      return null;
    }
  }

  /** Continues from a backup. If the server moved on meanwhile, saving reports a conflict. */
  restore(backup: DraftBackup): void {
    this.base = backup.base;
    this.revision = backup.revision;
    this.change(backup.values);
  }

  discardBackup(): void {
    this.options.storage.removeItem(this.options.storageKey);
  }

  change(next: DraftValues): void {
    const values = normalise(next);
    if (same(values, this.values)) return;
    this.values = values;
    this.writeBackup();
    if (this.state.phase === 'conflict') {
      this.set({ ...this.state, mine: values });
      return;
    }
    if (this.state.phase !== 'offline') this.set({ phase: 'pending' });
    this.schedule(this.options.delayMs ?? 1200);
  }

  /** Saves now. Resolves to true when the server has everything. */
  async flush(): Promise<boolean> {
    clearTimeout(this.timer);
    if (this.running) await this.running;
    if (this.state.phase === 'conflict') return false;
    if (same(this.values, this.base)) {
      if (this.state.phase !== 'saved') this.confirm(null);
      return true;
    }
    this.running = this.send();
    const saved = await this.running;
    this.running = undefined;
    return saved;
  }

  /** Saves what the person chose, on top of the revision that caused the conflict. */
  async resolve(merged: DraftValues): Promise<boolean> {
    if (this.state.phase !== 'conflict') return false;
    this.base = normalise(valuesOf(this.state.current));
    this.revision = this.state.current.version.revision;
    this.values = normalise(merged);
    this.set({ phase: 'pending' });
    this.writeBackup();
    return this.flush();
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.listeners.clear();
  }

  private async send(): Promise<boolean> {
    const sent = this.values;
    this.set({ phase: 'saving' });
    try {
      const result = await this.options.save(sent, this.revision);
      this.base = sent;
      this.revision = result.version.revision;
      this.options.onSaved?.(result);
      if (same(this.values, sent)) {
        this.confirm(result.version.updatedAt);
        return true;
      }
      // Something was typed while the request was travelling.
      this.writeBackup();
      this.set({ phase: 'pending' });
      this.schedule(this.options.delayMs ?? 1200);
      return false;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'revision_conflict') {
        const { current } = error.details as { current: DraftResult };
        this.set({ phase: 'conflict', base: this.base, mine: this.values, current });
      } else if (error instanceof ConnectionError || (error as ApiError).status >= 500) {
        this.set({ phase: 'offline' });
        this.schedule(this.options.retryMs ?? 5000);
      } else {
        this.set({ phase: 'rejected', message: messageOf(error) });
      }
      return false;
    }
  }

  private confirm(at: string | null): void {
    this.discardBackup();
    this.set({ phase: 'saved', at });
  }

  private schedule(delay: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), delay);
  }

  private writeBackup(): void {
    const backup: DraftBackup = {
      values: this.values,
      base: this.base,
      revision: this.revision,
      savedAt: new Date().toISOString(),
    };
    try {
      this.options.storage.setItem(this.options.storageKey, JSON.stringify(backup));
    } catch {
      // Private browsing or a full disk: autosave to the server still works.
    }
  }

  private set(state: SyncState): void {
    this.state = state;
    for (const listener of this.listeners) listener();
  }
}
