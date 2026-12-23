import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';
import { GUIDE_SLUGS, getGuide } from '@/lib/guides';

import GuideArticle from './GuideArticle';
import LinkedText from './LinkedText';

const trackEvent = vi.hoisted(() => vi.fn());
vi.mock('@/lib/analytics', () => ({ trackEvent }));

describe('guide pages', () => {
  it.each(GUIDE_SLUGS)('%s sends readers to the signup page with their username', (slug) => {
    for (const [locale, action] of [['en', '/join'], ['tr', '/tr']] as const) {
      const { container, unmount } = render(<I18nProvider locale={locale}><GuideArticle slug={slug} /></I18nProvider>);
      const forms = container.querySelectorAll('form');
      expect(forms).toHaveLength(2);
      forms.forEach((form) => {
        expect(form).toHaveAttribute('action', action);
        expect(form.querySelector('input[name="u"]')).toBeRequired();
        expect(form.querySelector('input[name="from"]')).toHaveValue('guide');
      });
      unmount();
    }
  });

  it('keeps FAQ answers word for word, with working links', () => {
    render(<I18nProvider locale="en"><GuideArticle slug="letterboxd-wrapped" /></I18nProvider>);
    const { answer } = getGuide('en', 'letterboxd-wrapped').faqs[0];
    expect(document.body.textContent).toContain(answer);
    expect(screen.getAllByRole('link', { name: 'https://movieswrapped.com/join' })[0]).toHaveAttribute('href', '/join');
  });

  it('links addresses without swallowing the punctuation after them', () => {
    const { container } = render(<LinkedText>{'See https://letterboxd.com/yir/. Or (https://movieswrapped.com/join), today.'}</LinkedText>);
    expect(container.textContent).toBe('See letterboxd.com/yir. Or (movieswrapped.com/join), today.');
    expect(Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual(['https://letterboxd.com/yir/', '/join']);
  });

  it('counts a signup click without the username', () => {
    render(<I18nProvider locale="en"><GuideArticle slug="cinema-scale" /></I18nProvider>);
    fireEvent.submit(document.querySelector('form')!);
    expect(trackEvent).toHaveBeenCalledWith('guide_signup_clicked', { guide: 'cinema-scale', place: 'top', locale: 'en' });
  });
});
