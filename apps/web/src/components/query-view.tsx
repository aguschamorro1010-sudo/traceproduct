'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { Alert, Button, LoadingBlock } from '@traceproduct/ui';
import type { ReactNode } from 'react';
import { messageOf } from '@/lib/api';

/** Loading, error with retry, and data: the three states of every query on screen. */
export function QueryView<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return (
      <Alert
        tone="danger"
        title="No se pudo cargar la información"
        action={
          <Button variant="secondary" small onClick={() => void query.refetch()}>
            Reintentar
          </Button>
        }
      >
        {messageOf(query.error)}
      </Alert>
    );
  }
  return <LoadingBlock />;
}
