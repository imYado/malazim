import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.core.jsx';
import './styles.css';
import { initLang } from './i18n.js';

const SAVE_KEY = 'academy-demo-v1';
const SAVED = ['role', 'owned', 'ip', 'hw', 'exStatus', 'a1', 'a2', 'a3', 'a4', 'mk', 'exFb', 'book', 'staff', 't', 'qDone', 'bms',
  'tasks', 'fu', 'live', 'liveReq', 'helpSent', 'helpText', 'purchases', 'bp', 'sitting', 'arabic', 'parent', 'nh', 'nhPosted', 'lastPaid', 'pos', 'cues', 'cueDone', 'lessonSel', 'posts', 'exams', 'tutor', 'chal', 'usedCodes'];
const VIEWS = ['home', 'year', 'sections', 'courses', 'course', 'bundle', 'lesson', 'checkout', 'paid', 'bundles', 'my', 'tools', 'teacher', 'follow', 'admin', 'class'];

function fromHash() {
  const [view, param, tab] = window.location.hash.replace(/^#\/?/, '').split('/');
  if (!VIEWS.includes(view)) return { view: 'home' };
  const o = { view };
  if (view === 'year' && param) o.year = Number(param) || 12;
  if (view === 'course' && param) { o.cid = param; if (tab) o.ctab = tab; }
  if (view === 'bundle' && param) o.bid = param;
  return o;
}
function toHash(s) {
  if (s.view === 'year') return '#/year/' + s.year;
  if (s.view === 'course') return '#/course/' + s.cid + '/' + s.ctab;
  if (s.view === 'bundle') return '#/bundle/' + s.bid;
  return '#/' + s.view;
}

class Site extends App {
  constructor(p) {
    super(p);
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (saved) Object.assign(this.state, saved);
      this.state.vurl = JSON.parse(localStorage.getItem(SAVE_KEY + '-v') || '{}');
    } catch (e) { /* storage unavailable */ }
    Object.assign(this.state, fromHash());
    this.state.playing = false; this.state.activeCue = null;
    if (['teacher', 'follow', 'admin'].includes(this.state.view)) {
      this.state.role = this.state.view;
    } else if (this.state.role !== 'student') {
      this.state.view = this.state.role;
    }
  }
  componentDidMount() {
    super.componentDidMount();
    this.onPop = () => this.setState(fromHash());
    window.addEventListener('popstate', this.onPop);
    this.onLang = () => this.forceUpdate();
    window.addEventListener('langchange', this.onLang);
    if (window.location.hash !== toHash(this.state)) window.history.replaceState(null, '', toHash(this.state));
  }
  componentWillUnmount() {
    super.componentWillUnmount();
    window.removeEventListener('popstate', this.onPop);
    window.removeEventListener('langchange', this.onLang);
  }
  componentDidUpdate(prevProps, prev) {
    const s = this.state;
    const h = toHash(s);
    if (h !== toHash(prev) && h !== window.location.hash) window.history.pushState(null, '', h);
    if (s.view !== prev.view || s.cid !== prev.cid || s.bid !== prev.bid || s.year !== prev.year) window.scrollTo({ top: 0 });
    const out = {};
    SAVED.forEach((k) => { out[k] = s[k]; });
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(out));
      const v = {}; Object.keys(s.vurl || {}).forEach((k) => { if (s.vurl[k] && !s.vurl[k].startsWith('blob:')) v[k] = s.vurl[k]; });
      localStorage.setItem(SAVE_KEY + '-v', JSON.stringify(v));
    } catch (e) { /* ignore */ }
  }
}

window.resetDemo = () => { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(SAVE_KEY + '-v'); } catch (e) {} window.location.hash = '#/home'; window.location.reload(); };

createRoot(document.getElementById('root')).render(<Site />);
initLang();

// Tab bars: replay a short settle-in on the content under the tab bar that was clicked.
document.addEventListener('click', (e) => {
  const tab = e.target.closest && e.target.closest('[role=tab]');
  const scope = tab && !tab.closest('footer') && tab.closest('section');
  if (!scope) return;
  requestAnimationFrame(() => { scope.classList.remove('tab-swap'); void scope.offsetWidth; scope.classList.add('tab-swap'); });
});
