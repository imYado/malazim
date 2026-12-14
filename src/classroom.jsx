import React, { useState, useEffect, useRef } from 'react';
import { UserAvatar, fullName, personOf, meU, slug, rememberMe, classPosts, classIds, ago, MENTION_RE, unread, seenPatch } from './people.jsx';
const Dot = () => <span className="rdot" aria-label="New" />;
import { all } from './accounts.js';
import { QuestionView, QuestionEditor, newQuestion, validate, tidy, grade, ptsOf, isAnswered, keyAnswer, qLabel, qType, QTYPES } from './questions.jsx';

/* ---------------- Class space ----------------
   Every course a student owns has a class with its teacher:
   - Board: teacher announcements, everyone can comment and start polls.
   - Homework and Exams: digital work made with the maker below (multiple choice, connect, fill the blanks, written).
     Multiple choice, connect and blanks mark themselves; the teacher marks written answers.
   Work lives in state.qwork: { id, cid, kind: 'homework'|'exam', title, due | opens + mins, questions, subs: { name: sub } }
   sub = { answers, status: 'draft'|'submitted'|'marked', at, startedAt (exams), marks: { qi: n }, fb } */

const SAMPLE = ['Sample student A', 'Sample student B'];
// Names: a logged-in student or teacher shows as @username; otherwise the demo names are used.
const studentName = (app) => { const a = app.state.account; return a && a.role === 'student' ? '@' + a.username : 'Demo Student'; };
const teacherName = (app) => { const a = app.state.account; return a && a.role !== 'student' ? '@' + a.username : 'Omar Khalil'; };
const studentsOf = (w, app) => Array.from(new Set([studentName(app)].concat(Object.keys(w.subs || {}), SAMPLE)));
const memberStudents = (app) => Array.from(new Set([studentName(app)].concat(all().filter((a) => a.role === 'student').map((a) => '@' + a.username), SAMPLE)));

export const DEFAULT_WORK = [
  {
    id: 'w1', cid: 'p1', kind: 'homework', title: 'Differentiation check', due: '2026-12-20',
    questions: [
      { type: 'mc', prompt: 'Differentiate y = 5x³.', opts: ['15x²', '5x²', '15x³', '3x²'], correct: 0 },
      { type: 'match', prompt: 'Connect each function to its derivative.', pairs: [['x²', '2x'], ['x³', '3x²'], ['4x', '4'], ['7', '0']] },
      { type: 'fill', prompt: 'The derivative of a [[constant|constant number]] is [[zero|0]].' },
      { type: 'written', prompt: 'Find the gradient of y = x² − 3x at the point (4, 4). Show your working.', pts: 4 }
    ],
    subs: { 'Sample student A': { answers: [0, [0, 1, 3, 2], ['constant', '0'], 'dy/dx = 2x − 3. At x = 4 the gradient is 2(4) − 3 = 5.'], status: 'submitted', at: '14 Dec' } }
  },
  {
    id: 'w2', cid: 'p1', kind: 'exam', title: 'Mini test · Integration', opens: '2026-12-01T10:00', mins: 15,
    questions: [
      { type: 'mc', prompt: 'Find ∫ 4x³ dx.', opts: ['x⁴ + c', '12x² + c', '4x⁴ + c', 'x⁴'], correct: 0 },
      { type: 'fill', prompt: '∫ xⁿ dx = xⁿ⁺¹ ÷ [[n + 1]] + [[c]]' },
      { type: 'match', prompt: 'Connect each integral to its answer.', pairs: [['∫ 2x dx', 'x² + c'], ['∫ 3 dx', '3x + c'], ['∫ 6x² dx', '2x³ + c']] },
      { type: 'written', prompt: 'Find the area under y = 3x² between x = 0 and x = 2. Show your working.', pts: 3 }
    ],
    subs: {}
  }
];

const ini = (n) => n.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const Avatar = ({ n, role }) => <span className="avatar" style={role === 'teacher' ? { background: 'var(--accent)', color: '#fff' } : undefined}>{ini(n)}</span>;
const fmtDay = (d) => { const x = new Date(d); return isNaN(x) ? String(d) : x.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
const fmtWhen = (d) => { const x = new Date(d); return isNaN(x) ? String(d) : fmtDay(d) + ', ' + x.toTimeString().slice(0, 5); };
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function score(w, sub) {
  let got = 0; let max = 0; let pending = 0;
  w.questions.forEach((q, i) => {
    const g = grade(q, sub.answers[i]); max += g.max;
    if (g.auto) got += g.got;
    else if (sub.marks && sub.marks[i] != null && sub.marks[i] !== '') got += Number(sub.marks[i]);
    else pending++;
  });
  return { got: Math.round(got * 2) / 2, max, pending };
}
const hasWritten = (w) => w.questions.some((q) => qType(q) === 'written');

export function ClassSpace({ app }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const all = app.data().courses;
  const admin = s.role === 'admin';
  const teacher = s.role === 'teacher' || admin; // admins can do everything a teacher can, in every class
  const teamIds = classIds(app);
  const me = teacher ? { who: teacherName(app), role: admin ? 'admin' : 'teacher', u: meU(app) } : { who: studentName(app), role: 'student', u: meU(app) };
  const ME_STUDENT = studentName(app);
  if (!teamIds.length) {
    return (
      <section className="sec" style={{ paddingTop: 40 }}>
        <h1 className="h1" style={{ fontSize: 40 }}>Class</h1>
        <div className="card pad stack" style={{ gap: 12, alignItems: 'flex-start' }}><h3 className="h3">Your class opens when you buy a course.</h3><p className="muted">Each course has a class with your teacher for announcements, homework and exams.</p><button type="button" className="btn btn-p" onClick={() => set({ view: 'courses' })}>Find your course</button></div>
      </section>
    );
  }
  const cid = teamIds.includes(s.classCid) ? s.classCid : teamIds[0];
  const un = unread(app);
  const c = all.find((x) => x.id === cid);
  const tab = ['posts', 'homework', 'exams', 'members'].includes(s.classTab) ? s.classTab : 'posts';
  const work = (s.qwork || []).filter((w) => w.cid === cid);
  const todo = (k) => teacher
    ? work.filter((w) => w.kind === k && Object.values(w.subs || {}).some((x) => x.status === 'submitted')).length
    : work.filter((w) => w.kind === k && !['submitted', 'marked'].includes(((w.subs || {})[ME_STUDENT] || {}).status)).length;
  const tabs = [['posts', 'Board'], ['homework', 'Homework', todo('homework')], ['exams', 'Exams', todo('exam')], ['members', 'Members']];
  const uc = un.byClass[cid] || { posts: new Set(), homework: new Set(), exam: new Set() };
  const tabDot = { posts: uc.posts.size, homework: uc.homework.size, exams: uc.exam.size };
  return (
    <section className="sec" style={{ paddingTop: 36 }}>
      <div className="stack" style={{ gap: 6 }}><h1 className="h1" style={{ fontSize: 40 }}>Your classes</h1></div>
      <div className="teams">
        <div className="rail" role="tablist" aria-label="Courses">
          {teamIds.map((id) => { const x = all.find((y) => y.id === id); return (
            <button key={id} type="button" role="tab" className={id === cid ? 'on' : ''} onClick={() => set({ classCid: id, workOpen: null, postOpen: null })}>
              <span className="avatar">{x.short.slice(0, 3)}</span><span className="stack" style={{ gap: 1, minWidth: 0 }}><span style={{ fontWeight: 500, fontSize: 14, whiteSpace: 'nowrap' }}>{x.title}{un.byClass[id] && un.byClass[id].n ? <Dot /> : null}</span><span className="muted" style={{ fontSize: 12 }}>{x.teacher}</span></span>
            </button>); })}
        </div>
        <div className="stack" style={{ gap: 16, minWidth: 0 }}>
          <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="row between"><div className="stack" style={{ gap: 2 }}><h2 className="h3" style={{ fontSize: 22 }}>{c.title}</h2><span className="muted" style={{ fontSize: 13 }}>{c.code} · {c.teacher}</span></div>{(!teacher || admin) && <button type="button" className="btn btn-sm btn-w" onClick={() => set({ view: 'course', cid, ctab: 'lessons' })}>Open lessons</button>}</div>
            <div className="seg" role="tablist" aria-label="Class">{tabs.map(([k, l, n]) => <button key={k} type="button" role="tab" className={tab === k ? 'on' : ''} onClick={() => set({ classTab: k, workOpen: null, classMsg: '', postOpen: null })}>{l}{n && teacher ? <span className="tabn">{n}</span> : null}{tabDot[k] ? <Dot /> : null}</button>)}</div>
          </div>
          <SeenMarker app={app} />
          {tab === 'posts' && <Board app={app} cid={cid} c={c} me={me} teacher={teacher} fresh={uc.posts} />}
          {tab === 'homework' && <WorkTab app={app} cid={cid} me={me} teacher={teacher} kind="homework" work={work} fresh={uc.homework} />}
          {tab === 'exams' && <WorkTab app={app} cid={cid} me={me} teacher={teacher} kind="exam" work={work} fresh={uc.exam} />}
          {tab === 'members' && (
            <div className="card list">
              {[[slug(c.teacher), 'teacher', 'Teacher'], ['', 'staff', 'Support']].concat(memberStudents(app).map((n) => [slug(n), 'student', 'Student'])).map(([u, r, l]) => (
                <div key={u + r} className="li"><div className="row" style={{ gap: 12 }}>{u ? <UserAvatar p={personOf(app, u)} size={36} /> : <span className="avatar">FT</span>}<span className="stack" style={{ gap: 0 }}><span data-noi18n={u ? '' : undefined} style={{ fontWeight: 500 }}>{u ? fullName(personOf(app, u)) : 'Follow-up team'}</span>{u ? <bdi dir="ltr" data-noi18n className="muted" style={{ fontSize: 12.5 }}>@{u}</bdi> : null}</span></div><span className={r === 'teacher' ? 'chip a' : 'chip'}>{l}</span></div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// Opening a post or a homework/exam marks it as seen (its red dot goes away).
function SeenMarker({ app }) {
  const s = app.state;
  const key = s.postOpen ? 'p:' + s.postOpen.id : s.workOpen && !String(s.workOpen).startsWith('new-') ? 'w:' + s.workOpen : null;
  useEffect(() => { if (key) { const o = seenPatch(app, key); if (o) app.setState(o); } }, [key]);
  return null;
}

/* ---------------- Board: announcements, posts, comments, polls ----------------
   The board lists posts. Opening one shows it on top with its comments underneath.
   Everyone can like posts and comments, reply to a comment and @mention people.
   You can edit or delete what you wrote; the teacher can also remove anyone's post or comment. */
const Heart = ({ on }) => <svg width="17" height="17" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-9.2-8.6C1.2 8.2 3 4.5 6.6 4.5c2.1 0 3.4 1.2 4.4 2.6 1-1.4 2.3-2.6 4.4-2.6 3.6 0 5.4 3.7 3.8 6.9C19 15.6 12 20 12 20z" /></svg>;
const Bubble = () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>;
const nLikes = (x) => Object.keys(x.likes || {}).length;

// Text with @mentions highlighted.
function RichText({ text, known }) {
  const parts = String(text || '').split(MENTION_RE);
  return <span data-noi18n dir="auto" style={{ unicodeBidi: 'plaintext' }}>{parts.map((t, i) => (i % 2 === 1 && known(t.slice(1).toLowerCase()) ? <bdi key={i} className="mention" dir="ltr">{t}</bdi> : t))}</span>;
}

// A text box that suggests people when you type @.
function MentionBox({ value, onChange, onSubmit, people, placeholder, label, multiline, autoFocus, inputRef }) {
  const [pick, setPick] = useState(0);
  const [caret, setCaret] = useState(null);
  const ref = useRef(null);
  const el = inputRef || ref;
  useEffect(() => { if (!multiline && !value && el.current) el.current.style.height = ''; }, [value]);
  const before = value.slice(0, caret == null ? value.length : caret);
  const m = before.match(/(^|\s)@([a-z0-9_.]*)$/i);
  const q = m ? m[2].toLowerCase() : null;
  const list = q == null ? [] : people.filter((p) => p.username.startsWith(q) || fullName(p).toLowerCase().split(' ').some((w) => w.startsWith(q))).slice(0, 5);
  const choose = (p) => {
    const start = before.length - q.length - 1;
    const next = value.slice(0, start) + '@' + p.username + ' ' + value.slice(before.length);
    onChange(next); setPick(0);
    const pos = start + p.username.length + 2;
    setCaret(pos);
    setTimeout(() => { if (el.current) { el.current.focus(); el.current.setSelectionRange(pos, pos); } }, 0);
  };
  const onKey = (e) => {
    if (list.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setPick((pick + 1) % list.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setPick((pick + list.length - 1) % list.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(list[Math.min(pick, list.length - 1)]); return; }
      if (e.key === 'Escape') { setCaret(0); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && onSubmit && !multiline) { e.preventDefault(); onSubmit(); }
  };
  const props = { ref: el, className: 'inp', 'aria-label': label, placeholder, value, autoFocus, onKeyDown: onKey, onChange: (e) => { onChange(e.target.value); setCaret(e.target.selectionStart); setPick(0); if (!multiline) { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight + 2, 160) + 'px'; } }, onSelect: (e) => setCaret(e.target.selectionStart), onBlur: () => setTimeout(() => setCaret(0), 150) };
  return (
    <span className="mbox">
      {multiline ? <textarea {...props} style={{ minHeight: 80 }} /> : <textarea {...props} rows={1} className="inp mline" />}
      {list.length ? (
        <span className="msug" role="listbox" aria-label="Mention someone">
          {list.map((p, i) => (
            <button key={p.username} type="button" role="option" aria-selected={i === pick} className={i === pick ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); choose(p); }}>
              <UserAvatar p={p} size={26} /><span className="stack" style={{ gap: 0, minWidth: 0, textAlign: 'start' }}><span data-noi18n style={{ fontWeight: 500, fontSize: 14 }}>{fullName(p)}</span><bdi dir="ltr" data-noi18n className="muted" style={{ fontSize: 12 }}>@{p.username}</bdi></span>
            </button>
          ))}
        </span>
      ) : null}
    </span>
  );
}

function Board({ app, cid, c, me, teacher, fresh }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const [pollOn, setPollOn] = useState(false);
  const [opts, setOpts] = useState(['', '']);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(null); // { id, text }
  const [ask, setAsk] = useState(null); // id waiting for "delete?" confirmation
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState(null); // comment id
  const [likers, setLikers] = useState(null); // id whose likes are listed
  const boxRef = useRef(null);
  const posts = classPosts(app, cid);
  const save = (list, extra) => set(Object.assign({ posts: Object.assign({}, s.posts, { [cid]: list }) }, rememberMe(app), extra || {}));
  const person = (u) => personOf(app, u);
  const name = (u) => fullName(person(u));
  const people = (() => {
    const us = [slug(c.teacher)].concat(memberStudents(app).map((n) => n.replace(/^@/, '')).map(slug));
    posts.forEach((p) => { us.push(p.u); p.comments.forEach((x) => us.push(x.u)); });
    return Array.from(new Set(us.filter(Boolean))).filter((u) => u !== me.u).map(person);
  })();
  const known = (u) => u === me.u || people.some((p) => p.username === u);
  const openId = s.postOpen && s.postOpen.cid === cid ? s.postOpen.id : null;
  const open = openId != null ? posts.find((p) => String(p.id) === String(openId)) : null;
  const go = (id) => { set({ postOpen: id == null ? null : { cid, id } }); setEdit(null); setAsk(null); setDraft(''); setReplyTo(null); setLikers(null); window.scrollTo(0, 0); };
  const upPost = (pid, fn) => save(posts.map((p) => (p.id === pid ? fn(p) : p)));
  const upComments = (pid, fn) => upPost(pid, (p) => Object.assign({}, p, { comments: fn(p.comments) }));
  const toggle = (likes) => { const n = Object.assign({}, likes || {}); if (n[me.u]) delete n[me.u]; else n[me.u] = Date.now(); return n; };

  const post = () => {
    const txt = (s.postDraft || '').trim();
    if (!txt) { setErr(pollOn ? 'Write the poll question.' : ''); return; }
    const o = opts.map((x) => x.trim()).filter(Boolean);
    if (pollOn && o.length < 2) { setErr('A poll needs at least two options.'); return; }
    const p = { id: Date.now(), u: me.u, role: me.role, at: Date.now(), text: txt, likes: {}, comments: [] };
    if (teacher && !pollOn) p.kind = 'Announcement';
    if (pollOn) p.poll = { opts: o, votes: {} };
    save([p].concat(posts), { postDraft: '' }); setPollOn(false); setOpts(['', '']); setErr('');
  };
  const vote = (pid, i) => upPost(pid, (p) => Object.assign({}, p, { poll: Object.assign({}, p.poll, { votes: Object.assign({}, p.poll.votes, { [me.u]: i }) }) }));
  const delPost = (pid) => { save(posts.filter((p) => p.id !== pid), openId != null ? { postOpen: null } : {}); setAsk(null); };
  const saveEdit = (pid, cmid) => {
    const txt = edit.text.trim(); if (!txt) return;
    if (cmid == null) upPost(pid, (p) => (p.text === txt ? p : Object.assign({}, p, { text: txt, edited: Date.now() })));
    else upComments(pid, (list) => list.map((x) => (x.id === cmid && x.text !== txt ? Object.assign({}, x, { text: txt, edited: Date.now() }) : x)));
    setEdit(null);
  };
  const comment = (pid) => {
    const txt = draft.trim(); if (!txt) return;
    const cm = { id: 'c' + Date.now().toString(36), u: me.u, role: me.role, at: Date.now(), text: txt, likes: {} };
    if (replyTo) cm.replyTo = replyTo;
    upComments(pid, (list) => list.concat([cm])); setDraft(''); setReplyTo(null);
  };
  const delComment = (pid, cmid) => { upComments(pid, (list) => list.filter((x) => x.id !== cmid && x.replyTo !== cmid)); setAsk(null); };
  const startReply = (cm) => {
    const top = cm.replyTo || cm.id;
    setReplyTo(top); setEdit(null);
    if (cm.u !== me.u) setDraft('@' + cm.u + ' ');
    setTimeout(() => { const el = boxRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0);
  };

  const Who = ({ u, role, at, edited, kind, pinned, poll, small }) => (
    <div className="row" style={{ gap: 6, rowGap: 2, minWidth: 0 }}>
      <bdi data-noi18n style={{ fontWeight: 600, fontSize: small ? 13.5 : 15 }}>{name(u)}</bdi>
      {role === 'teacher' && <span className="chip a">Teacher</span>}{role === 'admin' && <span className="chip a">Admin</span>}{kind && <span className="chip">{kind}</span>}{poll && <span className="chip o">Poll</span>}
      <span className="muted" style={{ fontSize: 12.5 }}>{pinned ? 'Pinned' : ago(at)}</span>
      {edited ? <span className="muted" style={{ fontSize: 12.5 }}>(edited)</span> : null}
    </div>
  );
  const Confirm = ({ yes }) => (
    <span className="row confirm" style={{ gap: 6 }} role="alert">
      <span style={{ fontSize: 13.5 }}>Delete this?</span>
      <button type="button" className="btn btn-sm btn-d" onClick={yes}>Delete</button>
      <button type="button" className="btn btn-sm btn-g" onClick={() => setAsk(null)}>Cancel</button>
    </span>
  );
  const Editor = ({ onSave }) => (
    <div className="stack" style={{ gap: 8 }}>
      <MentionBox value={edit.text} onChange={(t) => setEdit(Object.assign({}, edit, { text: t }))} people={people} label="Edit" multiline autoFocus />
      <div className="row" style={{ gap: 8 }}><button type="button" className="btn btn-sm btn-p" disabled={!edit.text.trim()} onClick={onSave}>Save</button><button type="button" className="btn btn-sm btn-g" onClick={() => setEdit(null)}>Cancel</button></div>
    </div>
  );
  const LikeBtn = ({ x, onClick, id }) => {
    const n = nLikes(x); const on = !!(x.likes || {})[me.u];
    return (
      <span className="row" style={{ gap: 0 }}>
        <button type="button" className={'icob' + (on ? ' liked' : '')} aria-pressed={on} aria-label={on ? 'Unlike' : 'Like'} onClick={onClick}><Heart on={on} /></button>
        {n ? <button type="button" className={'icob num' + (on ? ' liked' : '')} aria-label="See who liked this" onClick={() => setLikers(likers === id ? null : id)}>{n}</button> : null}
      </span>
    );
  };
  const Likers = ({ x }) => (
    <div className="likers">
      <span className="muted" style={{ fontSize: 12.5, fontWeight: 600 }}>Liked by</span>
      {Object.entries(x.likes || {}).sort((a, b) => b[1] - a[1]).map(([u]) => <span key={u} className="row" style={{ gap: 8 }}><UserAvatar p={person(u)} size={22} /><span data-noi18n style={{ fontSize: 13.5 }}>{name(u)}</span><bdi dir="ltr" data-noi18n className="muted" style={{ fontSize: 12 }}>@{u}</bdi></span>)}
    </div>
  );
  const isAdmin = me.role === 'admin';
  const canDel = (x) => (!x.pinned || isAdmin) && (x.u === me.u || teacher);
  const Tools = ({ x, isPost, pid }) => (
    <span className="row" style={{ gap: 2, marginInlineStart: 'auto' }}>
      {(x.u === me.u && !x.pinned) || isAdmin ? <button type="button" className="actb" onClick={() => { setEdit({ id: x.id, text: x.text }); setAsk(null); }}>Edit</button> : null}
      {canDel(x) ? <button type="button" className="actb" onClick={() => setAsk(x.id)}>{x.u === me.u ? 'Delete' : 'Remove'}</button> : null}
    </span>
  );

  const PollView = ({ p }) => {
    const mine = p.poll.votes[me.u];
    const counts = p.poll.opts.map((_, i) => Object.values(p.poll.votes).filter((v) => v === i).length);
    const total = counts.reduce((a, b) => a + b, 0);
    const showRes = mine != null || teacher;
    return (
      <div className="stack" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
        {p.poll.opts.map((o, i) => {
          const pc = total ? Math.round((counts[i] / total) * 100) : 0;
          return (
            <button key={i} type="button" className={'pollopt' + (mine === i ? ' on' : '')} aria-pressed={mine === i} onClick={() => vote(p.id, i)}>
              {showRes && <span className="pollbar" style={{ width: pc + '%' }} />}
              <span className="pollt">{mine === i ? '✓ ' : ''}{o}</span>
              {showRes && <span className="num pollpc">{pc}%</span>}
            </button>
          );
        })}
        <span className="muted" style={{ fontSize: 12.5 }}>{`${total} vote${total === 1 ? '' : 's'}`}{mine != null ? <> · <span>tap another option to change your vote</span></> : null}</span>
      </div>
    );
  };

  /* ----- one post, opened: the post on top, comments under it ----- */
  if (open) {
    const p = open;
    const tops = p.comments.filter((x) => !x.replyTo || !p.comments.some((y) => y.id === x.replyTo));
    const Comment = ({ x, reply }) => (
      <div className={'cmt' + (reply ? ' reply' : '')} id={'cm-' + x.id}>
        <UserAvatar p={person(x.u)} size={reply ? 28 : 34} />
        <div className="stack" style={{ gap: 4, minWidth: 0, flex: 1 }}>
          <div className="cmtbody">
            {Who({ u: x.u, role: x.role, at: x.at, edited: x.edited, small: true })}
            {edit && edit.id === x.id ? Editor({ onSave: () => saveEdit(p.id, x.id) }) : <span style={{ fontSize: 14.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><RichText text={x.text} known={known} /></span>}
          </div>
          <div className="row" style={{ gap: 2 }}>
            {LikeBtn({ x: x, id: x.id, onClick: () => upComments(p.id, (list) => list.map((y) => (y.id === x.id ? Object.assign({}, y, { likes: toggle(y.likes) }) : y))) })}
            <button type="button" className="actb" onClick={() => startReply(x)}>Reply</button>
            {Tools({ x: x, pid: p.id })}
          </div>
          {ask === x.id ? Confirm({ yes: () => delComment(p.id, x.id) }) : null}
          {likers === x.id ? Likers({ x: x }) : null}
        </div>
      </div>
    );
    const replying = replyTo ? p.comments.find((x) => x.id === replyTo) : null;
    return (
      <div className="stack" style={{ gap: 14 }}>
        <button type="button" className="btn btn-sm btn-g" style={{ alignSelf: 'flex-start' }} onClick={() => go(null)}><span aria-hidden="true" className="flipx">←</span> <span>All posts</span></button>
        <div className="card pad stack" style={{ gap: 12 }}>
          <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
            <UserAvatar p={person(p.u)} size={42} />
            <div className="stack" style={{ gap: 2, minWidth: 0, flex: 1 }}>{Who({ u: p.u, role: p.role, at: p.at, edited: p.edited, kind: p.kind, pinned: p.pinned, poll: p.poll })}{name(p.u)[0] !== '@' ? <bdi dir="ltr" data-noi18n className="muted" style={{ fontSize: 12.5, alignSelf: 'flex-start' }}>@{p.u}</bdi> : null}</div>
          </div>
          {edit && edit.id === p.id ? Editor({ onSave: () => saveEdit(p.id) }) : <p style={{ lineHeight: 1.6, fontSize: 16, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontWeight: p.poll ? 500 : 400 }}><RichText text={p.text} known={known} /></p>}
          {p.poll ? PollView({ p: p }) : null}
          <div className="row actrow" style={{ gap: 2 }}>
            {LikeBtn({ x: p, id: p.id, onClick: () => upPost(p.id, (q) => Object.assign({}, q, { likes: toggle(q.likes) })) })}
            <span className="icob" style={{ cursor: 'default' }} aria-label="Comments"><Bubble /><span className="num">{p.comments.length}</span></span>
            {Tools({ x: p, isPost: true })}
          </div>
          {ask === p.id ? Confirm({ yes: () => delPost(p.id) }) : null}
          {likers === p.id ? Likers({ x: p }) : null}
        </div>
        <div className="card pad stack" style={{ gap: 14 }}>
          <h3 className="h3" style={{ fontSize: 17 }}>Comments</h3>
          {tops.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>No comments yet. Be the first.</p> : null}
          {tops.map((x) => (
            <div key={x.id} className="stack" style={{ gap: 10 }}>
              {Comment({ x: x })}
              {p.comments.filter((y) => y.replyTo === x.id).map((y) => <React.Fragment key={y.id}>{Comment({ x: y, reply: true })}</React.Fragment>)}
            </div>
          ))}
          <div className="stack composer" style={{ gap: 6 }}>
            {replying ? <span className="row" style={{ gap: 6, fontSize: 13 }}><span className="muted">Replying to</span> <b data-noi18n style={{ fontWeight: 600 }}>{name(replying.u)}</b><button type="button" className="actb" aria-label="Cancel reply" onClick={() => { setReplyTo(null); setDraft(''); }}>✕</button></span> : null}
            <div className="row" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'flex-end' }}>
              <UserAvatar p={person(me.u)} size={32} />
              <MentionBox inputRef={boxRef} value={draft} onChange={setDraft} onSubmit={() => comment(p.id)} people={people} label={replying ? 'Write a reply' : 'Write a comment'} placeholder={replying ? 'Write a reply' : 'Write a comment… type @ to mention someone'} />
              <button type="button" className="btn btn-sm btn-p" style={{ height: 40 }} disabled={!draft.trim()} onClick={() => comment(p.id)}>Send</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ----- the list of posts ----- */
  return (
    <>
      <div className="card pad stack" style={{ gap: 10 }}>
        <MentionBox value={s.postDraft || ''} onChange={(t) => set({ postDraft: t })} people={people} multiline label="New post" placeholder={pollOn ? 'Ask the class a question' : teacher ? 'Post an announcement to the class' : 'Ask your teacher or class a question'} />
        {pollOn && (
          <div className="stack" style={{ gap: 8 }}>
            {opts.map((o, i) => (
              <div key={i} className="qrow">
                <input className="inp" aria-label={'Poll option ' + (i + 1)} placeholder={'Option ' + (i + 1)} value={o} onChange={(e) => { const n = opts.slice(); n[i] = e.target.value; setOpts(n); }} />
                {opts.length > 2 && <button type="button" className="btn btn-sm btn-g" aria-label="Remove option" onClick={() => setOpts(opts.filter((_, j) => j !== i))}>✕</button>}
              </div>
            ))}
            {opts.length < 5 && <button type="button" className="btn btn-sm btn-w" style={{ alignSelf: 'flex-start' }} onClick={() => setOpts(opts.concat(['']))}>+ Option</button>}
          </div>
        )}
        <div className="row between">
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className={'btn btn-sm ' + (pollOn ? 'btn-d' : 'btn-w')} aria-pressed={pollOn} onClick={() => { setPollOn(!pollOn); setErr(''); }}>{pollOn ? 'Remove poll' : 'Add a poll'}</button>
            {err ? <span className="muted" style={{ fontSize: 13 }}>{err}</span> : <span className="muted row" style={{ fontSize: 13, gap: 6 }}><span>Posting as</span> <UserAvatar p={person(me.u)} size={20} /><b data-noi18n style={{ fontWeight: 500 }}>{name(me.u)}</b></span>}
          </div>
          <button type="button" className="btn btn-p btn-sm" onClick={post}>Post</button>
        </div>
      </div>
      <div className="stack" style={{ gap: 12 }}>
        {posts.map((p) => (
          <div key={p.id} className="card postcard" role="link" tabIndex={0} aria-label={`Open post by ${name(p.u)}`} onClick={(e) => { if (!e.target.closest('button,textarea,input,a')) go(p.id); }} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) go(p.id); }}>
            <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <UserAvatar p={person(p.u)} size={40} />
              <div className="stack" style={{ gap: 8, minWidth: 0, flex: 1 }}>
                <span className="row" style={{ gap: 0, flexWrap: 'nowrap' }}>{Who({ u: p.u, role: p.role, at: p.at, edited: p.edited, kind: p.kind, pinned: p.pinned, poll: p.poll })}{fresh && fresh.has(String(p.id)) ? <Dot /> : null}</span>
                {edit && edit.id === p.id ? Editor({ onSave: () => saveEdit(p.id) }) : <p className="clamp" style={{ lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontWeight: p.poll ? 500 : 400 }}><RichText text={p.text} known={known} /></p>}
                {p.poll ? PollView({ p: p }) : null}
                <div className="row actrow" style={{ gap: 2 }}>
                  {LikeBtn({ x: p, id: p.id, onClick: () => upPost(p.id, (q) => Object.assign({}, q, { likes: toggle(q.likes) })) })}
                  <button type="button" className="icob" aria-label="Comments" onClick={() => go(p.id)}><Bubble /><span className="num">{p.comments.length}</span></button>
                  {Tools({ x: p, isPost: true })}
                </div>
                {ask === p.id ? Confirm({ yes: () => delPost(p.id) }) : null}
                {likers === p.id ? Likers({ x: p }) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/* ---------------- Homework / exams ---------------- */
const updWork = (app, id, fn) => app.setState({ qwork: app.state.qwork.map((w) => (w.id === id ? fn(w) : w)) });
const updSub = (app, id, who, fn) => updWork(app, id, (w) => Object.assign({}, w, { subs: Object.assign({}, w.subs, { [who]: fn((w.subs || {})[who] || { answers: [], status: 'draft' }) }) }));

function WorkTab({ app, cid, me, teacher, kind, work, fresh }) {
  const s = app.state;
  const ME_STUDENT = studentName(app);
  const set = (o) => app.setState(o);
  const list = work.filter((w) => w.kind === kind);
  const open = s.workOpen;
  if (open === 'new-' + kind && teacher) return <WorkMaker app={app} cid={cid} kind={kind} me={me} />;
  const w = list.find((x) => x.id === open);
  if (w) return teacher ? <WorkTeacher app={app} w={w} /> : <WorkStudent app={app} w={w} />;
  return (
    <>
      {teacher && (
        <div className="card pad row between" style={{ gap: 12 }}>
          <div className="stack" style={{ gap: 2 }}><h3 className="h3" style={{ fontSize: 18 }}>{kind === 'exam' ? 'Exam maker' : 'Homework maker'}</h3><span className="muted" style={{ fontSize: 13 }}>Multiple choice, connect, fill the blanks and written questions.</span></div>
          <button type="button" className="btn btn-p" onClick={() => set({ workOpen: 'new-' + kind })}>{kind === 'exam' ? 'New exam' : 'New homework'}</button>
        </div>
      )}
      {s.classMsg ? <p className="muted" style={{ fontSize: 13 }}>{s.classMsg}</p> : null}
      <div className="card list">
        {list.length === 0 && <div className="li muted">{kind === 'exam' ? 'No exams yet.' : 'No homework yet.'}</div>}
        {list.map((x) => {
          const sub = (x.subs || {})[ME_STUDENT];
          const subs = Object.values(x.subs || {}).filter((y) => y.status !== 'draft');
          const toMark = subs.filter((y) => y.status === 'submitted').length;
          let chip;
          if (teacher) chip = toMark ? [`${toMark} to mark`, 'chip o'] : [`${subs.length}/${studentsOf(x, app).length} turned in`, 'chip'];
          else if (!sub || sub.status === 'draft') chip = sub && sub.startedAt ? ['In progress', 'chip o'] : [kind === 'exam' ? 'Not started' : 'To do', 'chip a'];
          else if (sub.status === 'marked') { const sc = score(x, sub); chip = [`${sc.got}/${sc.max}`, 'chip d']; } else chip = ['Turned in', 'chip'];
          const meta = (kind === 'exam' ? `Opens ${fmtWhen(x.opens)} · ${x.mins} minutes` : `Due ${fmtDay(x.due)}`) + ` · ${x.questions.length} questions`;
          return (
            <div key={x.id} className="li">
              <div className="stack" style={{ gap: 3, minWidth: 0, flex: '1 1 220px' }}><span style={{ fontWeight: 500 }}>{x.title}{fresh && fresh.has(x.id) ? <Dot /> : null}</span><span className="muted" style={{ fontSize: 13 }}>{meta}</span></div>
              <div className="row" style={{ gap: 8 }}><span className={chip[1]}>{chip[0]}</span><button type="button" className="btn btn-sm btn-w" onClick={() => set({ workOpen: x.id, workWho: null })}>Open</button></div>
            </div>
          );
        })}
      </div>
      {!teacher && <p className="muted" style={{ fontSize: 13 }}>{kind === 'exam' ? 'The timer starts when you press Start and the exam is turned in when time runs out.' : 'Multiple choice, connect and blanks are marked straight away. Your teacher marks written answers.'}</p>}
    </>
  );
}

function Back({ app }) { return <button type="button" className="btn btn-sm btn-g" style={{ alignSelf: 'flex-start' }} onClick={() => app.setState({ workOpen: null, classMsg: '' })}>← Back</button>; }

function WorkMaker({ app, cid, kind, me }) {
  const s = app.state;
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('2026-12-27');
  const [opens, setOpens] = useState('2027-01-09T10:00');
  const [mins, setMins] = useState(30);
  const [qs, setQs] = useState([newQuestion('mc')]);
  const [err, setErr] = useState('');
  const upQ = (i, q) => setQs(qs.map((x, j) => (j === i ? q : x)));
  const move = (i, d) => { const n = qs.slice(); const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setQs(n); };
  const total = qs.reduce((a, q) => a + ptsOf(q), 0);
  const publish = () => {
    if (!title.trim()) { setErr('Give it a title.'); return; }
    if (!qs.length) { setErr('Add at least one question.'); return; }
    for (let i = 0; i < qs.length; i++) { const e = validate(qs[i], true); if (e) { setErr(`Question ${i + 1}: ${e}`); return; } }
    const w = { id: 'w' + Date.now(), cid, kind, title: title.trim(), questions: qs.map(tidy), subs: {} };
    if (kind === 'exam') { w.opens = opens; w.mins = Math.max(5, Number(mins) || 30); } else w.due = due;
    const posts = classPosts(app, cid);
    const text = kind === 'exam' ? `New exam: ${w.title}. Opens ${fmtWhen(w.opens)}, ${w.mins} minutes, online.` : `New homework: ${w.title}. Due ${fmtDay(w.due)}.`;
    app.setState({
      qwork: [w].concat(s.qwork || []), workOpen: null, classMsg: kind === 'exam' ? 'Exam published and announced on the board.' : 'Homework published and announced on the board.',
      posts: Object.assign({}, s.posts, { [cid]: [{ id: Date.now(), u: me.u, role: 'teacher', at: Date.now(), kind: kind === 'exam' ? 'Exam' : 'Homework', text, likes: {}, comments: [] }].concat(posts) })
    });
  };
  return (
    <div className="stack" style={{ gap: 14 }}>
      <Back app={app} />
      <div className="card pad stack" style={{ gap: 12 }}>
        <h3 className="h3">{kind === 'exam' ? 'New exam' : 'New homework'}</h3>
        <label className="lbl">Title<input className="inp" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'exam' ? 'e.g. Unit mock · P1' : 'e.g. Integration practice'} /></label>
        {kind === 'exam'
          ? <div className="g2"><label className="lbl">Opens<input className="inp" type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} /></label><label className="lbl">Minutes<input className="inp" type="number" min="5" value={mins} onChange={(e) => setMins(e.target.value)} /></label></div>
          : <label className="lbl" style={{ maxWidth: 260 }}>Due<input className="inp" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>}
      </div>
      {qs.map((q, i) => (
        <div key={i} className="card pad stack" style={{ gap: 12 }}>
          <div className="row between"><b style={{ fontWeight: 600 }}>Question {i + 1}</b>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-sm btn-g" disabled={i === 0} aria-label="Move up" onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="btn btn-sm btn-g" disabled={i === qs.length - 1} aria-label="Move down" onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="btn btn-sm btn-g" onClick={() => setQs(qs.filter((_, j) => j !== i))}>Delete</button>
            </div>
          </div>
          <QuestionEditor q={q} onChange={(n) => upQ(i, n)} allowWritten showPts />
        </div>
      ))}
      <div className="card pad stack" style={{ gap: 10 }}>
        <span className="lbl">Add a question</span>
        <div className="row" style={{ gap: 8 }}>{QTYPES.map(([k, l]) => <button key={k} type="button" className="btn btn-sm btn-w" onClick={() => setQs(qs.concat([newQuestion(k)]))}>+ {l}</button>)}</div>
      </div>
      <div className="row"><button type="button" className="btn btn-p" onClick={publish}>{kind === 'exam' ? 'Publish exam' : 'Publish homework'}</button><span className="muted" style={{ fontSize: 13 }}>{err || `${qs.length} question${qs.length === 1 ? '' : 's'} · ${total} marks`}</span></div>
    </div>
  );
}

function QCard({ i, q, children, extra }) {
  return (
    <div className="card pad stack" style={{ gap: 12 }}>
      <div className="row between"><span className="eyebrow">{`Question ${i + 1} · ${qLabel(qType(q))}`}</span>{extra || <span className="muted" style={{ fontSize: 13 }}>{`${ptsOf(q)} mark${ptsOf(q) === 1 ? '' : 's'}`}</span>}</div>
      {children}
    </div>
  );
}

function WorkStudent({ app, w }) {
  const ME_STUDENT = studentName(app);
  const sub = (w.subs || {})[ME_STUDENT] || { answers: [], status: 'draft' };
  const [, tick] = useState(0);
  const exam = w.kind === 'exam';
  const done = sub.status === 'submitted' || sub.status === 'marked';
  const left = exam && sub.startedAt ? Math.max(0, Math.round(w.mins * 60 - (Date.now() - sub.startedAt) / 1000)) : null;
  const submit = () => updSub(app, w.id, ME_STUDENT, (x) => Object.assign({}, x, { status: hasWritten(w) ? 'submitted' : 'marked', at: today() }));
  useEffect(() => {
    if (!exam || !sub.startedAt || done) return undefined;
    const iv = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(iv);
  }, [exam, sub.startedAt, done]);
  useEffect(() => { if (left === 0 && !done) submit(); });
  const setAns = (i, v) => updSub(app, w.id, ME_STUDENT, (x) => { const a = x.answers.slice(); a[i] = v; return Object.assign({}, x, { answers: a }); });
  const notOpen = exam && new Date(w.opens) > new Date();
  const head = (
    <div className="card pad stack" style={{ gap: 6 }}>
      <h3 className="h3" style={{ fontSize: 22 }}>{w.title}</h3>
      <span className="muted" style={{ fontSize: 14 }}>{exam ? `${w.mins} minutes · ${w.questions.length} questions` : `Due ${fmtDay(w.due)} · ${w.questions.length} questions`}</span>
    </div>
  );
  if (exam && !sub.startedAt && !done) {
    return (
      <div className="stack" style={{ gap: 14 }}>
        <Back app={app} />{head}
        <div className="card pad stack" style={{ gap: 12, alignItems: 'flex-start' }}>
          <p>{notOpen ? `This exam opens ${fmtWhen(w.opens)}.` : `You have ${w.mins} minutes once you start. Answers save as you go and the exam is turned in when time runs out.`}</p>
          <button type="button" className="btn btn-p" disabled={notOpen} onClick={() => updSub(app, w.id, ME_STUDENT, (x) => Object.assign({}, x, { startedAt: Date.now() }))}>Start exam</button>
        </div>
      </div>
    );
  }
  const reveal = done && (!exam || sub.status === 'marked');
  const sc = done ? score(w, sub) : null;
  const unanswered = w.questions.filter((q, i) => !isAnswered(q, sub.answers[i])).length;
  return (
    <div className="stack" style={{ gap: 14 }}>
      <Back app={app} />{head}
      {exam && !done && <div className={'examtimer' + (left < 60 ? ' low' : '')} role="timer" aria-live="off"><span>Time left</span><b className="num">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</b></div>}
      {done && (
        <div className="card pad stack" style={{ gap: 6, background: '#F1F6FC', borderColor: '#F1F6FC' }}>
          <b style={{ fontWeight: 600, fontSize: 18 }}>{sub.status === 'marked' ? `Marked: ${sc.got} / ${sc.max}` : exam ? 'Turned in. Your teacher will release the marks.' : `Turned in. ${sc.got} / ${sc.max - w.questions.filter((q) => qType(q) === 'written').reduce((a, q) => a + ptsOf(q), 0)} so far, written answers wait for your teacher.`}</b>
          {sub.fb ? <span style={{ fontSize: 14, lineHeight: 1.55 }}>Teacher: {sub.fb}</span> : null}
        </div>
      )}
      {w.questions.map((q, i) => {
        const g = grade(q, sub.answers[i]);
        const m = sub.marks && sub.marks[i] != null && sub.marks[i] !== '' ? Number(sub.marks[i]) : null;
        const extra = reveal ? <span className={'chip ' + ((g.auto ? g.got : m) === g.max ? 'd' : '')}>{g.auto ? g.got : m == null ? '…' : m} / {g.max}</span> : null;
        return (
          <QCard key={i} i={i} q={q} extra={extra}>
            <QuestionView q={q} answer={sub.answers[i]} onAnswer={done ? null : (v) => setAns(i, v)} checked={reveal && g.auto} locked={done} />
            {reveal && q.expl ? <span className="muted" style={{ fontSize: 14 }}>{q.expl}</span> : null}
          </QCard>
        );
      })}
      {!done && <div className="row"><button type="button" className="btn btn-p" onClick={submit}>Turn in</button><span className="muted" style={{ fontSize: 13 }}>{unanswered ? `${unanswered} question${unanswered === 1 ? '' : 's'} not answered yet` : 'All questions answered'}</span></div>}
    </div>
  );
}

function WorkTeacher({ app, w }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const who = s.workWho;
  const sub = who ? (w.subs || {})[who] : null;
  const exam = w.kind === 'exam';
  const del = () => app.setState({ qwork: s.qwork.filter((x) => x.id !== w.id), workOpen: null, classMsg: 'Deleted.' });
  if (sub) {
    const sc = score(w, sub);
    const setMark = (i, v) => updSub(app, w.id, who, (x) => Object.assign({}, x, { marks: Object.assign({}, x.marks, { [i]: v }) }));
    return (
      <div className="stack" style={{ gap: 14 }}>
        <button type="button" className="btn btn-sm btn-g" style={{ alignSelf: 'flex-start' }} onClick={() => set({ workWho: null })}>{'← ' + w.title}</button>
        <div className="card pad row between" style={{ gap: 10 }}>
          <div className="row" style={{ gap: 12 }}><Avatar n={who} role="student" /><div className="stack" style={{ gap: 2 }}><b style={{ fontWeight: 600 }}>{who}</b><span className="muted" style={{ fontSize: 13 }}>{`Turned in ${sub.at}`}</span></div></div>
          <span className="chip a">{`${sc.got} / ${sc.max}`}{sc.pending ? ` · ${sc.pending} to mark` : ''}</span>
        </div>
        {w.questions.map((q, i) => {
          const g = grade(q, sub.answers[i]);
          const extra = g.auto
            ? <span className={'chip ' + (g.got === g.max ? 'd' : '')}>{g.got} / {g.max}</span>
            : <label className="row" style={{ gap: 6, fontSize: 13 }}><span>Score</span><input className="inp" style={{ width: 70, minHeight: 34, padding: '4px 8px' }} type="number" min="0" max={g.max} value={(sub.marks || {})[i] ?? ''} onChange={(e) => setMark(i, e.target.value === '' ? '' : Math.min(g.max, Math.max(0, Number(e.target.value))))} />/ {g.max}</label>;
          return <QCard key={i} i={i} q={q} extra={extra}><QuestionView q={q} answer={sub.answers[i]} checked={g.auto} locked /></QCard>;
        })}
        <div className="card pad stack" style={{ gap: 10 }}>
          <label className="lbl">{`Feedback for ${who}`}<textarea className="inp" style={{ minHeight: 70 }} value={sub.fb || ''} onChange={(e) => updSub(app, w.id, who, (x) => Object.assign({}, x, { fb: e.target.value }))} /></label>
          <div className="row"><button type="button" className="btn btn-p" disabled={sc.pending > 0} onClick={() => { updSub(app, w.id, who, (x) => Object.assign({}, x, { status: 'marked' })); set({ workWho: null }); }}>{sub.status === 'marked' ? 'Update marks' : 'Return marks'}</button><span className="muted" style={{ fontSize: 13 }}>{sc.pending ? 'Mark every written answer first.' : ''}</span></div>
        </div>
      </div>
    );
  }
  return (
    <div className="stack" style={{ gap: 14 }}>
      <Back app={app} />
      <div className="card pad row between" style={{ gap: 10 }}>
        <div className="stack" style={{ gap: 4 }}><h3 className="h3" style={{ fontSize: 22 }}>{w.title}</h3><span className="muted" style={{ fontSize: 14 }}>{(exam ? `Opens ${fmtWhen(w.opens)} · ${w.mins} minutes` : `Due ${fmtDay(w.due)}`) + ` · ${w.questions.length} questions · ${w.questions.reduce((a, q) => a + ptsOf(q), 0)} marks`}</span></div>
        <button type="button" className="btn btn-sm btn-g" onClick={del}>Delete</button>
      </div>
      <div className="card list">
        <div className="li" style={{ padding: '14px 18px' }}><h3 className="h3" style={{ fontSize: 17 }}>Students</h3></div>
        {studentsOf(w, app).map((n) => {
          const x = (w.subs || {})[n];
          const st = !x || x.status === 'draft' ? null : x;
          const sc = st ? score(w, st) : null;
          return (
            <div key={n} className="li">
              <div className="row" style={{ gap: 12 }}><Avatar n={n} role="student" /><span style={{ fontWeight: 500 }}>{n}</span></div>
              <div className="row" style={{ gap: 8 }}>
                {!st ? <span className="chip">Not turned in</span> : st.status === 'marked' ? <span className="chip d">{sc.got} / {sc.max}</span> : <span className="chip o">To mark</span>}
                {st && <button type="button" className="btn btn-sm btn-w" onClick={() => set({ workWho: n })}>{st.status === 'marked' ? 'View' : 'Mark'}</button>}
              </div>
            </div>
          );
        })}
      </div>
      <span className="eyebrow">Answer key</span>
      {w.questions.map((q, i) => <QCard key={i} i={i} q={q}><QuestionView q={q} answer={keyAnswer(q)} checked={qType(q) !== 'written'} locked /></QCard>)}
    </div>
  );
}
