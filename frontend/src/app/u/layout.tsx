import type { ReactNode } from 'react';

import RootDocument from '@/app/RootDocument';

export default function PreparedUserLayout({ children }: { children: ReactNode }) {
  // Year wraps already carry StoryLanguageSwitch. A second fixed EN|TR control
  // overlaps the top-right of every card on a phone.
  return <RootDocument>{children}</RootDocument>;
}
