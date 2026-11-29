const THEME_KEY = 'rc-theme'

export function toggleTheme(): void {
  const isDark = document.documentElement.classList.toggle('dark')
  try {
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light')
  } catch {
    // Storage can be unavailable (private mode); the toggle still applies for this page view.
  }
}
