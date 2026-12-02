import type { ReactNode } from 'react';

import RootDocument from '@/app/RootDocument';

export default function PreparedUserLayout({ children }: { children: ReactNode }) {
  return <RootDocument locale="en" showLanguageSwitcher>{children}</RootDocument>;
}
