# Malazim — Pearson Edexcel IGCSE, IAS & IAL

React + Vite website.

```
npm install
npm run dev      # local preview
npm run build    # production build in dist/
```

Deploy: import this folder/repo into Vercel (framework: Vite). Routes use the URL hash, so no rewrites are needed.

This is a front-end demo. Progress, posts, homework and exam data are saved in the browser (localStorage) — real accounts, payments, video hosting and teacher/student sync need a backend.

## Accounts and roles

Three kinds of account: **student**, **teacher** and **admin** (`src/accounts.js`, screens in `src/auth.jsx`).

- An account has a `@username`, a phone number (Iraqi mobile, saved as `07XXXXXXXXX`), an optional email and a password.
- Usernames need at least 4 characters (English letters, numbers, `_`, `.`), unless an admin makes the account.
- People log in with their username or phone number (or email if they gave one) and their password.
- Students sign themselves up. Teachers and admins are made by an admin under **Admin → Accounts**, where an admin can also change roles, set a new password and delete accounts.
- Admins can view the site as any role (the "View as" switch in the footer). Teachers only see teacher pages; students and visitors only see student pages.
- Passwords are stored only as salted PBKDF2-SHA256 hashes.

**First admin.** It is read from build settings, so personal details stay out of this public repository. Put these in `.env.local` (git-ignored) or in your host's environment variables:

```
VITE_ADMIN_USERNAME=yourname
VITE_ADMIN_PHONE=07XXXXXXXXX
VITE_ADMIN_PASSWORD_HASH=   # node scripts/hash-password.mjs 'the password'
```

**Before launch:** accounts are currently kept in the browser (localStorage). That means an account only exists on the device where it was made, and the role checks can be bypassed by anyone who edits their browser storage. Move accounts to a real backend first, e.g. Supabase Auth plus a `profiles` table (username, phone, role) protected by row-level security, with username login done through a server-side lookup.

## Email login (Supabase, not wired in yet)

Login uses [Supabase Auth](https://supabase.com/docs/guides/auth) with email + password and email confirmation (`src/auth.jsx`).

1. Create a free project at supabase.com.
2. Copy `.env.example` to `.env` and fill in the project URL and publishable key (Project Settings → API). On Vercel, add the same two variables.
3. Authentication → URL Configuration: set **Site URL** to the live address and add it (and `http://localhost:5173`) to **Redirect URLs**.
4. Authentication → Sign In / Providers → Email: keep **Confirm email** on, set minimum password length to 8 and require lowercase, uppercase, digits and symbols, so the server enforces the same rules as the checklist.
5. Authentication → Emails → SMTP Settings: add a custom SMTP sender (e.g. Resend). The built-in sender only delivers to your own team's addresses, at 2 emails per hour.

The site still works without the keys; the Log in window then says login is not connected.

## Lesson videos and quality

The player (`src/extra.jsx`) takes an MP4 link or, better, an **HLS** link (`master.m3u8`). With HLS it shows a quality menu (Auto, 1080p, 720p…) and, on Auto, switches to a lighter stream when the connection is weak.

- Encode each lesson as an HLS ladder with **nothing below 720p**, for example 1080p60 (~6 Mbps), 1080p30 (~4.5 Mbps), 720p60 (~3.5 Mbps), 720p30 (~2 Mbps). Any rendition under 720p in a playlist is ignored.
- On slow Wi-Fi, Auto drops to 720p30 (lower frame rate and bitrate) instead of going below 720p.
- Chrome, Android, Edge and Firefox use hls.js (loaded only when an HLS video opens). iPhone Safari plays HLS natively; it picks the quality itself from the same ladder.
- Video hosts that output HLS ladders: Cloudflare Stream, Bunny Stream, Mux, or ffmpeg + any static storage.


**Where things live**
- `src/App.core.jsx` — all pages (home, years, courses, course, bundles, checkout, my learning, tools, teacher, follow-up, admin) and the course/bundle data in `data()`.
- `src/home.jsx` — home-page sections (teachers, weekly challenge, FAQ, how-it-works), activation-code modal, private-session booking, course thumbnails, icons.
- `src/extra.jsx` — video player with in-video questions, teacher question editor, class space.
- `src/main.jsx` — hash routing, saving state to localStorage, tab-switch animation.
- `src/styles.css` — all styling (brand blue `#23508A`, orange `#C8550F`, navy `#1B2A44`, ink `#16223A`; flat colours, few gradients).
- `PRODUCT.md` — who the site is for and what it must say.

**Arabic / English**
- Header button switches language; Arabic is right-to-left with the Readex Pro font. The header keeps the same layout in both languages; only the order of the nav links (Home, Years, Courses, Bundles) reverses.
- Logo and icons: `public/logo.png`, `public/favicon.png`, `public/apple-touch-icon.png`.
- `src/i18n.js` translates rendered English text using `src/ar.js` (exact English string → Arabic, plus pattern rules for prices, dates, years). New English text shows untranslated in Arabic until it is added to `ar.js`.
- Exam questions and model answers stay in English by design (`data-noi18n`).
- Terminology: "Study Guide" in English = ملزمة in Arabic.

**Placeholders to replace before launch**
- `[Academy address]`, `[delivery time]`, and the WhatsApp number (`WHATSAPP` in `src/home.jsx`).
- Teacher photos: `public/teachers/<name>.jpg` (see the README there). Course thumbnails: `public/courses/<course id>.jpg`.
- Teacher names, prices and the weekly-challenge leaderboard are sample content.

**Demo-only (needs a backend)**
- Accounts, payments, video hosting, activation codes (`CODES` in `src/home.jsx`), bookings, homework/exam marking and class posts are stored in the visitor's browser only.
- The Student / Teacher / Follow-up / Admin switch in the footer only shows on localhost or with `?demo` in the URL.
- Fonts load from Google Fonts (`index.html`).
