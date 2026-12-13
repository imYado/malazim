import React, { useState } from 'react';
import { QuestionView, QuestionEditor, isAnswered, parts, validate, tidy, newQuestion, qLabel, qType } from './questions.jsx';

export const mmss = (x) => {
  x = Math.max(0, Math.floor(x || 0));
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
};
const parseT = (str) => {
  const p = String(str).trim().split(':').map(Number);
  if (p.some(isNaN)) return null;
  return p.length === 2 ? p[0] * 60 + p[1] : p[0];
};
const L = 'ABCD';

/* ---------------- Saved moments (bookmarks) ----------------
   Stored in state.bms as { id, key, t } (key = '<course>-<lesson index>'), sorted by time when shown.
   Saving within BM_GAP seconds of an existing one doesn't add a duplicate; the bookmark button then removes it. */
const BM_GAP = 10;
export const cleanBms = (bms) => (Array.isArray(bms) ? bms.filter((b) => b && typeof b === 'object' && typeof b.t === 'number') : []);
const nearBm = (list, t) => list.find((b) => Math.abs(b.t - t) < BM_GAP);

export const P1_LESSONS = [
  ['Algebraic expressions', 540, 'pp.4–8'], ['Quadratics', 600, 'pp.9–13'], ['Equations and inequalities', 660, 'pp.14–18'],
  ['Sketching curves', 480, 'pp.19–21'], ['Differentiating xⁿ', 570, 'pp.22–26'], ['Integration', 720, 'pp.27–32']
];

export function lessonsFor(app, cid) {
  if (cid === 'p1') return P1_LESSONS.map(([title, dur, pages]) => ({ title, dur, pages }));
  const c = app.data().courses.find((x) => x.id === cid);
  return (c ? c.topics : []).slice(0, 8).map((title, i) => ({ title, dur: 540 + (i % 3) * 60, pages: 'Chapter ' + (i + 1) }));
}

export const DEFAULT_CUES = {
  'p1-1': [
    { t: 180, page: 11, qn: 3, type: 'mc', prompt: 'Solve x² − 5x + 6 = 0.', opts: ['x = 2 or x = 3', 'x = −2 or x = −3', 'x = 1 or x = 6', 'x = −1 or x = 6'], correct: 0, expl: 'Factorise: (x − 2)(x − 3) = 0, so x = 2 or x = 3.' },
    { t: 390, page: 12, qn: 5, type: 'match', prompt: 'Connect each expression to its factorised form.', pairs: [['x² − 9', '(x − 3)(x + 3)'], ['x² + 5x + 6', '(x + 2)(x + 3)'], ['x² − x − 6', '(x − 3)(x + 2)']], expl: 'Find two numbers that multiply to the constant and add to the x coefficient. x² − 9 is a difference of two squares.' }
  ],
  'p1-4': [
    { t: 252, page: 24, qn: 6, type: 'mc', prompt: 'Given y = 3x⁴ − 2x² + 5, find dy/dx.', opts: ['12x³ − 4x', '12x³ − 4x + 5', '3x³ − 2x', '12x⁴ − 4x²'], correct: 0, expl: 'Multiply by the power, then lower the power by one: 3 × 4x³ = 12x³ and −2 × 2x = −4x. The constant 5 differentiates to 0.' },
    { t: 420, page: 25, qn: 2, type: 'fill', prompt: 'To differentiate xⁿ, multiply by [[the power|n]] and then [[subtract one from the power|reduce the power by one|lower the power by one|take one off the power]].', expl: 'd/dx (xⁿ) = nxⁿ⁻¹.' }
  ],
  'p1-5': [{ t: 400, page: 31, qn: 4, type: 'mc', prompt: 'Find ∫ 6x² dx.', opts: ['2x³ + c', '12x + c', '3x³ + c', '2x³'], correct: 0, expl: 'Raise the power by one and divide by the new power: 6x³ ÷ 3 = 2x³. Don’t forget + c.' }]
};

/* ---------------- Course player ---------------- */
export class CoursePlayer extends React.Component {
  constructor(p) {
    super(p);
    this.vid = React.createRef(); this.shell = React.createRef();
    this.state = { ctl: true, fs: false, fakeFs: false, vplaying: false, vdur: null, menu: false, levels: [], curLevel: -1, skip: null,
      qPref: (() => { try { return localStorage.getItem('malazim-quality') || 'auto'; } catch (e) { return 'auto'; } })(),
      rate: (() => { try { const r = Number(localStorage.getItem('malazim-rate')); return r >= 0.5 && r <= 2 ? r : 1; } catch (e) { return 1; } })(), hold2x: false };
    this.prevT = {};
    this.onFs = () => {
      const fs = document.fullscreenElement === this.shell.current || document.webkitFullscreenElement === this.shell.current;
      this.setState({ fs });
      if (!fs) { try { screen.orientation.unlock(); } catch (e) { /* not supported */ } }
    };
    // Phones: real fullscreen + landscape lock (Android). iPhone has neither, so the player fills the
    // window and, while the phone is held upright, is drawn rotated 90° so it plays sideways.
    this.fakeOn = (on) => { this.setState({ fakeFs: on }); document.documentElement.classList.toggle('no-scroll', on); };
    this.toggleFs = () => {
      const el = this.shell.current; if (!el) return;
      const inFs = document.fullscreenElement || document.webkitFullscreenElement;
      if (inFs) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      if (this.state.fakeFs) { this.fakeOn(false); return; }
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req) { this.fakeOn(true); return; }
      Promise.resolve(req.call(el, { navigationUI: 'hide' }))
        .then(() => { if (window.matchMedia('(pointer: coarse)').matches && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); })
        .catch(() => this.fakeOn(true));
    };
    // controls: shown on tap / mouse move, hidden 2.5 s later while playing
    this.poke = (playing) => {
      clearTimeout(this.hideT);
      if (!this.state.ctl) this.setState({ ctl: true });
      if (playing && !this.overCtl) this.hideT = setTimeout(() => this.setState({ ctl: false }), 2500);
    };
  }
  componentDidMount() { document.addEventListener('fullscreenchange', this.onFs); document.addEventListener('webkitfullscreenchange', this.onFs); this.syncHls(); }
  componentDidUpdate() {
    this.syncHls();
    // playback speed: the chosen speed, or 2× while the right side is held
    const v = this.vid.current; const r = this.state.hold2x ? 2 : this.state.rate;
    if (v && v.playbackRate !== r) v.playbackRate = r;
    if (this.props.app.state.prate !== r) this.props.app.setState({ prate: r });
    // mark a lesson watched once 80% of it has been played (students can still untick it by hand)
    const c = this.cur;
    if (c) {
      const before = this.prevT[c.key];
      if (c.t >= 0.8 * c.dur && before != null && before < 0.8 * c.dur && c.t - before < 60) {
        const w = this.props.app.state.watched || {};
        if (w[c.key] !== true) this.props.app.setState({ watched: Object.assign({}, w, { [c.key]: true }) });
      }
      this.prevT[c.key] = c.t;
    }
  }
  setRate(r) { this.setState({ rate: r, menu: false }); try { localStorage.setItem('malazim-rate', String(r)); } catch (e) { /* ignore */ } }
  /* ---- adaptive streaming (HLS) ----
     Upload lessons as an HLS ladder with nothing below 720p, e.g. 1080p60, 1080p30, 720p60, 720p30.
     "Auto" lets the player drop to a lighter rendition (lower bitrate / 30 fps) when Wi-Fi struggles.
     Chrome/Android/desktop use hls.js; iPhone Safari plays HLS natively (Auto only, same 720p floor). */
  syncHls() {
    const v = this.vid.current; const url = this.curUrl;
    if (url === this.hlsUrl && (!url || v === this.hlsVid)) return;
    if (this.hls) { this.hls.destroy(); this.hls = null; }
    this.hlsUrl = url; this.hlsVid = v;
    if (!v || !url) return;
    const isHls = /\.m3u8(\?|$)/i.test(url);
    if (!isHls || v.canPlayType('application/vnd.apple.mpegurl') && !window.MediaSource) { v.src = url; this.setState({ levels: [] }); return; }
    import('hls.js/light').then(({ default: Hls }) => {
      if (this.hlsUrl !== url) return;
      if (!Hls.isSupported()) { v.src = url; return; }
      const hls = new Hls({ startLevel: -1, capLevelToPlayerSize: false });
      this.hls = hls;
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        // never offer or pick anything under 720p
        for (let i = hls.levels.length - 1; i >= 0; i--) if (hls.levels.length > 1 && (hls.levels[i].height || 0) < 720) hls.removeLevel(i);
        const levels = hls.levels.map((l, i) => ({ i, h: l.height, fps: Math.round(l.frameRate || 30), label: l.height + 'p' + ((l.frameRate || 30) >= 50 ? '60' : '') }))
          .sort((a, b) => b.h - a.h || b.fps - a.fps);
        this.setState({ levels });
        this.applyQuality(this.state.qPref, levels);
      });
      hls.on(Hls.Events.LEVEL_SWITCHED, (_, d) => this.setState({ curLevel: d.level }));
      hls.loadSource(url); hls.attachMedia(v);
    });
  }
  applyQuality(pref, levels) {
    this.setState({ qPref: pref, menu: false });
    try { localStorage.setItem('malazim-quality', pref); } catch (e) { /* ignore */ }
    if (!this.hls) return;
    const lv = (levels || this.state.levels).find((l) => l.label === pref);
    // a chosen quality switches straight away; Auto hands control back to the bandwidth estimate
    if (lv) this.hls.currentLevel = lv.i; else { this.hls.currentLevel = -1; this.hls.nextLevel = -1; }
  }
  componentWillUnmount() {
    document.removeEventListener('fullscreenchange', this.onFs); document.removeEventListener('webkitfullscreenchange', this.onFs);
    clearTimeout(this.hideT); clearTimeout(this.bmT); clearTimeout(this.tapT); clearTimeout(this.skipT); document.documentElement.classList.remove('no-scroll');
    if (this.hls) this.hls.destroy();
  }
  render() {
    const { app, cid, free, only } = this.props;
    const s = app.state;
    const lessons = lessonsFor(app, cid);
    const idx = only != null ? only : free ? 4 : Math.min(s.lessonSel[cid] ?? 0, lessons.length - 1);
    const L0 = lessons[idx] || { title: '', dur: 600 };
    const key = cid + '-' + idx;
    const t = s.pos[key] || 0;
    const cues = (s.cues[key] || []).slice().sort((a, b) => a.t - b.t);
    const url = s.vurl[key];
    this.curUrl = url;
    const playing = s.playing && s.playKey === key;
    const ac = s.activeCue && s.activeCue.key === key ? cues[s.activeCue.i] : null;
    const set = (o) => app.setState(o);
    const dur = (url && this.state.vdur) || L0.dur;
    this.cur = { key, t, dur };
    const seek = (nt) => {
      nt = Math.max(0, Math.min(dur, nt));
      if (this.vid.current) this.vid.current.currentTime = nt;
      set({ pos: Object.assign({}, s.pos, { [key]: nt }) });
    };
    const toggle = () => {
      if (ac) return;
      if (url && this.vid.current) { if (this.vid.current.paused) this.vid.current.play(); else this.vid.current.pause(); return; }
      set({ playing: !playing, playKey: key, pos: Object.assign({}, s.pos, { [key]: t >= L0.dur ? 0 : t }), lastWatch: { cid, idx } });
    };
    const onTime = (e) => {
      const v = e.currentTarget; const nt = v.currentTime; const prev = s.pos[key] || 0;
      const hit = cues.findIndex((c, i) => !s.cueDone[key + '#' + i] && c.t > prev && c.t <= nt + 0.01);
      const o = { pos: Object.assign({}, app.state.pos, { [key]: nt }), lastWatch: { cid, idx } };
      if (hit >= 0) { v.pause(); o.activeCue = { key, i: hit }; o.cuePick = null; o.cueChecked = false; }
      set(o);
    };
    const resume = () => {
      set({ cueDone: Object.assign({}, s.cueDone, { [key + '#' + s.activeCue.i]: true }), activeCue: null, playing: !url, playKey: key });
      if (url && this.vid.current) this.vid.current.play();
    };
    const allBms = cleanBms(s.bms);
    const bms = allBms.filter((b) => b.key === key).sort((a, b) => a.t - b.t);
    const here = nearBm(bms, t);
    const flash = (m) => { set({ bmMsg: m }); clearTimeout(this.bmT); this.bmT = setTimeout(() => app.setState({ bmMsg: '' }), 2200); };
    const toggleBm = () => {
      const now = Math.floor(this.vid.current ? this.vid.current.currentTime : t);
      const hit = nearBm(bms, now);
      if (hit) { set({ bms: allBms.filter((b) => b.id !== hit.id) }); flash('Removed ' + mmss(hit.t)); return; }
      set({ bms: allBms.concat([{ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), key, t: now }]) });
      flash('Saved ' + mmss(now));
    };
    const delBm = (id) => set({ bms: allBms.filter((b) => b.id !== id) });
    const clearBms = () => set({ bms: allBms.filter((b) => b.key !== key) });
    const pct = Math.min(100, (t / dur) * 100);
    const isPlaying = url ? this.state.vplaying : playing;
    const showCtl = this.state.ctl || !!ac;
    const seekAt = (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      // when the player is drawn rotated (iPhone held upright), the bar runs top to bottom on screen
      const rotated = this.state.fakeFs && window.matchMedia('(orientation: portrait)').matches;
      let f = rotated ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
      if (getComputedStyle(e.currentTarget).direction === 'rtl') f = 1 - f;
      seek(Math.max(0, Math.min(1, f)) * dur); this.poke(isPlaying);
    };
    // tapping the picture only shows / hides the controls; play and pause happen on the play buttons.
    // Double-tap the left or right part of the picture to skip back / forward 10 s (like YouTube).
    // Hold the right side of the picture (controls hidden) to play at 2× until you let go.
    const onDown = (e) => {
      if (!isPlaying || ac || e.button > 0) return;
      const r = e.currentTarget.getBoundingClientRect();
      const rotated = this.state.fakeFs && window.matchMedia('(orientation: portrait)').matches;
      let x = rotated ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
      if (getComputedStyle(e.currentTarget).direction === 'rtl') x = 1 - x;
      if (x < 0.6) return;
      clearTimeout(this.holdT);
      this.holdT = setTimeout(() => { this.held = true; clearTimeout(this.hideT); this.setState({ hold2x: true, ctl: false }); }, 350);
    };
    const endHold = () => { clearTimeout(this.holdT); if (this.state.hold2x) this.setState({ hold2x: false }); };
    const onSurface = (e) => {
      clearTimeout(this.holdT);
      if (this.held) { this.held = false; endHold(); return; } // a long press is not a tap
      if (this.state.menu) { this.setState({ menu: false }); return; }
      const r = e.currentTarget.getBoundingClientRect();
      const rotated = this.state.fakeFs && window.matchMedia('(orientation: portrait)').matches;
      let x = rotated ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
      if (getComputedStyle(e.currentTarget).direction === 'rtl') x = 1 - x; // in Arabic the timeline runs right to left
      const side = x < 0.4 ? -1 : x > 0.6 ? 1 : 0;
      const now = Date.now();
      if (side && this.lastTap && now - this.lastTap.at < 300 && this.lastTap.side === side) {
        clearTimeout(this.tapT); this.lastTap = { at: now, side };
        const n = (this.state.skip && this.state.skip.side === side ? this.state.skip.n : 0) + 10;
        seek(t + side * 10);
        this.setState({ skip: { side, n } }); clearTimeout(this.skipT); this.skipT = setTimeout(() => this.setState({ skip: null }), 700);
        return;
      }
      this.lastTap = { at: now, side };
      clearTimeout(this.tapT);
      this.tapT = setTimeout(() => {
        if (this.state.ctl && !ac) { clearTimeout(this.hideT); this.setState({ ctl: false }); } else this.poke(isPlaying);
      }, side ? 260 : 0);
    };
    const qLabel = (() => {
      if (this.state.qPref !== 'auto') return this.state.qPref;
      const cur = this.state.levels.find((l) => l.i === this.state.curLevel);
      return cur ? 'Auto · ' + cur.label : 'Auto';
    })();
    const qOptions = ['auto'].concat(url ? this.state.levels.map((l) => l.label) : ['1080p60', '1080p', '720p60', '720p']);
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'k') { e.preventDefault(); toggle(); this.poke(!isPlaying); }
      else if (k === 'arrowright') { e.preventDefault(); seek(t + 5); this.poke(isPlaying); }
      else if (k === 'arrowleft') { e.preventDefault(); seek(t - 5); this.poke(isPlaying); }
      else if (k === 'f') this.toggleFs();
      else if (k === 'b') toggleBm();
      else if (k === 'escape' && this.state.fakeFs) this.toggleFs();
    };
    const caption = ac ? `“Pause here: go to page ${ac.page} in the Study Guide and solve Question ${ac.qn}.”`
      : playing ? `${app.data().courses.find((c) => c.id === cid)?.teacher || 'Your teacher'} is explaining ${L0.title.toLowerCase()}…` : 'Press play to start the lesson.';

    return (
      <div className="player-grid">
        <div className="stack" style={{ gap: 14 }}>
          <div ref={this.shell} className={'pshell' + (this.state.fakeFs ? ' fake-fs' : '') + (this.state.fs || this.state.fakeFs ? ' is-fs' : '')}>
            <div className={'pvid' + (showCtl ? ' ctl-on' : '')} tabIndex={0} aria-label="Lesson video. Space to play or pause, arrows to skip, F for fullscreen, B to save a moment."
              onPointerDown={onDown} onPointerUp={onSurface} onPointerCancel={() => { this.held = false; endHold(); }} onPointerLeave={() => { if (this.held) { this.held = false; endHold(); } }}
              onContextMenu={(e) => { if (this.held) e.preventDefault(); }}
              onPointerMove={(e) => { if (e.pointerType === 'mouse' && !this.held) this.poke(isPlaying); }} onKeyDown={onKey}>
              {url ? (
                <video ref={this.vid} playsInline onTimeUpdate={onTime} onPlay={() => this.setState({ vplaying: true })} onPause={() => this.setState({ vplaying: false })}
                  onLoadedMetadata={(e) => this.setState({ vdur: Math.floor(e.currentTarget.duration) || null })} className="pvid-media" />
              ) : (
                <div className="pvid-media pvid-demo">
                  <div className="row between"><span style={{ fontSize: 13, color: '#A3A3A3' }}>Lesson {idx + 1} · {L0.title}</span></div>
                  <div style={{ textAlign: 'center' }}><p style={{ fontFamily: 'Archivo, Arial, sans-serif', fontWeight: 800, fontSize: 'clamp(20px, 3.4vw, 34px)', letterSpacing: '-0.02em' }}>{L0.title}</p><p style={{ color: '#A3A3A3', fontSize: 14, marginTop: 6 }}>Study Guide {L0.pages}</p></div>
                  {isPlaying || ac ? <p className="pvid-cap">{caption}</p> : <span />}
                </div>
              )}
              <button type="button" className="pbig" tabIndex={-1} aria-hidden="true" onPointerUp={(e) => { e.stopPropagation(); toggle(); this.poke(!isPlaying); }}>
                {isPlaying ? <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff"><rect x="6" y="4" width="4.5" height="16" rx="1" /><rect x="13.5" y="4" width="4.5" height="16" rx="1" /></svg>
                  : <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff"><path d="M8 4.5l12 7.5-12 7.5z" /></svg>}
              </button>
              {s.bmMsg ? <span role="status" className="ptoast">{s.bmMsg}</span> : null}
              {this.state.hold2x ? <span className="p2x" aria-live="polite">2× ▸▸</span> : null}
              {this.state.skip ? <span className={'pskip ' + (this.state.skip.side < 0 ? 'back' : 'fwd')} aria-hidden="true">{this.state.skip.side < 0 ? '« ' : ''}{this.state.skip.n}s{this.state.skip.side > 0 ? ' »' : ''}</span> : null}
              {this.state.menu ? (
                <div className="pmenu" role="menu" aria-label="Settings" onPointerUp={(e) => e.stopPropagation()}>
                  <span className="pmenu-h">Speed</span>
                  <div className="pspeed">
                    {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((r) => <button key={r} type="button" role="menuitemradio" aria-checked={this.state.rate === r} className={this.state.rate === r ? 'on' : ''} onClick={() => this.setRate(r)}>{r === 1 ? 'Normal' : r + '×'}</button>)}
                  </div>
                  <span className="pmenu-h">Quality{url ? '' : ' · demo'}</span>
                  {qOptions.map((o) => (
                    <button key={o} type="button" role="menuitemradio" aria-checked={this.state.qPref === o} className={this.state.qPref === o ? 'on' : ''} onClick={() => this.applyQuality(o)}>
                      <span className="pmenu-tick" aria-hidden="true">{this.state.qPref === o ? '✓' : ''}</span>{o === 'auto' ? (qLabel.startsWith('Auto · ') ? 'Auto (' + qLabel.slice(7) + ')' : 'Auto') : o}{o === 'auto' ? <small className="pmenu-note">adjusts to your connection</small> : null}
                    </button>
                  ))}
                  {url && !this.state.levels.length ? <span className="pmenu-note" style={{ padding: '4px 10px 6px' }}>This video has one quality.</span> : null}
                </div>
              ) : null}
              <div className="pwm" aria-hidden="true"><img src="logo.png" alt="" /><span>Malazim</span></div>
              <div className="pctl" onPointerUp={(e) => e.stopPropagation()} onMouseEnter={() => { this.overCtl = true; clearTimeout(this.hideT); }} onMouseLeave={() => { this.overCtl = false; this.poke(isPlaying); }}>
                <div className="pbar" role="slider" aria-label="Seek" aria-valuemin={0} aria-valuemax={dur} aria-valuenow={Math.round(t)} aria-valuetext={mmss(t)}
                  onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); this.drag = true; seekAt(e); }}
                  onPointerMove={(e) => { if (this.drag) seekAt(e); }} onPointerUp={() => { this.drag = false; }}>
                  <div className="pbar-track"><div className="pbar-fill" style={{ width: pct + '%' }} /></div>
                  {cues.map((c, i) => <span key={'q' + i} title={'Question at ' + mmss(c.t)} className="pcue" style={{ '--x': (c.t / dur) * 100 + '%', background: s.cueDone[key + '#' + i] ? '#A3A3A3' : '#93AECC' }} />)}
                  {bms.map((b) => <button key={b.id} type="button" className={'pbm' + (here && here.id === b.id ? ' on' : '')} style={{ '--x': (b.t / dur) * 100 + '%' }} title={'Saved moment ' + mmss(b.t)} aria-label={'Go to saved moment ' + mmss(b.t)}
                    onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); seek(b.t); this.poke(isPlaying); }} />)}
                  <span className="pbar-knob" style={{ '--x': pct + '%' }} />
                </div>
                <div className="prow">
                  <button type="button" className="pbtn" onClick={() => { toggle(); this.poke(!isPlaying); }} aria-label={isPlaying ? 'Pause' : 'Play'}>
                    {isPlaying ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1" /><rect x="13.5" y="4" width="4.5" height="16" rx="1" /></svg>
                      : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 4.5l12 7.5-12 7.5z" /></svg>}
                  </button>
                  <button type="button" className="pbtn" onClick={() => seek(t - 10)} aria-label="Back 10 seconds"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6" /><path d="M4 4v4h4" /><text x="12" y="15.5" fontSize="7.5" fontWeight="700" textAnchor="middle" fill="currentColor" stroke="none">10</text></svg></button>
                  <button type="button" className="pbtn" onClick={() => seek(t + 10)} aria-label="Forward 10 seconds"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4h-4" /><text x="12" y="15.5" fontSize="7.5" fontWeight="700" textAnchor="middle" fill="currentColor" stroke="none">10</text></svg></button>
                  <span className="ptime mono" dir="ltr">{mmss(t)} / {mmss(dur)}</span>
                  <span style={{ flex: 1 }} />
                  <button type="button" className="pbtn pq" onClick={() => { this.setState({ menu: !this.state.menu }); this.poke(isPlaying); }} aria-haspopup="menu" aria-expanded={this.state.menu} aria-label="Speed and quality" title="Speed and quality">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
                    <span className="pq-badge">{this.state.rate !== 1 ? this.state.rate + '×' : this.state.qPref === 'auto' ? 'AUTO' : this.state.qPref.replace(/p.*/, '')}</span>
                  </button>
                  <button type="button" className={'pbtn' + (here ? ' pbtn-on' : '')} onClick={toggleBm} aria-pressed={!!here} aria-label={here ? 'Remove saved moment' : 'Save this moment'} title={here ? 'Remove saved moment' : 'Save this moment'}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill={here ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
                  </button>
                  <button type="button" className="pbtn" onClick={this.toggleFs} aria-label={this.state.fs || this.state.fakeFs ? 'Exit fullscreen' : 'Fullscreen'} title={this.state.fs || this.state.fakeFs ? 'Exit fullscreen' : 'Fullscreen'}>
                    {this.state.fs || this.state.fakeFs
                      ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
                      : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>}
                  </button>
                </div>
              </div>
            </div>
            {ac && (
              <div className="card pad stack" style={{ gap: 12, borderColor: 'var(--accent)' }}>
                <span className="eyebrow" style={{ color: 'var(--accent)' }}>Video paused · Study Guide p.{ac.page} · Q{ac.qn}</span>
                <span className="muted" style={{ fontSize: 13 }}>Work it out in your Study Guide, then answer here.</span>
                <QuestionView key={key + '#' + s.activeCue.i} q={ac} answer={s.cuePick} onAnswer={(v) => set({ cuePick: v })} checked={s.cueChecked} />
                {s.cueChecked && (() => {
                  const ok = parts(ac, s.cuePick).every(Boolean);
                  const msg = ok ? 'Correct.' : qType(ac) === 'mc' ? `Not quite. The answer is ${L[ac.correct]}.` : 'Not quite. The right answers are shown.';
                  return <div style={{ background: '#F1F6FC', borderRadius: 12, padding: 14, fontSize: 14, lineHeight: 1.55 }}><b style={{ fontWeight: 500 }}>{msg}</b> {ac.expl}</div>;
                })()}
                <div className="row">
                  <button type="button" className="btn btn-d" disabled={!isAnswered(ac, s.cuePick) || s.cueChecked} onClick={() => set({ cueChecked: true })}>Check answer</button>
                  {s.cueChecked && <button type="button" className="btn btn-p" onClick={resume}>Resume video</button>}
                </div>
              </div>
            )}
          </div>
          <p className="muted" style={{ fontSize: 13 }}>
            {cues.length ? `${cues.length} question${cues.length > 1 ? 's' : ''} in this lesson. The video pauses at each one. ` : 'No in-video questions in this lesson yet. '}
            {url ? '' : 'Demo playback runs at 4× speed. '}Hold the right side of the video for 2×. Saved moments show as orange marks on the bar.
          </p>
        </div>

        {only == null && (
          <div className="card" style={{ padding: 8 }}>
            {(() => {
              const w = s.watched || {};
              const done = lessons.filter((l, i) => w[cid + '-' + i]).length;
              return (
                <div className="stack" style={{ gap: 8, padding: '10px 10px 12px' }}>
                  <div className="row between"><h3 className="h3" style={{ fontSize: 17 }}>Lessons</h3><span className="muted" style={{ fontSize: 13 }}>{`${done} of ${lessons.length} watched`}</span></div>
                  <div className="tl-bar" aria-hidden="true"><i style={{ width: (lessons.length ? (done / lessons.length) * 100 : 0) + '%' }} /></div>
                </div>
              );
            })()}
            <ol className="tl">
              {lessons.map((l, i) => {
                const k = cid + '-' + i; const p = s.pos[k] || 0; const locked = free && i !== 4;
                const seen = !!(s.watched || {})[k];
                const nq = (s.cues[k] || []).length;
                const status = locked ? 'Buy to unlock' : seen ? 'Watched' : p > 0 ? 'At ' + mmss(p) : mmss(l.dur);
                return (
                  <li key={i} className={'tl-i' + (seen ? ' seen' : '') + (i === idx ? ' on' : '')}>
                    <button type="button" className="tl-dot" disabled={locked} aria-pressed={seen} aria-label={seen ? `Mark lesson ${i + 1} as not watched` : `Mark lesson ${i + 1} as watched`} title={seen ? 'Watched · tap to undo' : 'Mark as watched'}
                      onClick={() => set({ watched: Object.assign({}, s.watched, { [k]: !seen }) })}>
                      {seen ? <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg> : null}
                    </button>
                    <button type="button" className="tl-body" disabled={locked} style={{ opacity: locked ? 0.45 : 1 }}
                      onClick={() => set({ lessonSel: Object.assign({}, s.lessonSel, { [cid]: i }), playing: false, activeCue: null })}>
                      <span className="tl-n">{`Lesson ${i + 1}`}</span>
                      <span style={{ fontWeight: 500, fontSize: 15 }}>{l.title}</span>
                      <span className="muted" style={{ fontSize: 12.5 }}>{status}{nq ? ` · ${nq} question${nq > 1 ? 's' : ''}` : ''}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    );
  }
}

/* ---------------- Teacher: in-video question editor ---------------- */
export function LessonEditor({ app }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const ec = s.edCid || 'p1';
  const lessons = lessonsFor(app, ec);
  const ei = Math.min(s.edIdx ?? 4, lessons.length - 1);
  const key = ec + '-' + ei;
  const cues = (s.cues[key] || []).map((c, i) => Object.assign({ i }, c)).sort((a, b) => a.t - b.t);
  const d = s.cueDraft;
  const upd = (o) => set({ cueDraft: Object.assign({}, s.cueDraft, o) });
  const [dq, setDq] = useState(() => Object.assign(newQuestion('mc'), { expl: '' }));
  const add = () => {
    const t = parseT(d.time);
    if (t == null) { set({ edMsg: 'Write the pause time as mm:ss.' }); return; }
    const err = validate(dq, false);
    if (err) { set({ edMsg: err }); return; }
    if (t > lessons[ei].dur) { set({ edMsg: 'That time is after the end of the lesson (' + mmss(lessons[ei].dur) + ').' }); return; }
    const cue = Object.assign({ t, page: d.page || '—', qn: d.qn || '—', expl: '' }, tidy(dq));
    set({ cues: Object.assign({}, s.cues, { [key]: (s.cues[key] || []).concat([cue]) }), edMsg: 'Question added at ' + mmss(t) + '. Students will see it the next time they watch.' });
    setDq(Object.assign(newQuestion(qType(dq)), { expl: '' }));
  };
  const del = (i) => set({ cues: Object.assign({}, s.cues, { [key]: (s.cues[key] || []).filter((_, j) => j !== i) }) });
  const courses = app.data().courses.filter((c) => ['p1', 'p3'].includes(c.id));
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="card pad stack" style={{ gap: 14 }}>
        <div className="g2">
          <label className="lbl">Course<select className="inp" value={ec} onChange={(e) => set({ edCid: e.target.value, edIdx: 0 })}>{courses.map((c) => <option key={c.id} value={c.id}>{c.short} · {c.title}</option>)}</select></label>
          <label className="lbl">Lesson<select className="inp" value={ei} onChange={(e) => set({ edIdx: Number(e.target.value) })}>{lessons.map((l, i) => <option key={i} value={i}>Lesson {i + 1} · {l.title} ({mmss(l.dur)})</option>)}</select></label>
        </div>
        <div className="g2">
          <label className="lbl">Video link (HLS .m3u8 with 720p and up, or MP4)<input className="inp" placeholder="https://…/lesson/master.m3u8" value={s.vurl[key] && !s.vurl[key].startsWith('blob:') ? s.vurl[key] : ''} onChange={(e) => set({ vurl: Object.assign({}, s.vurl, { [key]: e.target.value }) })} /></label>
          <label className="lbl">…or upload a video to test<input className="inp" type="file" accept="video/*" style={{ padding: '9px 12px' }} onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) set({ vurl: Object.assign({}, s.vurl, { [key]: URL.createObjectURL(f) }) }); }} /></label>
        </div>
        <p className="muted" style={{ fontSize: 13 }}>Without a video the demo player is used. Uploaded files play in this browser only — connect video hosting to publish them.</p>
      </div>

      <div className="split">
        <div className="card pad stack" style={{ gap: 12 }}>
          <h3 className="h3">Add a question</h3>
          <div className="g3">
            <label className="lbl">Pause at (mm:ss)<input className="inp" value={d.time} onChange={(e) => upd({ time: e.target.value })} placeholder="04:12" /></label>
            <label className="lbl">Study Guide page<input className="inp" value={d.page} onChange={(e) => upd({ page: e.target.value })} /></label>
            <label className="lbl">Question no.<input className="inp" value={d.qn} onChange={(e) => upd({ qn: e.target.value })} /></label>
          </div>
          <QuestionEditor q={dq} onChange={setDq} showExpl />
          <div className="row"><button type="button" className="btn btn-p" onClick={add}>Add question</button><span className="muted" style={{ fontSize: 13 }}>{s.edMsg}</span></div>
        </div>
        <div className="stack" style={{ gap: 12 }}>
          <div className="card list">
            <div className="li" style={{ padding: '14px 18px' }}><h3 className="h3" style={{ fontSize: 17 }}>Questions in this lesson</h3><span className="chip">{cues.length}</span></div>
            {cues.length === 0 && <div className="li muted" style={{ fontSize: 14 }}>None yet.</div>}
            {cues.map((c) => (
              <div key={c.i} className="li" style={{ padding: '14px 18px', alignItems: 'flex-start' }}>
                <div className="stack" style={{ gap: 3, minWidth: 0, flex: '1 1 180px' }}><span style={{ fontWeight: 500 }}>{mmss(c.t)} · p.{c.page} Q{c.qn}</span><span className="muted" style={{ fontSize: 13 }}>{qLabel(qType(c))} · {String(c.prompt).replace(/\[\[(.+?)\]\]/g, (m, x) => '[' + x.split('|')[0] + ']')}</span></div>
                <button type="button" className="btn btn-sm btn-g" onClick={() => del(c.i)}>Delete</button>
              </div>
            ))}
          </div>
          <div className="card pad stack" style={{ gap: 10 }}>
            <span className="eyebrow">Preview as a student</span>
            <CoursePlayer app={app} cid={ec} only={ei} />
          </div>
        </div>
      </div>
    </div>
  );
}
