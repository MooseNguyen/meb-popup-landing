import { expect, test } from '@playwright/test';
import { escapeHtmlAttribute, parseRegisterFormUrl, parseSiteUrl } from '../config/site-env';

// Pure Node checks: run once, not per browser project.
test.describe('site env validation', () => {
  test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || isMobile, 'runs once');

  test('accepts Google Form links', () => {
    expect(parseRegisterFormUrl('https://forms.gle/abc123')).toBe('https://forms.gle/abc123');
    expect(parseRegisterFormUrl('https://docs.google.com/forms/d/e/xyz/viewform')).toBe(
      'https://docs.google.com/forms/d/e/xyz/viewform',
    );
  });

  test('rejects missing, non-https and non-Google links', () => {
    expect(() => parseRegisterFormUrl(undefined)).toThrow('not set');
    expect(() => parseRegisterFormUrl('not a url')).toThrow('not a valid URL');
    expect(() => parseRegisterFormUrl('http://forms.gle/abc')).toThrow();
    expect(() => parseRegisterFormUrl('https://docs.google.com/spreadsheets/d/x')).toThrow();
    expect(() => parseRegisterFormUrl('https://forms.gle.evil.com/abc')).toThrow();
    expect(() => parseRegisterFormUrl('javascript:alert(1)')).toThrow();
  });

  test('normalises the site URL to its origin and requires https', () => {
    expect(parseSiteUrl('https://meb.example.com/some/path')).toBe('https://meb.example.com');
    expect(() => parseSiteUrl('http://meb.example.com')).toThrow('https');
  });

  test('escapes characters that could break out of an HTML attribute', () => {
    expect(escapeHtmlAttribute('a"b<c>&')).toBe('a&quot;b&lt;c&gt;&amp;');
  });
});
