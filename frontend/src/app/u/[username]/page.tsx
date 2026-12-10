import fs from 'fs';
import path from 'path';

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import YearWrapped from '@/components/year/YearWrapped';
import { yearOgImagePath, yearShareDescription, yearShareTitle, type YearShareStats } from '@/lib/yearShare';

export const dynamicParams = false;

function siteUrl(): string {
  const vercel = process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return 'https://movieswrapped.com';
}

/** Prepared diaries: backend/data/year_wrapped/2026/<user>.json, served as /year-wrapped/2026/<user>.json. */
function storeDir(): string {
  return path.join(process.cwd(), '../backend/data/year_wrapped/2026');
}

function preparedUsernames(): string[] {
  const indexPath = path.join(storeDir(), 'index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as { seed?: string; followers?: string[] };
  const names = [index.seed, ...(index.followers || [])].filter((name): name is string => !!name);
  return [...new Set(names)];
}

function shareStats(username: string): YearShareStats | null {
  const filePath = path.join(storeDir(), `${username}.json`);
  if (!fs.existsSync(filePath)) return null;
  const payload = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
    stats?: {
      entry_count?: number;
      average_rating?: number | null;
      busiest_month?: string | null;
      first_watch?: string | null;
      last_watch?: string | null;
    };
  };
  const stats = payload.stats || {};
  return {
    username,
    entryCount: stats.entry_count || 0,
    averageRating: stats.average_rating ?? null,
    busiestMonth: stats.busiest_month ?? null,
    firstWatch: stats.first_watch ?? null,
    lastWatch: stats.last_watch ?? null,
  };
}

export function generateStaticParams() {
  return preparedUsernames().map((username) => ({ username }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const stats = shareStats(username);
  if (!stats) notFound();
  const title = yearShareTitle(stats);
  const description = yearShareDescription(stats);
  const image = yearOgImagePath(username);
  const site = siteUrl();
  return {
    metadataBase: new URL(site),
    title,
    description,
    // Prepared diaries are real pages with share cards, but they are one
    // person's watch history. Indexing them publishes that dossier in Google
    // and dilutes the Letterboxd Wrapped query. Social previews ignore this.
    robots: { index: false, follow: true },
    alternates: { canonical: `/u/${username}` },
    openGraph: {
      type: 'website',
      url: `${site}/u/${username}`,
      siteName: 'Movies Wrapped',
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export default async function PreparedUserPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  if (!shareStats(username)) notFound();
  return <YearWrapped initialUsername={username} />;
}
