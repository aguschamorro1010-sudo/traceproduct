import type { Permission, Role } from '@traceproduct/domain';

/** Who acts and in which workspace. Every private use case receives one. */
export interface Actor {
  workspaceId: string;
  reference: string;
}

export interface SessionContext extends Actor {
  name: string;
  role: Role;
  permissions: readonly Permission[];
  workspace: { id: string; name: string; country: string; defaultLocale: string };
}
