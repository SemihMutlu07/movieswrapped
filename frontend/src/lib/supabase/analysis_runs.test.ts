import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildSummaryForPersistence, finishAnalysis, getSinefilPercentile } from './analysis_runs';

// Supabase client is mocked at module level; the helpers use it via getSupabase().
vi.mock('@/lib/supabaseClient', () => ({
  getSupabase: () => supabaseMock,
  safeSupabaseCall: async (fn: () => unknown) => fn(),
}));

let capturedRpc: { fn: string; args: Record<string, unknown> } | null = null;
let rpcResponse: { data: unknown; error: unknown } = { data: null, error: null };
const supabaseMock = {
  rpc: (fn: string, args: Record<string, unknown>) => {
    capturedRpc = { fn, args };
    return Promise.resolve(rpcResponse);
  },
  from: () => {
    throw new Error('table access is closed; the site must use the public RPCs');
  },
};

beforeEach(() => {
  capturedRpc = null;
  rpcResponse = { data: null, error: null };
});

describe('buildSummaryForPersistence', () => {
  it('persists only allowlisted aggregate result fields', () => {
    const summary = buildSummaryForPersistence({
      total_films: 42,
      average_rating: 3.8,
      total_countries: 12,
      top_genres: [
        { name: 'Drama', count: 20, films: ['Secret Film'] },
        { name: 'Comedy', count: 10 },
      ],
      top_directors: [{ name: 'Director', count: 4, films: [{ title: 'Private Title' }] }],
      sinefil_meter: {
        score: 73,
        type: 'Explorer',
        model_version: 'cine_v2',
        breakdown: { geography: 10 },
      },
      cinematic_persona: { persona: 'The Explorer', description: 'Sensitive prose' },
      all_films: [{ title: 'Private Title', rating: 5 }],
      rated_films: [{ title: 'Another Private Title' }],
      review_analysis: {
        reviews: [{ title: 'Private Title', text: 'Private review', likers: ['person'] }],
        total_reviews: 4,
        reviews_with_text: 3,
        total_words_written: 120,
        avg_review_length_words: 40,
        longest_review: { title: 'Private Title', length: 80, unit: 'words' },
      },
      scraped_username: 'alice',
      profile_avatar_url: 'https://example.test/avatar.jpg',
    });

    expect(summary.details).toEqual(
      expect.objectContaining({
        total_films: 42,
        average_rating: 3.8,
        total_countries: 12,
        top_genres: [
          { name: 'Drama', count: 20 },
          { name: 'Comedy', count: 10 },
        ],
        top_directors: [{ name: 'Director', count: 4 }],
        sinefil_meter: { score: 73, type: 'Explorer', model_version: 'cine_v2' },
        cinematic_persona: { persona: 'The Explorer' },
        review_metrics: {
          total_reviews: 4,
          reviews_with_text: 3,
          total_words_written: 120,
          avg_review_length_words: 40,
          longest_review: { length: 80, unit: 'words' },
          reviews: [{ title: 'Private Title' }],
        },
      }),
    );
    expect(summary.details).not.toHaveProperty('all_films');
    expect(summary.details).not.toHaveProperty('rated_films');
    expect(summary.details).not.toHaveProperty('review_analysis');
    expect(summary.details).not.toHaveProperty('scraped_username');
    expect(summary.details).not.toHaveProperty('profile_avatar_url');
    expect(summary.schema_version).toBe('results_v2_aggregate');
    expect(JSON.stringify(summary)).toContain('Private Title');
    expect(JSON.stringify(summary)).not.toContain('Private review');
    expect(JSON.stringify(summary)).not.toContain('Secret Film');
    expect(JSON.stringify(summary)).not.toContain('Another Private Title');
    expect(JSON.stringify(summary)).not.toContain('Sensitive prose');
  });

  it('persists slim review titles without bodies when scalars are missing', () => {
    const summary = buildSummaryForPersistence({
      total_films: 2,
      review_analysis: {
        reviews: [{ title: 'Private Title', text: 'Private review', likers: ['person'] }],
      },
    });
    expect(summary.details).toEqual(
      expect.objectContaining({
        review_metrics: { reviews: [{ title: 'Private Title' }] },
      }),
    );
    expect(JSON.stringify(summary)).not.toContain('Private review');
    expect(JSON.stringify(summary)).not.toMatch(/"likers"/);
  });
});

describe('finishAnalysis', () => {
  it('calls finish_analysis_run with task_id, error_code and analysis_version', async () => {
    const summary = buildSummaryForPersistence({
      total_films: 5,
      sinefil_meter: { score: 60, type: 'Explorer', model_version: 'cine_v2' },
    });

    await finishAnalysis({
      id: 'run-1',
      session_id: 'sess-1',
      ok: true,
      task_id: 'task-123',
      summary,
    });

    expect(capturedRpc?.fn).toBe('finish_analysis_run');
    expect(capturedRpc?.args).toMatchObject({
      p_id: 'run-1',
      p_session_id: 'sess-1',
      p_ok: true,
      p_task_id: 'task-123',
      p_error_code: null,
      p_analysis_version: 'cine_v2',
      p_summary: summary,
    });
  });

  it('passes a null analysis_version when the summary lacks model_version', async () => {
    await finishAnalysis({
      id: 'run-2',
      session_id: 'sess-1',
      ok: false,
      error_message: 'boom',
      error_code: 'scrape_failed',
    });

    // The RPC keeps the existing column value on null (coalesce), so the DB default stays.
    expect(capturedRpc?.args).toMatchObject({
      p_ok: false,
      p_error_code: 'scrape_failed',
      p_analysis_version: null,
    });
  });
});

describe('getSinefilPercentile', () => {
  it('reads the percentile from the sinefil_percentile RPC', async () => {
    rpcResponse = { data: 72, error: null };

    await expect(getSinefilPercentile(60)).resolves.toBe(72);
    expect(capturedRpc).toEqual({ fn: 'sinefil_percentile', args: { p_score: 60 } });
  });

  it('returns null when the RPC returns no number or fails', async () => {
    rpcResponse = { data: null, error: null };
    await expect(getSinefilPercentile(60)).resolves.toBeNull();

    rpcResponse = { data: null, error: { message: 'denied' } };
    await expect(getSinefilPercentile(60)).resolves.toBeNull();
  });
});
