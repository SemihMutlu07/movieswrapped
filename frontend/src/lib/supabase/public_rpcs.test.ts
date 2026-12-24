import { beforeEach, describe, expect, it, vi } from 'vitest';
import { upsertUserSession } from './sessions';
import { insertFeedback } from './feedback';

// After migration 021 the anon key can only call the RPCs and insert rows; it
// cannot read user_sessions, feedback or analysis_runs back. These tests pin
// that the helpers never touch the tables for reads or updates.

type Call = { kind: 'rpc' | 'from'; name: string; arg: unknown };

let calls: Call[] = [];
let rpcError: unknown = null;
let insertError: unknown = null;
let selectCalls = 0;

const supabaseMock = {
  rpc: (name: string, arg: unknown) => {
    calls.push({ kind: 'rpc', name, arg });
    return Promise.resolve({ data: null, error: rpcError });
  },
  from: (name: string) => {
    calls.push({ kind: 'from', name, arg: null });
    return {
      insert: (payload: unknown) => {
        calls.push({ kind: 'from', name: `${name}.insert`, arg: payload });
        const result = Promise.resolve({ error: insertError });
        return {
          // `.select()` after insert needs SELECT access, which anon no longer has.
          select: () => {
            selectCalls += 1;
            return { single: () => result };
          },
          then: result.then.bind(result),
        };
      },
    };
  },
};

vi.mock('@/lib/supabaseClient', () => ({
  getSupabase: () => supabaseMock,
  safeSupabaseCall: async (fn: () => Promise<unknown>) => fn(),
}));

beforeEach(() => {
  calls = [];
  rpcError = null;
  insertError = null;
  selectCalls = 0;
});

describe('upsertUserSession', () => {
  it('calls the upsert_user_session RPC and never the table', async () => {
    await upsertUserSession({
      session_id: 'sess-1',
      username: 'alice',
      consent: 'accept',
      film_count: 42,
      favorite_genre: 'Drama',
    });

    expect(calls).toEqual([
      {
        kind: 'rpc',
        name: 'upsert_user_session',
        arg: {
          p_session_id: 'sess-1',
          p_username: 'alice',
          p_consent: 'accept',
          p_film_count: 42,
          p_favorite_genre: 'Drama',
        },
      },
    ]);
  });

  it('throws on a Supabase error', async () => {
    rpcError = { message: 'invalid consent' };

    await expect(
      upsertUserSession({
        session_id: 'sess-1',
        username: 'alice',
        consent: 'accept',
        film_count: null,
        favorite_genre: null,
      })
    ).rejects.toMatchObject({ message: 'invalid consent' });
  });
});

describe('insertFeedback', () => {
  it('inserts into feedback without reading the row back', async () => {
    await insertFeedback({
      session_id: 'sess-1',
      username: 'alice',
      message: 'Love it',
    });

    expect(calls).toEqual([
      { kind: 'from', name: 'feedback', arg: null },
      {
        kind: 'from',
        name: 'feedback.insert',
        arg: {
          session_id: 'sess-1',
          username: 'alice',
          contact: null,
          message: 'Love it',
          os: null,
          device_type: null,
        },
      },
    ]);
    expect(selectCalls).toBe(0);
  });

  it('throws on a Supabase error', async () => {
    insertError = { message: 'denied' };

    await expect(
      insertFeedback({ session_id: 'sess-1', username: 'alice', message: 'hi' })
    ).rejects.toMatchObject({ message: 'denied' });
  });
});
