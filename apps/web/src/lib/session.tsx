'use client';

import { useQuery } from '@tanstack/react-query';
import type { Session } from '@traceproduct/contracts';
import type { Permission } from '@traceproduct/domain';
import { createContext, useContext } from 'react';
import { api } from './api';

export const SessionContext = createContext<Session | null>(null);

export const useSessionQuery = () =>
  useQuery({ queryKey: ['session'], queryFn: () => api<Session>('/session'), staleTime: 60_000 });

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs the workspace layout');
  return session;
}

/** Hides what the profile cannot do. The API makes the same check on every request. */
export const useCan = (permission: Permission): boolean =>
  useSession().permissions.includes(permission);
