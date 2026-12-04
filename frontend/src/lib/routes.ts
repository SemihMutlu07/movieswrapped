const USERNAME_RE = /^[a-z0-9_]+$/;

export function cleanRouteUsername(value: string | null | undefined): string {
  try {
    return decodeURIComponent(value || '').trim().replace(/^@/, '').toLowerCase();
  } catch {
    return '';
  }
}

export function isValidRouteUsername(value: string | null | undefined): value is string {
  return !!value && USERNAME_RE.test(value);
}

export function resultPath(username: string | null | undefined): string {
  const clean = cleanRouteUsername(username);
  return isValidRouteUsername(clean) ? `/results?u=${encodeURIComponent(clean)}` : '/results';
}

export function storyPath(username: string | null | undefined): string {
  const clean = cleanRouteUsername(username);
  return isValidRouteUsername(clean) ? `/story?u=${encodeURIComponent(clean)}` : '/story';
}

export function yearPath(username: string | null | undefined): string {
  const clean = cleanRouteUsername(username);
  return isValidRouteUsername(clean) ? `/year?u=${encodeURIComponent(clean)}` : '/year';
}

export function shareUsernamePath(username: string): string {
  return `/u/${cleanRouteUsername(username)}`;
}

export function readResultUsernameFromLocation(): string {
  if (typeof window === 'undefined') return '';
  const match = window.location.pathname.match(/^\/results\/([^/?#]+)/);
  const pathUsername = cleanRouteUsername(match?.[1]);
  if (isValidRouteUsername(pathUsername)) return pathUsername;

  const params = new URLSearchParams(window.location.search);
  const queryUsername = cleanRouteUsername(params.get('u') || params.get('username'));
  return isValidRouteUsername(queryUsername) ? queryUsername : '';
}
