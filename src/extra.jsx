import React from 'react';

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
  'p1-1': [{ t: 180, page: 11, qn: 3, prompt: 'Solve x² − 5x + 6 = 0.', opts: ['x = 2 or x = 3', 'x = −2 or x = −3', 'x = 1 or x = 6', 'x = −1 or x = 6'], correct: 0, expl: 'Factorise: (x − 2)(x − 3) = 0, so x = 2 or x = 3.' }],
  'p1-4': [{ t: 252, page: 24, qn: 6, prompt: 'Given y = 3x⁴ − 2x² + 5, find dy/dx.', opts: ['12x³ − 4x', '12x³ − 4x + 5', '3x³ − 2x', '12x⁴ − 4x²'], correct: 0, expl: 'Multiply by the power, then lower the power by one: 3 × 4x³ = 12x³ and −2 × 2x = −4x. The constant 5 differentiates to 0.' }],
  'p1-5': [{ t: 400, page: 31, qn: 4, prompt: 'Find ∫ 6x² dx.', opts: ['2x³ + c', '12x + c', '3x³ + c', '2x³'], correct: 0, expl: 'Raise the power by one and divide by the new power: 6x³ ÷ 3 = 2x³. Don’t forget + c.' }]
};

/* ---------------- Course player ---------------- */
export class CoursePlayer extends React.Component {
  constructor(p) {
    super(p);
    this.vid = React.createRef(); this.shell = React.createRef();
    this.state = { ctl: true, fs: false, fakeFs: false, vplaying: false, vdur: null, menu: false, levels: [], curLevel: -1, skip: null,
      qPref: (() => { try { return localStorage.getItem('malazim-quality') || 'auto'; } catch (e) { return 'auto'; } })() };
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
  componentDidUpdate() { this.syncHls(); }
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
    const pick = (i) => { if (!s.cueChecked) set({ cuePick: i }); };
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
    const onSurface = (e) => {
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
              onPointerUp={onSurface} onPointerMove={(e) => { if (e.pointerType === 'mouse') this.poke(isPlaying); }} onKeyDown={onKey}>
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
              {this.state.skip ? <span className={'pskip ' + (this.state.skip.side < 0 ? 'back' : 'fwd')} aria-hidden="true">{this.state.skip.side < 0 ? '« ' : ''}{this.state.skip.n}s{this.state.skip.side > 0 ? ' »' : ''}</span> : null}
              {this.state.menu ? (
                <div className="pmenu" role="menu" aria-label="Quality" onPointerUp={(e) => e.stopPropagation()}>
                  <span className="pmenu-h">Quality{url ? '' : ' · demo'}</span>
                  {qOptions.map((o) => (
                    <button key={o} type="button" role="menuitemradio" aria-checked={this.state.qPref === o} className={this.state.qPref === o ? 'on' : ''} onClick={() => this.applyQuality(o)}>
                      <span className="pmenu-tick" aria-hidden="true">{this.state.qPref === o ? '✓' : ''}</span>{o === 'auto' ? (qLabel.startsWith('Auto · ') ? 'Auto (' + qLabel.slice(7) + ')' : 'Auto') : o}{o === 'auto' ? <small className="pmenu-note">adjusts to your connection</small> : null}
                    </button>
                  ))}
                  {url && !this.state.levels.length ? <span className="pmenu-note" style={{ padding: '4px 10px 6px' }}>This video has one quality.</span> : null}
                </div>
              ) : null}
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
                  <button type="button" className="pbtn pq" onClick={() => { this.setState({ menu: !this.state.menu }); this.poke(isPlaying); }} aria-haspopup="menu" aria-expanded={this.state.menu} aria-label="Quality" title="Quality">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
                    <span className="pq-badge">{this.state.qPref === 'auto' ? 'AUTO' : this.state.qPref.replace(/p.*/, '')}</span>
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
                <p>Work it out in your Study Guide, then choose your answer. {ac.prompt}</p>
                <div className="stack" style={{ gap: 8 }}>
                  {ac.opts.map((o, i) => {
                    let cls = 'opt';
                    if (s.cueChecked) cls = i === ac.correct ? 'opt right' : s.cuePick === i ? 'opt wrong' : 'opt';
                    else if (s.cuePick === i) cls = 'opt sel';
                    return <button key={i} type="button" className={cls} onClick={() => pick(i)}><span className="letter">{L[i]}</span>{o}</button>;
                  })}
                </div>
                {s.cueChecked && <div style={{ background: '#F1F6FC', borderRadius: 12, padding: 14, fontSize: 14, lineHeight: 1.55 }}><b style={{ fontWeight: 500 }}>{s.cuePick === ac.correct ? 'Correct.' : `Not quite — the answer is ${L[ac.correct]}.`}</b> {ac.expl}</div>}
                <div className="row">
                  <button type="button" className="btn btn-d" disabled={s.cuePick == null || s.cueChecked} onClick={() => set({ cueChecked: true })}>Check answer</button>
                  {s.cueChecked && <button type="button" className="btn btn-p" onClick={resume}>Resume video</button>}
                </div>
              </div>
            )}
          </div>
          <p className="muted" style={{ fontSize: 13 }}>
            {cues.length ? `${cues.length} question${cues.length > 1 ? 's' : ''} in this lesson. The video pauses at each one. ` : 'No in-video questions in this lesson yet. '}
            {url ? '' : 'Demo playback runs at 4× speed. '}Saved moments show as orange marks on the bar.
          </p>
        </div>

        {only == null && (
          <div className="card" style={{ padding: 8 }}>
            <div className="row between" style={{ padding: '10px 10px 8px' }}><h3 className="h3" style={{ fontSize: 17 }}>Lessons</h3><span className="muted" style={{ fontSize: 13 }}>{lessons.length} videos</span></div>
            {lessons.map((l, i) => {
              const k = cid + '-' + i; const p = s.pos[k] || 0; const locked = free && i !== 4;
              const nq = (s.cues[k] || []).length;
              const status = locked ? 'Buy to unlock' : p >= l.dur - 2 ? 'Watched' : p > 0 ? 'At ' + mmss(p) : mmss(l.dur);
              return (
                <button key={i} type="button" className={'lesson-item' + (i === idx ? ' on' : '')} disabled={locked}
                  onClick={() => set({ lessonSel: Object.assign({}, s.lessonSel, { [cid]: i }), playing: false, activeCue: null })}
                  style={{ opacity: locked ? 0.45 : 1, cursor: locked ? 'default' : 'pointer' }}>
                  <span className="chip" style={{ minWidth: 30, justifyContent: 'center', background: i === idx ? 'var(--accent)' : undefined, color: i === idx ? '#fff' : undefined }}>{i + 1}</span>
                  <span className="stack" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                    <span style={{ fontWeight: 500, fontSize: 15 }}>{l.title}</span>
                    <span className="muted" style={{ fontSize: 12.5 }}>{status}{nq ? ` · ${nq} question${nq > 1 ? 's' : ''}` : ''}</span>
                  </span>
                </button>
              );
            })}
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
  const add = () => {
    const t = parseT(d.time);
    if (t == null || !d.prompt.trim() || d.opts.some((o) => !o.trim())) { set({ edMsg: 'Fill in the time (mm:ss), the question and all four options.' }); return; }
    if (t > lessons[ei].dur) { set({ edMsg: 'That time is after the end of the lesson (' + mmss(lessons[ei].dur) + ').' }); return; }
    const cue = { t, page: d.page || '—', qn: d.qn || '—', prompt: d.prompt.trim(), opts: d.opts.map((o) => o.trim()), correct: Number(d.correct), expl: d.expl.trim() };
    set({ cues: Object.assign({}, s.cues, { [key]: (s.cues[key] || []).concat([cue]) }), edMsg: 'Question added at ' + mmss(t) + '. Students will see it the next time they watch.', cueDraft: Object.assign({}, d, { prompt: '', opts: ['', '', '', ''], expl: '' }) });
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
          <label className="lbl">Question<textarea className="inp" style={{ minHeight: 70 }} value={d.prompt} onChange={(e) => upd({ prompt: e.target.value })} placeholder="e.g. Find dy/dx when y = 2x³ + x" /></label>
          <div className="g2">
            {d.opts.map((o, i) => <label key={i} className="lbl">Option {L[i]}<input className="inp" value={o} onChange={(e) => { const opts = d.opts.slice(); opts[i] = e.target.value; upd({ opts }); }} /></label>)}
          </div>
          <label className="lbl">Correct answer<select className="inp" value={d.correct} onChange={(e) => upd({ correct: e.target.value })}>{[0, 1, 2, 3].map((i) => <option key={i} value={i}>{L[i]}</option>)}</select></label>
          <label className="lbl">Explanation shown after answering<textarea className="inp" style={{ minHeight: 70 }} value={d.expl} onChange={(e) => upd({ expl: e.target.value })} /></label>
          <div className="row"><button type="button" className="btn btn-p" onClick={add}>Add question</button><span className="muted" style={{ fontSize: 13 }}>{s.edMsg}</span></div>
        </div>
        <div className="stack" style={{ gap: 12 }}>
          <div className="card list">
            <div className="li" style={{ padding: '14px 18px' }}><h3 className="h3" style={{ fontSize: 17 }}>Questions in this lesson</h3><span className="chip">{cues.length}</span></div>
            {cues.length === 0 && <div className="li muted" style={{ fontSize: 14 }}>None yet.</div>}
            {cues.map((c) => (
              <div key={c.i} className="li" style={{ padding: '14px 18px', alignItems: 'flex-start' }}>
                <div className="stack" style={{ gap: 3, minWidth: 0, flex: '1 1 180px' }}><span style={{ fontWeight: 500 }}>{mmss(c.t)} · p.{c.page} Q{c.qn}</span><span className="muted" style={{ fontSize: 13 }}>{c.prompt}</span></div>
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

/* ---------------- Teams-style class space ---------------- */
const ini = (n) => n.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
export function ClassSpace({ app }) {
  const s = app.state;
  const set = (o) => app.setState(o);
  const all = app.data().courses;
  const teacher = s.role === 'teacher';
  const teamIds = teacher ? ['p1', 'p3'] : Object.keys(s.owned);
  const me = teacher ? { who: 'Omar Khalil', role: 'teacher' } : { who: 'Demo Student', role: 'student' };
  if (!teamIds.length) {
    return (
      <section className="sec" style={{ paddingTop: 40 }}>
        <h1 className="h1" style={{ fontSize: 40 }}>Class</h1>
        <div className="card pad stack" style={{ gap: 12, alignItems: 'flex-start' }}><h3 className="h3">Your class spaces appear when you join a course.</h3><p className="muted">Each course has a space with your teacher for posts, homework and exams.</p><button type="button" className="btn btn-p" onClick={() => set({ view: 'courses' })}>Find your course</button></div>
      </section>
    );
  }
  const cid = teamIds.includes(s.classCid) ? s.classCid : teamIds[0];
  const c = all.find((x) => x.id === cid);
  const tab = s.classTab || 'posts';
  const posts = s.posts[cid] || [{ id: 'w-' + cid, who: c.teacher, role: 'teacher', time: 'Pinned', text: `Welcome to ${c.short}. Use this space to ask questions, find homework and see upcoming exams.`, replies: [] }];
  const savePosts = (list) => set({ posts: Object.assign({}, s.posts, { [cid]: list }) });
  const post = () => { const txt = (s.postDraft || '').trim(); if (!txt) return; savePosts([{ id: Date.now(), who: me.who, role: me.role, time: 'Just now', text: txt, replies: [] }].concat(posts)); set({ postDraft: '' }); };
  const reply = (pid) => { const txt = (s.replyDraft[pid] || '').trim(); if (!txt) return; savePosts(posts.map((p) => p.id === pid ? Object.assign({}, p, { replies: p.replies.concat([{ who: me.who, role: me.role, time: 'Just now', text: txt }]) }) : p)); set({ replyDraft: Object.assign({}, s.replyDraft, { [pid]: '' }) }); };
  const hw = s.hw.filter((h) => (h.course || 'p1') === cid);
  const exams = (s.exams[cid] || []);
  const stLabel = { due: ['Due', 'chip a'], submitted: ['Turned in', 'chip'], returned: ['Returned', 'chip o'], marked: ['Marked', 'chip d'] };
  const nd = s.classHw;
  const addHw = () => {
    if (!nd.title.trim()) return;
    const h = { id: 'hw' + Date.now(), course: cid, title: nd.title.trim(), due: nd.due, lesson: nd.lesson, page: 'Study Guide ' + nd.page, status: 'due', answer: '', files: [], mark: '', fb: '' };
    set({ hw: [h].concat(s.hw), posts: Object.assign({}, s.posts, { [cid]: [{ id: Date.now(), who: me.who, role: 'teacher', time: 'Just now', text: `New assignment: ${h.title} — due ${h.due}. ${h.page}.`, replies: [], kind: 'Assignment' }].concat(posts) }), classMsg: 'Assignment posted.' });
  };
  const ne = s.classExam;
  const addExam = () => {
    if (!ne.title.trim()) return;
    set({ exams: Object.assign({}, s.exams, { [cid]: exams.concat([{ title: ne.title.trim(), when: ne.when, mins: ne.mins }]) }), posts: Object.assign({}, s.posts, { [cid]: [{ id: Date.now(), who: me.who, role: 'teacher', time: 'Just now', text: `Exam scheduled: ${ne.title} — ${ne.when}, ${ne.mins} minutes, online.`, replies: [], kind: 'Exam' }].concat(posts) }), classMsg: 'Exam scheduled.' });
  };
  const Avatar = ({ n, role }) => <span className="avatar" style={role === 'teacher' ? { background: 'var(--accent)', color: '#fff' } : undefined}>{ini(n)}</span>;
  const tabs = [['posts', 'Posts'], ['assignments', 'Assignments'], ['exams', 'Exams'], ['members', 'Members']];
  return (
    <section className="sec" style={{ paddingTop: 36 }}>
      <div className="stack" style={{ gap: 6 }}><h1 className="h1" style={{ fontSize: 40 }}>Your class spaces</h1></div>
      <div className="teams">
        <div className="rail" role="tablist" aria-label="Courses">
          {teamIds.map((id) => { const x = all.find((y) => y.id === id); return (
            <button key={id} type="button" role="tab" className={id === cid ? 'on' : ''} onClick={() => set({ classCid: id })}>
              <span className="avatar">{x.short.slice(0, 3)}</span><span className="stack" style={{ gap: 1, minWidth: 0 }}><span style={{ fontWeight: 500, fontSize: 14, whiteSpace: 'nowrap' }}>{x.title}</span><span className="muted" style={{ fontSize: 12 }}>{x.teacher}</span></span>
            </button>); })}
        </div>
        <div className="stack" style={{ gap: 16, minWidth: 0 }}>
          <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="row between"><div className="stack" style={{ gap: 2 }}><h2 className="h3" style={{ fontSize: 22 }}>{c.title}</h2><span className="muted" style={{ fontSize: 13 }}>{c.code} · {c.teacher}</span></div><button type="button" className="btn btn-sm btn-w" onClick={() => set({ role: 'student', view: 'course', cid, ctab: 'lessons' })} style={{ display: teacher ? 'none' : undefined }}>Open lessons</button></div>
            <div className="seg" role="tablist" aria-label="Channel">{tabs.map(([k, l]) => <button key={k} type="button" role="tab" className={tab === k ? 'on' : ''} onClick={() => set({ classTab: k, classMsg: '' })}>{l}</button>)}</div>
          </div>

          {tab === 'posts' && (
            <>
              <div className="card pad stack" style={{ gap: 10 }}>
                <textarea className="inp" style={{ minHeight: 80 }} aria-label="New post" placeholder={teacher ? 'Post an announcement to the class' : 'Ask your teacher or class a question'} value={s.postDraft} onChange={(e) => set({ postDraft: e.target.value })} />
                <div className="row between"><span className="muted" style={{ fontSize: 13 }}>Posting as {me.who}</span><button type="button" className="btn btn-p btn-sm" onClick={post}>Post</button></div>
              </div>
              <div className="card list">
                {posts.map((p) => (
                  <div key={p.id} className="post">
                    <Avatar n={p.who} role={p.role} />
                    <div className="stack" style={{ gap: 6, minWidth: 0, flex: 1 }}>
                      <div className="row" style={{ gap: 8 }}><b style={{ fontWeight: 500 }}>{p.who}</b>{p.role === 'teacher' && <span className="chip a">Teacher</span>}{p.kind && <span className="chip">{p.kind}</span>}<span className="muted" style={{ fontSize: 12.5 }}>{p.time}</span></div>
                      <p style={{ lineHeight: 1.55 }}>{p.text}</p>
                      {p.replies.map((r, i) => (
                        <div key={i} style={{ display: 'flex', gap: 10, padding: '10px 12px', background: '#F1F6FC', borderRadius: 12 }}>
                          <Avatar n={r.who} role={r.role} />
                          <div className="stack" style={{ gap: 2, minWidth: 0 }}><span style={{ fontSize: 13 }}><b style={{ fontWeight: 500 }}>{r.who}</b> <span className="muted">· {r.time}</span></span><span style={{ fontSize: 14, lineHeight: 1.5 }}>{r.text}</span></div>
                        </div>
                      ))}
                      <div className="field" style={{ height: 40 }}><input aria-label="Reply" placeholder="Reply" value={s.replyDraft[p.id] || ''} onChange={(e) => set({ replyDraft: Object.assign({}, s.replyDraft, { [p.id]: e.target.value }) })} onKeyDown={(e) => { if (e.key === 'Enter') reply(p.id); }} /><button type="button" className="btn btn-sm btn-g" style={{ height: 30 }} onClick={() => reply(p.id)}>Send</button></div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'assignments' && (
            <>
              {teacher && (
                <div className="card pad stack" style={{ gap: 12 }}>
                  <h3 className="h3">New assignment</h3>
                  <label className="lbl">Title<input className="inp" value={nd.title} onChange={(e) => set({ classHw: Object.assign({}, nd, { title: e.target.value }) })} /></label>
                  <div className="g3">
                    <label className="lbl">Due<input className="inp" type="date" value={nd.due} onChange={(e) => set({ classHw: Object.assign({}, nd, { due: e.target.value }) })} /></label>
                    <label className="lbl">Study Guide page<input className="inp" value={nd.page} onChange={(e) => set({ classHw: Object.assign({}, nd, { page: e.target.value }) })} /></label>
                    <label className="lbl">Lesson<select className="inp" value={nd.lesson} onChange={(e) => set({ classHw: Object.assign({}, nd, { lesson: e.target.value }) })}>{lessonsFor(app, cid).map((l, i) => <option key={i}>{`Lesson ${i + 1} · ${l.title}`}</option>)}</select></label>
                  </div>
                  <div className="row"><button type="button" className="btn btn-p" onClick={addHw}>Assign to class</button><span className="muted" style={{ fontSize: 13 }}>{s.classMsg}</span></div>
                </div>
              )}
              <div className="card list">
                {hw.length === 0 && <div className="li muted">No assignments yet.</div>}
                {hw.map((h) => (
                  <div key={h.id} className="li">
                    <div className="stack" style={{ gap: 3, minWidth: 0, flex: '1 1 220px' }}><span style={{ fontWeight: 500 }}>{h.title}</span><span className="muted" style={{ fontSize: 13 }}>Due {h.due} · {h.page}</span></div>
                    <div className="row" style={{ gap: 8 }}>
                      <span className={stLabel[h.status][1]}>{h.status === 'marked' ? `Marked ${h.mark}/10` : teacher && h.status === 'submitted' ? 'To mark' : stLabel[h.status][0]}</span>
                      <button type="button" className="btn btn-sm btn-w" onClick={() => teacher ? set({ view: 'teacher', tTab: 'subs', rev: h.status === 'submitted' ? h.id : null }) : set({ view: 'course', cid, ctab: 'homework', hwOpen: h.id })}>{teacher ? (h.status === 'submitted' ? 'Mark' : 'View') : (h.status === 'due' || h.status === 'returned' ? 'Turn in' : 'Open')}</button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'exams' && (
            <>
              {teacher && (
                <div className="card pad stack" style={{ gap: 12 }}>
                  <h3 className="h3">Schedule an online exam</h3>
                  <div className="g3">
                    <label className="lbl">Title<input className="inp" value={ne.title} onChange={(e) => set({ classExam: Object.assign({}, ne, { title: e.target.value }) })} /></label>
                    <label className="lbl">Opens<input className="inp" type="datetime-local" value={ne.when} onChange={(e) => set({ classExam: Object.assign({}, ne, { when: e.target.value }) })} /></label>
                    <label className="lbl">Minutes<input className="inp" type="number" min="5" value={ne.mins} onChange={(e) => set({ classExam: Object.assign({}, ne, { mins: e.target.value }) })} /></label>
                  </div>
                  <div className="row"><button type="button" className="btn btn-p" onClick={addExam}>Schedule</button><span className="muted" style={{ fontSize: 13 }}>{s.classMsg}</span></div>
                </div>
              )}
              <div className="card list">
                {cid === 'p1' && (
                  <div className="li">
                    <div className="stack" style={{ gap: 3, flex: '1 1 220px' }}><span style={{ fontWeight: 500 }}>Chapter test · Differentiation &amp; Integration</span><span className="muted" style={{ fontSize: 13 }}>Open now · 20 minutes · online</span></div>
                    <div className="row" style={{ gap: 8 }}>
                      <span className={s.exStatus === 'marked' ? 'chip d' : 'chip a'}>{{ ready: 'Open', running: 'In progress', submitted: teacher ? 'To mark' : 'Submitted', marked: 'Marked' }[s.exStatus]}</span>
                      <button type="button" className="btn btn-sm btn-w" onClick={() => teacher ? set({ view: 'teacher', tTab: 'subs', rev: s.exStatus === 'submitted' ? 'exam' : null }) : set({ view: 'course', cid: 'p1', ctab: 'exams' })}>{teacher ? 'Review' : s.exStatus === 'ready' ? 'Start' : 'Open'}</button>
                    </div>
                  </div>
                )}
                {exams.map((x, i) => (
                  <div key={i} className="li"><div className="stack" style={{ gap: 3 }}><span style={{ fontWeight: 500 }}>{x.title}</span><span className="muted" style={{ fontSize: 13 }}>Opens {String(x.when).replace('T', ' ')} · {x.mins} minutes · online</span></div><span className="chip o">Scheduled</span></div>
                ))}
                {cid !== 'p1' && exams.length === 0 && <div className="li muted">No exams scheduled yet.</div>}
              </div>
            </>
          )}

          {tab === 'members' && (
            <div className="card list">
              {[[c.teacher, 'teacher', 'Teacher'], ['Follow-up team', 'staff', 'Support'], ['Demo Student', 'student', 'Student'], ['Sample student A', 'student', 'Student'], ['Sample student B', 'student', 'Student']].map(([n, r, l]) => (
                <div key={n} className="li"><div className="row" style={{ gap: 12 }}><Avatar n={n} role={r} /><span style={{ fontWeight: 500 }}>{n}</span></div><span className={r === 'teacher' ? 'chip a' : 'chip'}>{l}</span></div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
