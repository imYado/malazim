import React from 'react';
import { all as allAccounts } from './accounts.js';

/* ---------------- People: names and profile pictures ----------------
   Everyone has a first name, last name and @username. With no picture, the avatar is the
   initials on a colour that comes from the username (so it is the same everywhere). */
const COLORS = ['#e4572e', '#f3a712', '#29a36a', '#2b7de9', '#7b5cd6', '#d6457b', '#159a9c', '#c2702a', '#5b6bd6', '#3d9a3d'];
export function colorFor(username) {
  let h = 0; const s = String(username || '?');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}
export function fullName(p) {
  if (!p) return '';
  const n = [p.firstName, p.lastName].filter(Boolean).join(' ').trim();
  return n || (p.username ? '@' + p.username : '');
}
export function initials(p) {
  if (!p) return '?';
  const f = String(p.firstName || '').trim(); const l = String(p.lastName || '').trim();
  if (f || l) return ((f[0] || '') + (l[0] || '')).toUpperCase();
  return String(p.username || '?').slice(0, 2).toUpperCase();
}

export function UserAvatar({ p, size = 34, className = '' }) {
  const st = { width: size, height: size, fontSize: Math.round(size * 0.4), background: p && p.avatar ? 'transparent' : colorFor(p && p.username) };
  return (
    <span className={'uav ' + className} style={st} aria-hidden="true" data-noi18n>
      {p && p.avatar ? <img src={p.avatar} alt="" /> : initials(p)}
    </span>
  );
}

// Crop a picked image to a square and shrink it to 128px, as a small JPEG data URL.
export function shrinkImage(file, px = 128) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) { reject(new Error('Choose an image file.')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas'); c.width = px; c.height = px;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, px, px);
      g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, px, px);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be opened as a picture.')); };
    img.src = url;
  });
}

/* ---------------- Who is who in the classes ----------------
   Posts and comments store the author's @username. A person's name and picture come from their
   account (or, for the demo people below, from this list). */
export const slug = (n) => String(n || '').trim().toLowerCase().replace(/^@+/, '').replace(/\s+/g, '.').replace(/[^a-z0-9_.]/g, '');
const DEMO = {
  'demo.student': { firstName: 'Demo', lastName: 'Student', role: 'student' },
  'sample.student.a': { firstName: 'Sample', lastName: 'student A', role: 'student' },
  'sample.student.b': { firstName: 'Sample', lastName: 'student B', role: 'student' },
  'ali.h': { firstName: 'Ali', lastName: 'H.', role: 'student' },
  'sara.m': { firstName: 'Sara', lastName: 'M.', role: 'student' }
};
export const DEMO_STUDENTS = ['sample.student.a', 'sample.student.b'];
export function meU(app) {
  const s = app.state; const a = s.account;
  if (a) return a.username;
  return s.role === 'teacher' ? 'omar.khalil' : 'demo.student';
}
export function personOf(app, u) {
  const s = app.state; const a = s.account;
  if (a && a.username === u) return a;
  const acc = allAccounts().find((x) => x.username === u); if (acc) return acc;
  if (s.people && s.people[u]) return Object.assign({ username: u }, s.people[u]);
  if (DEMO[u]) return Object.assign({ username: u }, DEMO[u]);
  const t = (app.data().courses || []).find((c) => slug(c.teacher) === u);
  if (t) { const [f, ...l] = t.teacher.split(' '); return { username: u, firstName: f, lastName: l.join(' '), role: 'teacher' }; }
  return { username: u };
}
// Keep a copy of the logged-in person's name and picture with the class data, so others can see it.
export function rememberMe(app) {
  const a = app.state.account; if (!a) return {};
  const cur = (app.state.people || {})[a.username] || {};
  const me = { firstName: a.firstName || '', lastName: a.lastName || '', avatar: a.avatar || '', role: a.role };
  if (cur.firstName === me.firstName && cur.lastName === me.lastName && cur.avatar === me.avatar && cur.role === me.role) return {};
  return { people: Object.assign({}, app.state.people, { [a.username]: me }) };
}

/* ---------------- Class posts ----------------
   post = { id, u, role, at, kind, pinned, text, edited, likes: { username: time }, comments: [comment], poll }
   comment = { id, u, role, at, text, edited, likes, replyTo (id of the comment it answers) } */
const DAY = 86400000;
export function seedPosts(cid, c) {
  const t = slug(c.teacher); const base = Date.parse('2026-12-01T09:00:00Z');
  return [
    { id: 'w-' + cid, u: t, role: 'teacher', at: base, pinned: true, kind: 'Announcement', text: `Welcome to ${c.short}. Announcements, homework and exams for this course will appear here.`, likes: {}, comments: [] },
    { id: 'poll-' + cid, u: t, role: 'teacher', at: base + 9 * DAY, text: 'When should we hold the live revision session?', likes: { 'sample.student.a': base + 10 * DAY },
      comments: [{ id: 'c1-' + cid, u: 'sample.student.a', role: 'student', at: base + 10 * DAY, text: 'Saturday works best for me.', likes: {} }],
      poll: { opts: ['Saturday 5 pm', 'Sunday 5 pm', 'Monday 7 pm'], votes: { 'sample.student.a': 0, 'sample.student.b': 1, 'ali.h': 0, 'sara.m': 2 } } }
  ];
}
const whoToU = (w) => (String(w || '').startsWith('@') ? String(w).slice(1) : slug(w));
// Posts saved by older versions used { who, time, replies }: bring them to the new shape.
export function normPost(p) {
  if (p.u && p.comments) return p;
  const at = typeof p.id === 'number' ? p.id : Date.now() - 2 * DAY;
  return {
    id: p.id, u: p.u || whoToU(p.who), role: p.role, at: p.at || at, kind: p.kind, pinned: p.pinned || p.time === 'Pinned', text: p.text, likes: p.likes || {}, poll: p.poll,
    comments: (p.replies || []).map((r, i) => ({ id: p.id + '-r' + i, u: whoToU(r.who), role: r.role, at: at + i + 1, text: r.text, likes: {} }))
  };
}
export const classPosts = (app, cid) => {
  const c = app.data().courses.find((x) => x.id === cid);
  return ((app.state.posts || {})[cid] || (c ? seedPosts(cid, c) : [])).map(normPost);
};
export const classIds = (app) => (app.state.role === 'teacher' ? ['p1', 'p3'] : app.state.role === 'admin' ? app.data().courses.filter((c) => !c.soon).map((c) => c.id) : Object.keys(app.state.owned || {}));

export function ago(at) {
  const d = Date.now() - at;
  if (d < 60000) return 'Just now';
  if (d < 3600000) return `${Math.floor(d / 60000)} min ago`;
  if (d < DAY) return `${Math.floor(d / 3600000)} h ago`;
  const n = Math.floor(d / DAY);
  if (n < 7) return n === 1 ? '1 day ago' : `${n} days ago`;
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export const MENTION_RE = /(@[a-z0-9_.]*[a-z0-9_])/gi;
export const mentionsIn = (text) => Array.from(new Set((String(text || '').match(MENTION_RE) || []).map((m) => m.slice(1).toLowerCase())));

/* ---------------- Unread: new announcements and homework you haven't opened ----------------
   state.seenItems[username] = { 'p:<post id>': 1, 'w:<work id>': 1 }. Opening a post or a homework/exam marks it seen. */
export function unread(app) {
  const s = app.state; const u = meU(app); const seen = (s.seenItems || {})[u] || {};
  const out = { total: 0, byClass: {} };
  classIds(app).forEach((cid) => {
    const r = { posts: new Set(), homework: new Set(), exam: new Set(), n: 0 };
    classPosts(app, cid).forEach((p) => { if (p.u !== u && p.kind && !p.pinned && !seen['p:' + p.id]) r.posts.add(String(p.id)); });
    if (s.role === 'student') (s.qwork || []).filter((w) => w.cid === cid && !seen['w:' + w.id]).forEach((w) => r[w.kind === 'exam' ? 'exam' : 'homework'].add(w.id));
    r.n = r.posts.size + r.homework.size + r.exam.size;
    out.byClass[cid] = r; out.total += r.n;
  });
  return out;
}
export function seenPatch(app, key) {
  const s = app.state; const u = meU(app); const mine = (s.seenItems || {})[u] || {};
  if (mine[key]) return null;
  return { seenItems: Object.assign({}, s.seenItems, { [u]: Object.assign({}, mine, { [key]: 1 }) }) };
}
export const workTime = (w) => w.at || (/^w\d{10,}$/.test(w.id) ? Number(w.id.slice(1)) : Date.parse('2026-12-12T09:00:00Z'));
