import Link from 'next/link';
import { Fragment } from 'react';

import { SITE_URL } from '@/lib/seo';

const URL_PATTERN = /(https:\/\/[^\s()]+[^\s().,;:!?])/g;

/**
 * Guide copy is plain text shared with llms.txt and JSON-LD. On the page, its addresses become links.
 * `exact` keeps the address as written: FAQ answers must read the same as their FAQPage JSON-LD.
 */
export default function LinkedText({ children, exact = false }: { children: string; exact?: boolean }) {
  return (
    <>
      {children.split(URL_PATTERN).map((part, index) => {
        if (index % 2 === 0) return <Fragment key={index}>{part}</Fragment>;
        const label = exact ? part : part.replace(/^https:\/\//, '').replace(/\/$/, '');
        return part.startsWith(`${SITE_URL}/`) ? (
          <Link key={index} href={part.slice(SITE_URL.length)} className="mwj-link break-words">{label}</Link>
        ) : (
          <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="mwj-link break-words">{label}</a>
        );
      })}
    </>
  );
}
