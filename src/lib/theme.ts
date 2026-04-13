export const THEME_STORAGE_KEY = 'doc-search-theme'

export type ThemeChoice = 'light' | 'dark'

export function getStoredTheme(): ThemeChoice | null {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY)
    if (v === 'light' || v === 'dark') return v
  } catch {
    /* ignore */
  }
  return null
}

export function setStoredTheme(t: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, t)
  } catch {
    /* ignore */
  }
}

export function applyThemeClass(t: ThemeChoice): void {
  document.documentElement.classList.toggle('dark', t === 'dark')
}

export function getInitialThemeChoice(): ThemeChoice {
  const stored = getStoredTheme()
  if (stored) return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}
