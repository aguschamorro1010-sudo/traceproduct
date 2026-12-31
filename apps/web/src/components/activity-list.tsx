import type { ActivityEvent } from '@traceproduct/contracts';
import { EmptyState } from '@traceproduct/ui';
import Link from 'next/link';
import { formatDateTime } from '@/lib/format';
import { eventLabels } from '@/lib/labels';

const links: Record<string, (id: string) => string> = {
  passport: (id) => `/passports/${id}`,
  product: (id) => `/products/${id}`,
  import: (id) => `/imports/${id}`,
};

export function ActivityList({ items }: { items: ActivityEvent[] }) {
  if (items.length === 0) return <EmptyState title="Todavía no hay actividad" />;
  return (
    <ol className="divide-y divide-line rounded-card border border-line bg-surface">
      {items.map((item) => {
        const name = typeof item.details['name'] === 'string' ? item.details['name'] : null;
        const note = typeof item.details['note'] === 'string' ? item.details['note'] : null;
        const link = links[item.entityType]?.(item.entityId);
        return (
          <li key={item.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 p-4 text-sm">
            <div className="min-w-0">
              <p>
                <span className="font-medium">{item.actorName ?? item.actorReference}</span>{' '}
                {eventLabels[item.event] ?? item.event}{' '}
                {name &&
                  (link ? (
                    <Link href={link} className="text-primary-dark underline underline-offset-4">
                      {name}
                    </Link>
                  ) : (
                    name
                  ))}
                {item.version && `, versión ${item.version}`}
              </p>
              {note && <p className="mt-1 text-muted">«{note}»</p>}
            </div>
            <time dateTime={item.occurredAt} className="whitespace-nowrap text-muted">
              {formatDateTime(item.occurredAt)}
            </time>
          </li>
        );
      })}
    </ol>
  );
}
