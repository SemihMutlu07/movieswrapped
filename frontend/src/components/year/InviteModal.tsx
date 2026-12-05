'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, X } from 'lucide-react';

import IsolatedModal from '@/components/IsolatedModal';
import { getPlatformInfo } from '@/components/share/modal/platform';
import { useI18n } from '@/i18n/I18nProvider';
import { trackEvent } from '@/lib/analytics';

const DISPLAY = { fontFamily: 'var(--font-anton), Impact, "Arial Narrow Bold", sans-serif' };

// Every way out of the dialog gets its own `from` tag, so the waitlist's
// `source` column shows which channel actually brings friends in.
type Channel = 'link' | 'whatsapp' | 'instagram' | 'tiktok';
const SOURCE: Record<Channel, string> = {
  link: 'share-link',
  whatsapp: 'share-wa',
  instagram: 'share-ig',
  tiktok: 'share-tt',
};
export function inviteUrl(origin: string, channel: Channel): string {
  return `${origin}/join?from=${SOURCE[channel]}`;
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
  const { t } = useI18n();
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

  const text = t('join.share.text');
  const linkUrl = inviteUrl(origin, 'link');
  // The field shows the clean address; Copy still copies the tagged link.
  const shown = `${origin.replace(/^https?:\/\//, '')}/join`;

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
    void navigator.clipboard?.writeText(inviteUrl(origin, channel)).catch(() => undefined);
    setPasteHint(true);
    done(channel);
  }

  const links: { channel: Channel; label: string; href: string; icon: ReactNode; copyFirst?: boolean }[] = [
    {
      channel: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodeURIComponent(`${text} ${inviteUrl(origin, 'whatsapp')}`)}`,
      icon: <WhatsAppIcon />,
    },
    { channel: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/direct/inbox/', icon: <InstagramIcon />, copyFirst: true },
    { channel: 'tiktok', label: 'TikTok', href: 'https://www.tiktok.com/', icon: <TikTokIcon />, copyFirst: true },
  ];

  const iconButton =
    'flex h-12 w-12 items-center justify-center rounded-full border border-[#2c3440] text-white/80 transition hover:border-white/40 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#40bcf4]';

  return (
    <IsolatedModal
      open={open}
      onClose={onClose}
      labelledBy="invite-title"
      panelClassName="max-w-sm rounded-lg border border-white/10 bg-[#14181c] text-white shadow-2xl"
    >
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="invite-title" style={DISPLAY} className="text-3xl uppercase leading-none tracking-wide">
            {t('join.invite.title')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('join.invite.close')}
            className="-mr-2 -mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/50 transition hover:text-white"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="invite-link" className="sr-only">{t('join.invite.linkLabel')}</label>
          <div className="flex items-stretch gap-2">
            <input
              ref={inputRef}
              id="invite-link"
              readOnly
              value={shown}
              onFocus={(event) => event.currentTarget.select()}
              className="min-h-12 min-w-0 flex-1 rounded-md border border-[#2c3440] bg-[#202830] px-3 text-sm text-white/80 focus:border-[#40bcf4] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void copyLink()}
              aria-live="polite"
              style={DISPLAY}
              className={`flex min-h-12 shrink-0 items-center gap-2 rounded-md px-4 text-lg uppercase tracking-wide transition active:translate-y-px ${
                copied ? 'bg-[#00c030] text-white' : 'bg-[#ff8000] text-[#14181c] hover:bg-[#ff9020]'
              }`}
            >
              {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
              {copied ? t('join.invite.copied') : t('join.invite.copy')}
            </button>
          </div>
          {copyFailed && <p role="status" className="text-xs text-[#ff8000]">{t('join.invite.copyManual')}</p>}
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
            {pasteHint && <p role="status" className="text-center text-xs text-white/60">{t('join.invite.pasteHint')}</p>}
          </div>
        )}
      </div>
    </IsolatedModal>
  );
}
