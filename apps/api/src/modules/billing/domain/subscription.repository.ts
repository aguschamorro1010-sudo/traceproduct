import type { Subscription } from '@traceproduct/contracts';

export interface SubscriptionRepository {
  find(workspaceId: string): Promise<Pick<Subscription, 'planCode' | 'usage'>>;
  change(workspaceId: string, planCode: Subscription['planCode']): Promise<void>;
}
export const SUBSCRIPTION_REPOSITORY = Symbol('SubscriptionRepository');
