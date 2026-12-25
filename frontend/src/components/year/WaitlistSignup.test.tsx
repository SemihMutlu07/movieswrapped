import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';
import { JoinLocaleProvider } from '@/i18n/JoinI18n';
import { DROP_AT, timeToDrop } from './DropCountdown';
import WaitlistSignup from './WaitlistSignup';

const fetchYearTeaser = vi.hoisted(() => vi.fn());
const joinWaitlist = vi.hoisted(() => vi.fn());
const analyticsMocks = vi.hoisted(() => ({
  trackEvent: vi.fn(),
}));

vi.mock('@/lib/api', () => ({ fetchYearTeaser, joinWaitlist }));
vi.mock('@/lib/analytics', () => analyticsMocks);

function failure(code: string) {
  return Object.assign(new Error(code), { code });
}

function renderPage(locale: 'en' | 'tr' = 'en') {
  render(
    <I18nProvider locale={locale}>
      <WaitlistSignup />
    </I18nProvider>,
  );
}

async function findDiary(username = '@SemihMutsuz') {
  fireEvent.change(screen.getByLabelText(/letterboxd username/i), { target: { value: username } });
  fireEvent.click(screen.getByRole('button', { name: /find my diary/i }));
}

describe('WaitlistSignup', () => {
  beforeEach(() => {
    fetchYearTeaser.mockReset();
    joinWaitlist.mockReset();
    analyticsMocks.trackEvent.mockReset();
    window.history.replaceState(null, '', '/join?from=ig');
    Object.defineProperty(document, 'referrer', { configurable: true, value: '' });
    document.cookie = 'mw_country=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  });

  it('keeps the username field and Find my diary without the public-diary hint', () => {
    const hints = [
      /your diary has to be public/i,
      /we only read it, nothing is posted/i,
      /günlüğün herkese açık olmalı/i,
      /tu diario tiene que ser público/i,
      /seu diário precisa ser público/i,
      /diary-mu harus publik/i,
      /你的日記必須是公開的/,
    ];
    const landings: Array<{
      locale: 'en' | 'tr' | 'es' | 'pt-BR' | 'id' | 'zh-TW';
      label: RegExp;
      submit: RegExp;
    }> = [
      { locale: 'en', label: /letterboxd username/i, submit: /find my diary/i },
      { locale: 'tr', label: /letterboxd kullanıcı adı/i, submit: /günlüğümü bul/i },
      { locale: 'es', label: /usuario de letterboxd/i, submit: /buscar mi diario/i },
      { locale: 'pt-BR', label: /usuário do letterboxd/i, submit: /achar meu diário/i },
      { locale: 'id', label: /username letterboxd/i, submit: /cari diary-ku/i },
      { locale: 'zh-TW', label: /letterboxd 使用者名稱/i, submit: /找我的日記/ },
    ];

    for (const landing of landings) {
      const { unmount } = render(
        <I18nProvider locale={landing.locale === 'tr' ? 'tr' : 'en'}>
          {landing.locale === 'en' || landing.locale === 'tr' ? (
            <WaitlistSignup />
          ) : (
            <JoinLocaleProvider locale={landing.locale}>
              <WaitlistSignup />
            </JoinLocaleProvider>
          )}
        </I18nProvider>,
      );
      expect(screen.getByLabelText(landing.label)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: landing.submit })).toBeInTheDocument();
      for (const hint of hints) {
        expect(screen.queryByText(hint)).not.toBeInTheDocument();
      }
      unmount();
    }
  });

  it('shows the teaser count, then saves the spot with consent', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'semihmutsuz', year: 2026, film_count: 47, capped: false, source: 'rss' });
    joinWaitlist.mockResolvedValue({ ok: true, on_list: true, already_joined: false, position: null, username: 'semihmutsuz', film_count: 47, capped: false });
    renderPage();

    await findDiary();
    expect(await screen.findByText('47')).toBeInTheDocument();
    expect(screen.getByText('films in 2026 so far')).toBeInTheDocument();
    expect(screen.getByText('@semihmutsuz')).toBeInTheDocument();
    expect(fetchYearTeaser).toHaveBeenCalledWith('semihmutsuz');

    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: ' fan@example.com ' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /save my spot/i }));

    expect(await screen.findByRole('heading', { name: 'You’re in, @semihmutsuz' })).toBeInTheDocument();
    expect(screen.queryByText(/^No\./)).not.toBeInTheDocument();
    expect(joinWaitlist).toHaveBeenCalledWith({
      username: 'semihmutsuz',
      email: 'fan@example.com',
      consent: true,
      locale: 'en',
      source: 'ig',
      referrer: null,
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      landing_path: '/join',
      browser_language: navigator.language || null,
      country: null,
      heard_from: null,
      heard_from_detail: null,
    });
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('waitlist_viewed', {
      locale: 'en',
      source: 'ig',
      landing_path: '/join',
      ...(navigator.language ? { browser_language: navigator.language } : {}),
    });
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('waitlist_username_checked', { outcome: 'found' });
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('waitlist_joined', {
      already_joined: false,
      has_position: false,
      locale: 'en',
      source: 'ig',
      landing_path: '/join',
      ...(navigator.language ? { browser_language: navigator.language } : {}),
    });
    expect(JSON.stringify(analyticsMocks.trackEvent.mock.calls)).not.toMatch(/semihmutsuz|fan@example.com/);
  });

  it('counts down to midnight on January 1 in Istanbul', () => {
    expect(timeToDrop(Date.parse('2026-12-16T21:46:30+03:00'))).toEqual({ days: 15, hours: 2, minutes: 13, seconds: 30 });
    expect(timeToDrop(DROP_AT - 1000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1 });
    expect(timeToDrop(DROP_AT)).toBe('out');
    expect(timeToDrop(Date.parse('2027-01-02T00:00:00+03:00'))).toBeNull();
  });

  it('ticks every second on the page', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(DROP_AT - 2 * 86_400_000 - 5000);
      renderPage();
      const clock = screen.getByRole('timer', { name: /time until the drop/i });
      expect(clock).toHaveTextContent(/02 days\s*00 hours\s*00 min\s*05 sec/);
      act(() => { vi.advanceTimersByTime(1000); });
      expect(clock).toHaveTextContent(/02 days\s*00 hours\s*00 min\s*04 sec/);
      act(() => { vi.setSystemTime(DROP_AT); vi.advanceTimersByTime(1000); });
      expect(screen.getByText('Out today')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('writes a valid username on the ticket while it is typed', () => {
    renderPage();
    expect(screen.getByText('@you')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/letterboxd username/i), { target: { value: '@SemihMutsuz' } });
    expect(screen.getByText('@semihmutsuz')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/letterboxd username/i), { target: { value: 'not a name!' } });
    expect(screen.getByText('@you')).toBeInTheDocument();
  });

  it('shows no number when the exact count could not be read', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'heavy', year: 2026, film_count: null, capped: true, source: 'rss' });
    renderPage();
    await findDiary('heavy');
    expect(await screen.findByText(/your full 2026 count comes with your wrap/i)).toBeInTheDocument();
    expect(screen.queryByText(/films in 2026 so far/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
  });

  it('stops on an unknown profile', async () => {
    fetchYearTeaser.mockRejectedValue(failure('user_not_found'));
    renderPage();
    await findDiary('nobody');
    expect(await screen.findByRole('alert')).toHaveTextContent(/no profile named @nobody/i);
    expect(screen.queryByLabelText(/^email$/i)).not.toBeInTheDocument();
  });

  it('lets a person join when the feed cannot be read', async () => {
    fetchYearTeaser.mockRejectedValue(failure('teaser_unavailable'));
    renderPage();
    await findDiary('someone');
    expect(await screen.findByText(/could not read your diary right now/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
  });

  it('links the consent text to the privacy page', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    renderPage();
    await findDiary('someone');
    const link = await screen.findByRole('link', { name: /how we handle your data/i });
    expect(link).toHaveAttribute('href', '/privacy');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('does not send without the consent tick', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    renderPage();
    await findDiary('someone');
    fireEvent.change(await screen.findByLabelText(/^email$/i), { target: { value: 'fan@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /save my spot/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/tick the box/i);
    expect(joinWaitlist).not.toHaveBeenCalled();
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('waitlist_join_failed', {
      reason: 'consent_required',
      source: 'ig',
      landing_path: '/join',
      ...(navigator.language ? { browser_language: navigator.language } : {}),
    });
  });

  it('suggests a fix for a mistyped email domain and applies it on tap', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    renderPage();
    await findDiary('someone');
    const field = await screen.findByLabelText(/^email$/i);
    fireEvent.change(field, { target: { value: 'fan@gmial.com' } });
    fireEvent.click(screen.getByRole('button', { name: /did you mean fan@gmail\.com/i }));
    expect(field).toHaveValue('fan@gmail.com');
    expect(screen.queryByRole('button', { name: /did you mean/i })).not.toBeInTheDocument();
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('waitlist_email_fixed', { locale: 'en' });
  });

  it('shows the queue number and the already-joined message', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    joinWaitlist.mockResolvedValue({ ok: true, on_list: true, already_joined: false, position: 143, username: 'someone', film_count: 3, capped: false });
    renderPage();
    await findDiary('someone');
    fireEvent.change(await screen.findByLabelText(/^email$/i), { target: { value: 'fan@example.com' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /save my spot/i }));
    expect(await screen.findByRole('heading', { name: 'You’re in, @someone' })).toBeInTheDocument();
    expect(screen.getByText('No. 143')).toBeInTheDocument();
  });

  it('explains a bad email from the server', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    joinWaitlist.mockRejectedValue(failure('invalid_email'));
    renderPage();
    await findDiary('someone');
    fireEvent.change(await screen.findByLabelText(/^email$/i), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /save my spot/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i));
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('waitlist_join_failed', {
      reason: 'invalid_email',
      source: 'ig',
      landing_path: '/join',
      ...(navigator.language ? { browser_language: navigator.language } : {}),
    });
  });

  async function reachDone() {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'semihmutsuz', year: 2026, film_count: 4, capped: false, source: 'rss' });
    joinWaitlist.mockResolvedValue({ ok: true, on_list: true, already_joined: false, position: 4, username: 'semihmutsuz', film_count: 4, capped: false });
    renderPage();
    await findDiary();
    fireEvent.change(await screen.findByLabelText(/^email$/i), { target: { value: 'fan@example.com' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /save my spot/i }));
    fireEvent.click(await screen.findByRole('button', { name: /invite a friend/i }));
    return screen.findByRole('dialog', { name: /invite a friend/i });
  }

  it('opens an invite dialog and copies a tagged link without the username or email', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const dialog = await reachDone();

    expect(within(dialog).getByLabelText(/your invite link/i)).toHaveValue(`${window.location.host}/join`);
    fireEvent.click(within(dialog).getByRole('button', { name: /^copy$/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join?from=share-link`));
    expect(await within(dialog).findByRole('button', { name: /^copied$/i })).toBeInTheDocument();
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('share_link_succeeded', { surface: 'waitlist', method: 'clipboard' });
    expect(JSON.stringify(analyticsMocks.trackEvent.mock.calls)).not.toMatch(/semihmutsuz|fan@example.com/);
  });

  it('shows only the link and copy button on desktop', async () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', clipboard: { writeText: vi.fn() } });
    const dialog = await reachDone();
    expect(within(dialog).getByRole('button', { name: /^copy$/i })).toBeInTheDocument();
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();
  });

  it('on phones, gives WhatsApp, Instagram and TikTok their own source tags', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile', clipboard: { writeText } });
    const dialog = await reachDone();

    const whatsapp = await within(dialog).findByRole('link', { name: /whatsapp/i });
    expect(decodeURIComponent(whatsapp.getAttribute('href') || '')).toContain('/join?from=share-wa');

    fireEvent.click(within(dialog).getByRole('link', { name: /instagram/i }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join?from=share-ig`);
    expect(await within(dialog).findByText(/paste it in a dm/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('link', { name: /tiktok/i }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join?from=share-tt`);
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('share_link_succeeded', { surface: 'waitlist', method: 'tiktok' });
  });

  it('asks how they heard, in Turkish, and does not require an answer', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    joinWaitlist.mockResolvedValue({ ok: true, on_list: true, already_joined: false, position: null, username: 'someone', film_count: 3, capped: false });
    renderPage('tr');
    fireEvent.change(screen.getByLabelText(/letterboxd kullanıcı adı/i), { target: { value: 'someone' } });
    fireEvent.click(screen.getByRole('button', { name: /günlüğümü bul/i }));

    const heard = await screen.findByRole('combobox', { name: /bizi nereden duydunuz/i });
    expect(heard).not.toBeRequired();
    expect(within(heard).getByRole('option', { name: 'Google' })).toBeInTheDocument();
    expect(within(heard).getByRole('option', { name: 'ChatGPT / yapay zeka' })).toBeInTheDocument();
    expect(within(heard).getByRole('option', { name: 'X' })).toBeInTheDocument();
    expect(within(heard).getByRole('option', { name: 'Instagram' })).toBeInTheDocument();
    expect(within(heard).getByRole('option', { name: 'TikTok' })).toBeInTheDocument();
    expect(within(heard).getByRole('option', { name: 'Letterboxd' })).toBeInTheDocument();
    expect(within(heard).getByRole('option', { name: 'Arkadaşım' })).toBeInTheDocument();
    expect(within(heard).getByRole('option', { name: 'Diğer' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^e-posta$/i), { target: { value: 'fan@example.com' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /yerimi ayır/i }));
    expect(await screen.findByRole('heading', { name: /listedesin/i })).toBeInTheDocument();
    expect(joinWaitlist).toHaveBeenCalledWith(expect.objectContaining({ heard_from: null, locale: 'tr', source: 'ig' }));
  });

  it('stores a google referrer and an optional other answer without sending the free text to analytics', async () => {
    window.history.replaceState(null, '', '/join?utm_medium=cpc&utm_campaign=dec_launch');
    Object.defineProperty(document, 'referrer', {
      configurable: true,
      value: 'https://www.google.com/search?q=secret-query',
    });
    document.cookie = 'mw_country=TW';
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    joinWaitlist.mockResolvedValue({
      ok: true, on_list: true, already_joined: false, position: null, username: 'someone', film_count: 3, capped: false, source: 'google',
    });
    renderPage();
    await findDiary('someone');
    fireEvent.change(await screen.findByLabelText(/^email$/i), { target: { value: 'fan@example.com' } });
    fireEvent.change(screen.getByRole('combobox', { name: /how did you hear/i }), { target: { value: 'other' } });
    fireEvent.change(screen.getByLabelText(/^where\?$/i), { target: { value: '  a podcast  ' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /save my spot/i }));

    expect(await screen.findByRole('heading', { name: /you’re in, @someone/i })).toBeInTheDocument();
    expect(joinWaitlist).toHaveBeenCalledWith(expect.objectContaining({
      source: null,
      referrer: 'google.com',
      utm_medium: 'cpc',
      utm_campaign: 'dec_launch',
      country: 'TW',
      heard_from: 'other',
      heard_from_detail: 'a podcast',
    }));
    const analytics = JSON.stringify(analyticsMocks.trackEvent.mock.calls);
    expect(analytics).not.toContain('secret-query');
    expect(analytics).not.toContain('a podcast');
    expect(analytics).not.toContain('fan@example.com');
    expect(analyticsMocks.trackEvent).toHaveBeenCalledWith('waitlist_joined', expect.objectContaining({
      source: 'google',
      referrer: 'google.com',
      utm_medium: 'cpc',
      utm_campaign: 'dec_launch',
      country: 'TW',
      heard_from: 'other',
    }));
  });

  it('signs up in Spanish and invites friends to the Spanish page', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    joinWaitlist.mockResolvedValue({ ok: true, on_list: true, already_joined: false, position: 143, username: 'someone', film_count: 3, capped: false });
    render(
      <I18nProvider locale="en">
        <JoinLocaleProvider locale="es">
          <WaitlistSignup />
        </JoinLocaleProvider>
      </I18nProvider>,
    );
    fireEvent.change(screen.getByLabelText(/usuario de letterboxd/i), { target: { value: 'someone' } });
    fireEvent.click(screen.getByRole('button', { name: /buscar mi diario/i }));
    fireEvent.change(await screen.findByLabelText(/^correo$/i), { target: { value: 'fan@example.com' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /guardar mi lugar/i }));
    expect(await screen.findByText('N.º 143')).toBeInTheDocument();
    expect(joinWaitlist).toHaveBeenCalledWith(expect.objectContaining({ locale: 'es' }));

    fireEvent.click(screen.getByRole('button', { name: /invitar a alguien/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^copiar$/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/es?from=share-link`));
  });
});

describe('after the drop', () => {
  it('drops the "on January 1" promise once the date has passed', async () => {
    const realNow = Date.now;
    Date.now = () => Date.parse('2027-01-02T12:00:00+03:00');
    try {
      fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
      joinWaitlist.mockResolvedValue({ ok: true, username: 'someone', already_joined: false });
      renderPage();
      expect(await screen.findByText(/we send it within a few days/i)).toBeInTheDocument();
      await findDiary('someone');
      expect(await screen.findByText(/deleted after it is sent/i)).toBeInTheDocument();
      expect(screen.queryByText(/January 1|Jan 1|December 31|Dec 31/i)).not.toBeInTheDocument();
    } finally {
      Date.now = realNow;
    }
  });
});

describe('coming from a wrap page', () => {
  it('fills in the username from ?u=', async () => {
    window.history.replaceState(null, '', '/join?u=%40SomeOne&from=year');
    renderPage();
    expect(await screen.findByDisplayValue('SomeOne')).toBeInTheDocument();
  });
});

describe('follow links', () => {
  it('shows the same accounts as the emails once someone has joined, not before', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'someone', year: 2026, film_count: 3, capped: false, source: 'rss' });
    joinWaitlist.mockResolvedValue({ ok: true, on_list: true, already_joined: false, position: 7, username: 'someone', film_count: 3, capped: false });
    renderPage();
    expect(screen.queryByRole('navigation', { name: 'Follow us' })).not.toBeInTheDocument();
    await findDiary('someone');
    fireEvent.change(await screen.findByLabelText(/^email$/i), { target: { value: 'fan@example.com' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /save my spot/i }));
    const nav = await screen.findByRole('navigation', { name: 'Follow us' });
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      'https://www.instagram.com/berdan4real/',
      'https://www.instagram.com/semihmutsuz/',
      'https://letterboxd.com/semihmutsuz/',
    ]);
  });
});
