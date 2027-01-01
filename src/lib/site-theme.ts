import { setTheme } from 'astro-pure/utils'

export function updateSiteTheme(mode?: 'dark' | 'light' | 'toggle') {
  const theme =
    mode === 'toggle'
      ? document.documentElement.classList.contains('dark')
        ? 'light'
        : 'dark'
      : mode
  const applied = setTheme(theme, true)
  const toggle = document.getElementById('toggleDarkMode')
  if (toggle && applied) toggle.dataset.theme = applied
  return applied
}
