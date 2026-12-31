'use client';

import type { Locale } from '@traceproduct/domain';
import { useEffect, useRef } from 'react';

/** Counts one view per page load, without cookies or identifiers. */
export function ViewBeacon({
  reference,
  source,
  locale,
}: {
  reference: string;
  source: 'qr' | 'link';
  locale: Locale;
}) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    navigator.sendBeacon(
      `/api/v1/public/passports/${reference}/views`,
      new Blob([JSON.stringify({ source, locale })], { type: 'application/json' }),
    );
  }, [reference, source, locale]);
  return null;
}
