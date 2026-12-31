export type CircuitState = 'closed' | 'open' | 'half_open';

export interface CircuitSnapshot {
  state: CircuitState;
  consecutiveFailures: number;
  /** When an open circuit accepts its next probe. */
  nextAttemptAt: Date | null;
}

export interface CircuitPolicy {
  failureThreshold: number;
  cooldownMs: number;
}

export const closedCircuit: CircuitSnapshot = {
  state: 'closed',
  consecutiveFailures: 0,
  nextAttemptAt: null,
};

export type CircuitDecision =
  { allowed: true; snapshot: CircuitSnapshot } | { allowed: false; retryAt: Date };

/**
 * An open circuit lets exactly one probe through after the cool-down. The probe pushes
 * `nextAttemptAt` forward, so a worker that dies mid-probe cannot leave it stuck half-open.
 */
export function requestCall(
  snapshot: CircuitSnapshot,
  policy: CircuitPolicy,
  now: Date,
): CircuitDecision {
  if (snapshot.state === 'closed') return { allowed: true, snapshot };
  if (snapshot.nextAttemptAt && snapshot.nextAttemptAt > now) {
    return { allowed: false, retryAt: snapshot.nextAttemptAt };
  }
  return {
    allowed: true,
    snapshot: {
      ...snapshot,
      state: 'half_open',
      nextAttemptAt: new Date(now.getTime() + policy.cooldownMs),
    },
  };
}

export function recordFailure(
  snapshot: CircuitSnapshot,
  policy: CircuitPolicy,
  now: Date,
): CircuitSnapshot {
  const consecutiveFailures = snapshot.consecutiveFailures + 1;
  if (snapshot.state === 'half_open' || consecutiveFailures >= policy.failureThreshold) {
    return {
      state: 'open',
      consecutiveFailures,
      nextAttemptAt: new Date(now.getTime() + policy.cooldownMs),
    };
  }
  return { state: 'closed', consecutiveFailures, nextAttemptAt: null };
}
