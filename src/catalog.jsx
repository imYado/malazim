import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { TeacherPhoto, TEACHERS, CourseThumb, Icon, subjIcon } from './home.jsx';
import { lessonsFor } from './extra.jsx';
import { goLogin } from './auth.jsx';

/* ---------------- Curricula, exams and grades ----------------
   Teachers make collections (one per exam + subject, e.g. "IGCSE Maths" or "AP Calculus AB").
   A student's profile = { grade, exams: [...] } picks what is "made for you". */
export const CURRICULA = [
  { id: 'british', label: 'British curriculum', note: 'Pearson Edexcel', exams: ['IGCSE', 'IAS', 'IAL'] }
  // More curricula (American, Iraqi…) can be added here later.
];
export const EXAMS = { IGCSE: 'IGCSE', IAS: 'AS Level', IAL: 'A Level' };
export const EXAM_LONG = { IGCSE: 'International GCSE', IAS: 'International AS Level', IAL: 'International A Level' };
export const ALL_EXAMS = CURRICULA.flatMap((c) => c.exams);
export const GRADES = [9, 10, 11, 12];
export const gradeOf = (c) => (c.grade != null ? c.grade : c.year - 1);
export const curriculumOf = (exam) => (CURRICULA.find((c) => c.exams.includes(exam)) || {}).id;
// Courses are labelled by grade only (Grade 9 = UK Year 10), so the label always matches the Grade filter
export const gradeLabel = (c) => `Grade ${gradeOf(c)}`;
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const teacherBySlug = (sl) => TEACHERS.find((t) => slug(t.name) === sl);
export const teacherSlug = slug;

export function madeFor(courses, profile) {
  if (!profile || (!(profile.exams || []).length && !profile.grade)) return [];
  const byExam = courses.filter((c) => !c.soon && (!(profile.exams || []).length || profile.exams.includes(c.qual)));
  if (!profile.grade) return byExam;
  const byGrade = byExam.filter((c) => gradeOf(c) === profile.grade);
  return byGrade.length ? byGrade : byExam;
}


/* ---------------- What a collection includes ----------------
   A teacher picks one or more: videos, printed or digital malzama, homework, online exams, worksheets, live sessions. */
export const INCLUDES = [
  ['videos', 'Video lessons', 'M4 6h12v12H4z M16 10l4-2v8l-4-2'],
  ['print', 'Printed malzama', 'M6 4h9l3 3v13H6z M9 10h6 M9 14h6'],
  ['digital', 'Digital malzama (PDF)', 'M7 3h7l4 4v14H7z M10 13l2 2 2-2 M12 9v6'],
  ['homework', 'Homework', 'M5 5h14v14H5z M8 12l3 3 5-6'],
  ['exams', 'Online exams', 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 8v4l3 2'],
  ['worksheets', 'Worksheets', 'M6 4h12v16H6z M9 8h6 M9 12h6 M9 16h3'],
  ['live', 'Live sessions', 'M3 7h13v10H3z M16 11l5-3v8l-5-3']
];
const INC = Object.fromEntries(INCLUDES.map(([k, l, d]) => [k, { l, d }]));
export const has = (c, k) => (c.has || []).includes(k);

export function includesText(c) {
  const out = [];
  if (has(c, 'videos')) out.push(c.soon ? 'Video lessons' : `${c.lessons} video lesson${c.lessons === 1 ? '' : 's'}`);
  if (has(c, 'print')) out.push(`Printed malzama · ${c.pages} pages, collect it or have it delivered`);
  if (has(c, 'digital')) out.push('Digital malzama (PDF) to read on any device');
  if (has(c, 'worksheets')) out.push(c.sheets);
  if (has(c, 'homework')) out.push(c.soon ? 'Homework marked by your teacher' : `Homework marked by ${c.teacher}`);
  if (has(c, 'exams')) out.push(`${c.exams}, marked by your teacher`);
  if (has(c, 'live')) out.push('Live sessions with your teacher');
  return out;
}

// Tabs on an owned collection depend on what it includes.
export function courseTabs(c) {
  const t = [];
  if (has(c, 'videos')) t.push(['Lessons', 'lessons']);
  if (has(c, 'print') || has(c, 'digital')) t.push(['Malzama', 'malzama']);
  if (has(c, 'homework')) t.push(['Homework', 'homework']);
  if (has(c, 'exams')) t.push(['Exams', 'exams']);
  t.push(['In-person', 'inperson'], ['Progress', 'progress']);
  return t;
}

export function IncludesRow({ c, small }) {
  return (
    <div className={'incl' + (small ? ' sm' : '')}>
      {INCLUDES.filter(([k]) => has(c, k)).map(([k, l, d]) => (
        <span key={k} className="incl-i" title={l}>
          <svg width={small ? 14 : 16} height={small ? 14 : 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
          {small ? <span className="sr-only">{l}</span> : <span>{l}</span>}
        </span>
      ))}
    </div>
  );
}

export function MalzamaTab({ app, c }) {
  const s = app.state;
  return (
    <div className="g2">
      {has(c, 'print') ? (
        <div className="card pad stack" style={{ gap: 10 }}>
          <h3 className="h3">Printed malzama</h3>
          <p className="muted" style={{ fontSize: 14, lineHeight: 1.55 }}>{`${c.pages} pages. Collect it from the academy or have it delivered. Scan the QR codes next to questions to open the video explanation.`}</p>
          <span className="chip d" style={{ alignSelf: 'flex-start' }}>{s.delivery === 'delivery' ? 'Being delivered' : 'Ready to collect'}</span>
        </div>
      ) : null}
      {has(c, 'digital') ? (
        <div className="card pad stack" style={{ gap: 10 }}>
          <h3 className="h3">Digital malzama</h3>
          <p className="muted" style={{ fontSize: 14, lineHeight: 1.55 }}>Read it on your phone or laptop. It opens in the app and can't be shared.</p>
          <button type="button" className="btn btn-p" style={{ alignSelf: 'flex-start' }} disabled title="The teacher uploads the PDF">Open malzama (PDF)</button>
          <span className="muted" style={{ fontSize: 12.5 }}>Demo: the teacher's PDF appears here once uploaded.</span>
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- Exam picker (used by the profile and the course filter) ---------------- */
export function ExamPicker({ exams, onChange }) {
  const has = (e) => exams.includes(e);
  const toggle = (e) => onChange(has(e) ? exams.filter((x) => x !== e) : exams.concat([e]));
  return (
    <div className="stack" style={{ gap: 10 }}>
      {CURRICULA.map((cu) => {
        const all = cu.exams.every(has); const some = cu.exams.some(has);
        return (
          <div key={cu.id} className="curr">
            <button type="button" className={'curr-h' + (all ? ' on' : some ? ' some' : '')} aria-pressed={all}
              onClick={() => onChange(all ? exams.filter((x) => !cu.exams.includes(x)) : Array.from(new Set(exams.concat(cu.exams))))}>
              <span className="curr-box" aria-hidden="true">{all ? '✓' : some ? '–' : ''}</span>
              <span className="stack" style={{ gap: 0 }}><b style={{ fontWeight: 600 }}>{cu.label}</b><span className="muted" style={{ fontSize: 12.5 }}>{cu.note}</span></span>
            </button>
            <div className="row" style={{ gap: 6 }}>
              {cu.exams.map((e) => <button key={e} type="button" className={'echip' + (has(e) ? ' on' : '')} aria-pressed={has(e)} onClick={() => toggle(e)}>{EXAMS[e]}</button>)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- Profile: grade + exams (asked after a student logs in) ---------------- */
export function ProfileModal({ value, onSave, onClose, first }) {
  const [grade, setGrade] = useState(value && value.grade ? value.grade : null);
  const [exams, setExams] = useState(value && value.exams ? value.exams : []);
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="prof-title" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card" style={{ maxWidth: 520, width: '100%', padding: 26, display: 'flex', flexDirection: 'column', gap: 16, position: 'relative', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }}>
        <button type="button" aria-label="Close" onClick={onClose} className="xbtn">×</button>
        <div className="stack" style={{ gap: 6 }}>
          <h3 className="h2" id="prof-title">{first ? 'Welcome! What do you study?' : 'Your grade and exams'}</h3>
          <p className="muted" style={{ fontSize: 14 }}>Optional. We'll set the course filters for you, and you can still see everything else.</p>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <span className="lbl">Your grade</span>
          <div className="row" style={{ gap: 6 }}>{GRADES.map((g) => <button key={g} type="button" className={'echip' + (grade === g ? ' on' : '')} aria-pressed={grade === g} onClick={() => setGrade(g)}>{`Grade ${g}`}</button>)}</div>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <span className="lbl">Your school and exams</span>
          <span className="muted" style={{ fontSize: 13, marginTop: -4 }}>Pick a whole curriculum, or tick single exams.</span>
          <ExamPicker exams={exams} onChange={setExams} />
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn-p" disabled={!grade && !exams.length} onClick={() => onSave({ grade: grade || null, exams })}>Done</button>
          <button type="button" className="btn btn-g" onClick={onClose}>Skip</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---------------- Collection card ---------------- */
export function CollectionCard({ app, c }) {
  const s = app.state;
  const owned = !!s.owned[c.id];
  const ended = !owned && !!(s.expired || {})[c.id];
  const n = lessonsFor(app, c.id).length;
  const seen = owned ? lessonsFor(app, c.id).filter((_, i) => (s.watched || {})[c.id + '-' + i]).length : 0;
  return (
    <button type="button" className="card ccard" onClick={() => app.setState({ view: 'course', cid: c.id, ctab: 'lessons' })}>
      <CourseThumb c={c} />
      <div className="row" style={{ gap: 6 }}>
        <span className="chip a">{EXAMS[c.qual]}</span>
        {c.soon ? <span className="chip o">Coming soon</span> : owned ? <span className="chip d">Owned</span> : ended ? <span className="chip o">Expired</span> : null}
      </div>
      <h3 className="h3">{c.title}</h3>
      <p className="muted" style={{ fontSize: 14 }}>{has(c, 'videos') && !c.soon ? `${gradeLabel(c)} · ${n} video${n === 1 ? '' : 's'}` : gradeLabel(c)}</p>
      <IncludesRow c={c} small />
      {owned && has(c, 'videos') ? (
        <div className="stack" style={{ gap: 6 }}>
          <div className="tl-bar"><i style={{ width: (n ? (seen / n) * 100 : 0) + '%' }} /></div>
          <span className="muted" style={{ fontSize: 12.5 }}>{`${seen} of ${n} watched`}</span>
        </div>
      ) : null}
      {owned && s.role !== 'admin' && (s.until || {})[c.id] ? <span className="muted" style={{ fontSize: 12.5 }}>{'Access until ' + fmtDay(s.until[c.id])}</span> : null}
      {ended ? <span className="muted" style={{ fontSize: 12.5 }}>{'Ended ' + fmtDay(s.expired[c.id])}</span> : null}
      <div className="row between" style={{ paddingTop: 12, borderTop: '1px solid #E3EAF3', fontSize: 14, marginTop: 'auto' }}>
        <span className="row" style={{ gap: 8 }}><TeacherPhoto name={c.teacher === 'To be announced' ? 'T B' : c.teacher} size="26px" /><span className="muted">{c.teacher}</span></span>
        <span style={{ fontWeight: 500 }}>{c.soon ? '' : owned ? 'Continue' : ended ? 'Renew · ' + app.fmt(extendPrice(c)) : app.fmt(c.price)}</span>
      </div>
    </button>
  );
}

/* ---------------- Courses page ---------------- */
export function CoursesPage({ app }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const { courses, bundles } = app.data();
  const prof = s.profile;
  const cf = s.cf || { exams: prof ? prof.exams : [], grade: prof && prof.grade ? prof.grade : 'all', subject: null };
  const setCf = (o) => set({ cf: Object.assign({}, cf, o) });
  const live = courses.filter((c) => c.teacher !== 'To be announced');
  const mine = madeFor(live, prof);
  const q = (s.q || '').trim().toLowerCase();
  const match = (c) => (!cf.exams.length || cf.exams.includes(c.qual)) && (cf.grade === 'all' || gradeOf(c) === Number(cf.grade))
    && (!q || [c.title, c.short, c.code, c.teacher, c.subject, EXAMS[c.qual]].join(' ').toLowerCase().includes(q));
  const pool = courses.filter(match);
  const subjects = Array.from(new Set(pool.map((c) => c.subject)));
  const shown = pool.filter((c) => !cf.subject || c.subject === cf.subject).sort((a, b) => Number(!!a.soon) - Number(!!b.soon));
  // bundles follow the same filters: show one only if it holds a course that is shown
  const shownIds = new Set(shown.map((c) => c.id));
  const bundlesShown = bundles.filter((b) => b.units.some((u) => shownIds.has(u)));
  const teachers = TEACHERS.map((t) => Object.assign({ n: live.filter((c) => c.teacher === t.name).length, exams: Array.from(new Set(live.filter((c) => c.teacher === t.name).map((c) => EXAMS[c.qual]))) }, t));
  return (
    <section className="sec" style={{ paddingTop: 40 }}>
      <div className="stack" style={{ gap: 8 }}><h1 className="h1">Courses</h1><p className="lead muted">Pick a teacher, or filter by exam and subject.</p></div>

      {mine.length ? (
        <div className="stack" style={{ gap: 12 }}>
          <h2 className="h2">Made for you</h2>
          <div className="hscroll">{mine.map((c) => <CollectionCard key={c.id} app={app} c={c} />)}</div>
        </div>
      ) : null}

      <div className="stack" style={{ gap: 12 }}>
        <h2 className="h2">Teachers</h2>
        <div className="hscroll">
          {teachers.map((t) => (
            <button key={t.name} type="button" className="card tchip" onClick={() => set({ view: 'tutor', tid: teacherSlug(t.name) })}>
              <TeacherPhoto name={t.name} size="64px" />
              <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                <b style={{ fontWeight: 600, fontSize: 16 }}>{t.name}</b>
                <span className="muted" style={{ fontSize: 13 }}>{t.subject}</span>
                <span style={{ fontSize: 12.5, color: 'var(--accent)', fontWeight: 600 }}>{t.exams.join(' · ')}</span>
                <span className="muted" style={{ fontSize: 12.5 }}>{`${t.n} collection${t.n === 1 ? '' : 's'}`}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="stack" style={{ gap: 14 }}>
        <h2 className="h2">Find your courses</h2>
        <div className="card pad stack" style={{ gap: 14 }}>
          <ExamPicker exams={cf.exams} onChange={(exams) => setCf({ exams, subject: null })} />
          <div className="row" style={{ gap: 10 }}>
            <label className="lbl" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>Grade
              <select className="inp" style={{ width: 'auto', minHeight: 40, padding: '6px 10px' }} value={cf.grade} onChange={(e) => setCf({ grade: e.target.value === 'all' ? 'all' : Number(e.target.value), subject: null })}>
                <option value="all">All grades</option>{GRADES.map((g) => <option key={g} value={g}>{`Grade ${g}`}</option>)}
              </select>
            </label>
            <label className="field" style={{ flex: '1 1 220px', maxWidth: 360 }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg><input type="search" aria-label="Search courses" placeholder="Search a subject, teacher or code" value={s.q || ''} onChange={(e) => set({ q: e.target.value })} /></label>
            {(cf.exams.length || cf.grade !== 'all' || q) ? <button type="button" className="btn btn-sm btn-g" onClick={() => set({ cf: { exams: [], grade: 'all', subject: null }, q: '' })}>Clear filters</button> : null}
          </div>
        </div>
        {subjects.length ? (
          <div className="subj" role="tablist" aria-label="Subject">
            <button type="button" role="tab" className={!cf.subject ? 'on' : ''} onClick={() => setCf({ subject: null })}><b>All subjects</b><span>{`${pool.length} collection${pool.length === 1 ? '' : 's'}`}</span></button>
            {subjects.map((sub) => { const n = pool.filter((c) => c.subject === sub).length; return <button key={sub} type="button" role="tab" className={cf.subject === sub ? 'on' : ''} onClick={() => setCf({ subject: sub })}><img src={subjIcon(sub)} alt="" className="subj-ic" /><b>{sub}</b><span>{`${n} collection${n === 1 ? '' : 's'}`}</span></button>; })}
          </div>
        ) : null}
        {shown.length ? <div className="g3">{shown.map((c) => <CollectionCard key={c.id} app={app} c={c} />)}</div>
          : <div className="card pad muted" style={{ textAlign: 'center' }}>No collections match these filters yet.</div>}
      </div>

      {bundlesShown.length ? <div className="stack" style={{ gap: 12 }}>
        <h2 className="h2">Bundles</h2>
        <p className="muted" style={{ marginTop: -6 }}>Several collections together, for less.</p>
        <div className="g3">
          {bundlesShown.map((b) => (
            <button key={b.id} type="button" className="card ccard" onClick={() => set({ view: 'bundle', bid: b.id })}>
              <img src="icons/bundle-savings.svg" alt="" className="card-ic" />
              <span className="eyebrow">{b.tag}</span>
              <h3 className="h3">{b.title}</h3>
              <p className="muted" style={{ fontSize: 14, flex: 1 }}>{b.units.map((u) => (courses.find((c) => c.id === u) || {}).short).join(' + ')}</p>
              <div className="row between" style={{ paddingTop: 12, borderTop: '1px solid #E3EAF3' }}><span style={{ fontWeight: 500 }}>{app.fmt(Number((s.bp || {})[b.id] ?? b.price))}</span></div>
            </button>
          ))}
        </div>
      </div> : null}
    </section>
  );
}

/* ---------------- One teacher: what they cover ---------------- */
export function TeacherPage({ app }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const t = teacherBySlug(s.tid) || TEACHERS[0];
  const cols = app.data().courses.filter((c) => c.teacher === t.name);
  const exams = ALL_EXAMS.filter((e) => cols.some((c) => c.qual === e));
  return (
    <section className="sec" style={{ paddingTop: 32 }}>
      <button type="button" className="btn btn-sm btn-g" style={{ alignSelf: 'flex-start' }} onClick={() => set({ view: 'courses' })}><Icon name="back" size={16} className="flip" />Courses</button>
      <div className="card pad row" style={{ gap: 20, alignItems: 'center' }}>
        <TeacherPhoto name={t.name} size="96px" />
        <div className="stack" style={{ gap: 6, flex: '1 1 240px' }}>
          <h1 className="h1" style={{ fontSize: 38 }}>{t.name}</h1>
          <span className="muted">{`${t.subject} · ${t.years} years teaching`}</span>
          <p>{t.bio}</p>
          <div className="row" style={{ gap: 6 }}>{exams.map((e) => <span key={e} className="chip a">{EXAMS[e]}</span>)}</div>
        </div>
        <button type="button" className="btn btn-w" onClick={() => set({ modal: 'tutor', tutorDraft: Object.assign({}, s.tutorDraft, { teacher: t.name }) })}>Book a private session</button>
      </div>
      {exams.map((e) => (
        <div key={e} className="stack" style={{ gap: 12 }}>
          <h2 className="h2">{EXAM_LONG[e]}</h2>
          <div className="g3">{cols.filter((c) => c.qual === e).map((c) => <CollectionCard key={c.id} app={app} c={c} />)}</div>
        </div>
      ))}
    </section>
  );
}

/* ---------------- My courses ---------------- */
export function MyCourses({ app }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const own = app.data().courses.filter((c) => s.owned[c.id]);
  const old = app.data().courses.filter((c) => !s.owned[c.id] && (s.expired || {})[c.id]);
  return (
    <section className="sec" style={{ paddingTop: 40 }}>
      <div className="stack" style={{ gap: 8 }}><h1 className="h1">My courses</h1><p className="lead muted">Everything you've bought, with your progress.</p></div>
      {own.length ? <div className="g3">{own.map((c) => <CollectionCard key={c.id} app={app} c={c} />)}</div> : old.length ? null : (
        !s.account ? (
          <div className="card pad stack" style={{ gap: 12, alignItems: 'flex-start' }}>
            <h3 className="h3">Log in to see your courses.</h3>
            <p className="muted">Your courses and progress are saved to your account.</p>
            <div className="row" style={{ gap: 10 }}>
              <button type="button" className="btn btn-p" onClick={() => goLogin('login')}>Log in</button>
              <button type="button" className="btn btn-w" onClick={() => goLogin('signup')}>Sign up</button>
            </div>
          </div>
        ) : (
        <div className="card pad stack" style={{ gap: 12, alignItems: 'flex-start' }}>
          <h3 className="h3">You haven't bought a collection yet.</h3>
          <p className="muted">Start with the courses made for you, or try a free lesson.</p>
          <button type="button" className="btn btn-p" onClick={() => set({ view: 'courses' })}>Browse courses</button>
        </div>
        )
      )}
      {own.length ? <button type="button" className="btn btn-w" style={{ alignSelf: 'flex-start' }} onClick={() => set({ view: 'my' })}>Study tools and progress</button> : null}
      {old.length ? <><div className="stack" style={{ gap: 6, marginTop: 12 }}><h2 className="h2">Expired</h2><p className="muted">Renew for a year at 20% of the price. Your progress is kept.</p></div><div className="g3">{old.map((c) => <CollectionCard key={c.id} app={app} c={c} />)}</div></> : null}
    </section>
  );
}

/* ---------------- One-year access ---------------- */
export const YEAR_MS = 365 * 24 * 3600 * 1000;
export const EXTEND_RATE = 0.2;
export const extendPrice = (c) => Math.round((c.price * EXTEND_RATE) / 250) * 250;
export const fmtDay = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
// Gives every owned collection an end date, and moves ended ones to `expired`.
export function checkAccess(s) {
  const now = Date.now(); const owned = Object.assign({}, s.owned || {}); const until = Object.assign({}, s.until || {}); const expired = Object.assign({}, s.expired || {});
  Object.keys(owned).forEach((id) => {
    if (!until[id]) until[id] = now + YEAR_MS;
    if (until[id] <= now) { delete owned[id]; expired[id] = until[id]; }
  });
  return { owned, until, expired };
}
