import { AR, AR_RULES } from './ar.js';

// shortcut: translates rendered text by exact match (plus a few patterns) instead of wrapping every JSX string in t();
// new English text shows untranslated until it is added to ar.js. Move to t() keys if the site grows a lot.
const ATTRS = ['placeholder', 'aria-label', 'title'];
let lang = 'en';
let observer = null;

export function toAr(en) {
  const key = en.trim();
  if (!key) return en;
  let out = AR[key];
  if (out == null) {
    for (const [re, fn] of AR_RULES) {
      const m = key.match(re);
      if (m) { out = typeof fn === 'function' ? fn(...m) : key.replace(re, fn); break; }
    }
  }
  if (out == null) return en;
  return en.replace(key, arCounts(out)); // keep surrounding spaces
}
// Arabic number agreement for question counts: 1 سؤال واحد, 2 سؤالان, 3–10 أسئلة, 11+ سؤالًا.
function arCounts(t) {
  return t.replace(/(^|[^\d])(\d+) (?:سؤال|أسئلة)(?![\u0600-\u06FF])/g, (m, pre, d) => {
    const n = Number(d);
    return pre + (n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالان' : n >= 3 && n <= 10 ? n + ' أسئلة' : n + ' سؤالًا');
  });
}

function doText(n) {
  if (n.__ar != null && n.nodeValue === n.__ar) return; // already ours
  n.__en = n.nodeValue;
  const ar = toAr(n.__en);
  n.__ar = ar;
  if (ar !== n.nodeValue) n.nodeValue = ar;
}
function doAttrs(el) {
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const v = el.getAttribute(a); const k = '__ar_' + a;
    if (el[k] != null && v === el[k]) continue;
    el['__en_' + a] = v; el[k] = toAr(v);
    if (el[k] !== v) el.setAttribute(a, el[k]);
  }
}
function walk(root) {
  if (root.nodeType === 3) { if (!skip(root.parentNode)) doText(root); return; }
  if (root.nodeType !== 1 || noI18n(root)) return;
  doAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) {
    if (n.nodeType === 1) { if (!noI18n(n)) doAttrs(n); }
    else if (!skip(n.parentNode)) doText(n);
  }
}
const noI18n = (el) => !!(el.closest && el.closest('[data-noi18n]'));
const skip = (el) => !el || /^(SCRIPT|STYLE|TEXTAREA)$/.test(el.nodeName) || (el.closest && el.closest('[data-noi18n]'));

function restore() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) { if (n.__en != null && n.nodeValue === n.__ar) n.nodeValue = n.__en; n.__ar = n.__en = null; }
    else for (const a of ATTRS) { if (n['__en_' + a] != null && n.getAttribute(a) === n['__ar_' + a]) n.setAttribute(a, n['__en_' + a]); n['__ar_' + a] = n['__en_' + a] = null; }
  }
}

function applyLang(l) {
  lang = l === 'ar' ? 'ar' : 'en';
  try { localStorage.setItem('academy-lang', lang); } catch (e) { /* ignore */ }
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'ملازم: دورات بيرسون إدكسل IGCSE وIAS وIAL' : 'Malazim — Pearson Edexcel IGCSE, IAS & IAL courses';
  if (observer) { observer.disconnect(); observer = null; }
  if (lang === 'ar') {
    walk(document.body);
    observer = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') { if (!skip(m.target.parentNode)) doText(m.target); }
        else if (m.type === 'attributes') doAttrs(m.target);
        else m.addedNodes.forEach(walk);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  } else restore();
  window.dispatchEvent(new Event('langchange'));
}
// Crossfade the whole page while the text and direction swap (native View Transitions; plain fade elsewhere).
export function setLang(l) {
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) { applyLang(l); return; }
  if (document.startViewTransition) {
    // the short wait lets React re-render the header button inside the same transition
    document.startViewTransition(() => { applyLang(l); return new Promise((r) => setTimeout(r, 30)); });
    return;
  }
  applyLang(l);
  const root = document.documentElement;
  root.classList.remove('lang-fade'); void root.offsetWidth; root.classList.add('lang-fade');
}
export const getLang = () => lang;
export function initLang() {
  let l = 'en';
  try { l = localStorage.getItem('academy-lang') || 'en'; } catch (e) { /* ignore */ }
  applyLang(l);
}
