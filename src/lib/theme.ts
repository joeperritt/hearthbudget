/** Per-login color theme. Saved on the person's profile so it follows them on every device. */
export type AppTheme = 'classic' | 'joe' | 'katie';
const THEMES: AppTheme[] = ['classic', 'joe', 'katie'];
const BAR: Record<AppTheme, string> = { classic: '#1B2B4B', joe: '#111111', katie: '#C92663' };

/** The saved theme wins; without one, fall back to the person's first name, else the original look. */
export function themeFor(profile: { theme?: string | null; display_name?: string | null } | null | undefined): AppTheme {
  if (!profile) return 'classic';
  if (profile.theme && (THEMES as string[]).includes(profile.theme)) return profile.theme as AppTheme;
  const first = (profile.display_name ?? '').trim().split(/\s+/)[0].toLowerCase();
  return first === 'joe' || first === 'katie' ? first : 'classic';
}

/** Switches the palette for the whole app; 'classic' (also the sign-in screen) removes the override. */
export function applyTheme(theme: AppTheme) {
  try {
    const root = document.documentElement;
    if (theme === 'classic') delete root.dataset.theme; else root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[theme]);
  } catch { /* ignore */ }
}
