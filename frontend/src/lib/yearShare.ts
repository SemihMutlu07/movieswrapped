export type YearShareStats = {
  username: string;
  entryCount: number;
  averageRating: number | null;
  busiestMonth: string | null;
  firstWatch: string | null;
  lastWatch: string | null;
};

export function yearShareTitle(stats: YearShareStats): string {
  const films = stats.entryCount === 1 ? 'film' : 'films';
  return `@${stats.username} · ${stats.entryCount} ${films} in 2026`;
}

export function yearShareDescription(stats: YearShareStats): string {
  if (stats.entryCount === 0) {
    return `@${stats.username} has no 2026 diary entries in the prepared diary.`;
  }
  const average = stats.averageRating == null ? '' : ` Average ${stats.averageRating}.`;
  const range = stats.firstWatch && stats.lastWatch ? ` ${stats.firstWatch} to ${stats.lastWatch}.` : '';
  const busiest = stats.busiestMonth ? ` Busiest month ${stats.busiestMonth}.` : '';
  return `${stats.entryCount} diary entries.${range}${average}${busiest}`.replace(/\s+/g, ' ').trim();
}

export function yearOgImagePath(username: string): string {
  return `/year-og/${username}.png`;
}
