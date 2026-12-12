import { describe, expect, it } from 'vitest';
import { resolveTimezone } from '@/lib/ai/config';

describe('resolveTimezone', () => {
  it('accepts IANA zones and strips POSIX colons and stray quotes', () => {
    expect(resolveTimezone('Asia/Kolkata')).toBe('Asia/Kolkata');
    expect(resolveTimezone(undefined, ':UTC')).toBe('UTC'); // Vercel / AWS Lambda TZ
    expect(resolveTimezone('"Asia/Kolkata"')).toBe('Asia/Kolkata');
  });

  it('falls back past invalid or empty values to UTC', () => {
    expect(resolveTimezone('', ':Not/AZone')).toBe('UTC');
    expect(resolveTimezone('Mars/Base', 'Europe/London')).toBe('Europe/London');
    expect(resolveTimezone()).toBe('UTC');
  });
});
