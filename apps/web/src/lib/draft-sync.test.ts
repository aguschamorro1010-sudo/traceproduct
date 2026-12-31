import type { DraftResult } from '@traceproduct/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, ConnectionError } from './api';
import { DraftSync, type DraftValues } from './draft-sync';

const values = (country: string): DraftValues => ({
  content: { manufacturingCountry: country },
  publicFields: [],
  fieldSources: {},
});
const result = (revision: number, draft: DraftValues) =>
  ({ version: { revision, updatedAt: '2026-12-20T10:30:00Z', ...draft } }) as DraftResult;

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const start = (
  save: (draft: DraftValues, revision: number) => Promise<DraftResult>,
  storage = memory(),
  revision = 1,
) =>
  new DraftSync({
    initial: values('PT'),
    revision,
    save,
    storage,
    storageKey: 'draft',
    delayMs: 100,
    retryMs: 500,
  });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('DraftSync', () => {
  it('groups quick changes into one request and sends the expected revision', async () => {
    const save = vi.fn(async (draft: DraftValues, revision: number) => result(revision + 1, draft));
    const sync = start(save);
    sync.change(values('ES'));
    sync.change(values('FR'));
    expect(sync.getState().phase).toBe('pending');
    await vi.advanceTimersByTimeAsync(100);
    expect(save.mock.calls).toEqual([[values('FR'), 1]]);
    expect(sync.getState()).toEqual({ phase: 'saved', at: '2026-12-20T10:30:00Z' });
    expect(sync.pendingBackup()).toBeNull();
  });

  it('does not send anything when nothing changed', async () => {
    const save = vi.fn();
    const sync = start(save);
    sync.change(values('PT'));
    expect(await sync.flush()).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it('sends what was typed during a request in a second one', async () => {
    const save = vi.fn(
      (draft: DraftValues, revision: number) =>
        new Promise<DraftResult>((resolve) =>
          setTimeout(() => resolve(result(revision + 1, draft)), 300),
        ),
    );
    const sync = start(save);
    sync.change(values('ES'));
    await vi.advanceTimersByTimeAsync(200);
    sync.change(values('FR'));
    await vi.advanceTimersByTimeAsync(2000);
    expect(save.mock.calls).toEqual([
      [values('ES'), 1],
      [values('FR'), 2],
    ]);
    expect(sync.getState().phase).toBe('saved');
  });

  it('keeps a local copy while offline and resumes by itself', async () => {
    const storage = memory();
    const save = vi
      .fn(async (draft: DraftValues, revision: number) => result(revision + 1, draft))
      .mockRejectedValueOnce(new ConnectionError());
    const sync = start(save, storage);
    sync.change(values('ES'));
    await vi.advanceTimersByTimeAsync(100);
    expect(sync.getState().phase).toBe('offline');
    expect(start(save, storage).pendingBackup()?.values).toEqual(values('ES'));
    await vi.advanceTimersByTimeAsync(500);
    expect(sync.getState().phase).toBe('saved');
    expect(storage.getItem('draft')).toBeNull();
  });

  it('stops on a conflict and saves the resolution over the newer revision', async () => {
    const current = result(7, values('IT'));
    const save = vi
      .fn(async (draft: DraftValues, revision: number) => result(revision + 1, draft))
      .mockRejectedValueOnce(new ApiError(409, 'revision_conflict', 'x', { current }));
    const sync = start(save);
    sync.change(values('ES'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(sync.getState()).toMatchObject({
      phase: 'conflict',
      base: values('PT'),
      mine: values('ES'),
    });
    expect(await sync.flush()).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    expect(await sync.resolve(values('ES'))).toBe(true);
    expect(save).toHaveBeenLastCalledWith(values('ES'), 7);
  });

  it('detects a conflict when an old backup is restored', async () => {
    const storage = memory();
    const offline = start(() => Promise.reject(new ConnectionError()), storage);
    offline.change(values('ES'));
    const save = vi.fn(() =>
      Promise.reject(
        new ApiError(409, 'revision_conflict', 'x', { current: result(4, values('IT')) }),
      ),
    );
    const sync = start(save, storage, 4);
    sync.restore(sync.pendingBackup()!);
    await vi.advanceTimersByTimeAsync(100);
    expect(save).toHaveBeenCalledWith(values('ES'), 1);
    expect(sync.getState().phase).toBe('conflict');
  });
});
