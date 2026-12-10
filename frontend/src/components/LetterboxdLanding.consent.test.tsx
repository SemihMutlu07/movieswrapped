import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/i18n/I18nProvider';

const apiMocks = vi.hoisted(() => ({
  analyzeFiles: vi.fn(),
  parseLetterboxdUsername: vi.fn(),
  testBackend: vi.fn(),
}));

const analyticsMocks = vi.hoisted(() => ({
  trackEvent: vi.fn(),
  trackConsentedEvent: vi.fn(),
  trackFilmStats: vi.fn(),
}));

const analysisRunMocks = vi.hoisted(() => ({
  startAnalysis: vi.fn(),
  finishAnalysis: vi.fn(),
  buildSummaryForPersistence: vi.fn((stats: Record<string, unknown>) => ({ details: stats })),
}));

const sessionMocks = vi.hoisted(() => ({
  upsertUserSession: vi.fn(),
}));

const routerMocks = vi.hoisted(() => ({
  prefetch: vi.fn(),
  push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => routerMocks,
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    analyzeFiles: apiMocks.analyzeFiles,
    parseLetterboxdUsername: apiMocks.parseLetterboxdUsername,
    testBackend: apiMocks.testBackend,
  };
});

vi.mock('@/lib/supabase/analysis_runs', () => analysisRunMocks);
vi.mock('@/lib/supabase/sessions', () => sessionMocks);
vi.mock('@/lib/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/analytics')>();
  return {
    ...actual,
    trackEvent: analyticsMocks.trackEvent,
    trackConsentedEvent: analyticsMocks.trackConsentedEvent,
    trackFilmStats: analyticsMocks.trackFilmStats,
  };
});


import LetterboxdLanding from './LetterboxdLanding';

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('LetterboxdLanding persistence', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
    apiMocks.testBackend.mockResolvedValue(undefined);
    apiMocks.parseLetterboxdUsername.mockResolvedValue({ username: 'alice' });
    apiMocks.analyzeFiles.mockResolvedValue({
      status: 'success',
      stats: {
        total_films: 12,
        favorite_genre: { name: 'Drama', count: 4 },
      },
    });
    analysisRunMocks.startAnalysis.mockResolvedValue({ id: 'run-1' });
    analysisRunMocks.finishAnalysis.mockResolvedValue(undefined);
    sessionMocks.upsertUserSession.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps ZIP upload on a phone user agent', () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      userAgentData: undefined,
    });
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    expect(screen.getByRole('button', { name: /wrap my year/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /have a zip instead/i })).toBeInTheDocument();
    expect(screen.queryByTestId('desktop-required-landing')).not.toBeInTheDocument();
  });

  it('keeps drag-and-drop upload on a desktop user agent', () => {
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    expect(document.getElementById('upload-zone-input')).toBeTruthy();
    expect(screen.queryByTestId('desktop-required-landing')).not.toBeInTheDocument();
  });

  async function uploadExport() {
    const user = userEvent.setup();
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    const file = new File(['Name,Year\nAftersun,2022\n'], 'letterboxd-alice.zip', { type: 'application/zip' });
    const input = document.getElementById('upload-zone-input') as HTMLInputElement;
    await user.upload(input, file);
    await waitFor(() => expect(apiMocks.analyzeFiles).toHaveBeenCalled());
  }
  async function submitUsername(username = 'alice') {
    const user = userEvent.setup();
    render(<I18nProvider locale="en"><LetterboxdLanding showUsernameScrape /></I18nProvider>);
    const input = document.querySelector('input[name="username"]') as HTMLInputElement;
    await user.type(input, username);
    await user.click(screen.getByRole('button', { name: /Wrap my year/i }));
    return { user, input };
  }

  it('opens the 2026 diary page for a typed username', async () => {
    await submitUsername('alice');

    await waitFor(() => expect(routerMocks.push).toHaveBeenCalledWith('/year?u=alice'));
    expect(sessionStorage.getItem('letterboxdStats')).toBeNull();
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith(
      'analyze_started',
      { method: 'year_diary', year: 2026 },
    );
  });

  it('normalizes a profile URL without replacing a stored username', async () => {
    sessionStorage.setItem('username', 'bob');
    sessionStorage.setItem('lb_username', 'bob');

    await submitUsername('https://letterboxd.com/alice/');

    await waitFor(() => expect(routerMocks.push).toHaveBeenCalledWith('/year?u=alice'));
    expect(sessionStorage.getItem('username')).toBe('bob');
    expect(screen.queryByTestId('scrape-story-wait')).not.toBeInTheDocument();
  });

  it('stays on the form when the username is invalid', async () => {
    const user = userEvent.setup();
    render(<I18nProvider locale="en"><LetterboxdLanding showUsernameScrape /></I18nProvider>);
    const input = document.querySelector('input[name="username"]') as HTMLInputElement;
    await user.type(input, 'not valid!');
    await user.click(screen.getByRole('button', { name: /Wrap my year/i }));

    expect(routerMocks.push).not.toHaveBeenCalled();
    expect(screen.getByText(/lowercase letters/i)).toBeInTheDocument();
  });

  it('persists the analysis and user session without a stored consent decision', async () => {
    await uploadExport();

    await waitFor(() => {
      expect(analysisRunMocks.startAnalysis).toHaveBeenCalledOnce();
      expect(analysisRunMocks.finishAnalysis).toHaveBeenCalledOnce();
      expect(sessionMocks.upsertUserSession).toHaveBeenCalledWith(
        expect.objectContaining({ username: 'alice', consent: 'accept' }),
      );
    });
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('analyze_started', {
      fileCount: 1,
      method: 'upload',
      upload_kind: 'zip',
    });
    expect(JSON.stringify(analyticsMocks.trackEvent.mock.calls)).not.toContain('letterboxd-alice.zip');
  });

  it('does not open the story when analysis finishes after cancel', async () => {
    const { promise, resolve: resolveAnalyze } = deferred<unknown>();
    let signal: AbortSignal | undefined;
    apiMocks.analyzeFiles.mockImplementation((_form: FormData, opts?: { signal?: AbortSignal }) => {
      signal = opts?.signal;
      return promise;
    });
    const user = userEvent.setup();
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    const file = new File(['Name,Year\nAftersun,2022\n'], 'letterboxd-alice.zip', { type: 'application/zip' });
    const input = document.getElementById('upload-zone-input') as HTMLInputElement;
    await user.upload(input, file);

    await waitFor(() => expect(apiMocks.analyzeFiles).toHaveBeenCalled());
    expect(signal?.aborted).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(signal?.aborted).toBe(true);

    await act(async () => {
      resolveAnalyze({ status: 'success', stats: { total_films: 12 } });
      await Promise.resolve();
    });

    expect(routerMocks.push).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('letterboxdStats')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(document.getElementById('upload-zone-input')).toBeTruthy();
  });

  it('restarts analysis when Try again is clicked', async () => {
    apiMocks.analyzeFiles
      .mockRejectedValueOnce(new Error('Analysis failed'))
      .mockResolvedValueOnce({ status: 'success', stats: { total_films: 12 } });
    const user = userEvent.setup();
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    const file = new File(['Name,Year\nAftersun,2022\n'], 'letterboxd-alice.zip', { type: 'application/zip' });
    const input = document.getElementById('upload-zone-input') as HTMLInputElement;
    await user.upload(input, file);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument());
    expect(apiMocks.analyzeFiles).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(apiMocks.analyzeFiles).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(routerMocks.push).toHaveBeenCalled());
  });

  it('stops the loading screen when analyze cannot reach the backend', async () => {
    apiMocks.analyzeFiles.mockRejectedValue(new TypeError('Failed to fetch'));
    const user = userEvent.setup();
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    const file = new File(['Name,Year\nAftersun,2022\n'], 'letterboxd-alice.zip', { type: 'application/zip' });
    const input = document.getElementById('upload-zone-input') as HTMLInputElement;
    await user.upload(input, file);

    await waitFor(() => {
      expect(screen.queryByText(/Analyzing your films/i)).not.toBeInTheDocument();
    });
    expect(screen.getByText(/analysis server appears to be offline/i)).toBeInTheDocument();
  });

  it('shows the username wrap CTA by default, with ZIP as a secondary path', () => {
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    expect(document.querySelector('input[name="username"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /wrap my year/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /have a zip instead/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /or try a public username/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How it works' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What Letterboxd Wrapped 2026 is' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Letterboxd Wrapped Türkçe' })).toHaveAttribute('href', '/letterboxd-wrapped-nedir');
  });

  it('keeps Letterboxd Wrapped 2026 as the page heading', () => {
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'Letterboxd Wrapped 2026' })).toBeInTheDocument();
  });

  it('renders the FAQ section with the Letterboxd Wrapped questions', () => {
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);

    expect(screen.getByRole('heading', { name: 'Frequently asked questions' })).toBeInTheDocument();
    expect(screen.getByText('Is this the official Letterboxd Wrapped?')).toBeInTheDocument();
    expect(screen.getByText('Does it need my Letterboxd password?')).toBeInTheDocument();
    expect(screen.getByText('How do I get my 2026 Letterboxd stats?')).toBeInTheDocument();
    expect(screen.getByText('What is Movies Wrapped?')).toBeInTheDocument();
    expect(screen.getByText('How do I get my Letterboxd export?')).toBeInTheDocument();
    expect(screen.getByText('Is my data stored?')).toBeInTheDocument();
    expect(screen.getByText('How long does it take?')).toBeInTheDocument();
    expect(screen.getByText('Is it free?')).toBeInTheDocument();
    expect(screen.getByText('Can I upload a CSV?')).toBeInTheDocument();
  });

  it('promotes the wrapped landing with a collage, sample share card, and username wrap CTA', () => {
    render(<I18nProvider locale="en"><LetterboxdLanding /></I18nProvider>);
    expect(document.querySelector('[data-landing-variant="wrapped"]')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Letterboxd Wrapped 2026' })).toBeInTheDocument();
    expect(screen.getByText(/woody allen on a loop/i)).toBeInTheDocument();
    expect(document.querySelector('input[name="username"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /wrap my year/i })).toBeInTheDocument();
    expect(screen.getByTestId('landing-sample-share-card')).toBeInTheDocument();
    expect(screen.getByTestId('landing-sample-share-card')).toHaveTextContent('Woody Allen');
    expect(screen.getByTestId('landing-sample-share-card')).toHaveTextContent('711');
  });
});
