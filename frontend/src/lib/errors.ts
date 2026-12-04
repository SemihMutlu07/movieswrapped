export type ErrorReason =
  | 'no_files_selected'
  | 'no_csv_files'
  | 'invalid_file_type'
  | 'file_too_large'
  | 'corrupt_zip'
  | 'missing_required_files'
  | 'backend_unreachable'
  | 'tmdb_timeout'
  | 'tmdb_rate_limited'
  | 'no_username'
  | 'invalid_username'
  | 'invalid_analysis_period'
  | 'no_films'
  | 'no_films_in_period'
  | 'user_not_found'
  | 'scrape_failed'
  | 'scrape_blocked'
  | 'scraper_unavailable'
  | 'stats_too_large'
  | 'unknown_error';

export interface NormalizedError {
  title: string;
  message: string;
  action?: string;
  reason: ErrorReason;
}

/** Failures where export upload is the reliable next step. */
export const ZIP_FALLBACK_REASONS: readonly ErrorReason[] = [
  'scraper_unavailable',
  'scrape_blocked',
];

export function needsZipFallback(reason: ErrorReason): boolean {
  return ZIP_FALLBACK_REASONS.includes(reason);
}

/**
 * Map a raw error (from backend detail or network failure) to a structured
 * NormalizedError that the UI can display consistently.
 */
export function normalizeError(err: unknown): NormalizedError {
  const errObj = err as { code?: unknown; error_code?: unknown; message?: unknown } | null;
  const code =
    typeof errObj?.code === 'string'
      ? errObj.code
      : typeof errObj?.error_code === 'string'
        ? errObj.error_code
        : '';
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : typeof errObj?.message === 'string'
          ? errObj.message
          : code;

  if (
    code === 'backend_unreachable' ||
    err instanceof TypeError ||
    /Failed to fetch|NetworkError|ECONNREFUSED|Unable to connect|Network error/i.test(raw)
  ) {
    return {
      title: "Can't reach the server",
      message:
        'The analysis server appears to be offline or your connection dropped.',
      action: 'Try again in a moment.',
      reason: 'backend_unreachable',
    };
  }

  if (err instanceof Error && err.name === 'StatsTooLargeError') {
    return {
      title: 'Result too large to store',
      message:
        'Your analysis finished, but this browser ran out of storage before it could be handed to the results page.',
      action: 'Close other tabs of this site, or clear site data, then try again.',
      reason: 'stats_too_large',
    };
  }

  if (/not a valid ZIP|BadZipFile|corrupt/i.test(raw)) {
    return {
      title: 'Corrupt ZIP file',
      message:
        'The file you uploaded is not a valid ZIP archive. Please re-download your Letterboxd export and try again.',
      reason: 'corrupt_zip',
    };
  }

  if (/No valid Letterboxd CSV|missing_required_files/i.test(raw)) {
    return {
      title: 'Required files not found',
      message:
        'No valid Letterboxd CSV files were found in the upload. This often happens on Mac when Safari auto-extracts the ZIP.',
      action:
        'Re-download the original ZIP from Letterboxd and upload it directly — do not extract the files. (On Mac, Safari may unzip automatically; use Chrome or Firefox instead.)',
      reason: 'missing_required_files',
    };
  }

  if (/413|too large|file_too_large/i.test(raw)) {
    return {
      title: 'File too large',
      message:
        'The uploaded file exceeds the maximum allowed size (50 MB).',
      action: 'Try exporting a smaller date range or compressing the file.',
      reason: 'file_too_large',
    };
  }

  if (/TMDB.*timeout|timeout.*TMDB/i.test(raw)) {
    return {
      title: 'Movie database timeout',
      message:
        'The movie metadata service took too long to respond.',
      action: 'Please try again in a few moments.',
      reason: 'tmdb_timeout',
    };
  }

  if (/429|rate.?limit/i.test(raw)) {
    return {
      title: 'Too many requests',
      message:
        'You have made too many requests in a short period.',
      action: 'Please wait a minute and try again.',
      reason: 'tmdb_rate_limited',
    };
  }

  if (
    /scraper_unavailable|scraper service|too many people are using the scraper|all scraper slots are full/i.test(
      raw,
    )
  ) {
    return {
      title: 'Analysis busy',
      message: raw || 'The analysis service is busy right now. Please wait a few seconds and try again.',
      action:
        'Upload your Letterboxd export ZIP, or retry in a minute.',
      reason: 'scraper_unavailable',
    };
  }

  if (
    code === 'scrape_blocked' ||
    code === 'rate_limit_exceeded' ||
    /scrape_blocked|blocking automated access|just a moment|cloudflare/i.test(raw)
  ) {
    return {
      title: 'Letterboxd access blocked',
      message:
        'Letterboxd temporarily blocked automated profile access.',
      action:
        'Download your Letterboxd export ZIP and upload it here — that always works.',
      reason: 'scrape_blocked',
    };
  }

  if (code === 'user_not_found' || /user_not_found|profile .* not found|was not found/i.test(raw)) {
    return {
      title: 'Profile not found',
      message: raw || 'That Letterboxd profile was not found.',
      action: 'Check the spelling, or upload a Letterboxd export ZIP.',
      reason: 'user_not_found',
    };
  }

  if (code === 'no_films_in_period' || /no diary films found|no_films_in_period/i.test(raw)) {
    return {
      title: 'No films in this period',
      message: raw || 'No diary films were found for the selected period.',
      reason: 'no_films_in_period',
    };
  }

  if (code === 'no_films' || /no public films|no_films\b/i.test(raw)) {
    return {
      title: 'No films found',
      message: raw || 'No films were found for this profile.',
      action: 'Upload a Letterboxd export ZIP instead.',
      reason: 'no_films',
    };
  }

  if (code === 'invalid_analysis_period' || /invalid_analysis_period|unknown analysis period/i.test(raw)) {
    return {
      title: 'Invalid period',
      message: raw || 'That analysis period is not supported.',
      action: 'Choose month, year, or lifetime.',
      reason: 'invalid_analysis_period',
    };
  }

  if (code === 'scrape_failed' || /scrape_failed|unexpected response/i.test(raw)) {
    return {
      title: 'Could not analyze this profile',
      message: raw || 'Letterboxd did not allow us to read this profile right now.',
      action: 'Try again later or upload your export instead.',
      reason: 'scrape_failed',
    };
  }

  return {
    title: 'Something went wrong',
    message: raw || 'An unexpected error occurred.',
    action: 'Please try again.',
    reason: 'unknown_error',
  };
}
