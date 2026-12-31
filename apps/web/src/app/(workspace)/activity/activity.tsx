'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ActivityEvent, Page } from '@traceproduct/contracts';
import { PageHeader, Pagination } from '@traceproduct/ui';
import { ActivityList } from '@/components/activity-list';
import { QueryView } from '@/components/query-view';
import { api } from '@/lib/api';
import { useUrlState } from '@/lib/use-url-state';

export function Activity() {
  const [parameters, update] = useUrlState();
  const page = parameters.get('page') ?? '1';
  const activity = useQuery({
    queryKey: ['activity', page],
    queryFn: () => api<Page<ActivityEvent>>(`/activity?page=${page}`),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title="Actividad"
        description="Quién cambió, revisó, aprobó y publicó cada versión."
      />
      <QueryView query={activity}>
        {(data) => (
          <div className="flex flex-col gap-4">
            <ActivityList items={data.items} />
            <Pagination {...data} onChange={(next) => update({ page: String(next) })} />
          </div>
        )}
      </QueryView>
    </>
  );
}
