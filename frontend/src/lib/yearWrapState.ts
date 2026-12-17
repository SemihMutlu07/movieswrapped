/** What /u/<username> should show. A later change draws the preparing screen. */

export type YearWrapState = 'ready' | 'being_prepared';

export function yearWrapState(
  payload: { ok?: boolean; state?: string; source?: string } | null | undefined,
): YearWrapState {
  if (!payload || payload.ok === false) return 'being_prepared';
  if (payload.state === 'being_prepared' || payload.source === 'pending' || payload.source === 'unavailable') {
    return 'being_prepared';
  }
  return 'ready';
}
