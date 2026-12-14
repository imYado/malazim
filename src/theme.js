// Dark mode: saved on this device, applied to <html> before the app draws so there is no white flash.
const KEY = 'malazim-theme';
export const isDark = () => { try { return localStorage.getItem(KEY) === 'dark'; } catch (e) { return false; } };
export function applyTheme(dark = isDark()) {
  document.documentElement.classList.toggle('dark', dark);
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.setAttribute('content', dark ? '#0E1524' : '#ffffff');
}
export function setDark(dark) {
  try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch (e) { /* ignore */ }
  applyTheme(dark);
}
