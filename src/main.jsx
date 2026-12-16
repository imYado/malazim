import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.core.jsx';
import './styles.css';
import { initLang } from './i18n.js';
import { applyTheme } from './theme.js';
applyTheme();
// no pinch zoom on phones (iOS ignores user-scalable=no)
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
import { current, subscribe, saveProfile } from './accounts.js';
import { checkAccess, ALL_EXAMS, teacherBySlug } from './catalog.jsx';

// Who may see what: logged-out visitors and students see student pages; teachers their own tools; admins everything.
const HOME_OF = { student: 'home', teacher: 'teacher', follow: 'follow', admin: 'home' };
// Admin mode: every live course is open. The test-student purchases are kept aside and come back in student mode.
export const ADMIN_UNTIL = 4102444800000;
const allowed = (acc, role) => role === 'student' || (!!acc && (acc.role === 'admin' || acc.role === role));
const baseRole = (acc) => (acc ? acc.role : 'student');
function guard(o, acc) {
  // o has view (and maybe role); returns a safe { view, role }
  let role = o.role || 'student'; let view = o.view;
  if (['teacher', 'follow', 'admin'].includes(view) && !(['admin', 'teacher'].includes(view) && role === 'admin')) { if (allowed(acc, view)) role = view; else { role = baseRole(acc); view = HOME_OF[role]; } }
  if (!allowed(acc, role)) { role = baseRole(acc); view = HOME_OF[role]; }
  if (acc && (view === 'login' || view === 'signup')) view = HOME_OF[role];
  return { view, role };
}

const SAVE_KEY = 'academy-demo-v1';
const SAVED = ['role', 'owned', 'until', 'expired', 'ip', 'hw', 'exStatus', 'a1', 'a2', 'a3', 'a4', 'mk', 'exFb', 'book', 'staff', 't', 'qDone', 'bms',
  'tasks', 'fu', 'live', 'liveReq', 'helpSent', 'helpText', 'purchases', 'bp', 'sitting', 'arabic', 'parent', 'nh', 'nhPosted', 'lastPaid', 'pos', 'cues', 'cueDone', 'lessonSel', 'posts', 'exams', 'qwork', 'watched', 'profile', 'cf', 'tutor', 'usedCodes', 'noteSeen', 'adminNews', 'people', 'stuState', 'seenItems'];
const VIEWS = ['notfound', 'home', 'year', 'sections', 'courses', 'course', 'bundle', 'lesson', 'checkout', 'paid', 'bundles', 'my', 'tools', 'teacher', 'follow', 'admin', 'class', 'faq', 'tutor', 'mycourses', 'account', 'login', 'signup'];

function fromHash() {
  const [view, param, tab] = window.location.hash.replace(/^#\/?/, '').split('/');
  if (view === 'year' || view === 'teachers' || view === 'bundles') return { view: 'courses' }; // bundles now live on the Courses page // old pages now live in Courses
  if (!VIEWS.includes(view)) return { view: 'home' };
  const o = { view };
  if (view === 'year' && param) o.year = Number(param) || 12;
  if (view === 'course' && param) { o.cid = param; if (tab) o.ctab = tab; }
  if (view === 'bundle' && param) o.bid = param;
  if (view === 'tutor' && param) o.tid = param;
  return o;
}
function toHash(s) {
  if (s.view === 'notfound') return s.nfHash || '#/notfound';
  if (s.view === 'year') return '#/year/' + s.year;
  if (s.view === 'course') return '#/course/' + s.cid + '/' + s.ctab;
  if (s.view === 'bundle') return '#/bundle/' + s.bid;
  if (s.view === 'tutor') return '#/tutor/' + s.tid;
  return '#/' + s.view;
}

class Site extends App {
  // A course, bundle or teacher link that names nothing we offer opens the not-found page instead of crashing.
  known(o) {
    const d = this.data();
    const bad = (o.view === 'course' && !d.courses.some((c) => c.id === o.cid))
      || (o.view === 'bundle' && !d.bundles.some((b) => b.id === o.bid))
      || (o.view === 'tutor' && !teacherBySlug(o.tid));
    return bad ? { view: 'notfound', nfHash: window.location.hash, cid: null, bid: null, tid: null } : o;
  }
  constructor(p) {
    super(p);
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (saved) Object.assign(this.state, saved);
      if (!saved || !saved.role) { const a = current(); if (a && a.role === 'admin') this.state.role = 'admin'; } // admins start in admin mode
      this.state.vurl = JSON.parse(localStorage.getItem(SAVE_KEY + '-v') || '{}');
    } catch (e) { /* storage unavailable */ }
    { // forget collections and exams that are no longer offered
      const ids = new Set(this.data().courses.map((c) => c.id)); const keep = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => ids.has(k)));
      ['owned', 'until', 'expired', 'ip'].forEach((k) => { this.state[k] = keep(this.state[k]); });
      const ex = (p) => (p && p.exams ? Object.assign({}, p, { exams: p.exams.filter((e) => ALL_EXAMS.includes(e)) }) : p);
      this.state.profile = ex(this.state.profile); this.state.cf = ex(this.state.cf);
    }
    Object.assign(this.state, checkAccess(this.state));
    Object.assign(this.state, this.known(fromHash()));
    this.state.playing = false; this.state.activeCue = null;
    this.state.account = current();
    Object.assign(this.state, guard(this.state, this.state.account));
    Object.assign(this.state, this.modeSwap({ role: 'student' }, this.state));
    if (!['student', 'admin'].includes(this.state.role) && !['class', 'account'].includes(this.state.view) && this.state.view !== this.state.role) this.state.view = HOME_OF[this.state.role];
  }
  componentDidMount() {
    super.componentDidMount();
    this.onPop = () => { const h = this.known(fromHash()); this.setState(Object.assign(h, guard(Object.assign({ role: this.state.role }, h), this.state.account)), () => { const t = toHash(this.state); if (window.location.hash !== t) window.history.replaceState(null, '', t); }); };
    this.unsub = subscribe((acc) => {
      const role = baseRole(acc);
      const fromLogin = ['login', 'signup'].includes(this.state.view);
      let backTo = null; if (fromLogin && acc) { try { const h = (sessionStorage.getItem('malazim-back') || '').replace(/^#\/?/, '').split('/')[0]; if (VIEWS.includes(h) && !['login', 'signup'].includes(h)) backTo = h; } catch (e) { /* ignore */ } }
      const keep = (!fromLogin || !acc) && ((acc && this.state.view === 'account') || (role === 'student' && !['teacher', 'follow', 'admin'].includes(this.state.view)) || (role === 'admin' && this.state.view !== 'follow'));
      const o = { account: acc, role, view: keep ? this.state.view : backTo && (role === 'admin' || (role === 'student' && !['teacher', 'follow', 'admin'].includes(backTo))) ? backTo : HOME_OF[role] };
      // students: use the grade and exams saved on the account, or ask for them once
      if (acc && acc.role === 'student') {
        if (acc.profile) { o.profile = Object.assign({}, acc.profile, { exams: (acc.profile.exams || []).filter((e) => ALL_EXAMS.includes(e)) }); acc.profile = o.profile; if (!this.state.cf) o.cf = { exams: acc.profile.exams, grade: acc.profile.grade || 'all', subject: null }; }
        else if (this.state.profile) saveProfile(this.state.profile);
      }
      this.setState(o);
    });
    window.addEventListener('popstate', this.onPop);
    this.onLang = () => this.forceUpdate();
    this.onAskProfile = () => this.setState({ askProfile: true });
    window.addEventListener('malazim-profile', this.onAskProfile);
    window.addEventListener('langchange', this.onLang);
    if (window.location.hash !== toHash(this.state)) window.history.replaceState(null, '', toHash(this.state));
  }
  componentWillUnmount() {
    super.componentWillUnmount();
    window.removeEventListener('popstate', this.onPop);
    if (this.unsub) this.unsub();
    window.removeEventListener('langchange', this.onLang);
    window.removeEventListener('malazim-profile', this.onAskProfile);
  }
  // Entering admin mode opens every course; leaving it brings back the test student's own purchases.
  modeSwap(prev, s) {
    const wasA = prev.role === 'admin'; const isA = s.role === 'admin';
    if (isA && !s.stuState) {
      const owned = {}; const until = {};
      this.data().courses.filter((c) => !c.soon).forEach((c) => { owned[c.id] = true; until[c.id] = ADMIN_UNTIL; });
      return { stuState: { owned: s.owned, until: s.until, expired: s.expired, ip: s.ip }, owned, until, expired: {}, ip: {} };
    }
    if (!isA && (wasA || s.stuState)) {
      const b = s.stuState || {};
      return { stuState: null, owned: b.owned || {}, until: b.until || {}, expired: b.expired || {}, ip: b.ip || {} };
    }
    return null;
  }
  componentDidUpdate(prevProps, prev) {
    const s = this.state;
    if (prev.role !== s.role) { const o = this.modeSwap(prev, s); if (o) this.setState(o); }
    const h = toHash(s);
    if (h !== toHash(prev) && h !== window.location.hash) window.history.pushState(null, '', h);
    if (s.view !== prev.view || s.cid !== prev.cid || s.bid !== prev.bid || s.year !== prev.year) window.scrollTo({ top: 0, behavior: 'instant' });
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

// If a page throws, show a way back instead of a blank screen.
class Boundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err) { console.error(err); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <main className="sec" style={{ paddingTop: 80, alignItems: 'flex-start' }}>
        <h1 className="h1">Something went wrong on this page.</h1>
        <p className="lead muted">Reload to try again, or go back to the home page.</p>
        <div className="row" style={{ gap: 10 }}>
          <button type="button" className="btn btn-p" onClick={() => window.location.reload()}>Reload</button>
          <button type="button" className="btn btn-w" onClick={() => { window.location.hash = '#/home'; window.location.reload(); }}>Home</button>
        </div>
      </main>
    );
  }
}

createRoot(document.getElementById('root')).render(<Boundary><Site /></Boundary>);
initLang();

// Tab bars: replay a short settle-in on the content under the tab bar that was clicked.
document.addEventListener('click', (e) => {
  const tab = e.target.closest && e.target.closest('[role=tab]');
  const scope = tab && !tab.closest('footer') && tab.closest('section');
  if (!scope) return;
  requestAnimationFrame(() => { scope.classList.remove('tab-swap'); void scope.offsetWidth; scope.classList.add('tab-swap'); });
});
