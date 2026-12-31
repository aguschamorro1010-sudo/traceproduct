'use client';

import type { PassportDetail, SaveDraftInput, DraftResult } from '@traceproduct/contracts';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';
import { DraftSync, valuesOf } from '@/lib/draft-sync';

export function useDraftSync(passport: PassportDetail, onSaved: (result: DraftResult) => void) {
  const [sync] = useState(
    () =>
      new DraftSync({
        initial: valuesOf(passport),
        revision: passport.version.revision,
        storage: window.localStorage,
        storageKey: `traceproduct:draft:${passport.id}:${passport.version.versionNumber}`,
        save: (values, expectedRevision) =>
          api<DraftResult>(`/passports/${passport.id}/draft`, {
            method: 'PATCH',
            json: { ...values, expectedRevision } satisfies SaveDraftInput,
          }),
        onSaved,
      }),
  );
  const state = useSyncExternalStore(sync.subscribe, sync.getState);

  useEffect(() => {
    const resume = () => void sync.flush();
    window.addEventListener('online', resume);
    return () => {
      window.removeEventListener('online', resume);
      // Leaving the editor: send what is left. The local copy covers a failed request.
      void sync.flush();
    };
  }, [sync]);

  const unsaved = state.phase !== 'saved';
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  return { sync, state };
}
