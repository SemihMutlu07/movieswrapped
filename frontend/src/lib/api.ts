export interface LetterboxdStats {
  total_films?: number;
  total_countries?: number;
  average_rating?: number;
  favorite_genre?: { name: string; count: number } | null;
  analysis_period?: AnalysisPeriodMetadata;
  scraped_username?: string;
  [key: string]: unknown;
}

export type AnalysisPeriod = 'month' | 'year' | 'lifetime';

export interface AnalysisPeriodMetadata {
  key: AnalysisPeriod;
  start_date: string | null;
  end_date: string | null;
}

export interface ScrapeProfileResult {
  status: string;
  stats: LetterboxdStats;
  task_id?: string;
  queue_wait_ms?: number;
  cached?: boolean;
}

export type ScrapeTraceEvent = {
  stage?: string;
  message?: string;
  metrics?: Record<string, unknown>;
  elapsed_seconds?: number;
};

export type ScrapeProgress = {
  stage?: string;
  message?: string;
  trace_events?: ScrapeTraceEvent[];
  queue_position?: number | null;
  eta_seconds?: number | null;
  queue_wait_ms?: number | null;
};

export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8000').replace(/\/$/, '');

/**
 * Gap between profile-scrape progress polls.
 * Backend PROGRESS_RATE_LIMIT allows one tab at this cadence for the whole
 * 60s window (150 polls) plus headroom. Do not poll faster without raising it.
 */
export const SCRAPE_POLL_INTERVAL_MS = 400;

export function isLetterboxdExportFilename(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith('.csv')
    || lower.endsWith('.zip')
    || lower.endsWith('-utc')
    || /^letterboxd-.+-utc(?:\.zip)?$/i.test(name)
  );
}

export function isLetterboxdZipFilename(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith('.zip') || lower.endsWith('-utc') || /^letterboxd-.+-utc(?:\.zip)?$/i.test(name);
}

export async function fileLooksLikeZip(file: File): Promise<boolean> {
  if (isLetterboxdZipFilename(file.name)) return true;
  const header = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  return header.length >= 2 && header[0] === 0x50 && header[1] === 0x4b;
}

const ERROR_CODE_HINTS: Record<string, string> = {
  missing_required_files: 'The upload did not contain Letterboxd CSV files. Export from letterboxd.com/settings/data and upload the ZIP.',
  corrupt_zip: 'The ZIP file could not be read. Re-download the export from Letterboxd.',
  unsafe_archive: 'The ZIP structure was not recognized. Re-download the export from Letterboxd and upload the original file.',
  task_not_found: 'The analysis job expired or the server restarted. Upload again.',
  scraper_unavailable: 'All available scraper slots are full. Try again in 30–60 seconds or use ZIP upload for a guaranteed result.',
  scrape_blocked: 'Letterboxd blocked the scrape request (bot detection / cloud IP). Use ZIP upload instead.',
  user_not_found: 'Letterboxd returned a 404 for this username, or the profile is private. Double-check spelling and that the profile is public.',
  scrape_timeout: 'The scrape did not finish within the timeout. It may be stuck or overloaded. Try again.',
};

export { ERROR_CODE_HINTS };

function isNetworkFailure(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (!(error instanceof Error)) return false;
  if (error.name === 'AbortError') return true;
  return /Failed to fetch|NetworkError|ECONNREFUSED|Unable to connect|Network error/i.test(error.message);
}

export function handleApiError(error: unknown, context: string): Error {
  const code = error instanceof Error && 'code' in error ? (error as { code?: string }).code : undefined;
  const rawMessage = error instanceof Error ? error.message : String(error);
  const hint = code ? ERROR_CODE_HINTS[code] : undefined;
  const network = isNetworkFailure(error);

  // ponytail: Failed to fetch is expected when the backend is down; console.error pops the Next overlay
  if (!network) {
    console.error(`[API Error] ${context}:`, rawMessage, { code, hint, error, context });
  }

  if (error instanceof Error) {
    if (network) {
      const err = new Error(`Network error: Unable to connect to ${context}. Failed to fetch.`);
      (err as { code?: string }).code = code || 'backend_unreachable';
      return err;
    }
    if (code) return error;
    return error;
  }
  const err = new Error(`Unexpected error in ${context}: ${rawMessage}`);
  if (code) (err as { code?: string }).code = code;
  return err;
}

async function parseApiFailure(r: Response, context: string, fallbackMessage: string): Promise<Error & { code?: string }> {
  let detail = '';
  let code: string | undefined;
  let fullBody: unknown;
  try {
    fullBody = await r.json();
    if (typeof fullBody === 'object' && fullBody !== null) {
      const body = fullBody as Record<string, unknown>;
      const bodyDetail = body.detail;
      if (typeof bodyDetail === 'string') {
        detail = bodyDetail;
      } else if (bodyDetail && typeof bodyDetail === 'object') {
        const obj = bodyDetail as Record<string, unknown>;
        detail = String(obj.message || obj.error_code || '');
        code = typeof obj.error_code === 'string' ? obj.error_code : undefined;
      }
      if (!detail && typeof body.message === 'string') detail = body.message;
      if (!code && typeof body.error_code === 'string') code = body.error_code;
    }
  } catch {
    // body wasn't JSON
  }
  const err = new Error(detail || `${fallbackMessage} (HTTP ${r.status})`) as Error & { code?: string };
  if (code) err.code = code;
  console.error(`[API Error] ${context} failed`, { status: r.status, code, detail, hint: code ? ERROR_CODE_HINTS[code] : undefined, body: fullBody, url: r.url });
  return err;
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function pollTask<T = { status: string; stats: LetterboxdStats }>(
  taskId: string,
  pollToken: string,
  opts: { intervalMs?: number; timeoutMs?: number; onProgress?: (p: ScrapeProgress) => void; signal?: AbortSignal } = {},
): Promise<T> {
  const intervalMs = opts.intervalMs ?? 2000;
  const timeoutMs = opts.timeoutMs ?? 600_000;
  const deadline = Date.now() + timeoutMs;
  const signal = opts.signal;

  while (Date.now() < deadline) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const r = await fetch(`${API_BASE}/api/progress/${taskId}`, {
      method: 'GET',
      headers: { Accept: 'application/json', 'X-Task-Token': pollToken },
      signal,
    });

    if (!r.ok) {
      if (r.status === 404) {
        let likelyServerRestart = false;
        try {
          const body = await r.json();
          likelyServerRestart = Boolean(body?.detail?.likely_server_restart);
        } catch {
          // ignore
        }
        throw new Error(
          likelyServerRestart
            ? 'The server restarted while your analysis was running. Please try again.'
            : 'Task not found or expired.',
        );
      }
      // A 429 is the progress bucket, not a failed scrape. Wait out Retry-After
      // and keep polling so one burst does not abort a multi-minute job.
      if (r.status === 429) {
        const retryAfter = Number(r.headers.get('Retry-After'));
        const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 60_000)
          : Math.max(intervalMs, 1000);
        await wait(waitMs, signal);
        continue;
      }
      throw new Error(`Progress poll failed: ${r.status}`);
    }

    const task = await r.json();

    if (task.status === 'done') {
      const result = task.result;
      if (!result) throw new Error('Analysis returned no result');
      if (result.status === 'error') throw new Error(result.detail || 'Analysis failed');
      const payload = result as T & { queue_wait_ms?: number; cached?: boolean };
      if (typeof task.queue_wait_ms === 'number' && payload.queue_wait_ms == null) {
        payload.queue_wait_ms = task.queue_wait_ms;
      }
      if (task.cached === true) payload.cached = true;
      return payload as T;
    }

    if (task.status === 'failed') {
      const error = new Error(task.error || 'Analysis failed on the server');
      if (task.error_code) {
        (error as Error & { code?: string; error_code?: string }).code = task.error_code;
        (error as Error & { code?: string; error_code?: string }).error_code = task.error_code;
      }
      throw error;
    }

    opts.onProgress?.({
      stage: task.stage,
      message: task.message,
      trace_events: task.trace_events,
      queue_position: typeof task.queue_position === 'number' ? task.queue_position : null,
      eta_seconds: typeof task.eta_seconds === 'number' ? task.eta_seconds : null,
      queue_wait_ms: typeof task.queue_wait_ms === 'number' ? task.queue_wait_ms : null,
    });

    await wait(intervalMs, signal);
  }

  throw new Error('Analysis timed out after 10 minutes');
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export async function analyzeFiles(
  formData: FormData,
  opts: { signal?: AbortSignal } = {},
): Promise<{ status: string; stats: LetterboxdStats; task_id?: string }> {
  const url = `${API_BASE}/api/analyze`;
  const signal = opts.signal;
  try {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (!formData || formData.entries().next().done) {
      throw new Error('No files provided for analysis');
    }

    const r = await fetch(url, { method: 'POST', body: formData, signal });
    if (!r.ok) {
      throw await parseApiFailure(r, 'file analysis', `analyze ${r.status}`);
    }

    const data = await r.json();
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (data && data.task_id) {
      const result = await pollTask<{ status: string; stats: LetterboxdStats }>(data.task_id, data.poll_token, { signal });
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      return { ...result, task_id: data.task_id };
    }
    if (!data || data.status === 'error') {
      throw new Error(data?.detail || 'Analysis failed');
    }
    return data as { status: string; stats: LetterboxdStats; task_id?: string };
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw new DOMException('Aborted', 'AbortError');
    }
    throw handleApiError(error, 'file analysis');
  }
}

export async function importScrape(
  payload: { user: string; films: unknown[]; diary: unknown[] },
  signal?: AbortSignal,
  onProgress?: (p: ScrapeProgress) => void,
): Promise<ScrapeProfileResult> {
  const url = `${API_BASE}/api/import-scrape`;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
    if (!r.ok) {
      throw await parseApiFailure(r, 'profile import', `import ${r.status}`);
    }
    const data = await r.json();
    if (data && data.task_id && !data.stats) {
      const result = await pollTask<ScrapeProfileResult>(data.task_id, data.poll_token, {
        onProgress,
        signal,
        intervalMs: SCRAPE_POLL_INTERVAL_MS,
      });
      return { ...result, task_id: data.task_id };
    }
    if (!data || data.status === 'error') {
      throw new Error(data?.detail || 'Import failed');
    }
    return data as ScrapeProfileResult;
  } catch (error) {
    if (signal?.aborted || isAbortError(error) || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new DOMException('Aborted', 'AbortError');
    }
    throw handleApiError(error, 'profile import');
  }
}

export async function scrapeProfile(
  username: string,
  analysisPeriod: AnalysisPeriod = 'lifetime',
  signal?: AbortSignal,
  onProgress?: (p: ScrapeProgress) => void,
): Promise<ScrapeProfileResult> {
  const url = `${API_BASE}/api/scrape-profile`;

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, period: analysisPeriod, analysis_period: analysisPeriod }),
      signal,
    });

    if (!r.ok) {
      throw await parseApiFailure(r, 'profile scraping', `scrape ${r.status}`);
    }

    const data = await r.json();

    // 202 Accepted direct task or async job without immediate stats
    if (data && data.task_id && !data.stats) {
      // Blocked scrapes fail in ~1s; poll faster than the 2s analyze interval.
      const result = await pollTask<ScrapeProfileResult>(data.task_id, data.poll_token, {
        onProgress,
        signal,
        intervalMs: SCRAPE_POLL_INTERVAL_MS,
      });
      return { ...result, task_id: data.task_id };
    }

    if (!data || data.status === 'error') {
      throw new Error(data?.detail || 'Scraping failed');
    }

    return data as ScrapeProfileResult;
  } catch (error) {
    if (signal?.aborted || isAbortError(error) || (error instanceof DOMException && error.name === 'AbortError')) {
      throw new DOMException('Aborted', 'AbortError');
    }
    throw handleApiError(error, 'profile scraping');
  }
}

export interface YearWrappedEntry {
  title: string;
  release_year?: number | null;
  watch_date?: string | null;
  rating?: number | null;
  rewatch?: boolean;
  film_url?: string;
  slug?: string;
}

export interface YearWrappedPayload {
  ok: boolean;
  cached?: boolean;
  deduped?: boolean;
  username: string;
  year: number;
  fetch_ms?: number;
  fetcher?: string | null;
  pages?: { page: number; count: number; url?: string; elapsed_ms?: number }[];
  page_count?: number;
  stats?: {
    entry_count: number;
    unique_films?: number;
    rewatch_count?: number | null;
    rewatch_known?: boolean;
    rated_count?: number;
    average_rating?: number | null;
    busiest_month?: string | null;
    first_watch?: string | null;
    last_watch?: string | null;
    top_rated?: {
      title?: string;
      release_year?: number | null;
      rating?: number | null;
      watch_date?: string | null;
      film_url?: string;
      poster_url?: string | null;
    }[];
  };
  entries?: YearWrappedEntry[];
  error_code?: string;
  message?: string;
  evidence?: {
    attempts?: { url?: string; http_status?: number; cf_ray?: string | null; cf_mitigated?: string | null; page_title?: string; fetcher?: string; elapsed_ms?: number }[];
    blocked?: { url?: string; http_status?: number; cf_ray?: string | null; cf_mitigated?: string | null; page_title?: string; fetcher?: string; body_excerpt?: string }[];
  };
  source?: 'diary_html' | 'rss' | 'unavailable' | string;
  stored?: boolean;
  coverage?: {
    source?: string;
    partial?: boolean;
    feed_items?: number;
    diary_entries?: number;
    oldest_watch?: string | null;
    newest_watch?: string | null;
    diary_html_blocked?: boolean;
    capped_at?: number;
  };
}

function unavailableYear(username: string, year: number): YearWrappedPayload {
  return {
    ok: true,
    username,
    year,
    source: 'unavailable',
    message: `No prepared 2026 diary for @${username}, and the public RSS could not be read. Upload a Letterboxd ZIP for the full year.`,
    stats: { entry_count: 0, rewatch_count: null, rewatch_known: false, top_rated: [] },
    entries: [],
  };
}

export function yearWrappedEndpoint(username: string, year = 2026): string {
  const params = new URLSearchParams({ username, year: String(year) });
  return `/api/year-wrapped?${params.toString()}`;
}

async function readYearPayload(response: Response): Promise<YearWrappedPayload | null> {
  if (!response.ok) return null;
  const data = (await response.json().catch(() => null)) as YearWrappedPayload | null;
  if (!data || typeof data !== 'object' || data.ok === false) return null;
  return data;
}

export async function fetchYearWrapped(username: string, signal?: AbortSignal, year = 2026): Promise<YearWrappedPayload> {
  const handle = username.trim().replace(/^@/, '').toLowerCase();
  try {
    const stored = await fetch(`/year-wrapped/${year}/${handle}.json`, { signal, headers: { Accept: 'application/json' } });
    const prepared = await readYearPayload(stored);
    if (prepared) return prepared;
  } catch (error) {
    if (signal?.aborted) throw error;
  }
  const urls = [yearWrappedEndpoint(handle, year)];
  const remote = `${API_BASE}${urls[0]}`;
  if (!remote.endsWith(urls[0]) && !urls.includes(remote)) urls.push(remote);
  for (const url of urls) {
    try {
      const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
      const data = await readYearPayload(response);
      if (data) return data;
    } catch (error) {
      if (signal?.aborted) throw error;
    }
  }
  return unavailableYear(handle, year);
}

export type YearTeaser = {
  ok: true;
  username: string;
  year: number;
  film_count: number;
  capped: boolean;
  newest_watch?: string | null;
  source: 'rss' | 'stored';
};

export type WaitlistJoin = {
  ok: true;
  on_list: true;
  already_joined: boolean;
  position: number | null;
  username: string;
  film_count: number | null;
  capped: boolean;
};

type ApiFailure = { error_code?: string; message?: string; detail?: { error_code?: string; message?: string } };

async function failWith(response: Response, data: ApiFailure | null, context: string): Promise<never> {
  const info = data?.detail ?? data ?? {};
  const error = new Error(info.message || `${context} ${response.status}`) as Error & { code?: string };
  error.code = info.error_code || (response.status === 429 ? 'rate_limited' : 'request_failed');
  throw error;
}

export async function fetchYearTeaser(username: string, signal?: AbortSignal): Promise<YearTeaser> {
  const params = new URLSearchParams({ username });
  const response = await fetch(`${API_BASE}/api/year-teaser?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  const data = (await response.json().catch(() => null)) as (YearTeaser & ApiFailure) | null;
  if (!response.ok || !data || data.ok !== true) return failWith(response, data, 'year-teaser');
  return data;
}

export async function joinWaitlist(body: {
  username: string;
  email: string;
  consent: boolean;
  source?: string | null;
  locale?: string;
}): Promise<WaitlistJoin> {
  const response = await fetch(`${API_BASE}/api/waitlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => null)) as (WaitlistJoin & ApiFailure) | null;
  if (!response.ok || !data || data.ok !== true) return failWith(response, data, 'waitlist');
  return data;
}

export async function testBackend(retries = 2, delayMs = 1000) {
  const url = `${API_BASE}/`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const r = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal });
      clearTimeout(timeoutId);
      if (!r.ok) throw new Error(`test ${r.status}`);
      const data = await r.json();
      if (!data || typeof data !== 'object') throw new Error('Invalid response from backend health check');
      return data;
    } catch (error) {
      if (attempt === retries) {
        throw handleApiError(error, 'the backend');
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export async function parseLetterboxdUsername(filename: string) {
  try {
    const url = `${API_BASE}/api/parse-username`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename }),
    });
    if (!r.ok) throw new Error(`parse-username ${r.status}`);
    const data = await r.json();
    if (!data || typeof data !== 'object' || !('username' in data)) {
      throw new Error('Invalid response from username parsing service');
    }
    return data;
  } catch (error) {
    throw handleApiError(error, 'username parsing');
  }
}

export async function searchPerson(name: string, role: 'director' | 'actor' = 'director') {
  const url = `${API_BASE}/api/tmdb/person/search?name=${encodeURIComponent(name)}&role=${encodeURIComponent(role)}`;
  try {
    const r = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`TMDB search ${r.status}`);
    return await r.json();
  } catch (error) {
    const enhancedError = handleApiError(error, 'TMDB search');
    return { found: false, message: enhancedError.message, name, url: null, error: enhancedError.message };
  }
}

export async function searchMovie(title: string, year?: number) {
  const params = new URLSearchParams({ title });
  if (year) params.set('year', String(year));
  const url = `${API_BASE}/api/tmdb/movie/search?${params.toString()}`;
  try {
    const r = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`TMDB movie search ${r.status}`);
    return await r.json();
  } catch (error) {
    const enhancedError = handleApiError(error, 'TMDB movie search');
    return { found: false, message: enhancedError.message, title, url: null, error: enhancedError.message };
  }
}
