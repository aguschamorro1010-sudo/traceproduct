import type { Integration, Job, SimulationMode } from '@traceproduct/contracts';
import type { CircuitSnapshot } from '@traceproduct/domain';

export interface JobRecord {
  id: string;
  workspaceId: string;
  type: Job['type'];
  payload: { format?: 'products_csv' | 'passports_json' };
  createdBy: string;
}

export interface JobResult {
  processedItems: number;
  failedItems: number;
  file?: { key: string; name: string; type: string };
}

export interface JobRepository {
  list(workspaceId: string): Promise<Job[]>;
  find(workspaceId: string, id: string): Promise<Job | null>;
  resultFile(
    workspaceId: string,
    id: string,
  ): Promise<{ key: string; name: string; type: string } | null>;
  hasActive(workspaceId: string, type: Job['type']): Promise<boolean>;
  insert(job: JobRecord): Promise<void>;
  requeueFailed(workspaceId: string, id: string): Promise<boolean>;
  start(id: string, attempt: number): Promise<JobRecord | null>;
  /** The circuit is open: the job sleeps until the next probe. */
  wait(id: string, until: Date): Promise<void>;
  complete(id: string, result: JobResult): Promise<void>;
  interrupt(id: string, status: 'queued' | 'failed', error: string): Promise<void>;
  stale(): Promise<string[]>;
}
export const JOB_REPOSITORY = Symbol('JobRepository');

export interface ConnectionRepository {
  list(workspaceId: string): Promise<Integration[]>;
  setMode(workspaceId: string, system: string, mode: SimulationMode): Promise<boolean>;
  /**
   * Reads the circuit, lets `change` decide the next state and stores it while holding a row
   * lock, so several workers share one circuit.
   */
  updateCircuit<T>(
    workspaceId: string,
    system: string,
    change: (current: CircuitSnapshot) => {
      next: CircuitSnapshot;
      result: T;
      outcome?: { error: string } | 'success';
    },
  ): Promise<T>;
  linkExternal(
    workspaceId: string,
    system: string,
    externalId: string,
    productId: string,
  ): Promise<void>;
}
export const CONNECTION_REPOSITORY = Symbol('ConnectionRepository');

export interface CatalogReader {
  publications(workspaceId: string): Promise<{ reference: string; productName: string }[]>;
  publicContents(workspaceId: string): Promise<unknown[]>;
}
