import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PW_RULES, pwOk, signUp, logIn, logOut, changePassword, current, subscribe, all, loadAll, createAccount, adminSetPassword, adminSetRole, adminRemove, forgot, resetPassword, wasReactivated, ROLES } from './accounts.js';
import { UserAvatar, fullName } from './people.jsx';

/* ---------------- Log in / sign up ----------------
   Accounts: @username (4+ characters), phone number, optional email, password. See accounts.js. */
export { PW_RULES, pwOk };

export function useAccount() {
  const [acc, setAcc] = useState(current());
  useEffect(() => subscribe(setAcc), []);
  return acc;
}

function Checklist({ pw }) {
  return (
    <ul className="pwlist" aria-label="Password requirements">
      {PW_RULES.map(([k, label, f]) => {
        const ok = f(pw);
        return (
          <li key={k} className={ok ? 'ok' : ''}>
            <span className="pwdot" aria-hidden="true">{ok ? '✓' : ''}</span>
            <span>{label}</span><span className="sr-only">{ok ? ' (done)' : ' (missing)'}</span>
          </li>
        );
      })}
    </ul>
  );
}

function PwField({ label, value, onChange, auto, show, setShow }) {
  return (
    <label className="lbl">{label}
      <span className="pwwrap">
        <input className="inp" type={show ? 'text' : 'password'} autoComplete={auto} value={value} onChange={(e) => onChange(e.target.value)} dir="ltr" />
        <button type="button" className="pweye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
      </span>
    </label>
  );
}

function UserField({ value, onChange }) {
  return (
    <label className="lbl">Username
      <span className="userwrap" dir="ltr"><span className="userat">@</span><input className="inp" autoComplete="username" autoCapitalize="none" spellCheck="false" value={value} onChange={(e) => onChange(e.target.value.replace(/^@+/, ''))} placeholder="yourname" /></span>
    </label>
  );
}

// Fields shared by sign up and the admin's "new account" form.
export function NewAccountFields({ f, set, show, setShow, byAdmin, role }) {
  const opt = role === 'teacher' ? null : <span className="muted" style={{ fontWeight: 400 }}> (optional)</span>;
  const up = (k) => (v) => set(Object.assign({}, f, { [k]: v }));
  return (
    <>
      <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
        <label className="lbl" style={{ flex: 1, minWidth: 0 }}>{opt ? <span>First name{opt}</span> : 'First name'}<input className="inp" autoComplete="given-name" value={f.firstName} onChange={(e) => up('firstName')(e.target.value)} /></label>
        <label className="lbl" style={{ flex: 1, minWidth: 0 }}>{opt ? <span>Last name{opt}</span> : 'Last name'}<input className="inp" autoComplete="family-name" value={f.lastName} onChange={(e) => up('lastName')(e.target.value)} /></label>
      </div>
      <UserField value={f.username} onChange={up('username')} />
      {!byAdmin ? <span className="muted" style={{ fontSize: 12.5, marginTop: -6 }}>At least 4 characters: English letters, numbers, _ or .</span> : null}
      <label className="lbl">Phone number<input className="inp" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" value={f.phone} onChange={(e) => up('phone')(e.target.value)} placeholder="07XX XXX XXXX" /></label>
      <label className="lbl"><span>Email <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></span><input className="inp" type="email" inputMode="email" autoComplete="email" dir="ltr" value={f.email} onChange={(e) => up('email')(e.target.value)} placeholder="you@example.com" /></label>
      <PwField label="Password" value={f.password} onChange={up('password')} auto="new-password" show={show} setShow={setShow} />
      <Checklist pw={f.password} />
    </>
  );
}

const EMPTY = { firstName: '', lastName: '', username: '', phone: '', email: '', password: '' };

export function AuthModal(props) { return <AuthForm {...props} />; }

export function AuthForm({ mode: startMode, onClose, page, onMode }) {
  const [mode, setModeRaw] = useState(startMode || 'login');
  const setMode = (m) => { setModeRaw(m); if (onMode) onMode(m); };
  useEffect(() => { if (startMode && startMode !== mode) setModeRaw(startMode); }, [startMode]);
  const [id, setId] = useState('');
  const [f, setF] = useState(EMPTY);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // [text, ok]
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !page) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [demo, setDemo] = useState('');
  const to = (m) => () => { setMode(m); setMsg(null); setPw(''); setPw2(''); setF(EMPTY); setSent(false); setCode(''); setDemo(''); };
  async function sendCode(e) {
    if (e) e.preventDefault();
    setMsg(null); setBusy(true);
    const r = await forgot(phone); setBusy(false);
    if (r.error) { setMsg([r.error, false]); return; }
    setSent(true); setDemo(r.demoCode || '');
    setMsg([r.demoCode ? 'Offline copy: there is no phone here, so your code is shown below.' : 'If this number has an account, we texted it a 6-digit code.', true]);
  }

  async function submit(e) {
    e.preventDefault();
    setMsg(null); setBusy(true);
    let err = '';
    try {
      if (mode === 'login') err = await logIn(id, pw);
      else if (mode === 'forgot') err = pw2 !== f.password ? 'The two passwords do not match.' : await resetPassword(phone, code, f.password);
      else if (mode === 'signup') err = pw2 !== f.password ? 'The two passwords do not match.' : await signUp(f);
      else if (mode === 'change') err = pw2 !== f.password ? 'The two passwords do not match.' : await changePassword(pw, f.password);
    } catch (x) { err = 'Something went wrong. Please try again.'; }
    setBusy(false);
    if (err) { setMsg([err, false]); return; }
    if (mode === 'change' || mode === 'forgot') { setMsg([mode === 'forgot' ? 'Password changed. You are logged in.' : 'Password changed.', true]); setTimeout(onClose, 1000); }
    else if (mode === 'login' && wasReactivated()) { setMsg(['Welcome back! Your account is active again.', true]); setTimeout(onClose, 1600); }
    else onClose();
    // new students get the optional grade and exams step once, right after sign-up
    if (mode === 'signup') setTimeout(() => window.dispatchEvent(new Event('malazim-profile')), 0);
  }

  const titles = { login: 'Log in', signup: 'Create your account', forgot: 'Forgot your password?', change: 'Change password' };
  const newPw = mode === 'signup' || mode === 'change' || mode === 'forgot';
  return (
    <Wrap page={page} onClose={onClose}>
        {page ? <h1 className="h1 authh" id="auth-title">{titles[mode]}</h1> : <h3 className="h2" id="auth-title">{titles[mode]}</h3>}
        {(mode === 'login' || mode === 'signup') ? (
          <div className="seg" role="tablist" aria-label="Account">
            <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={to('login')}>Log in</button>
            <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={to('signup')}>Sign up</button>
          </div>
        ) : null}
        {mode === 'forgot' && !sent ? (
          <form className="stack" style={{ gap: 12 }} onSubmit={sendCode} noValidate>
            <p className="muted" style={{ fontSize: 15, lineHeight: 1.55 }}>We'll text a code to the phone number on your account.</p>
            <label className="lbl">Phone number<input className="inp" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07XX XXX XXXX" /></label>
            {msg ? <p role="status" style={{ fontSize: 14, color: msg[1] ? 'var(--ok)' : 'var(--bad)' }}>{msg[0]}</p> : null}
            <button type="submit" className="btn btn-p" disabled={busy || !phone.trim()}>{busy ? 'Please wait…' : 'Send code'}</button>
            <button type="button" className="linkbtn" onClick={to('login')}>Back to log in</button>
          </form>
        ) : (
          <form className="stack" style={{ gap: 12 }} onSubmit={submit} noValidate>
            {mode === 'login' ? (
              <>
                <label className="lbl">Username or phone number<input className="inp" autoComplete="username" autoCapitalize="none" spellCheck="false" dir="ltr" value={id} onChange={(e) => setId(e.target.value)} placeholder="@yourname or 07XX XXX XXXX" /></label>
                <PwField label="Password" value={pw} onChange={setPw} auto="current-password" show={show} setShow={setShow} />
              </>
            ) : null}
            {mode === 'signup' ? <NewAccountFields f={f} set={setF} show={show} setShow={setShow} /> : null}
            {mode === 'forgot' ? (
              <>
                {demo ? <p className="card" style={{ padding: '10px 14px', textAlign: 'center', background: '#EEF5FF' }}><span className="muted" style={{ fontSize: 13 }}>Your code</span><br /><b className="num" dir="ltr" style={{ fontSize: 22, letterSpacing: '.2em' }}>{demo}</b></p> : null}
                <label className="lbl">Code<input className="inp codebox num" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="••••••" /></label>
                <PwField label="New password" value={f.password} onChange={(v) => setF(Object.assign({}, f, { password: v }))} auto="new-password" show={show} setShow={setShow} />
                <Checklist pw={f.password} />
              </>
            ) : null}
            {mode === 'change' ? (
              <>
                <PwField label="Current password" value={pw} onChange={setPw} auto="current-password" show={show} setShow={setShow} />
                <PwField label="New password" value={f.password} onChange={(v) => setF(Object.assign({}, f, { password: v }))} auto="new-password" show={show} setShow={setShow} />
                <Checklist pw={f.password} />
              </>
            ) : null}
            {newPw ? (
              <>
                <PwField label="Confirm password" value={pw2} onChange={setPw2} auto="new-password" show={show} setShow={setShow} />
                {pw2 && f.password !== pw2 ? <p style={{ fontSize: 13, color: 'var(--bad)' }}>The two passwords do not match.</p> : null}
              </>
            ) : null}
            {msg ? <p role="status" style={{ fontSize: 14, color: msg[1] ? 'var(--ok)' : 'var(--bad)' }}>{msg[0]}</p> : null}
            <button type="submit" className="btn btn-p" disabled={busy || (mode === 'login' && (!id.trim() || !pw)) || (mode === 'forgot' && code.length !== 6) || (newPw && (!pwOk(f.password) || f.password !== pw2))}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create account' : 'Save new password'}
            </button>
            {mode === 'forgot' ? <button type="button" className="linkbtn" disabled={busy} onClick={() => sendCode()}>Send a new code</button> : null}
            {mode === 'login' ? <button type="button" className="linkbtn" onClick={to('forgot')}>Forgot your password?</button> : null}
          </form>
        )}
    </Wrap>
  );
}

// The form sits in a popup (change password) or straight on the page (log in, sign up, forgot password).
function Wrap({ page, onClose, children }) {
  if (page) return <div className="authform stack" style={{ gap: 14 }}>{children}</div>;
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card" style={{ maxWidth: 440, width: '100%', padding: 26, display: 'flex', flexDirection: 'column', gap: 14, position: 'relative', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto' }}>
        <button type="button" aria-label="Close" onClick={onClose} className="xbtn">×</button>
        {children}
      </div>
    </div>
  );
}

// Log in / sign up page (#/login, #/signup): the mascot icon beside the form, nothing boxed.
export const goLogin = (mode = 'login') => {
  try { if (!/^#\/(login|signup)/.test(window.location.hash)) sessionStorage.setItem('malazim-back', window.location.hash || '#/home'); } catch (e) { /* ignore */ }
  window.location.hash = '#/' + mode;
};
export function AuthPage({ mode }) {
  const [m, setM] = useState(mode);
  useEffect(() => { setM(mode); }, [mode]);
  const onMode = (x) => { setM(x); if (x === 'login' || x === 'signup') window.history.replaceState(null, '', '#/' + x); };
  const icon = m === 'signup' ? 'icons/sign-up.svg' : 'icons/log-in.svg';
  const back = () => { let h = '#/home'; try { h = sessionStorage.getItem('malazim-back') || h; } catch (e) { /* ignore */ } window.location.hash = h; };
  return (
    <section className="sec authpage">
      <div className="authart" aria-hidden="true"><img src={icon} alt="" /></div>
      <AuthForm page mode={mode} onMode={onMode} onClose={back} />
    </section>
  );
}


export function AuthButton() {
  const acc = useAccount();
  return (
    <>
      {acc ? (
        <button type="button" className="btn btn-sm btn-g" onClick={() => { window.location.hash = '#/account'; }} aria-label="Your account">
          <UserAvatar p={acc} size={24} /><bdi className="hide-txt" dir="ltr" data-noi18n>@{acc.username}</bdi>
        </button>
      ) : (
        <button type="button" className="btn btn-sm btn-p" onClick={() => goLogin('login')} aria-label="Log in">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c0-4 4-6 8-6s8 2 8 6"></path></svg><span className="hide-txt">Log in</span>
        </button>
      )}
    </>
  );
}

/* ---------------- Admin: accounts ---------------- */
export function AccountsAdmin() {
  const me = useAccount();
  const [, bump] = useState(0);
  useEffect(() => subscribe(() => bump((n) => n + 1)), []);
  useEffect(() => { loadAll(); }, []);
  const [f, setF] = useState(EMPTY);
  const [role, setRole] = useState('teacher');
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState(null);
  const [filter, setFilter] = useState('all');
  const [reset, setReset] = useState(null); // [id, newPassword]
  const list = all().filter((a) => filter === 'all' || a.role === filter).sort((a, b) => ['admin', 'teacher', 'student'].indexOf(a.role) - ['admin', 'teacher', 'student'].indexOf(b.role) || a.username.localeCompare(b.username));
  const add = async (e) => {
    e.preventDefault();
    const err = await createAccount(f, role);
    if (err) { setMsg([err, false]); return; }
    setMsg([`Account @${f.username.replace(/^@+/, '').toLowerCase()} created.`, true]); setF(EMPTY);
  };
  const say = (err, ok) => setMsg(err ? [err, false] : [ok, true]);
  return (
    <div className="split" style={{ alignItems: 'flex-start' }}>
      <form className="card pad stack" style={{ gap: 12 }} onSubmit={add} noValidate>
        <h3 className="h3">New account</h3>
        <div className="seg" role="tablist" aria-label="Account type">{ROLES.map(([r, l]) => <button key={r} type="button" role="tab" className={role === r ? 'on' : ''} onClick={() => setRole(r)}>{l}</button>)}</div>
        <NewAccountFields f={f} set={setF} show={show} setShow={setShow} byAdmin role={role} />
        <span className="muted" style={{ fontSize: 12.5 }}>Accounts you make can have a username shorter than 4 characters.</span>
        {msg ? <p role="status" style={{ fontSize: 14, color: msg[1] ? 'var(--ok)' : 'var(--bad)' }}>{msg[0]}</p> : null}
        <button type="submit" className="btn btn-p" disabled={!pwOk(f.password)}>{role === 'teacher' ? 'Create teacher account' : role === 'admin' ? 'Create admin account' : 'Create student account'}</button>
      </form>
      <div className="stack" style={{ gap: 12, minWidth: 0 }}>
        <div className="seg" role="tablist" aria-label="Show">{[['all', 'All']].concat(ROLES.map(([r, l]) => [r, l + 's'])).map(([r, l]) => <button key={r} type="button" role="tab" className={filter === r ? 'on' : ''} onClick={() => setFilter(r)}>{l}</button>)}</div>
        <div className="card list">
          {list.length === 0 && <div className="li muted">No accounts yet.</div>}
          {list.map((a) => (
            <div key={a.id} className="li" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <div className="stack" style={{ gap: 3, minWidth: 0, flex: '1 1 180px' }}>
                <span style={{ fontWeight: 600, display: 'inline-flex', gap: 8, alignItems: 'center' }}><UserAvatar p={a} size={26} /><span data-noi18n>{fullName(a)}</span><bdi dir="ltr" data-noi18n className="muted" style={{ fontWeight: 400 }}>@{a.username}</bdi>{me && a.id === me.id ? <span className="muted" style={{ fontWeight: 400 }}> · <span>you</span></span> : null}</span>
                <bdi className="muted" dir="ltr" data-noi18n style={{ fontSize: 13 }}>{a.phone}{a.email ? ' · ' + a.email : ''}</bdi>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <select className="inp" style={{ minHeight: 34, padding: '4px 8px', width: 'auto' }} aria-label="Role" value={a.role} disabled={me && a.id === me.id} onChange={async (e) => say(await adminSetRole(a.id, e.target.value), 'Role changed.')}>{ROLES.map(([r, l]) => <option key={r} value={r}>{l}</option>)}</select>
                <button type="button" className="btn btn-sm btn-w" onClick={() => setReset(reset && reset[0] === a.id ? null : [a.id, ''])}>Set password</button>
                {me && a.id !== me.id ? <button type="button" className="btn btn-sm btn-g" onClick={async () => say(await adminRemove(a.id), 'Account deleted.')}>Delete</button> : null}
              </div>
              {reset && reset[0] === a.id ? (
                <div className="stack" style={{ gap: 8, flexBasis: '100%' }}>
                  <PwField label="New password" value={reset[1]} onChange={(v) => setReset([a.id, v])} auto="new-password" show={show} setShow={setShow} />
                  <Checklist pw={reset[1]} />
                  <button type="button" className="btn btn-sm btn-p" style={{ alignSelf: 'flex-start' }} disabled={!pwOk(reset[1])} onClick={async () => { say(await adminSetPassword(a.id, reset[1]), 'Password set.'); setReset(null); }}>Save password</button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
