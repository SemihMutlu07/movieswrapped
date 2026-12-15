import { describe, expect, it } from 'vitest';

import { attributionEventProps, readAttribution } from './signupAttribution';

const blank = {
  search: '',
  referrer: '',
  language: '',
  cookie: '',
  pathname: '/join',
};

describe('signup attribution', () => {
  it('keeps a google host and drops the search query', () => {
    const attr = readAttribution({
      ...blank,
      referrer: 'https://www.google.com/search?q=secret',
      language: 'zh-TW',
      cookie: 'mw_country=TW',
    });
    expect(attr.source).toBe('google');
    expect(attr.referrer).toBe('google.com');
    expect(attr.browser_language).toBe('zh-TW');
    expect(attr.country).toBe('TW');
    expect(attr.landing_path).toBe('/join');
    expect(JSON.stringify(attr)).not.toContain('secret');
    expect(attributionEventProps(attr)).toMatchObject({
      source: 'google',
      referrer: 'google.com',
      country: 'TW',
      browser_language: 'zh-TW',
    });
  });

  it('lets a campaign token win over the referrer and over utm', () => {
    const attr = readAttribution({
      ...blank,
      search: '?from=share-ig&utm_source=newsletter',
      referrer: 'https://www.google.co.uk/search?q=x',
    });
    expect(attr.campaign).toBe('share-ig');
    expect(attr.source).toBe('share-ig');
    expect(attr.utm_source).toBe('newsletter');
    expect(attr.referrer).toBe('google.co.uk');
  });

  it('uses utm_source when there is no campaign token', () => {
    const attr = readAttribution({
      ...blank,
      search: '?utm_source=newsletter&utm_medium=email&utm_campaign=dec_launch',
      referrer: 'https://www.google.com/',
    });
    expect(attr.campaign).toBeNull();
    expect(attr.source).toBe('newsletter');
    expect(attr.utm_medium).toBe('email');
    expect(attr.utm_campaign).toBe('dec_launch');
  });

  it('recognizes the same referrers as the backend and ignores our own site', () => {
    const sourceFor = (referrer: string) => readAttribution({ ...blank, referrer }).source;
    expect(sourceFor('https://chatgpt.com/c/abc')).toBe('chatgpt');
    expect(sourceFor('https://t.co/abc')).toBe('x');
    expect(sourceFor('https://l.instagram.com/')).toBe('instagram');
    expect(sourceFor('https://gemini.google.com/')).toBe('gemini');
    expect(sourceFor('android-app://com.google.android.googlequicksearchbox')).toBe('google');
    expect(sourceFor('https://movieswrapped.com/year?email=fan@example.com')).toBe('direct');
    expect(sourceFor('https://deploy-preview-9--movieswrapped.netlify.app/join')).toBe('direct');
    const unknown = readAttribution({ ...blank, referrer: 'https://news.ycombinator.com/item?id=1' });
    expect(unknown.source).toBe('direct');
    expect(unknown.referrer).toBe('news.ycombinator.com');
  });

  it('does not put the free-text answer on the analytics event', () => {
    const attr = readAttribution(blank);
    const props = attributionEventProps(attr, 'other');
    expect(props.heard_from).toBe('other');
    expect(props).not.toHaveProperty('heard_from_detail');
    expect(attributionEventProps(attr, 'not-a-choice')).not.toHaveProperty('heard_from');
  });
});
