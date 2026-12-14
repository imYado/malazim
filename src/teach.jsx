import React, { useEffect, useRef, useState } from 'react';
import { QuestionEditor, validate, tidy, newQuestion, qLabel, qType } from './questions.jsx';
import { lessonsFor, mmss } from './extra.jsx';
import { classIds } from './people.jsx';

/* ---------------- Teaching page ----------------
   One place for teachers (and admins) to work on a course:
   Lessons: watch the lesson video, stop where you want, add a question at that moment.
   Only admins put videos on lessons. Teachers and admins add questions, homework and exams.
   Plain lists and lines, no boxed widgets. */

const plain = (p) => String(p || '').replace(/\[\[(.+?)\]\]/g, (m, x) => '[' + x.split('|')[0] + ']');

function LessonVideo({ url, onTime, onDur, vref }) {
  // MP4 plays directly; HLS uses hls.js where the browser can't play it natively
  useEffect(() => {
    const v = vref.current; if (!v || !url) return undefined;
    let hls = null; let dead = false;
    const isHls = /\.m3u8(\?|$)/i.test(url);
    if (!isHls || (v.canPlayType('application/vnd.apple.mpegurl') && !window.MediaSource)) v.src = url;
    else import('hls.js/light').then(({ default: Hls }) => { if (dead) return; if (!Hls.isSupported()) { v.src = url; return; } hls = new Hls(); hls.loadSource(url); hls.attachMedia(v); });
    return () => { dead = true; if (hls) hls.destroy(); };
  }, [url]);
  return <video ref={vref} className="tvid" controls playsInline preload="metadata" onTimeUpdate={(e) => onTime(e.currentTarget.currentTime)} onSeeked={(e) => onTime(e.currentTarget.currentTime)} onLoadedMetadata={(e) => onDur(e.currentTarget.duration)} />;
}

function Lessons({ app, cid, admin }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const lessons = lessonsFor(app, cid);
  const li = Math.min(s.edCid === cid ? (s.edIdx ?? 0) : 0, lessons.length - 1);
  const L0 = lessons[li] || { title: '', dur: 600 };
  const key = cid + '-' + li;
  const url = s.vurl[key] || '';
  const vref = useRef(null);
  const fileRef = useRef(null);
  const [t, setT] = useState(0);
  const [vdur, setVdur] = useState(0);
  const [form, setForm] = useState(null); // { t, i (editing index or null), q, page, qn }
  const [msg, setMsg] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const listRef = useRef(null);
  useEffect(() => { setT(0); setVdur(0); setForm(null); setMsg(''); setLinkOpen(false); }, [key]);
  useEffect(() => { const el = listRef.current && listRef.current.querySelector('button.on'); const l = listRef.current; if (el && l.scrollWidth > l.clientWidth) l.scrollLeft = el.offsetLeft - l.offsetLeft - 16; }, [cid]);
  const dur = (url && vdur) || L0.dur;
  const raw = s.cues[key] || [];
  const cues = raw.map((c, i) => Object.assign({ i }, c)).sort((a, b) => a.t - b.t);
  const seek = (nt) => { nt = Math.max(0, Math.min(dur, nt)); setT(nt); if (vref.current) vref.current.currentTime = nt; };
  const putVideo = (v) => set({ vurl: Object.assign({}, s.vurl, { [key]: v }) });
  const pick = (i) => set({ edCid: cid, edIdx: i });
  const open = (at) => {
    if (vref.current) vref.current.pause();
    setMsg('');
    setForm({ t: Math.floor(at), i: null, q: Object.assign(newQuestion('mc'), { expl: '' }), page: '', qn: '' });
  };
  const edit = (c) => {
    if (vref.current) vref.current.pause();
    seek(c.t); setMsg('');
    const q = Object.assign({}, c); delete q.i; delete q.t; delete q.page; delete q.qn;
    setForm({ t: c.t, i: c.i, q: Object.assign({ expl: '' }, JSON.parse(JSON.stringify(q))), page: c.page === '—' ? '' : String(c.page), qn: c.qn === '—' ? '' : String(c.qn) });
  };
  const save = () => {
    const err = validate(form.q, false);
    if (err) { setMsg(err); return; }
    const cue = Object.assign({ t: form.t, page: form.page.trim() || '—', qn: form.qn.trim() || '—' }, tidy(form.q));
    const list = form.i == null ? raw.concat([cue]) : raw.map((c, j) => (j === form.i ? cue : c));
    set({ cues: Object.assign({}, s.cues, { [key]: list }) });
    setForm(null); setMsg((form.i == null ? 'Question added at ' : 'Question saved at ') + mmss(form.t) + '.');
  };
  const del = (i) => { set({ cues: Object.assign({}, s.cues, { [key]: raw.filter((_, j) => j !== i) }) }); setForm(null); setMsg('Question deleted.'); };

  return (
    <div className="tgrid">
      <ol ref={listRef} className="tlessons" aria-label="Lessons">
        {lessons.map((l, i) => {
          const n = (s.cues[cid + '-' + i] || []).length;
          const has = !!s.vurl[cid + '-' + i];
          return (
            <li key={i}>
              <button type="button" className={i === li ? 'on' : ''} aria-current={i === li ? 'true' : undefined} onClick={() => pick(i)}>
                <span className="tl-n">{`Lesson ${i + 1}`}</span>
                <span className="tl-t">{l.title}</span>
                <span className="muted tl-m">{has ? 'Video' : 'No video yet'}{n ? ` · ${n} question${n > 1 ? 's' : ''}` : ''}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="stack" style={{ gap: 14, minWidth: 0 }}>
        <div className="row between" style={{ alignItems: 'baseline' }}>
          <h2 className="h3" style={{ fontSize: 22 }}>{`Lesson ${li + 1}`} · {L0.title}</h2>
          {admin ? <span className="row" style={{ gap: 4 }}>
            <button type="button" className="actb" onClick={() => fileRef.current && fileRef.current.click()}>{url ? 'Replace video' : 'Upload video'}</button>
            <button type="button" className="actb" onClick={() => setLinkOpen(!linkOpen)}>Paste a link</button>
            {url ? <button type="button" className="actb" onClick={() => putVideo('')}>Remove video</button> : null}
            <input ref={fileRef} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) putVideo(URL.createObjectURL(f)); e.target.value = ''; }} />
          </span> : null}
        </div>
        {admin && linkOpen ? <input className="inp" aria-label="Video link" placeholder="https://…/lesson/master.m3u8 or .mp4" value={url.startsWith('blob:') ? '' : url} onChange={(e) => putVideo(e.target.value.trim())} /> : null}

        {url ? <LessonVideo url={url} vref={vref} onTime={setT} onDur={setVdur} /> : (
          <div className="tnovid"><span>{admin ? 'No video on this lesson yet. Upload one above.' : 'The video for this lesson isn’t up yet. The admin adds lesson videos.'}</span><span className="muted" style={{ fontSize: 13 }}>You can still place questions on the timeline below.</span></div>
        )}

        <div className="ttime">
          <div className="tbar" role="slider" tabIndex={0} aria-label="Lesson time" aria-valuemin={0} aria-valuemax={Math.round(dur)} aria-valuenow={Math.round(t)} aria-valuetext={mmss(t)}
            onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); let f = (e.clientX - r.left) / r.width; if (getComputedStyle(e.currentTarget).direction === 'rtl') f = 1 - f; seek(Math.max(0, Math.min(1, f)) * dur); }}
            onKeyDown={(e) => { if (e.key === 'ArrowRight') seek(t + 5); if (e.key === 'ArrowLeft') seek(t - 5); }}>
            <span className="tfill" style={{ width: (t / dur) * 100 + '%' }} />
            {cues.map((c) => <button key={c.i} type="button" className="tdot" title={'Question at ' + mmss(c.t)} aria-label={'Question at ' + mmss(c.t)} style={{ '--x': (c.t / dur) * 100 + '%' }} onClick={(e) => { e.stopPropagation(); edit(c); }} />)}
          </div>
          <span className="muted ttxt" data-noi18n>{mmss(t)} / {mmss(dur)}</span>
        </div>

        {!form ? <div className="row" style={{ gap: 12 }}>
          <button type="button" className="btn btn-p" onClick={() => open(t)}>+ Add a question at <span data-noi18n>&nbsp;{mmss(t)}</span></button>
          {msg ? <span className="muted" style={{ fontSize: 14 }}>{msg}</span> : <span className="muted" style={{ fontSize: 14 }}>Stop the video where you want it, then add the question.</span>}
        </div> : (
          <div className="tform stack" style={{ gap: 12 }}>
            <div className="row between"><b style={{ fontWeight: 500, fontSize: 17 }}>{form.i == null ? 'New question at ' : 'Question at '}<span data-noi18n>{mmss(form.t)}</span></b>
              <span className="row" style={{ gap: 4 }}>{form.i != null ? <button type="button" className="actb" style={{ color: '#C62828' }} onClick={() => del(form.i)}>Delete</button> : null}<button type="button" className="actb" onClick={() => { setForm(null); setMsg(''); }}>Cancel</button></span>
            </div>
            <QuestionEditor q={form.q} onChange={(q) => setForm(Object.assign({}, form, { q }))} showExpl />
            <div className="row" style={{ gap: 12 }}>
              <label className="lbl" style={{ maxWidth: 170 }}>Study Guide page (optional)<input className="inp" value={form.page} onChange={(e) => setForm(Object.assign({}, form, { page: e.target.value }))} /></label>
              <label className="lbl" style={{ maxWidth: 170 }}>Question no. (optional)<input className="inp" value={form.qn} onChange={(e) => setForm(Object.assign({}, form, { qn: e.target.value }))} /></label>
            </div>
            <div className="row" style={{ gap: 12 }}><button type="button" className="btn btn-p" onClick={save}>{form.i == null ? 'Add question' : 'Save'}</button>{msg ? <span className="muted" style={{ fontSize: 14, color: '#C62828' }}>{msg}</span> : null}</div>
          </div>
        )}

        <div className="stack" style={{ gap: 0 }}>
          <span className="eyebrow" style={{ marginTop: 8 }}>{cues.length ? `Questions in this lesson (${cues.length})` : 'No questions in this lesson yet'}</span>
          {cues.map((c) => (
            <button key={c.i} type="button" className="tq" onClick={() => edit(c)}>
              <span className="tq-t" data-noi18n>{mmss(c.t)}</span>
              <span className="stack" style={{ gap: 2, minWidth: 0 }}><span className="clamp" dir="auto">{plain(c.prompt)}</span><span className="muted" style={{ fontSize: 13 }}>{qLabel(qType(c))}{c.page !== '—' ? ` · p.${c.page}` : ''}{c.qn !== '—' ? ` Q${c.qn}` : ''}</span></span>
            </button>
          ))}
        </div>
        {url.startsWith('blob:') ? <p className="muted" style={{ fontSize: 13 }}>Uploaded videos play in this browser only until video hosting is connected.</p> : null}
      </div>
    </div>
  );
}

function Work({ app, cid }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const work = (s.qwork || []).filter((w) => w.cid === cid);
  const go = (o) => set(Object.assign({ view: 'class', classCid: cid, postOpen: null }, o));
  return (
    <div className="stack" style={{ gap: 14, maxWidth: 720 }}>
      <div className="row" style={{ gap: 10 }}>
        <button type="button" className="btn btn-p" onClick={() => go({ classTab: 'homework', workOpen: 'new-homework' })}>+ New homework</button>
        <button type="button" className="btn btn-w" onClick={() => go({ classTab: 'exams', workOpen: 'new-exam' })}>+ New exam</button>
      </div>
      <div className="stack" style={{ gap: 0 }}>
        {!work.length ? <p className="muted">Nothing set for this course yet.</p> : null}
        {work.map((w) => {
          const subs = Object.values(w.subs || {});
          const toMark = subs.filter((x) => x.status === 'submitted').length;
          return (
            <button key={w.id} type="button" className="tq" onClick={() => go({ classTab: w.kind === 'exam' ? 'exams' : 'homework', workOpen: w.id, workWho: null })}>
              <span className="tq-t">{w.kind === 'exam' ? 'Exam' : 'Homework'}</span>
              <span className="stack" style={{ gap: 2, minWidth: 0 }}><span className="clamp" dir="auto">{w.title}</span><span className="muted" style={{ fontSize: 13 }}>{w.questions.length} questions · {subs.length} handed in{toMark ? ` · ${toMark} to mark` : ''}</span></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TeachPage({ app, marking, banner }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const admin = s.role === 'admin';
  const all = app.data().courses;
  const ids = classIds(app);
  const cid = ids.includes(s.edCid) ? s.edCid : ids[0];
  const c = all.find((x) => x.id === cid) || { short: '', title: '' };
  const tab = ['lessons', 'work', 'marking'].includes(s.tTab) ? s.tTab : 'lessons';
  const tabs = [['lessons', 'Lessons'], ['work', 'Homework & exams'], ['marking', 'Marking']];
  return (
    <section className="sec" style={{ paddingTop: 36 }}>
      <div className="stack" style={{ gap: 4 }}>
        <span className="muted" style={{ fontSize: 14 }}>{admin ? 'Teaching · admin' : 'Teaching'}</span>
        <label className="tcourse"><h1 className="h1" aria-hidden="true">{c.title}</h1><span className="sr-only">Course</span>
          <select value={cid} onChange={(e) => set({ edCid: e.target.value, edIdx: 0 })}>{ids.map((id) => { const x = all.find((y) => y.id === id); return x ? <option key={id} value={id}>{x.title}</option> : null; })}</select>
        </label>
      </div>
      {banner}
      <div className="utabs" role="tablist" aria-label="Teaching">
        {tabs.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => set({ tTab: k })}>{l}</button>)}
      </div>
      {tab === 'lessons' ? <Lessons app={app} cid={cid} admin={admin} /> : null}
      {tab === 'work' ? <Work app={app} cid={cid} /> : null}
      {tab === 'marking' ? marking : null}
    </section>
  );
}
