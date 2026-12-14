import React, { useState, useEffect, useRef } from 'react';
import { UserAvatar, fullName, personOf, meU, classPosts, classIds, ago, mentionsIn, slug, workTime } from './people.jsx';

/* ---------------- Notifications ----------------
   Worked out from the class boards each time, so un-liking or deleting a comment also removes its notification:
   - likes on your posts and comments (with who liked), comments on your posts, replies to your comments, @mentions
   - announcements, homework and exams in your classes
   - academy news posted by an admin
   - a reminder when a course you own ends in 10 days or less, with a button to extend it
   state.noteSeen[username] = time you last opened the list. state.adminNews = [{ id, text, at, by }] */
const DAY = 86400000;
const clip = (t, n = 70) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x; };

export function collectNotes(app) {
  const s = app.state; const u = meU(app); const out = [];
  const courses = app.data().courses;
  classIds(app).forEach((cid) => {
    const c = courses.find((x) => x.id === cid); if (!c) return;
    classPosts(app, cid).forEach((p) => {
      const base = { cid, pid: p.id, course: c.short };
      const seen = new Set();
      if (p.u !== u && p.kind && !p.pinned) out.push(Object.assign({ id: 'a' + p.id, kind: 'announce', from: [p.u], at: p.at, text: p.text, label: p.kind }, base));
      if (p.u === u) {
        const likes = Object.entries(p.likes || {}).filter(([w]) => w !== u).sort((a, b) => b[1] - a[1]);
        if (likes.length) out.push(Object.assign({ id: 'lp' + p.id, kind: 'like', on: 'post', from: likes.map(([w]) => w), at: likes[0][1], text: p.text }, base));
      } else if (p.u !== u && mentionsIn(p.text).includes(u)) out.push(Object.assign({ id: 'mp' + p.id, kind: 'mention', on: 'post', from: [p.u], at: p.edited || p.at, text: p.text }, base));
      const mine = new Set(p.comments.filter((x) => x.u === u).map((x) => x.id));
      p.comments.forEach((x) => {
        if (x.u === u) {
          const likes = Object.entries(x.likes || {}).filter(([w]) => w !== u).sort((a, b) => b[1] - a[1]);
          if (likes.length) out.push(Object.assign({ id: 'lc' + x.id, kind: 'like', on: 'comment', cmid: x.id, from: likes.map(([w]) => w), at: likes[0][1], text: x.text }, base));
          return;
        }
        const k = x.replyTo && mine.has(x.replyTo) ? 'reply' : p.u === u ? 'comment' : mentionsIn(x.text).includes(u) ? 'mention' : null;
        if (k && !seen.has(x.id)) { seen.add(x.id); out.push(Object.assign({ id: 'c' + x.id, kind: k, on: 'comment', cmid: x.id, from: [x.u], at: x.at, text: x.text }, base)); }
      });
    });
  });
  if (s.role === 'student') { // homework and exams set in your classes
    const mine = new Set(classIds(app));
    (s.qwork || []).filter((w) => mine.has(w.cid)).forEach((w) => {
      const c = courses.find((x) => x.id === w.cid); if (!c) return;
      out.push({ id: 'w' + w.id, kind: 'work', work: w.id, tab: w.kind === 'exam' ? 'exams' : 'homework', label: w.kind === 'exam' ? 'exam' : 'homework', cid: w.cid, course: c.short, from: [slug(c.teacher)], at: workTime(w), text: w.title });
    });
  }
  (s.adminNews || []).forEach((n) => out.push({ id: 'n' + n.id, kind: 'news', from: [n.by], at: n.at, text: n.text }));
  if (s.role === 'student') {
    Object.keys(s.owned || {}).forEach((cid) => {
      const until = (s.until || {})[cid]; if (!until) return;
      const left = until - Date.now();
      if (left > 0 && left <= 10 * DAY) {
        const c = courses.find((x) => x.id === cid);
        out.push({ id: 'x' + cid + until, kind: 'expiry', cid, at: until - 10 * DAY, until, days: Math.max(1, Math.ceil(left / DAY)), course: c ? c.title : cid });
      }
    });
  }
  return out.sort((a, b) => (b.kind === 'expiry') - (a.kind === 'expiry') || b.at - a.at).slice(0, 60);
}

const Bell = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>;

function names(app, from) {
  const n = from.map((w) => fullName(personOf(app, w)));
  if (n.length === 1) return n[0];
  if (n.length === 2) return `${n[0]} and ${n[1]}`;
  return `${n[0]}, ${n[1]} and ${n.length - 2} other${n.length - 2 === 1 ? '' : 's'}`;
}
function line(n, who) {
  switch (n.kind) {
    case 'like': return `${who} liked your ${n.on}`;
    case 'comment': return `${who} commented on your post`;
    case 'reply': return `${who} replied to your comment`;
    case 'mention': return `${who} mentioned you`;
    case 'announce': return `${who} posted in ${n.course}`;
    case 'work': return n.label === 'exam' ? `${who} set a new exam in ${n.course}` : `${who} set new homework in ${n.course}`;
    default: return '';
  }
}

export function NoteBell({ app }) {
  const s = app.state; const u = meU(app);
  const [open, setOpen] = useState(false);
  const [since, setSince] = useState(0);
  const [who, setWho] = useState(null);
  const ref = useRef(null);
  const notes = collectNotes(app);
  const seenItems = (s.seenItems || {})[u] || {};
  const unseen = (n) => (n.kind === 'announce' && !seenItems['p:' + n.pid]) || (n.kind === 'work' && !seenItems['w:' + n.work]);
  const seenAt = (s.noteSeen || {})[u] || 0;
  const unread = notes.filter((n) => n.at > seenAt).length;
  useEffect(() => {
    if (!open) return undefined;
    const off = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); window.removeEventListener('keydown', esc); };
  }, [open]);
  const toggle = () => {
    if (!open) { setSince(seenAt); app.setState({ noteSeen: Object.assign({}, s.noteSeen, { [u]: Date.now() }) }); }
    setOpen(!open); setWho(null);
  };
  const go = (n) => {
    setOpen(false);
    if (n.pid != null) app.setState({ view: 'class', classCid: n.cid, classTab: 'posts', postOpen: { cid: n.cid, id: n.pid }, workOpen: null });
    else if (n.work) app.setState({ view: 'class', classCid: n.cid, classTab: n.tab, postOpen: null, workOpen: n.work, workWho: null });
    window.scrollTo(0, 0);
  };
  const extend = (n) => { setOpen(false); app.setState({ cart: [{ kind: 'extend', id: n.cid, ip: {} }], view: 'checkout' }); window.scrollTo(0, 0); };
  return (
    <span ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="btn btn-sm btn-g bellbtn" aria-haspopup="dialog" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} onClick={toggle}>
        <Bell />{unread ? <span className="belln num">{unread > 9 ? '9+' : unread}</span> : null}
      </button>
      {open ? (
        <div className="notepanel" role="dialog" aria-label="Notifications">
          <div className="row between" style={{ padding: '10px 14px 8px' }}><b style={{ fontSize: 16 }}>Notifications</b></div>
          {notes.length === 0 ? <p className="muted" style={{ padding: '6px 14px 16px', fontSize: 14 }}>Nothing yet. Likes, replies, mentions and class announcements will show up here.</p> : null}
          {notes.map((n) => {
            const isNew = n.at > since;
            if (n.kind === 'expiry') return (
              <div key={n.id} className={'note warn' + (isNew ? ' new' : '')}>
                <span className="noteic" aria-hidden="true">⏳</span>
                <div className="stack" style={{ gap: 6, minWidth: 0, flex: 1 }}>
                  <span style={{ fontSize: 14, lineHeight: 1.45 }}>{n.days === 1 ? `Your access to ${n.course} ends tomorrow.` : `Your access to ${n.course} ends in ${n.days} days.`}</span>
                  <span className="muted" style={{ fontSize: 12.5 }}>Extend it to keep your lessons and progress.</span>
                  <button type="button" className="btn btn-sm btn-p" style={{ alignSelf: 'flex-start' }} onClick={() => extend(n)}>Extend</button>
                </div>
              </div>
            );
            if (n.kind === 'news') return (
              <div key={n.id} className={'note' + (isNew ? ' new' : '')}>
                <span className="noteic brand" aria-hidden="true">M</span>
                <div className="stack" style={{ gap: 3, minWidth: 0, flex: 1 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent)' }}>Malazim news</span>
                  <span style={{ fontSize: 14, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>{n.text}</span>
                  <span className="muted" style={{ fontSize: 12 }}>{ago(n.at)}</span>
                </div>
              </div>
            );
            const nm = names(app, n.from);
            return (
              <div key={n.id} className={'note click' + (isNew ? ' new' : '')} role="button" tabIndex={0} onClick={(e) => { if (!e.target.closest('.whob')) go(n); }} onKeyDown={(e) => { if (e.key === 'Enter') go(n); }}>
                <span className="noteav">{n.from.slice(0, 2).map((w, i) => <UserAvatar key={w} p={personOf(app, w)} size={n.from.length > 1 ? 28 : 36} className={i ? 'second' : ''} />)}</span>
                <div className="stack" style={{ gap: 3, minWidth: 0, flex: 1 }}>
                  <span style={{ fontSize: 14, lineHeight: 1.4 }}>{line(n, nm)}{unseen(n) ? <span className="rdot" aria-label="Not opened yet" /> : null}</span>
                  {n.text ? <span className="muted" data-noi18n dir="auto" style={{ fontSize: 13, overflowWrap: 'anywhere', unicodeBidi: 'plaintext' }}>“{clip(n.text)}”</span> : null}
                  <span className="row" style={{ gap: 8 }}>
                    <span className="muted" style={{ fontSize: 12 }}>{ago(n.at)}</span>
                    {n.kind === 'like' && n.from.length > 1 ? <button type="button" className="actb whob" style={{ fontSize: 12, padding: '0 4px' }} onClick={() => setWho(who === n.id ? null : n.id)}>{who === n.id ? 'Hide' : 'See who'}</button> : null}
                  </span>
                  {who === n.id ? <span className="stack whob" style={{ gap: 4 }}>{n.from.map((w) => <span key={w} className="row" style={{ gap: 6 }}><UserAvatar p={personOf(app, w)} size={20} /><span data-noi18n style={{ fontSize: 13 }}>{fullName(personOf(app, w))}</span></span>)}</span> : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </span>
  );
}

/* Admin: post academy news (new courses, offers, changes). Everyone sees it in their notifications. */
export function NewsAdmin({ app }) {
  const s = app.state;
  const [txt, setTxt] = useState('');
  const list = s.adminNews || [];
  const add = () => { const t = txt.trim(); if (!t) return; app.setState({ adminNews: [{ id: Date.now().toString(36), text: t, at: Date.now(), by: meU(app) }].concat(list) }); setTxt(''); };
  return (
    <div className="split" style={{ alignItems: 'flex-start' }}>
      <div className="card pad stack" style={{ gap: 12 }}>
        <h3 className="h3">Send news to everyone</h3>
        <p className="muted" style={{ fontSize: 14 }}>New courses, offers or changes. It shows in every student's and teacher's notifications.</p>
        <textarea className="inp" style={{ minHeight: 100 }} aria-label="News" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="e.g. New IGCSE Physics course is live!" />
        <button type="button" className="btn btn-p" disabled={!txt.trim()} onClick={add}>Send news</button>
      </div>
      <div className="card list">
        {list.length === 0 ? <div className="li muted">No news sent yet.</div> : null}
        {list.map((n) => (
          <div key={n.id} className="li" style={{ alignItems: 'flex-start' }}>
            <div className="stack" style={{ gap: 3, minWidth: 0 }}><span style={{ whiteSpace: 'pre-wrap' }}>{n.text}</span><span className="muted" style={{ fontSize: 12.5 }}>{ago(n.at)}</span></div>
            <button type="button" className="btn btn-sm btn-g" onClick={() => app.setState({ adminNews: list.filter((x) => x.id !== n.id) })}>Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
