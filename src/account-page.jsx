import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { saveAccount, saveAvatar, deactivate, logOut, ROLES } from './accounts.js';
import { UserAvatar, fullName, shrinkImage } from './people.jsx';
import { AuthModal, useAccount, goLogin } from './auth.jsx';
import { getTheme, setTheme } from './theme.js';

/* ---------------- Account page ----------------
   Picture, name, username and phone; password; grade and exams (students); log out; delete account.
   Deleting hides the account at once. Logging in within 60 days brings it back; after that it is gone for good.
   A phone number taken off an account stays reserved for 60 days. */
const ROLE_LABEL = Object.fromEntries(ROLES);

export function AccountPage({ app }) {
  const acc = useAccount();
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState(null); // [text, ok]
  const [busy, setBusy] = useState(false);
  const [theme, setThemeS] = useState(getTheme);
  const [modal, setModal] = useState(null);
  const [del, setDel] = useState(false);
  const [pw, setPw] = useState('');
  const [delMsg, setDelMsg] = useState('');
  if (!acc) {
    return (
      <section className="sec" style={{ paddingTop: 40 }}>
        <div className="card pad stack" style={{ gap: 12, alignItems: 'flex-start', maxWidth: 520 }}>
          <h1 className="h2">Your account</h1>
          <p className="muted">Log in to see your account.</p>
          <button type="button" className="btn btn-p" onClick={() => goLogin('login')}>Log in</button>
        </div>
        {modal ? createPortal(<AuthModal mode={modal} onClose={() => setModal(null)} />, document.body) : null}
      </section>
    );
  }
  const v = f || { firstName: acc.firstName || '', lastName: acc.lastName || '', username: acc.username, phone: acc.phone || '' };
  const up = (k) => (e) => { setF(Object.assign({}, v, { [k]: e.target.value })); setMsg(null); };
  const changed = f && (f.firstName !== (acc.firstName || '') || f.lastName !== (acc.lastName || '') || f.username.replace(/^@+/, '').toLowerCase() !== acc.username || f.phone !== (acc.phone || ''));
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    const err = await saveAccount(v);
    setBusy(false);
    if (err) setMsg([err, false]); else { setF(null); setMsg([v.phone !== acc.phone ? 'Saved. Your old number stays reserved for you for 60 days.' : 'Saved.', true]); }
  };
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { const err = await saveAvatar(await shrinkImage(file)); if (err) setMsg([err, false]); } catch (x) { setMsg([x.message, false]); }
  };
  const opt = acc.role === 'teacher' ? null : <span className="muted" style={{ fontWeight: 400 }}> (optional)</span>;
  const doDelete = async () => {
    setBusy(true); const err = await deactivate(pw); setBusy(false);
    if (err) { setDelMsg(err); return; }
    app.setState({ view: 'home' });
  };
  return (
    <section className="sec" style={{ paddingTop: 36 }}>
      <div className="stack acctpage" style={{ gap: 18, maxWidth: 640 }}>
        <div className="row" style={{ gap: 18, flexWrap: 'nowrap', alignItems: 'center' }}>
          <UserAvatar p={acc} size={88} />
          <div className="stack" style={{ gap: 4, minWidth: 0 }}>
            <h1 className="h2" data-noi18n style={{ overflowWrap: 'anywhere' }}>{fullName(acc)}</h1>
            <span className="muted"><bdi dir="ltr" data-noi18n>@{acc.username}</bdi> · <span>{`${ROLE_LABEL[acc.role]} account`}</span></span>
            <span className="row" style={{ gap: 8, marginTop: 4 }}>
              <label className="btn btn-sm btn-w" style={{ cursor: 'pointer' }}>{acc.avatar ? 'Change picture' : 'Add picture'}<input type="file" accept="image/*" onChange={pick} style={{ display: 'none' }} /></label>
              {acc.avatar ? <button type="button" className="btn btn-sm btn-g" onClick={() => saveAvatar('')}>Remove picture</button> : null}
            </span>
          </div>
        </div>

        <form className="card pad stack" style={{ gap: 12 }} onSubmit={save} noValidate>
          <h2 className="h3">Your details</h2>
          <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
            <label className="lbl" style={{ flex: 1, minWidth: 0 }}>{opt ? <span>First name{opt}</span> : 'First name'}<input className="inp" autoComplete="given-name" value={v.firstName} onChange={up('firstName')} /></label>
            <label className="lbl" style={{ flex: 1, minWidth: 0 }}>{opt ? <span>Last name{opt}</span> : 'Last name'}<input className="inp" autoComplete="family-name" value={v.lastName} onChange={up('lastName')} /></label>
          </div>
          <label className="lbl">Username<span className="userwrap" dir="ltr"><span className="userat">@</span><input className="inp" autoCapitalize="none" spellCheck="false" value={v.username} onChange={(e) => up('username')({ target: { value: e.target.value.replace(/^@+/, '') } })} /></span></label>
          <label className="lbl">Phone number<input className="inp" type="tel" inputMode="tel" dir="ltr" value={v.phone} onChange={up('phone')} placeholder="07XX XXX XXXX" /></label>
          {msg ? <p role="status" style={{ fontSize: 14, color: msg[1] ? 'var(--ok)' : 'var(--bad)' }}>{msg[0]}</p> : null}
          <div className="row" style={{ gap: 8 }}>
            <button type="submit" className="btn btn-p" disabled={!changed || busy}>Save</button>
            {changed ? <button type="button" className="btn btn-g" onClick={() => { setF(null); setMsg(null); }}>Cancel</button> : null}
          </div>
        </form>

        <div className="card list">
          <div className="li acctrow" style={{ cursor: 'default' }}><span>Appearance</span><span className="seg" role="radiogroup" aria-label="Appearance">{[['light', 'Light'], ['dark', 'Dark'], ['auto', 'Automatic']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={theme === k} className={theme === k ? 'on' : ''} onClick={() => { setTheme(k); setThemeS(k); }}>{l}</button>)}</span></div>
          <button type="button" className="li acctrow" onClick={() => setModal('change')}><span>Change password</span><span aria-hidden="true" className="flipx">›</span></button>
          {acc.role === 'student' ? <button type="button" className="li acctrow" onClick={() => window.dispatchEvent(new Event('malazim-profile'))}><span>My grade and exams</span><span aria-hidden="true" className="flipx">›</span></button> : null}
          <button type="button" className="li acctrow" onClick={() => { logOut(); app.setState({ view: 'home' }); }}><span>Log out</span><span aria-hidden="true" className="flipx">›</span></button>
        </div>

        <div className="card pad stack" style={{ gap: 10 }}>
          {!del ? (
            <button type="button" className="btn btn-w danger" style={{ alignSelf: 'flex-start' }} onClick={() => setDel(true)}>Delete account</button>
          ) : (
            <>
              <h2 className="h3">Delete your account?</h2>
              <p className="muted" style={{ fontSize: 14 }}>Log in again within 60 days to get it back. After that it is deleted for good.</p>
              <label className="lbl">Password<input className="inp" type="password" autoComplete="current-password" value={pw} onChange={(e) => { setPw(e.target.value); setDelMsg(''); }} dir="ltr" /></label>
              {delMsg ? <p role="status" style={{ fontSize: 14, color: 'var(--bad)' }}>{delMsg}</p> : null}
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn btn-red" disabled={!pw || busy} onClick={doDelete}>Delete account</button>
                <button type="button" className="btn btn-g" onClick={() => { setDel(false); setPw(''); setDelMsg(''); }}>Cancel</button>
              </div>
            </>
          )}
        </div>
      </div>
      {modal ? createPortal(<AuthModal mode={modal} onClose={() => setModal(null)} />, document.body) : null}
    </section>
  );
}
