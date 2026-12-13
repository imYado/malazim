import React, { useState, useId } from 'react';

/* ---------------- Shared question types ----------------
   Used by homework, exams and in-video questions.
   mc      { type:'mc', prompt, opts:[..], correct }               answer: option index
   match   { type:'match', prompt, pairs:[[left, right], ..] }      answer: array, answer[left] = right index (original order)
   fill    { type:'fill', prompt:'The [[answer]] goes here' }       answer: array of strings, one per blank.
           A blank can hold several words; other accepted answers are separated by |, e.g. [[x = 2|2]].
   written { type:'written', prompt }                               answer: text, marked by the teacher (homework and exams only)
   Every question can also carry pts (marks) and expl (explanation shown after checking). */

export const QTYPES = [['mc', 'Multiple choice'], ['match', 'Connect'], ['fill', 'Fill the blanks'], ['written', 'Written']];
export const qLabel = (t) => (QTYPES.find((x) => x[0] === t) || QTYPES[0])[1];
const L = 'ABCDEF';
const PAIR_COL = ['#23508A', '#C8550F', '#2A6E67', '#7A3B1D', '#3A4E8C', '#8E4A28'];

export const qType = (q) => q.type || 'mc';
export const blanks = (prompt) => String(prompt || '').split(/\[\[(.+?)\]\]/).filter((_, i) => i % 2 === 1).map((b) => b.split('|').map((x) => x.trim()).filter(Boolean));
const norm = (x) => String(x || '').trim().toLowerCase().replace(/[−–—]/g, '-').replace(/\s+/g, ' ').replace(/\s*([=+\-×÷*/^,()])\s*/g, '$1').replace(/[.!?]+$/, '');

export function defaultPts(q) {
  const t = qType(q);
  if (t === 'match') return Math.max(1, (q.pairs || []).length);
  if (t === 'fill') return Math.max(1, blanks(q.prompt).length);
  if (t === 'written') return 4;
  return 1;
}
export const ptsOf = (q) => (q.pts != null && q.pts !== '' && !isNaN(Number(q.pts)) ? Number(q.pts) : defaultPts(q));

export function newQuestion(type) {
  if (type === 'match') return { type, prompt: 'Connect each item to its match.', pairs: [['', ''], ['', ''], ['', '']] };
  if (type === 'fill') return { type, prompt: '' };
  if (type === 'written') return { type, prompt: '' };
  return { type: 'mc', prompt: '', opts: ['', '', '', ''], correct: 0 };
}

// Right-hand column order for "connect": fixed per question so it doesn't jump around between renders.
function rightOrder(q) {
  const n = (q.pairs || []).length;
  const idx = [...Array(n).keys()];
  const h = (str) => { let x = 7; for (const ch of str) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; };
  idx.sort((a, b) => h(q.pairs[a][1] + '|' + a) - h(q.pairs[b][1] + '|' + b));
  if (n > 1 && idx.every((v, i) => v === i)) idx.push(idx.shift());
  return idx;
}

export function isAnswered(q, a) {
  const t = qType(q);
  if (t === 'mc') return a != null;
  if (t === 'match') return Array.isArray(a) && q.pairs.every((_, i) => a[i] != null);
  if (t === 'fill') { const n = blanks(q.prompt).length; return Array.isArray(a) && [...Array(n).keys()].every((i) => String(a[i] || '').trim()); }
  return !!String(a || '').trim();
}

// Per-part correctness: array of booleans (one per option pick / pair / blank). null for written.
export function parts(q, a) {
  const t = qType(q);
  if (t === 'mc') return [a === Number(q.correct)];
  if (t === 'match') return q.pairs.map((_, i) => Array.isArray(a) && a[i] === i);
  if (t === 'fill') return blanks(q.prompt).map((alts, i) => Array.isArray(a) && alts.some((x) => norm(x) === norm(a[i])));
  return null;
}

// { got, max, auto } — auto is false for written questions, which the teacher marks.
export function grade(q, a) {
  const max = ptsOf(q); const p = parts(q, a);
  if (!p) return { got: null, max, auto: false };
  const got = Math.round((max * p.filter(Boolean).length / p.length) * 2) / 2;
  return { got, max, auto: true };
}

export function keyAnswer(q) {
  const t = qType(q);
  if (t === 'mc') return Number(q.correct);
  if (t === 'match') return q.pairs.map((_, i) => i);
  if (t === 'fill') return blanks(q.prompt).map((alts) => alts[0]);
  return '';
}

export function validate(q, allowWritten) {
  const t = qType(q);
  if (t === 'written' && !allowWritten) return 'Written questions are for homework and exams only.';
  if (t === 'fill') {
    if (!blanks(q.prompt).length) return 'Put at least one answer in [[double brackets]].';
    return '';
  }
  if (!String(q.prompt || '').trim()) return 'Write the question.';
  if (t === 'mc' && (q.opts.filter((o) => o.trim()).length < 2 || q.opts.some((o) => !o.trim()))) return 'Fill in every option (at least two).';
  if (t === 'match' && (q.pairs.length < 2 || q.pairs.some(([l, r]) => !l.trim() || !r.trim()))) return 'Fill in both sides of every pair (at least two pairs).';
  return '';
}

// Clean copy for saving.
export function tidy(q) {
  const t = qType(q); const o = { type: t, prompt: String(q.prompt || '').trim() };
  if (t === 'mc') { o.opts = q.opts.map((x) => x.trim()); o.correct = Number(q.correct); }
  if (t === 'match') o.pairs = q.pairs.map(([l, r]) => [l.trim(), r.trim()]);
  if (q.pts !== '' && q.pts != null) o.pts = Number(q.pts);
  if (q.expl && q.expl.trim()) o.expl = q.expl.trim();
  return o;
}

/* ---------------- Answering ---------------- */
// checked: show right/wrong. reveal: also show the correct answer where the student was wrong.
export function QuestionView({ q, answer, onAnswer, checked, reveal = true, locked }) {
  const t = qType(q);
  const ro = checked || locked || !onAnswer;
  const set = (v) => { if (!ro) onAnswer(v); };
  if (t === 'mc') {
    return (
      <div className="stack" style={{ gap: 12 }}>
        <p className="qprompt" data-noi18n dir="auto">{q.prompt}</p>
        <div className="stack" style={{ gap: 8 }}>
          {q.opts.map((o, i) => {
            let cls = 'opt';
            if (checked) cls = i === Number(q.correct) && (reveal || answer === i) ? 'opt right' : answer === i ? 'opt wrong' : 'opt';
            else if (answer === i) cls = 'opt sel';
            return <button key={i} type="button" className={cls} disabled={ro && !checked} onClick={() => set(i)} aria-pressed={answer === i}><span className="letter">{L[i]}</span><bdi data-noi18n dir="auto">{o}</bdi></button>;
          })}
        </div>
      </div>
    );
  }
  if (t === 'match') return <MatchView q={q} answer={answer} set={set} ro={ro} checked={checked} reveal={reveal} />;
  if (t === 'fill') {
    const segs = String(q.prompt).split(/\[\[(.+?)\]\]/);
    const a = Array.isArray(answer) ? answer : [];
    const ok = checked ? parts(q, a) : null;
    const al = blanks(q.prompt);
    let bi = -1;
    return (
      <div className="stack" style={{ gap: 10 }}>
        <span className="muted" style={{ fontSize: 13 }}>Fill in the blanks.</span>
        <p className="qfill" data-noi18n dir="auto">
          {segs.map((seg, i) => {
            if (i % 2 === 0) return <span key={i}>{seg}</span>;
            bi++; const j = bi; const v = a[j] || '';
            const w = Math.max(6, Math.max(v.length, (al[j][0] || '').length) + 2);
            return (
              <span key={i} className="qblank-w">
                <input dir="auto" className={'qblank' + (ok ? (ok[j] ? ' right' : ' wrong') : '')} aria-label={'Blank ' + (j + 1)} value={v} readOnly={ro} style={{ width: w + 'ch' }}
                  onChange={(e) => { const n = a.slice(); while (n.length < al.length) n.push(''); n[j] = e.target.value; set(n); }} />
                {ok && !ok[j] && reveal ? <span className="qfix" data-noi18n>{al[j].join(' / ')}</span> : null}
              </span>
            );
          })}
        </p>
      </div>
    );
  }
  return (
    <div className="stack" style={{ gap: 10 }}>
      <p className="qprompt" data-noi18n dir="auto">{q.prompt}</p>
      <textarea className="inp" dir="auto" style={{ minHeight: 120 }} aria-label="Your answer" placeholder="Write your answer and working" value={answer || ''} readOnly={ro} onChange={(e) => set(e.target.value)} />
    </div>
  );
}

function MatchView({ q, answer, set, ro, checked, reveal }) {
  const [sel, setSel] = useState(null);
  const a = Array.isArray(answer) ? answer : [];
  const order = rightOrder(q);
  const ok = checked ? parts(q, a) : null;
  const leftOf = (ri) => a.findIndex((x) => x === ri);
  const pickLeft = (li) => { if (ro) return; if (sel === li) { setSel(null); if (a[li] != null) { const n = a.slice(); n[li] = null; set(n); } return; } setSel(li); };
  const pickRight = (ri) => {
    if (ro) return;
    const n = a.slice(); while (n.length < q.pairs.length) n.push(null);
    if (sel == null) { const li = leftOf(ri); if (li >= 0) { n[li] = null; set(n); } return; }
    n.forEach((x, i) => { if (x === ri) n[i] = null; });
    n[sel] = ri; set(n); setSel(null);
  };
  const Badge = ({ li }) => li == null || li < 0 ? <span className="qdot" /> : <span className="qdot on" style={{ background: PAIR_COL[li % PAIR_COL.length] }}>{li + 1}</span>;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <p className="qprompt" data-noi18n dir="auto">{q.prompt}</p>
      {!ro && <span className="muted" style={{ fontSize: 13 }}>Tap an item on the left, then its match on the right. Tap again to undo.</span>}
      <div className="qmatch">
        <div className="stack" style={{ gap: 8 }}>
          {q.pairs.map(([l], li) => (
            <button key={li} type="button" className={'opt' + (sel === li ? ' sel' : '') + (ok ? (ok[li] ? ' mright' : ' mwrong') : '')} onClick={() => pickLeft(li)} aria-pressed={sel === li}>
              <span className="qdot on" style={{ background: PAIR_COL[li % PAIR_COL.length] }}>{li + 1}</span><bdi data-noi18n dir="auto" style={{ flex: 1 }}>{l}</bdi>
              {ok && !ok[li] && reveal ? <bdi className="qfix" data-noi18n dir="ltr">→ {q.pairs[li][1]}</bdi> : null}
            </button>
          ))}
        </div>
        <div className="stack" style={{ gap: 8 }}>
          {order.map((ri) => (
            <button key={ri} type="button" className={'opt' + (leftOf(ri) >= 0 ? ' paired' : '')} onClick={() => pickRight(ri)}>
              <Badge li={leftOf(ri)} /><bdi data-noi18n dir="auto" style={{ flex: 1 }}>{q.pairs[ri][1]}</bdi>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Writing questions (teacher) ---------------- */
export function QuestionEditor({ q, onChange, allowWritten, showPts, showExpl }) {
  const t = qType(q);
  const rid = useId();
  const up = (o) => onChange(Object.assign({}, q, o));
  const types = QTYPES.filter(([k]) => allowWritten || k !== 'written');
  const nb = t === 'fill' ? blanks(q.prompt).length : 0;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="seg" role="tablist" aria-label="Question type">
        {types.map(([k, l]) => <button key={k} type="button" role="tab" className={t === k ? 'on' : ''} onClick={() => { if (k !== t) onChange(Object.assign(newQuestion(k), k === 'fill' || t === 'fill' ? {} : { prompt: q.prompt }, { pts: q.pts, expl: q.expl })); }}>{l}</button>)}
      </div>
      {t === 'fill' ? (
        <label className="lbl">Sentence with blanks
          <textarea className="inp" dir="auto" style={{ minHeight: 80 }} value={q.prompt} onChange={(e) => up({ prompt: e.target.value })} placeholder="The gradient of a [[straight line]] is found using [[dy/dx|the derivative]]." />
          <span className="muted" style={{ fontWeight: 400 }}><span>Put each answer in [[double brackets]]. An answer can be several words. Separate other accepted answers with |.</span> <span>{nb ? `${nb} blank${nb > 1 ? 's' : ''} found.` : ''}</span></span>
        </label>
      ) : (
        <label className="lbl">{t === 'match' ? 'Instruction' : 'Question'}<textarea className="inp" dir="auto" style={{ minHeight: 64 }} value={q.prompt} onChange={(e) => up({ prompt: e.target.value })} /></label>
      )}
      {t === 'mc' && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="lbl">Options · tick the right one</span>
          {q.opts.map((o, i) => (
            <div key={i} className="qrow">
              <label className="qradio" title="Correct answer"><input type="radio" name={rid} checked={Number(q.correct) === i} onChange={() => up({ correct: i })} /><span className="letter">{L[i]}</span></label>
              <input className="inp" dir="auto" aria-label={'Option ' + L[i]} value={o} onChange={(e) => { const opts = q.opts.slice(); opts[i] = e.target.value; up({ opts }); }} />
              {q.opts.length > 2 && <button type="button" className="btn btn-sm btn-g" aria-label="Remove option" onClick={() => { const opts = q.opts.filter((_, j) => j !== i); up({ opts, correct: Number(q.correct) === i ? 0 : Number(q.correct) > i ? Number(q.correct) - 1 : Number(q.correct) }); }}>✕</button>}
            </div>
          ))}
          {q.opts.length < 6 && <button type="button" className="btn btn-sm btn-w" style={{ alignSelf: 'flex-start' }} onClick={() => up({ opts: q.opts.concat(['']) })}>+ Option</button>}
        </div>
      )}
      {t === 'match' && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="lbl">Pairs · students see the right side shuffled</span>
          {q.pairs.map(([l, r], i) => (
            <div key={i} className="qrow">
              <input className="inp" dir="auto" aria-label={'Left ' + (i + 1)} value={l} placeholder="Item" onChange={(e) => { const pairs = q.pairs.map((p) => p.slice()); pairs[i][0] = e.target.value; up({ pairs }); }} />
              <span className="muted">↔</span>
              <input className="inp" dir="auto" aria-label={'Right ' + (i + 1)} value={r} placeholder="Match" onChange={(e) => { const pairs = q.pairs.map((p) => p.slice()); pairs[i][1] = e.target.value; up({ pairs }); }} />
              {q.pairs.length > 2 && <button type="button" className="btn btn-sm btn-g" aria-label="Remove pair" onClick={() => up({ pairs: q.pairs.filter((_, j) => j !== i) })}>✕</button>}
            </div>
          ))}
          {q.pairs.length < 6 && <button type="button" className="btn btn-sm btn-w" style={{ alignSelf: 'flex-start' }} onClick={() => up({ pairs: q.pairs.concat([['', '']]) })}>+ Pair</button>}
        </div>
      )}
      {(showPts || showExpl) && (
        <div className="qrow" style={{ alignItems: 'flex-start' }}>
          {showPts && <label className="lbl" style={{ width: 110, flexShrink: 0 }}>Marks<input className="inp" type="number" min="1" max="50" value={q.pts ?? ''} placeholder={String(defaultPts(q))} onChange={(e) => up({ pts: e.target.value })} /></label>}
          {showExpl && <label className="lbl" style={{ flex: 1 }}>Explanation shown after answering<input className="inp" dir="auto" value={q.expl || ''} onChange={(e) => up({ expl: e.target.value })} /></label>}
        </div>
      )}
    </div>
  );
}
