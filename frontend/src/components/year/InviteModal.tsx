'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, X } from 'lucide-react';

import IsolatedModal from '@/components/IsolatedModal';
import { getPlatformInfo } from '@/components/share/modal/platform';
import { JOIN_PATHS } from '@/i18n/joinCatalogs';
import { useJoinI18n } from '@/i18n/JoinI18n';
import { trackEvent } from '@/lib/analytics';
import { dropKey, useAfterDrop } from './DropCountdown';

// Every way out of the dialog gets its own `from` tag, so the waitlist's
// `source` column shows which channel actually brings friends in.
type Channel = 'link' | 'whatsapp' | 'instagram' | 'tiktok';
const SOURCE: Record<Channel, string> = {
  link: 'share-link',
  whatsapp: 'share-wa',
  instagram: 'share-ig',
  tiktok: 'share-tt',
};
export function inviteUrl(origin: string, channel: Channel, path = JOIN_PATHS.en): string {
  return `${origin}${path}?from=${SOURCE[channel]}`;
}

// Outline brand glyphs in the same stroke style as lucide (paths from Tabler Icons, MIT).
function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}
const WhatsAppIcon = () => (
  <Glyph>
    <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
    <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
  </Glyph>
);
const InstagramIcon = () => (
  <Glyph>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <circle cx="12" cy="12" r="3" />
    <path d="M16.5 7.5v.01" />
  </Glyph>
);
const TikTokIcon = () => (
  <Glyph>
    <path d="M21 7.917v4.034a9.948 9.948 0 0 1-5-1.951v4.5a6.5 6.5 0 1 1-8-6.326v4.326a2.5 2.5 0 1 0 4 2V3h4.083A6.005 6.005 0 0 0 21 7.917z" />
  </Glyph>
);

type Props = { open: boolean; onClose: () => void };

export default function InviteModal({ open, onClose }: Props) {
  const { t, locale } = useJoinI18n();
  // Friends land on the page in the language of the person who invited them.
  const path = JOIN_PATHS[locale];
  const inputRef = useRef<HTMLInputElement>(null);
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [pasteHint, setPasteHint] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
    setIsMobile(getPlatformInfo().isMobile);
  }, []);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setCopyFailed(false);
      setPasteHint(false);
    }
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const afterDrop = useAfterDrop();
  const text = t(dropKey('join.share.text', afterDrop));
  const linkUrl = inviteUrl(origin, 'link', path);
  // The field shows the clean address; Copy still copies the tagged link.
  const shown = `${origin.replace(/^https?:\/\//, '')}${path}`;

  function done(channel: Channel) {
    trackEvent('share_link_succeeded', { surface: 'waitlist', method: channel === 'link' ? 'clipboard' : channel });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(linkUrl);
      setCopied(true);
      setCopyFailed(false);
      done('link');
    } catch {
      // No clipboard access: select the text so Ctrl/Cmd+C still works.
      inputRef.current?.select();
      setCopyFailed(true);
      trackEvent('share_link_failed', { surface: 'waitlist', method: 'clipboard', reason: 'clipboard_unavailable' });
    }
  }

  // Instagram and TikTok have no web link that pre-fills a message, so the
  // tap copies their tagged link and then opens the app (universal link).
  function copyForApp(channel: Channel) {
    void navigator.clipboard?.writeText(inviteUrl(origin, channel, path)).catch(() => undefined);
    setPasteHint(true);
    done(channel);
  }

  const links: { channel: Channel; label: string; href: string; icon: ReactNode; copyFirst?: boolean }[] = [
    {
      channel: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${text} ${inviteUrl(origin, 'whatsapp', path)}`)}`,
      icon: <WhatsAppIcon />,
    },
    { channel: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/direct/inbox/', icon: <InstagramIcon />, copyFirst: true },
    { channel: 'tiktok', label: 'TikTok', href: 'https://www.tiktok.com/', icon: <TikTokIcon />, copyFirst: true },
  ];

  const iconButton =
    'flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/70 text-white transition hover:bg-white hover:text-[#0a080d]';

  return (
    <IsolatedModal
      open={open}
      onClose={onClose}
      labelledBy="invite-title"
      panelClassName="mwj max-w-md rounded-3xl shadow-2xl"
    >
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="invite-title" className="mwj-display text-4xl">
            {t('join.invite.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('join.invite.close')}
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-white/15"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="invite-link" className="sr-only">{t('join.invite.linkLabel')}</label>
          <div className="flex flex-col gap-2 min-[440px]:flex-row">
            <input
              ref={inputRef}
              id="invite-link"
              readOnly
              value={shown}
              onFocus={(event) => event.currentTarget.select()}
              className="mwj-field min-w-0 min-[440px]:flex-1" style={{ fontSize: 16, padding: '0 18px', minHeight: 52 }}
            />
            <button
              type="button"
              onClick={() => void copyLink()}
              aria-live="polite"
              className="mwj-button flex shrink-0 items-center justify-center gap-2 min-[440px]:w-auto!"
              style={{ minHeight: 52, padding: '0 20px', fontSize: 16, ...(copied ? { background: '#fff' } : null) }}
            >
              {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
              {copied ? t('join.invite.copied') : t('join.invite.copy')}
            </button>
          </div>
          {copyFailed && <p role="status" className="text-sm font-semibold text-[#ffb04a]">{t('join.invite.copyManual')}</p>}
        </div>

        {isMobile && (
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center justify-center gap-3">
              {links.map((link) => (
                <a
                  key={link.channel}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => (link.copyFirst ? copyForApp(link.channel) : done(link.channel))}
                  aria-label={link.label}
                  title={link.label}
                  className={iconButton}
                >
                  {link.icon}
                </a>
              ))}
            </div>
            {pasteHint && <p role="status" className="text-center text-sm font-medium">{t('join.invite.pasteHint')}</p>}
          </div>
        )}
      </div>
    </IsolatedModal>
  );
}
