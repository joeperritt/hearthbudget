import { describe, expect, it } from 'vitest';
import { themeFor } from '@/lib/theme';

describe('per-login theme', () => {
  it('uses the theme saved on the profile', () => {
    expect(themeFor({ theme: 'katie', display_name: 'Joe' })).toBe('katie');
    expect(themeFor({ theme: 'joe', display_name: 'Katie' })).toBe('joe');
  });
  it('falls back to the first name, and to the original look for anyone else or signed out', () => {
    expect(themeFor({ theme: null, display_name: 'Katie Perritt' })).toBe('katie');
    expect(themeFor({ display_name: 'Joe' })).toBe('joe');
    expect(themeFor({ theme: 'neon', display_name: 'Sam' })).toBe('classic');
    expect(themeFor(null)).toBe('classic');
  });
});
