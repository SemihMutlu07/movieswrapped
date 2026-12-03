import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n/I18nProvider';
import WaitlistSignup from './WaitlistSignup';

const fetchYearTeaser = vi.hoisted(() => vi.fn());
const joinWaitlist = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api', () => ({ fetchYearTeaser, joinWaitlist }));

function failure(code: string) {
  return Object.assign(new Error(code), { code });
}

function renderPage() {
  render(
    <I18nProvider locale="en">
      <WaitlistSignup locale="en" />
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
    window.history.replaceState(null, '', '/en/join?from=ig');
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
      source: 'ig',
      locale: 'en',
    });
  });

  it('says 50+ when the feed is capped', async () => {
    fetchYearTeaser.mockResolvedValue({ ok: true, username: 'heavy', year: 2026, film_count: 50, capped: true, source: 'rss' });
    renderPage();
    await findDiary('heavy');
    expect(await screen.findByText('50+')).toBeInTheDocument();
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
    expect(link).toHaveAttribute('href', '/en/privacy');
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
  });
});
