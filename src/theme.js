// Theme: 'light', 'dark' or 'auto' (follows the phone/computer setting). Saved on this device.
// index.html applies it before the app draws, so there is no white flash.
const KEY = 'malazim-theme';
const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
export const getTheme = () => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'auto'; } catch (e) { return 'auto'; } };
export const isDark = (t = getTheme()) => t === 'dark' || (t === 'auto' && !!mq && mq.matches);
export function applyTheme() {
  const dark = isDark();
  document.documentElement.classList.toggle('dark', dark);
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => m.setAttribute('content', dark ? '#0E1524' : '#ffffff'));
}
export function setTheme(t) {
  try { localStorage.setItem(KEY, t); } catch (e) { /* ignore */ }
  applyTheme();
}
if (mq) { const f = () => { if (getTheme() === 'auto') applyTheme(); }; if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f); }
