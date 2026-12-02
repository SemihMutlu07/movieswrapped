import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import PrivacyPage from './page';

async function renderPrivacy(locale: string) {
  render(await PrivacyPage({ params: Promise.resolve({ locale }) }));
}

describe('privacy page', () => {
  it('says what is kept and when it is deleted, with the contact address in the sentence', async () => {
    await renderPrivacy('en');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Privacy: the 2026 wrap waitlist');
    expect(screen.getByText(/delete your email within 30 days/i)).toBeInTheDocument();
    const mail = screen.getByRole('link', { name: 'semihmutlu220@gmail.com' });
    expect(mail).toHaveAttribute('href', 'mailto:semihmutlu220@gmail.com');
    expect(mail.parentElement).toHaveTextContent('To remove your data or ask a question, write to semihmutlu220@gmail.com.');
    expect(screen.getByRole('link', { name: 'Back to the waitlist' })).toHaveAttribute('href', '/en/join');
  });

  it('keeps the Turkish sentence order around the address', async () => {
    await renderPrivacy('tr');
    const mail = screen.getByRole('link', { name: 'semihmutlu220@gmail.com' });
    expect(mail.parentElement).toHaveTextContent('Verilerini sildirmek ya da soru sormak için semihmutlu220@gmail.com adresine yaz.');
  });
});
