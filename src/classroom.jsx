import React, { useState, useEffect } from 'react';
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
  const teacher = s.role === 'teacher';
  const teamIds = teacher ? ['p1', 'p3'] : Object.keys(s.owned);
  const me = teacher ? { who: teacherName(app), role: 'teacher' } : { who: studentName(app), role: 'student' };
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
  const c = all.find((x) => x.id === cid);
  const tab = ['posts', 'homework', 'exams', 'members'].includes(s.classTab) ? s.classTab : 'posts';
  const work = (s.qwork || []).filter((w) => w.cid === cid);
  const todo = (k) => teacher
    ? work.filter((w) => w.kind === k && Object.values(w.subs || {}).some((x) => x.status === 'submitted')).length
    : work.filter((w) => w.kind === k && !['submitted', 'marked'].includes(((w.subs || {})[ME_STUDENT] || {}).status)).length;
  const tabs = [['posts', 'Board'], ['homework', 'Homework', todo('homework')], ['exams', 'Exams', todo('exam')], ['members', 'Members']];
  return (
    <section className="sec" style={{ paddingTop: 36 }}>
      <div className="stack" style={{ gap: 6 }}><h1 className="h1" style={{ fontSize: 40 }}>Your classes</h1></div>
      <div className="teams">
        <div className="rail" role="tablist" aria-label="Courses">
          {teamIds.map((id) => { const x = all.find((y) => y.id === id); return (
            <button key={id} type="button" role="tab" className={id === cid ? 'on' : ''} onClick={() => set({ classCid: id, workOpen: null })}>
              <span className="avatar">{x.short.slice(0, 3)}</span><span className="stack" style={{ gap: 1, minWidth: 0 }}><span style={{ fontWeight: 500, fontSize: 14, whiteSpace: 'nowrap' }}>{x.title}</span><span className="muted" style={{ fontSize: 12 }}>{x.teacher}</span></span>
            </button>); })}
        </div>
        <div className="stack" style={{ gap: 16, minWidth: 0 }}>
          <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="row between"><div className="stack" style={{ gap: 2 }}><h2 className="h3" style={{ fontSize: 22 }}>{c.title}</h2><span className="muted" style={{ fontSize: 13 }}>{c.code} · {c.teacher}</span></div>{!teacher && <button type="button" className="btn btn-sm btn-w" onClick={() => set({ view: 'course', cid, ctab: 'lessons' })}>Open lessons</button>}</div>
            <div className="seg" role="tablist" aria-label="Class">{tabs.map(([k, l, n]) => <button key={k} type="button" role="tab" className={tab === k ? 'on' : ''} onClick={() => set({ classTab: k, workOpen: null, classMsg: '' })}>{l}{n ? <span className="tabn">{n}</span> : null}</button>)}</div>
          </div>
          {tab === 'posts' && <Board app={app} cid={cid} c={c} me={me} teacher={teacher} />}
          {tab === 'homework' && <WorkTab app={app} cid={cid} me={me} teacher={teacher} kind="homework" work={work} />}
          {tab === 'exams' && <WorkTab app={app} cid={cid} me={me} teacher={teacher} kind="exam" work={work} />}
          {tab === 'members' && (
            <div className="card list">
              {[[c.teacher, 'teacher', 'Teacher'], ['Follow-up team', 'staff', 'Support']].concat(memberStudents(app).map((n) => [n, 'student', 'Student'])).map(([n, r, l]) => (
                <div key={n} className="li"><div className="row" style={{ gap: 12 }}><Avatar n={n} role={r} /><span style={{ fontWeight: 500 }}>{n}</span></div><span className={r === 'teacher' ? 'chip a' : 'chip'}>{l}</span></div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Board: announcements, comments, polls ---------------- */
function seedPosts(cid, c) {
  return [
    { id: 'w-' + cid, who: c.teacher, role: 'teacher', time: 'Pinned', kind: 'Announcement', text: `Welcome to ${c.short}. Announcements, homework and exams for this course will appear here.`, replies: [] },
    { id: 'poll-' + cid, who: c.teacher, role: 'teacher', time: '2 days ago', text: 'When should we hold the live revision session?', replies: [{ who: 'Sample student A', role: 'student', time: '1 day ago', text: 'Saturday works best for me.' }],
      poll: { opts: ['Saturday 5 pm', 'Sunday 5 pm', 'Monday 7 pm'], votes: { 'Sample student A': 0, 'Sample student B': 1, 'Ali H.': 0, 'Sara M.': 2 } } }
  ];
}

function Board({ app, cid, c, me, teacher }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const [pollOn, setPollOn] = useState(false);
  const [opts, setOpts] = useState(['', '']);
  const [err, setErr] = useState('');
  const posts = s.posts[cid] || seedPosts(cid, c);
  const save = (list) => set({ posts: Object.assign({}, s.posts, { [cid]: list }) });
  const post = () => {
    const txt = (s.postDraft || '').trim();
    if (!txt) { setErr(pollOn ? 'Write the poll question.' : ''); return; }
    const o = opts.map((x) => x.trim()).filter(Boolean);
    if (pollOn && o.length < 2) { setErr('A poll needs at least two options.'); return; }
    const p = { id: Date.now(), who: me.who, role: me.role, time: 'Just now', text: txt, replies: [] };
    if (teacher && !pollOn) p.kind = 'Announcement';
    if (pollOn) p.poll = { opts: o, votes: {} };
    save([p].concat(posts)); set({ postDraft: '' }); setPollOn(false); setOpts(['', '']); setErr('');
  };
  const reply = (pid) => { const txt = (s.replyDraft[pid] || '').trim(); if (!txt) return; save(posts.map((p) => p.id === pid ? Object.assign({}, p, { replies: p.replies.concat([{ who: me.who, role: me.role, time: 'Just now', text: txt }]) }) : p)); set({ replyDraft: Object.assign({}, s.replyDraft, { [pid]: '' }) }); };
  const vote = (pid, i) => save(posts.map((p) => p.id === pid ? Object.assign({}, p, { poll: Object.assign({}, p.poll, { votes: Object.assign({}, p.poll.votes, { [me.who]: i }) }) }) : p));
  const del = (pid) => save(posts.filter((p) => p.id !== pid));
  return (
    <>
      <div className="card pad stack" style={{ gap: 10 }}>
        <textarea className="inp" style={{ minHeight: 80 }} aria-label="New post" placeholder={pollOn ? 'Ask the class a question' : teacher ? 'Post an announcement to the class' : 'Ask your teacher or class a question'} value={s.postDraft} onChange={(e) => set({ postDraft: e.target.value })} />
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
            <span className="muted" style={{ fontSize: 13 }}>{err || `Posting as ${me.who}`}</span>
          </div>
          <button type="button" className="btn btn-p btn-sm" onClick={post}>Post</button>
        </div>
      </div>
      <div className="card list">
        {posts.map((p) => {
          const mine = p.poll ? p.poll.votes[me.who] : undefined;
          const counts = p.poll ? p.poll.opts.map((_, i) => Object.values(p.poll.votes).filter((v) => v === i).length) : [];
          const total = counts.reduce((a, b) => a + b, 0);
          const showRes = mine != null || teacher;
          return (
            <div key={p.id} className="post">
              <Avatar n={p.who} role={p.role} />
              <div className="stack" style={{ gap: 8, minWidth: 0, flex: 1 }}>
                <div className="row" style={{ gap: 8 }}>
                  <b style={{ fontWeight: 500 }}>{p.who}</b>{p.role === 'teacher' && <span className="chip a">Teacher</span>}{p.kind && <span className="chip">{p.kind}</span>}{p.poll && <span className="chip o">Poll</span>}<span className="muted" style={{ fontSize: 12.5 }}>{p.time}</span>
                  {(teacher || p.who === me.who) && p.time !== 'Pinned' && <button type="button" className="btn btn-sm btn-g" style={{ marginInlineStart: 'auto', height: 28 }} onClick={() => del(p.id)}>Delete</button>}
                </div>
                <p style={{ lineHeight: 1.55, fontWeight: p.poll ? 500 : 400 }}>{p.text}</p>
                {p.poll && (
                  <div className="stack" style={{ gap: 6 }}>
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
                )}
                {p.replies.map((r, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10, padding: '10px 12px', background: '#F1F6FC', borderRadius: 12 }}>
                    <Avatar n={r.who} role={r.role} />
                    <div className="stack" style={{ gap: 2, minWidth: 0 }}><span style={{ fontSize: 13 }}><b style={{ fontWeight: 500 }}>{r.who}</b> <span className="muted">· {r.time}</span></span><span style={{ fontSize: 14, lineHeight: 1.5 }}>{r.text}</span></div>
                  </div>
                ))}
                <div className="field" style={{ height: 40 }}><input aria-label="Comment" placeholder="Write a comment" value={s.replyDraft[p.id] || ''} onChange={(e) => set({ replyDraft: Object.assign({}, s.replyDraft, { [p.id]: e.target.value }) })} onKeyDown={(e) => { if (e.key === 'Enter') reply(p.id); }} /><button type="button" className="btn btn-sm btn-g" style={{ height: 30 }} onClick={() => reply(p.id)}>Send</button></div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/* ---------------- Homework / exams ---------------- */
const updWork = (app, id, fn) => app.setState({ qwork: app.state.qwork.map((w) => (w.id === id ? fn(w) : w)) });
const updSub = (app, id, who, fn) => updWork(app, id, (w) => Object.assign({}, w, { subs: Object.assign({}, w.subs, { [who]: fn((w.subs || {})[who] || { answers: [], status: 'draft' }) }) }));

function WorkTab({ app, cid, me, teacher, kind, work }) {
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
              <div className="stack" style={{ gap: 3, minWidth: 0, flex: '1 1 220px' }}><span style={{ fontWeight: 500 }}>{x.title}</span><span className="muted" style={{ fontSize: 13 }}>{meta}</span></div>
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
    const posts = s.posts[cid] || seedPosts(cid, app.data().courses.find((x) => x.id === cid));
    const text = kind === 'exam' ? `New exam: ${w.title}. Opens ${fmtWhen(w.opens)}, ${w.mins} minutes, online.` : `New homework: ${w.title}. Due ${fmtDay(w.due)}.`;
    app.setState({
      qwork: [w].concat(s.qwork || []), workOpen: null, classMsg: kind === 'exam' ? 'Exam published and announced on the board.' : 'Homework published and announced on the board.',
      posts: Object.assign({}, s.posts, { [cid]: [{ id: Date.now(), who: me.who, role: 'teacher', time: 'Just now', kind: kind === 'exam' ? 'Exam' : 'Homework', text, replies: [] }].concat(posts) })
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
