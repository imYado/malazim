import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createClient } from '@supabase/supabase-js';

/* ---------------- Email login (Supabase Auth) ----------------
   Set these in a .env file (local) or in Vercel → Project → Settings → Environment Variables:
     VITE_SUPABASE_URL=https://<project>.supabase.co
     VITE_SUPABASE_PUBLISHABLE_KEY=<publishable or anon key>   (safe to expose in the browser)
   Without them the Log in button still opens, but explains that login is not connected. */
const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
// PKCE puts the confirmation code in ?code=… instead of the #hash, so it does not clash with the hash routes.
export const supabase = URL_ && KEY ? createClient(URL_, KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } }) : null;

export const PW_RULES = [
  ['len', 'At least 8 characters', (p) => p.length >= 8],
  ['lower', 'A lowercase letter (a–z)', (p) => /[a-z]/.test(p)],
  ['upper', 'A capital letter (A–Z)', (p) => /[A-Z]/.test(p)],
  ['num', 'A number (0–9)', (p) => /[0-9]/.test(p)],
  ['sym', 'A symbol (e.g. ! @ # $ %)', (p) => /[^A-Za-z0-9\s]/.test(p)]
];
export const pwOk = (p) => PW_RULES.every(([, , f]) => f(p));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function friendly(err) {
  const m = (err && err.message) || '';
  if (/invalid login credentials/i.test(m)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/already registered|already been registered/i.test(m)) return 'An account with this email already exists. Log in instead.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Please wait a few minutes and try again.';
  if (/weak|password/i.test(m)) return 'This password is not accepted. Choose a stronger one.';
  return 'Something went wrong. Please try again.';
}

function redirectTo() { return window.location.origin + window.location.pathname; }

export function useAuth() {
  const [user, setUser] = useState(null);
  const [recovery, setRecovery] = useState(false);
  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setUser(data.session ? data.session.user : null));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session ? session.user : null);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      // tidy the ?code=… left by the email link, keep the hash route
      if (window.location.search.includes('code=')) window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return { user, recovery, clearRecovery: () => setRecovery(false) };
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

export function AuthModal({ mode: startMode, onClose }) {
  const [mode, setMode] = useState(startMode || 'login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // [text, ok]
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const to = (m) => () => { setMode(m); setMsg(null); setPw(''); setPw2(''); };

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    if (!supabase) { setMsg(['Login is not connected yet. The site owner needs to add the Supabase keys.', false]); return; }
    if (mode !== 'reset' && !EMAIL_RE.test(email.trim())) { setMsg(['Enter a valid email address.', false]); return; }
    if ((mode === 'signup' || mode === 'reset') && !pwOk(pw)) { setMsg(['Your password does not meet all the requirements yet.', false]); return; }
    if ((mode === 'signup' || mode === 'reset') && pw !== pw2) { setMsg(['The two passwords do not match.', false]); return; }
    setBusy(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) throw error;
        onClose();
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: pw, options: { emailRedirectTo: redirectTo() } });
        if (error) throw error;
        // Supabase returns a user with no identities when the email is already registered (to avoid leaking accounts)
        if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error('already registered');
        setMode('sent'); setMsg(null);
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectTo() });
        if (error) throw error;
        setMode('sent-reset'); setMsg(null);
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.updateUser({ password: pw });
        if (error) throw error;
        setMsg(['Password changed. You are logged in.', true]);
        setTimeout(onClose, 1200);
      }
    } catch (err) {
      setMsg([friendly(err), false]);
    } finally { setBusy(false); }
  }

  const titles = { login: 'Log in', signup: 'Create your account', forgot: 'Reset your password', reset: 'Choose a new password', sent: 'Check your email', 'sent-reset': 'Check your email' };
  const sent = mode === 'sent' || mode === 'sent-reset';
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card" style={{ maxWidth: 440, width: '100%', padding: 26, display: 'flex', flexDirection: 'column', gap: 14, position: 'relative' }}>
        <button type="button" aria-label="Close" onClick={onClose} className="xbtn">×</button>
        <h3 className="h2" id="auth-title">{titles[mode]}</h3>
        {(mode === 'login' || mode === 'signup') ? (
          <div className="seg" role="tablist" aria-label="Account">
            <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={to('login')}>Log in</button>
            <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={to('signup')}>Sign up</button>
          </div>
        ) : null}
        {sent ? (
          <>
            <p className="muted" style={{ fontSize: 15 }}>{mode === 'sent' ? 'We sent a confirmation link to' : 'We sent a password reset link to'} <b dir="ltr">{email.trim()}</b>.</p>
            <p className="muted" style={{ fontSize: 14 }}>Open it on this device to finish. Can't find it? Check your spam folder.</p>
            <button type="button" className="btn btn-p" onClick={to('login')}>Back to log in</button>
          </>
        ) : (
          <form className="stack" style={{ gap: 12 }} onSubmit={submit} noValidate>
            {mode !== 'reset' ? (
              <label className="lbl">Email<input className="inp" type="email" autoComplete="email" inputMode="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
            ) : null}
            {mode !== 'forgot' ? (
              <PwField label={mode === 'reset' ? 'New password' : 'Password'} value={pw} onChange={setPw} auto={mode === 'login' ? 'current-password' : 'new-password'} show={show} setShow={setShow} />
            ) : null}
            {(mode === 'signup' || mode === 'reset') ? (
              <>
                <Checklist pw={pw} />
                <PwField label="Confirm password" value={pw2} onChange={setPw2} auto="new-password" show={show} setShow={setShow} />
                {pw2 && pw !== pw2 ? <p style={{ fontSize: 13, color: 'var(--bad)' }}>The two passwords do not match.</p> : null}
              </>
            ) : null}
            {msg ? <p role="status" style={{ fontSize: 14, color: msg[1] ? 'var(--ok)' : 'var(--bad)' }}>{msg[0]}</p> : null}
            <button type="submit" className="btn btn-p" disabled={busy || ((mode === 'signup' || mode === 'reset') && (!pwOk(pw) || pw !== pw2))}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Save new password'}
            </button>
            {mode === 'login' ? <button type="button" className="linkbtn" onClick={to('forgot')}>Forgot your password?</button> : null}
            {mode === 'forgot' ? <button type="button" className="linkbtn" onClick={to('login')}>Back to log in</button> : null}
          </form>
        )}
      </div>
    </div>
  );
}

export function AuthButton() {
  const { user, recovery, clearRecovery } = useAuth();
  const [open, setOpen] = useState(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => { if (recovery) setOpen('reset'); }, [recovery]);
  const close = () => { setOpen(null); clearRecovery(); };
  return (
    <>
      {user ? (
        <span style={{ position: 'relative' }}>
          <button type="button" className="btn btn-sm btn-g" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} aria-label="Account">
            <span className="authav" aria-hidden="true">{(user.email || '?')[0].toUpperCase()}</span><span className="hide-txt">Account</span>
          </button>
          {menu ? (
            <span className="authmenu" role="menu">
              <span className="muted" dir="ltr" style={{ fontSize: 13, padding: '4px 10px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</span>
              <button type="button" role="menuitem" onClick={() => { setMenu(false); setOpen('reset'); }}>Change password</button>
              <button type="button" role="menuitem" onClick={async () => { setMenu(false); await supabase.auth.signOut(); }}>Log out</button>
            </span>
          ) : null}
        </span>
      ) : (
        <button type="button" className="btn btn-sm btn-p" onClick={() => setOpen('login')} aria-label="Log in">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c0-4 4-6 8-6s8 2 8 6"></path></svg><span className="hide-txt">Log in</span>
        </button>
      )}
      {/* portal: the sticky header's backdrop-filter would otherwise trap the fixed modal inside it */}
      {open ? createPortal(<AuthModal mode={open} onClose={close} />, document.body) : null}
    </>
  );
}
