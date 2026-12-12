# Malazim — Pearson Edexcel IGCSE, IAS & IAL

React + Vite website.

```
npm install
npm run dev      # local preview
npm run build    # production build in dist/
```

Deploy: import this folder/repo into Vercel (framework: Vite). Routes use the URL hash, so no rewrites are needed.

This is a front-end demo. Progress, posts, homework and exam data are saved in the browser (localStorage) — real accounts, payments, video hosting and teacher/student sync need a backend.

## Email login (Supabase)

Login uses [Supabase Auth](https://supabase.com/docs/guides/auth) with email + password and email confirmation (`src/auth.jsx`).

1. Create a free project at supabase.com.
2. Copy `.env.example` to `.env` and fill in the project URL and publishable key (Project Settings → API). On Vercel, add the same two variables.
3. Authentication → URL Configuration: set **Site URL** to the live address and add it (and `http://localhost:5173`) to **Redirect URLs**.
4. Authentication → Sign In / Providers → Email: keep **Confirm email** on, set minimum password length to 8 and require lowercase, uppercase, digits and symbols, so the server enforces the same rules as the checklist.
5. Authentication → Emails → SMTP Settings: add a custom SMTP sender (e.g. Resend). The built-in sender only delivers to your own team's addresses, at 2 emails per hour.

The site still works without the keys; the Log in window then says login is not connected.

## Handover notes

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
