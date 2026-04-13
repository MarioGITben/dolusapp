import { useEffect, useState } from 'react'
import {
  applyThemeClass,
  getInitialThemeChoice,
  setStoredTheme,
  type ThemeChoice,
} from '@/lib/theme'

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeChoice>(() =>
    getInitialThemeChoice(),
  )

  useEffect(() => {
    applyThemeClass(theme)
    setStoredTheme(theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute(
        'content',
        theme === 'dark' ? '#16171d' : '#f8f6ff',
      )
    }
  }, [theme])

  const toggleTheme = () => {
    setThemeState((t) => (t === 'dark' ? 'light' : 'dark'))
  }

  return { theme, toggleTheme }
}
