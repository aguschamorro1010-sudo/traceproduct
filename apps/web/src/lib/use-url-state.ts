'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

/** Filters live in the address, so they survive a reload and can be shared. */
export function useUrlState() {
  const router = useRouter();
  const pathname = usePathname();
  const parameters = useSearchParams();
  const update = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(parameters);
      if (!('page' in changes)) next.delete('page');
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [parameters, pathname, router],
  );
  return [parameters, update] as const;
}
