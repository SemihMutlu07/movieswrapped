'use client';

import { useEffect, useState } from 'react';

import { useI18n } from '@/i18n/I18nProvider';
import type { MessageKey } from '@/i18n/catalogs';

/** The 2026 drop: one shared moment, midnight in Istanbul (same as the public tracker). */
export const DROP_AT = Date.parse('2026-12-31T00:00:00+03:00');
const DAY = 86_400_000;

export type TimeLeft = { days: number; hours: number; minutes: number; seconds: number };

/** Time left until the drop; 'out' during drop day, null once that day is over. */
export function timeToDrop(now: number): TimeLeft | 'out' | null {
  const left = DROP_AT - now;
  if (left <= -DAY) return null;
  if (left <= 0) return 'out';
  const seconds = Math.ceil(left / 1000);
  return {
    days: Math.floor(seconds / 86_400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
  };
}

const UNITS: { key: keyof TimeLeft; one: MessageKey; many: MessageKey }[] = [
  { key: 'days', one: 'join.countdown.day', many: 'join.countdown.days' },
  { key: 'hours', one: 'join.countdown.hour', many: 'join.countdown.hours' },
  { key: 'minutes', one: 'join.countdown.minute', many: 'join.countdown.minutes' },
  { key: 'seconds', one: 'join.countdown.second', many: 'join.countdown.seconds' },
];

export default function DropCountdown({ className = '' }: { className?: string }) {
  const { t } = useI18n();
  // Starts empty: the page is a static export, so a build-time clock would be wrong.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const left = now === null ? undefined : timeToDrop(now);
  if (left === null) return null;
  if (left === 'out') {
    return <p className={`mwj-display mwj-lime text-4xl ${className}`}>{t('join.countdown.today')}</p>;
  }

  return (
    <div role="timer" aria-label={t('join.countdown.label')} className={`mwj-clock ${className}`} style={left ? undefined : { visibility: 'hidden' }}>
      {UNITS.map(({ key, one, many }) => {
        const value = left ? left[key] : 0;
        const digits = String(value).padStart(2, '0');
        return (
          <div key={key} data-unit={key}>
            <span className="mwj-clock-n">
              {digits.split('').map((digit, index) => (
                // Keyed by value, so only a digit that changed plays the tick.
                <span key={`${index}-${digit}`}>{digit}</span>
              ))}
            </span>{' '}
            <span className="mwj-clock-l">{t(value === 1 ? one : many)}</span>
          </div>
        );
      })}
    </div>
  );
}
