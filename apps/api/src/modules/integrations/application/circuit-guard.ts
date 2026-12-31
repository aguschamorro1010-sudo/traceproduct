import {
  closedCircuit,
  recordFailure,
  requestCall,
  type CircuitPolicy,
} from '@traceproduct/domain';
import type { ConnectionRepository } from '../domain/job.repository.js';

export class CircuitOpenError extends Error {
  constructor(readonly retryAt: Date) {
    super('El circuito está abierto: se esperará antes de volver a llamar al servicio.');
  }
}

/** Wraps calls to an external system with the circuit stored for that connection. */
export class CircuitGuard {
  constructor(
    private readonly connections: ConnectionRepository,
    private readonly policy: CircuitPolicy,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async call<T>(workspaceId: string, system: string, work: () => Promise<T>): Promise<T> {
    const decision = await this.connections.updateCircuit(workspaceId, system, (current) => {
      const result = requestCall(current, this.policy, this.now());
      return { next: result.allowed ? result.snapshot : current, result };
    });
    if (!decision.allowed) throw new CircuitOpenError(decision.retryAt);
    try {
      const value = await work();
      await this.connections.updateCircuit(workspaceId, system, () => ({
        next: closedCircuit,
        result: undefined,
        outcome: 'success',
      }));
      return value;
    } catch (error) {
      await this.connections.updateCircuit(workspaceId, system, (current) => ({
        next: recordFailure(current, this.policy, this.now()),
        result: undefined,
        outcome: { error: error instanceof Error ? error.message : String(error) },
      }));
      throw error;
    }
  }
}
