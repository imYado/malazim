import React, { useState, useEffect } from 'react';

// Put your WhatsApp number here (country code, digits only, e.g. '9647700000000'); until then the footer shows a placeholder.
export const WHATSAPP = '';

/* One stroke icon set (24px grid, 2px stroke) instead of text symbols. */
const ICONS = {
  arrow: 'M5 12h14M13 6l6 6-6 6', play: 'M7 4.5v15l12-7.5z', check: 'M5 12.5l4.5 4.5L19 7', back: 'M15 18l-6-6 6-6', next: 'M9 18l6-6-6-6',
  close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z',
  cap: 'M2.5 9L12 4.5 21.5 9 12 13.5zM6.5 11v4.5c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3V11'
};
export function Icon({ name, size = 18, fill, className, style }) {
  return <svg className={'ico' + (className ? ' ' + className : '')} width={size} height={size} viewBox="0 0 24 24" fill={fill || 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}><path d={ICONS[name]} /></svg>;
}


/* ---------------- Teachers ---------------- */
// Photos: drop a file named <slug>.jpg into public/teachers/ (see public/teachers/README.md). Missing photos show initials.
export const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const TEACHERS = [
  { name: 'Omar Khalil', subject: 'Maths', units: 'P1 · P3', bio: 'Pure maths, one clear step at a time.', years: 12 },
  { name: 'Sara Haddad', subject: 'Maths', units: 'P2 · P4', bio: 'Makes proofs and identities feel obvious.', years: 9 },
  { name: 'Lina Farouk', subject: 'Statistics', units: 'S1 · S2', bio: 'Statistics through real exam questions.', years: 8 },
  { name: 'Rana Aziz', subject: 'Maths', units: 'IGCSE Maths A', bio: 'Higher-tier specialist for Grades 9–10.', years: 10 },
  { name: 'Hiba Salman', subject: 'Biology', units: 'IGCSE Biology', bio: 'Diagrams first, definitions second.', years: 7 },
  { name: 'Ali Kareem', subject: 'Chemistry', units: 'IGCSE Chemistry', bio: 'Moles and bonding without the panic.', years: 11 },
  { name: 'Yousif Adel', subject: 'Physics', units: 'IGCSE Physics', bio: 'Every formula tied to a real experiment.', years: 6 }
];

// Photos that exist in public/teachers and public/courses. Add a name or course id here when you add its .jpg,
// so pages don't ask the server for pictures that aren't there (each miss was a 404 in the console).
export const TEACHER_PHOTOS = [];
export const COURSE_PHOTOS = [];

export function TeacherPhoto({ name, size, radius = '50%', style, bg }) {
  const [broken, setBroken] = useState(!TEACHER_PHOTOS.includes(slug(name)));
  const ini = name === 'To be announced' ? '?' : name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const box = Object.assign({ width: size || '100%', height: size || '100%', borderRadius: radius, flexShrink: 0, overflow: 'hidden', display: 'block' }, style);
  if (broken && !size && !bg) {
    return (
      <span role="img" aria-label={name} style={Object.assign({}, box, { background: '#23508A', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', color: '#fff' })}>
        <svg viewBox="0 0 100 100" style={{ width: '78%', marginTop: 'auto' }} aria-hidden="true"><circle cx="50" cy="36" r="20" fill="rgba(255,255,255,.55)" /><path d="M10 100c0-24 18-40 40-40s40 16 40 40z" fill="rgba(255,255,255,.55)" /></svg>
      </span>
    );
  }
  if (broken) {
    return <span aria-label={name} role="img" style={Object.assign({}, box, { background: bg || '#23508A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Archivo, Arial, sans-serif', fontWeight: 800, fontSize: size ? Math.round(parseInt(size, 10) * 0.36) : 'clamp(36px, 6vw, 64px)' })}>{ini}</span>;
  }
  return <img src={'teachers/' + slug(name) + '.jpg'} alt={name} onError={() => setBroken(true)} style={Object.assign({}, box, { objectFit: 'cover', background: '#F5F0FF' })} />;
}

export function TeachersSection({ app, page }) {
  const set = (o) => app.setState(o);
  const all = page || app.state.teachersAll;
  return (
    <section className={page ? 'sec page' : 'sec band'}>
      {page ? <div className="stack" style={{ gap: 8 }}><h1 className="h1">Teachers.</h1><p className="lead muted">One teacher per unit. They teach it, and they mark it.</p></div> : <h2 className="h2">Your teachers.</h2>}
      <div className="tgrid">
        {(all ? TEACHERS : TEACHERS.slice(0, 4)).map((t) => (
          <div key={t.name} className="card tcard">
            <div className="row" style={{ gap: 14, flexWrap: 'nowrap' }}>
              <TeacherPhoto name={t.name} size="72px" bg={(SUBJECT_BG[t.subject] || SUBJECT_BG.Maths).split(',')[0]} />
              <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                <h3 style={{ fontSize: 18 }}>{t.name}</h3>
                <span style={{ fontSize: 14, color: 'var(--accent)', fontWeight: 600 }}>{t.units}</span>
                <span className="muted" style={{ fontSize: 13 }}>{t.subject} · {t.years} yrs</span>
              </div>
            </div>
            <div className="row" style={{ gap: 8, marginTop: 'auto' }}>
              <button type="button" className="btn btn-sm btn-p" onClick={() => set({ view: 'courses', fy: 'All', q: t.name })}>View courses</button>
              <button type="button" className="btn btn-sm btn-g" onClick={() => set({ modal: 'tutor', tutorDraft: Object.assign({}, app.state.tutorDraft, { teacher: t.name }) })}>Private session</button>
            </div>
          </div>
        ))}
      </div>
      {page ? null : <button type="button" className="btn btn-w" style={{ alignSelf: 'center' }} onClick={() => set({ teachersAll: !all })}>{all ? 'Show fewer teachers' : `See all ${TEACHERS.length} teachers`}</button>}
    </section>
  );
}

/* ---------------- How a lesson works (replaces the stats band and features accordion) ---------------- */
const STEPS = [
  ['play', 'Watch the lesson', 'Your teacher explains the topic page by page, following your printed Study Guide.'],
  ['check', 'Solve it in your Study Guide', 'The video pauses at each question. You work it out in the book, then watch your teacher solve it.'],
  ['cap', 'Your teacher marks it', 'Homework and online exams go to the same teacher, who marks them and tells you what to fix.']
];
export function HowItWorks() {
  return (
    <section className="sec">
      <h2 className="h2">How a lesson works.</h2>
      <ol className="steps">
        {STEPS.map(([icon, t, d], i) => (
          <li key={t} className="step"><span className="step-n">{i + 1}</span><Icon name={icon} size={22} className="step-i" /><h3 className="h3">{t}</h3><p className="muted">{d}</p></li>
        ))}
      </ol>
      <p className="muted" style={{ fontSize: 15 }}>Also included: chapter tests and timed mocks, live revision before exams, and optional weekly progress updates for parents. In-person exams at the academy every two weeks are an optional add-on.</p>
    </section>
  );
}

/* ---------------- Activation codes (bought at the academy or from agents) ---------------- */
// shortcut: demo codes live in the browser, swap for a server check before going live.
export const CODES = { 'P1-2027-DEMO': ['p1'], 'S1-2027-DEMO': ['s1'], 'MA10-2027-DEMO': ['ma10'], 'IAS12-2027-DEMO': ['p1', 'p2', 's1'] };

export function redeemCode(owned, used, raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!code) return { err: 'Type the code printed on your card.' };
  if (used[code]) return { err: 'This code has already been used.' };
  const ids = CODES[code];
  if (!ids) return { err: 'That code is not valid. Check the letters and dashes and try again.' };
  const o = Object.assign({}, owned); ids.forEach((i) => { o[i] = true; });
  return { owned: o, used: Object.assign({}, used, { [code]: true }), ids };
}

/* ---------------- Modals ---------------- */
export function Modals({ app }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  useEffect(() => {
    if (!s.modal) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') app.setState({ modal: null, codeMsg: '', tutorMsg: '' }); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s.modal]);
  if (!s.modal) return null;
  const close = () => set({ modal: null, codeMsg: '', tutorMsg: '' });
  const all = app.data().courses;
  let body = null;
  if (s.modal === 'code') {
    const go = () => {
      const r = redeemCode(s.owned, s.usedCodes || {}, s.codeDraft);
      if (r.err) { set({ codeMsg: r.err, codeOk: false }); return; }
      set({ owned: r.owned, usedCodes: r.used, codeDraft: '', codeOk: true, codeMsg: 'Unlocked: ' + r.ids.map((i) => all.find((c) => c.id === i).short).join(', ') + '. Find it in My learning.' });
    };
    body = (
      <>
        <img src="icons/activate-code.svg" alt="" className="modal-ic" />
        <h3 className="h2">Activate your course</h3>
        <p className="muted" style={{ fontSize: 14 }}>Bought a card at the academy or from one of our agents? Type the code to unlock the course straight away.</p>
        <input className="inp mono" aria-label="Activation code" placeholder="e.g. P1-2027-DEMO" value={s.codeDraft || ''} onChange={(e) => set({ codeDraft: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} style={{ textTransform: 'uppercase', letterSpacing: '.08em' }} />
        {s.codeMsg ? <p role="status" style={{ fontSize: 14, color: s.codeOk ? 'var(--ok)' : 'var(--bad)' }}>{s.codeMsg}</p> : null}
                <div className="row" style={{ justifyContent: 'flex-end' }}>
          {s.codeOk ? <button type="button" className="btn btn-g" onClick={() => { close(); set({ view: 'my' }); }}>Go to My learning</button> : null}
          <button type="button" className="btn btn-p" onClick={go}>Activate</button>
        </div>
      </>
    );
  }
  if (s.modal === 'tutor') {
    const d = s.tutorDraft;
    const upd = (o) => set({ tutorDraft: Object.assign({}, d, o) });
    const book = () => {
      if (!d.date) { set({ tutorMsg: 'Pick a date.' }); return; }
      if (!s.account && (d.phone || '').replace(/\D/g, '').length < 10) { set({ tutorMsg: 'Add a phone number so the academy can confirm.' }); return; }
      set({ tutor: (s.tutor || []).concat([Object.assign({ id: Date.now(), status: 'Requested' }, d)]), tutorMsg: 'Request sent. The academy will confirm on WhatsApp or by phone.' });
    };
    body = (
      <>
        <h3 className="h2">Book a one-to-one session</h3>
        <p className="muted" style={{ fontSize: 14 }}>Your teacher, your pace. 60 minutes, live, on the topics you choose.</p>
        <label className="lbl">Teacher<select className="inp" value={d.teacher} onChange={(e) => upd({ teacher: e.target.value })}>{TEACHERS.map((t) => <option key={t.name}>{t.name}</option>)}</select></label>
        <div className="g2">
          <label className="lbl">Date<input className="inp" type="date" value={d.date} onChange={(e) => upd({ date: e.target.value })} /></label>
          <label className="lbl">Time<select className="inp" value={d.time} onChange={(e) => upd({ time: e.target.value })}>{['16:00', '17:00', '18:00', '19:00', '20:00'].map((x) => <option key={x}>{x}</option>)}</select></label>
        </div>
        <div className="seg" role="tablist" aria-label="Where">{['Online', 'At the academy'].map((m) => <button key={m} type="button" role="tab" className={d.mode === m ? 'on' : ''} onClick={() => upd({ mode: m })}>{m}</button>)}</div>
        {!s.account ? <label className="lbl">Your phone number<input className="inp" type="tel" inputMode="tel" autoComplete="tel" value={d.phone || ''} onChange={(e) => upd({ phone: e.target.value })} placeholder="07XX XXX XXXX" /></label> : null}
        <label className="lbl">What do you need help with?<textarea className="inp" style={{ minHeight: 70 }} value={d.note} onChange={(e) => upd({ note: e.target.value })} placeholder="e.g. Integration by substitution, past paper Jan 2025 Q7" /></label>
        {s.tutorMsg ? <p role="status" style={{ fontSize: 14, color: 'var(--accent)' }}>{s.tutorMsg}</p> : null}
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn-g" onClick={close}>Cancel</button><button type="button" className="btn btn-p" onClick={book}>Send request · IQD 25,000</button></div>
      </>
    );
  }
  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="card" style={{ maxWidth: 480, width: '100%', padding: 26, display: 'flex', flexDirection: 'column', gap: 14, position: 'relative' }}>
        <button type="button" aria-label="Close" onClick={close} className="xbtn"><Icon name="close" /></button>
        {body}
      </div>
    </div>
  );
}

/* ---------------- Accordions ---------------- */
function Accordion({ items, open, onOpen }) {
  return (
    <div className="card list">
      {items.map(([q, a], i) => (
        <div key={i}>
          <button type="button" className="acc-h" aria-expanded={open === i} onClick={() => onOpen(open === i ? null : i)}><span>{q}</span><span className="acc-i"><Icon name={open === i ? 'minus' : 'plus'} size={16} /></span></button>
          {open === i ? <p className="muted acc-b">{a}</p> : null}
        </div>
      ))}
    </div>
  );
}

const FAQ = [
  ['Who are the teachers?', 'Experienced Pearson Edexcel teachers, one per unit. Each records the lessons, writes the Study Guide and marks your work.'],
  ['How do I sign up?', 'Pick your year and course, then pay online or use an activation code bought at the academy.'],
  ['What is an activation code?', 'A card with a code you can buy at the academy or from our agents. Type it in “Activate code” to unlock the course instantly.'],
  ['Can I buy just one unit for a resit?', 'Yes. Every unit is sold on its own, and if you later buy a bundle, units you already own are taken off the price.'],
  ['How do I get the printed Study Guide?', 'Choose at checkout: collect it from the academy or have it delivered to your home.'],
  ['How do I contact you?', WHATSAPP ? 'Message us on WhatsApp (the number is at the bottom of every page) or visit the academy. If you already own a course, use “Ask for help” inside it and the follow-up team answers within the day.' : 'Visit the academy, or if you already own a course, use “Ask for help” inside it and the follow-up team answers within the day.']
];

export function FeaturesFaq({ app, page }) {
  const s = app.state; const set = (o) => app.setState(o);
  const freeLesson = () => set(s.owned.p1 ? { view: 'course', cid: 'p1', ctab: 'lessons' } : { view: 'lesson', lessonFree: true, cid: 'p1' });
  return (
    <section className={page ? 'sec page' : 'sec'}>
      {page ? <h1 className="h1">Questions.</h1> : <h2 className="h2">Questions.</h2>}
      <Accordion items={FAQ} open={s.faqOpen} onOpen={(i) => set({ faqOpen: i })} />
      <div className="cta-band">
        <h2 className="h2" style={{ color: '#fff' }}>Try a free lesson.</h2>
        <div className="row"><button type="button" className="btn btn-w" onClick={freeLesson}><Icon name="play" size={14} fill="currentColor" />Try a free lesson</button><button type="button" className="btn btn-o" onClick={() => set({ modal: 'code', codeMsg: '', codeOk: false })}>Activate code</button></div>
      </div>
    </section>
  );
}

/* ---------------- Course thumbnails ---------------- */
// Own image: public/courses/<course id>.jpg (e.g. p1.jpg, ma10.jpg). Missing images show a subject-coloured cover.
// course and subject pictures stay still (icons/static); the other mascot icons are animated
export const SUBJECT_ICON = { Maths: 'icons/static/maths.svg', Biology: 'icons/static/biology.svg', Chemistry: 'icons/static/chemistry.svg', Physics: 'icons/static/physics.svg', Business: 'icons/static/business.svg', Economics: 'icons/static/economics.svg' };
export const subjIcon = (sub) => SUBJECT_ICON[sub] || 'icons/static/maths.svg';
const SUBJECT_BG = { Maths: '#1B3F6E,#23508A', Biology: '#1F5D57,#2A6E67', Chemistry: '#2C3F78,#3A4E8C', Physics: '#16223A,#2F4A72', Business: '#A9470C,#C8550F', Economics: '#7A3B1D,#8E4A28' };
export function CourseThumb({ c }) {
  const [broken, setBroken] = useState(!COURSE_PHOTOS.includes(c.id));
  const code = c.short.split(' ')[0];
  return (
    <div className="cthumb" style={{ background: (SUBJECT_BG[c.subject] || SUBJECT_BG.Maths).split(',')[1] }}>
      {broken ? (
        <>
          <span className="cthumb-sub">{c.subject}</span>
          {code !== c.subject ? <span className="cthumb-code">{code}</span> : null}
          <img className="cthumb-ic" src={c.soon ? 'icons/static/coming-soon.svg' : subjIcon(c.subject)} alt="" />
        </>
      ) : <img src={'courses/' + c.id + '.jpg'} alt="" onError={() => setBroken(true)} />}
    </div>
  );
}

/* ---------------- Animated teacher in the hero ---------------- */
// The mascot: waves with a happy face when the page opens. After that each click plays the next clip:
// the first click waves; after that each click is a wave or a raised eyebrow, at random. Each clip starts and ends on the same still pose,
// so swapping between the clip and the still frame is seamless.
const CLIPS = { hi: ['teacher-hi.webp', 3780], brow: ['teacher-brow.webp', 1932], wave: ['teacher-wave.webp', 2772] };
export function HeroTeacher() {
  const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [clip, setClip] = useState(reduce ? null : { url: CLIPS.hi[0], ms: CLIPS.hi[1], first: true });
  const [shown, setShown] = useState(false); // the clip is on screen (the still is hidden)
  const blobs = React.useRef({}); const timer = React.useRef(null); const n = React.useRef(0);
  useEffect(() => {
    // keep each clip in memory; a fresh blob: URL per play makes the browser start the animation from frame one
    Object.keys(CLIPS).forEach((k) => { fetch(CLIPS[k][0]).then((r) => r.blob()).then((b) => { blobs.current[k] = b; }).catch(() => {}); });
    return () => clearTimeout(timer.current);
  }, []);
  const started = () => {
    setShown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setShown(false); setClip((c) => { if (c && c.url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(c.url), 500); return null; }); }, clip.ms);
  };
  const play = () => {
    if (clip) return; // let the current clip finish
    const k = n.current === 0 ? 'wave' : Math.random() < 0.5 ? 'brow' : 'wave'; n.current++; // first click waves, then either one at random
    const b = blobs.current[k];
    setClip({ url: b ? URL.createObjectURL(b) : CLIPS[k][0] + '?' + Date.now(), ms: CLIPS[k][1] });
  };
  return (
    <span className="hv-teacher">
      <img src="teacher-wave-end.webp" alt="" draggable="false" style={shown || (clip && clip.first) ? { opacity: 0 } : null} />
      {clip ? <img key={clip.url} src={clip.url} alt="" draggable="false" onLoad={started} className={clip.first ? 'hv-in' : ''} style={shown ? null : { opacity: 0 }} /> : null}
      <button type="button" className="hv-teacher-hit" aria-label="Say hi to the teacher" onClick={play} />
    </span>
  );
}
