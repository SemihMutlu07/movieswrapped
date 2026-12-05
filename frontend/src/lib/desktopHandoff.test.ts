import { describe, expect, it } from 'vitest';

import { desktopHandoffUrl } from './desktopHandoff';

describe('desktopHandoffUrl', () => {
  it('keeps the landing URL so export instructions survive the jump', () => {
    expect(
      desktopHandoffUrl({
        surface: 'landing',
        href: 'https://movieswrapped.com/?utm=x',
        origin: 'https://movieswrapped.com',
        locale: 'tr',
      }),
    ).toBe('https://movieswrapped.com/?utm=x');
  });

  it('copies home in the visitor language from story, because session stats cannot follow the link', () => {
    expect(
      desktopHandoffUrl({
        surface: 'story',
        href: 'https://movieswrapped.com/story?u=alice',
        origin: 'https://movieswrapped.com',
        locale: 'en',
      }),
    ).toBe('https://movieswrapped.com/?lang=en');
  });

  it('copies home in the visitor language from results for the same session-storage reason', () => {
    expect(
      desktopHandoffUrl({
        surface: 'results',
        href: 'https://movieswrapped.com/results?u=alice',
        origin: 'https://movieswrapped.com',
        locale: 'tr',
      }),
    ).toBe('https://movieswrapped.com/?lang=tr');
  });
});
