import type { Overview, Views } from '@traceproduct/contracts';

export interface AnalyticsReader {
  overview(workspaceId: string): Promise<Overview>;
  views(workspaceId: string, days: number): Promise<Views>;
}
export const ANALYTICS_READER = Symbol('AnalyticsReader');
