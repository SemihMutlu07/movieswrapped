import { describe, expect, it } from 'vitest';

import { suggestEmail } from './emailTypo';

describe('suggestEmail', () => {
  it.each([
    ['ada@gmial.com', 'ada@gmail.com'],
    ['ada@gamil.com', 'ada@gmail.com'],
    ['ada@gmal.com', 'ada@gmail.com'],
    ['ada@gmail.con', 'ada@gmail.com'],
    ['ada@gmail.co', 'ada@gmail.com'],
    ['ada@gmail', 'ada@gmail.com'],
    ['ada@hotmial.com', 'ada@hotmail.com'],
    ['ada@outlok.com', 'ada@outlook.com'],
    ['ada@yahooo.com', 'ada@yahoo.com'],
    ['Ada.Lee@Gmial.com ', 'Ada.Lee@gmail.com'],
  ])('%s -> %s', (typed, fixed) => {
    expect(suggestEmail(typed)).toBe(fixed);
  });

  it.each([
    'ada@gmail.com',
    'ada@hotmail.com.tr',
    'ada@yahoo.co.jp',
    'ada@company.io',
    'ada@itu.edu.tr',
    'ada@ntu.edu.tw',
    'ada@',
    '@gmail.com',
    'not an email',
    '',
  ])('leaves %s alone', (typed) => {
    expect(suggestEmail(typed)).toBeNull();
  });
});
