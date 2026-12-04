import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import PrivacyContent from '@/components/year/PrivacyContent';
import { I18nProvider } from '@/i18n/I18nProvider';
import type { Locale } from '@/i18n/locales';

function renderPrivacy(locale: Locale) {
  render(
    <I18nProvider locale={locale}>
      <PrivacyContent />
    </I18nProvider>,
  );
}

describe('privacy page', () => {
  it('says what is kept and when it is deleted, with the contact address in the sentence', () => {
    renderPrivacy('en');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Privacy: the 2026 wrap waitlist');
    expect(screen.getByText(/delete your email within 30 days/i)).toBeInTheDocument();
    const mail = screen.getByRole('link', { name: 'semihmutlu220@gmail.com' });
    expect(mail).toHaveAttribute('href', 'mailto:semihmutlu220@gmail.com');
    expect(mail.parentElement).toHaveTextContent('To remove your data or ask a question, write to semihmutlu220@gmail.com.');
    expect(screen.getByRole('link', { name: 'Back to the waitlist' })).toHaveAttribute('href', '/join');
  });

  it('keeps the Turkish sentence order around the address', () => {
    renderPrivacy('tr');
    const mail = screen.getByRole('link', { name: 'semihmutlu220@gmail.com' });
    expect(mail.parentElement).toHaveTextContent('Verilerini sildirmek ya da soru sormak için semihmutlu220@gmail.com adresine yaz.');
  });
});
