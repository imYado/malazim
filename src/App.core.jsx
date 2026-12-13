import React from 'react';
import { S } from './style.js';
import { CoursePlayer, LessonEditor, DEFAULT_CUES } from './extra.jsx';
import { ClassSpace, DEFAULT_WORK } from './classroom.jsx';
import { CoursesPage, TeacherPage, MyCourses, ProfileModal, CURRICULA, EXAMS, EXAM_LONG, gradeLabel, includesText, courseTabs, IncludesRow, MalzamaTab, YEAR_MS, extendPrice, fmtDay } from './catalog.jsx';
import { setLang, getLang } from './i18n.js';
import { AuthButton, AccountsAdmin } from './auth.jsx';
import { saveProfile } from './accounts.js';
import { BrandMark } from './brand.jsx';
import { HowItWorks, WHATSAPP, Icon, TeacherPhoto, TeachersSection, FeaturesFaq, Modals, TEACHERS, CourseThumb } from './home.jsx';

class Core extends React.Component {
  constructor(p) {
    super(p);
    this.state = {
      pos: {}, cues: JSON.parse(JSON.stringify(DEFAULT_CUES)), vurl: {}, cueDone: {}, activeCue: null, cuePick: null, cueChecked: false, playKey: null, lessonSel: {}, lastWatch: null,
      edCid: 'p1', edIdx: 4, edMsg: '', cueDraft: { time: '06:00', page: '25', qn: '2', prompt: '', opts: ['', '', '', ''], correct: '0', expl: '' },
      modal: null, codeDraft: '', codeMsg: '', codeOk: false, usedCodes: {}, tutor: [], tutorMsg: '', featOpen: 0, faqOpen: null,
      tutorDraft: { teacher: 'Omar Khalil', date: '', time: '17:00', mode: 'Online', note: '' },
      posts: {}, postDraft: '', replyDraft: {}, classCid: null, classTab: 'posts', exams: {}, classMsg: '', qwork: JSON.parse(JSON.stringify(DEFAULT_WORK)), workOpen: null,
      classHw: { title: 'Integration practice', due: '2026-12-24', page: 'p.31, Q1–6', lesson: 'Lesson 6 · Integration' },
      classExam: { title: 'Unit mock · P1', when: '2027-01-09T10:00', mins: 90 },
      role: 'student', view: 'home', year: 12, cid: 'p1', bid: 'b12', ctab: 'lessons', q: '', fy: 'All',
      secMode: 'year', track: 'Medical', secYear: 12,
      owned: {}, until: {}, expired: {}, ip: {}, cart: [], delivery: 'pickup', purchases: [], lastPaid: '',
      t: 226, playing: false, qShown: false, qPick: null, qChecked: false, qDone: false, bms: [], lessonFree: true,
      hw: [
        { id: 'hw1', title: 'Differentiation basics', due: 'Thu 17 Dec', lesson: 'Lesson 5 · Differentiating xⁿ', page: 'Study Guide p.24–25, Q1–8', status: 'due', answer: '', files: [], mark: '', fb: '' },
        { id: 'hw2', title: 'Equations and inequalities', due: 'Thu 10 Dec', lesson: 'Lesson 3 · Equations and inequalities', page: 'Study Guide p.15–16', status: 'returned', answer: 'Q4: x > -3', files: [], mark: '', fb: 'Q4: please redo — the inequality sign flips when you divide by a negative number.' },
        { id: 'hw3', title: 'Quadratics', due: 'Thu 3 Dec', lesson: 'Lesson 2 · Quadratics', page: 'Study Guide p.10–12', status: 'marked', answer: '', files: [], mark: '9', fb: 'Clear method. Watch the sign when completing the square in Q7.' }
      ],
      hwOpen: 'hw1', hwFilter: 'All', helpSrc: 0, helpText: '', helpSent: false,
      exStatus: 'ready', exLeft: 1200, a1: null, a2: null, a3: '', a4: [], exSaved: 'Not saved yet', exConfirm: false,
      mk: { q3: 5, q4: 2 }, exFb: 'Good differentiation. Integration needs work: in Q4 the power of x⁻² should rise to x⁻¹.',
      book: {}, staff: {}, staffDraft: {},
      tTab: 'subs', rev: null, nh: { title: 'Integration practice', due: '2026-12-24', page: 'p.31, Q1–6', lesson: 'Lesson 6 · Integration' }, nhPosted: false,
      liveReq: false, live: false, fu: {}, tasks: [],
      aTab: 'accounts', bp: {},
      tool: 'mistakes', fresh: null, sitting: 'May/June 2027', diag: false, wl: null, arabic: false, parent: false
    };
  }
  componentDidMount() { this.iv = setInterval(() => this.tick(), 250); this.n = 0; }
  componentWillUnmount() { clearInterval(this.iv); }
  tick() {
    const s = this.state; const up = {}; this.n++;
    if (s.playing && s.playKey) {
      const key = s.playKey; const [cid, li] = key.split('-');
      const durs = cid === 'p1' ? [540, 600, 660, 480, 570, 720] : null;
      const dur = durs ? durs[Number(li)] : 540 + (Number(li) % 3) * 60;
      const prev = s.pos[key] || 0; let nt = prev + (s.prate || 1);
      const cues = (s.cues[key] || []).slice().sort((a, b) => a.t - b.t);
      const hit = cues.findIndex((c, i) => !s.cueDone[key + '#' + i] && c.t > prev && c.t <= nt);
      if (hit >= 0) { nt = cues[hit].t; up.playing = false; up.activeCue = { key, i: hit }; up.cuePick = null; up.cueChecked = false; }
      if (nt >= dur) { nt = dur; up.playing = false; }
      up.pos = Object.assign({}, s.pos, { [key]: nt });
      if (key === 'p1-4') up.t = nt;
    }
    if (s.exStatus === 'running' && this.n % 4 === 0) {
      up.exLeft = Math.max(0, s.exLeft - 1);
      if (this.n % 40 === 0) up.exSaved = 'Saved ' + this.mmss(1200 - up.exLeft);
    }
    if (Object.keys(up).length) this.setState(up);
  }
  saveProfile(p) {
    this.setState({ profile: p, askProfile: false, cf: { exams: p.exams, grade: p.grade, subject: null } });
    saveProfile(p);
  }
  mmss(x) { const m = Math.floor(x / 60), s = x % 60; return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
  fmt(n) { return 'IQD ' + Number(n).toLocaleString('en-US'); }
  set(o) { return () => this.setState(o); }

  data() {
    // A course = a collection a teacher makes for one exam + subject. has = what it includes (see INCLUDES in catalog.jsx).
    const C = (id, year, qual, subject, title, short, code, teacher, price, topics, x) => Object.assign({ id, year, grade: year ? year - 1 : null, qual, subject, title, short, code, teacher, price, topics, lessons: 24, hours: '14 h', pages: 180, sheets: '8 worksheets', exams: '3 online exams', soon: false, tier: '', has: ['videos', 'print', 'homework', 'exams'] }, x || {});
    const igA = '12 months from purchase';
    const courses = [
      C('ma10', 10, 'IGCSE', 'Maths', 'Mathematics A · Year 10', 'Maths A Y10', '4MA1', 'Rana Aziz', 120000, ['Number', 'Algebra', 'Sequences', 'Graphs', 'Geometry', 'Ratio and proportion'], { tier: 'Higher' }),
      C('bi10', 10, 'IGCSE', 'Biology', 'Biology · Year 10', 'Biology Y10', '4BI1', 'Hiba Salman', 120000, ['Cells', 'Biological molecules', 'Enzymes', 'Nutrition', 'Transport']),
      C('ch10', 10, 'IGCSE', 'Chemistry', 'Chemistry · Year 10', 'Chemistry Y10', '4CH1', 'Ali Kareem', 120000, ['States of matter', 'Atomic structure', 'Bonding', 'Moles', 'Electrolysis']),
      C('ph10', 10, 'IGCSE', 'Physics', 'Physics · Year 10', 'Physics Y10', '4PH1', 'Yousif Adel', 120000, ['Forces and motion', 'Electricity', 'Waves', 'Energy']),
      C('bs10', 10, 'IGCSE', 'Business', 'Business · Year 10', 'Business Y10', '4BS1', 'To be announced', 120000, ['Business activity', 'People in business'], { soon: true }),
      C('ec10', 10, 'IGCSE', 'Economics', 'Economics · Year 10', 'Economics Y10', '4EC1', 'To be announced', 120000, ['The market system', 'Business economics'], { soon: true }),
      C('ma11', 11, 'IGCSE', 'Maths', 'Mathematics A · Year 11', 'Maths A Y11', '4MA1', 'Rana Aziz', 140000, ['Further algebra', 'Functions', 'Vectors', 'Trigonometry', 'Statistics', 'Full revision'], { tier: 'Higher', exams: '2 timed mocks + chapter tests' }),
      C('bi11', 11, 'IGCSE', 'Biology', 'Biology · Year 11', 'Biology Y11', '4BI1', 'Hiba Salman', 140000, ['Coordination', 'Reproduction', 'Inheritance', 'Ecology', 'Full revision'], { exams: '2 timed mocks + chapter tests' }),
      C('ch11', 11, 'IGCSE', 'Chemistry', 'Chemistry · Year 11', 'Chemistry Y11', '4CH1', 'Ali Kareem', 140000, ['Groups', 'Rates', 'Organic chemistry', 'Full revision'], { exams: '2 timed mocks + chapter tests' }),
      C('ph11', 11, 'IGCSE', 'Physics', 'Physics · Year 11', 'Physics Y11', '4PH1', 'Yousif Adel', 140000, ['Magnetism', 'Radioactivity', 'Astrophysics', 'Full revision'], { exams: '2 timed mocks + chapter tests' }),
      C('p1', 12, 'IAS', 'Maths', 'Pure Mathematics 1', 'P1', 'WMA11/01', 'Omar Khalil', 150000, ['Algebraic expressions', 'Quadratics', 'Equations and inequalities', 'Sketching curves', 'Straight-line graphs', 'Trigonometry', 'Differentiation', 'Integration'], { lessons: 32 }),
      C('p2', 12, 'IAS', 'Maths', 'Pure Mathematics 2', 'P2', 'WMA12/01', 'Sara Haddad', 150000, ['Algebraic methods', 'Circles', 'Exponentials and logarithms', 'Binomial expansion', 'Sequences and series', 'Trigonometric identities', 'Differentiation', 'Integration']),
      C('s1', 12, 'IAS', 'Maths', 'Statistics 1', 'S1', 'WST01/01', 'Lina Farouk', 150000, ['Mathematical modelling', 'Representation of data', 'Probability', 'Correlation and regression', 'Discrete random variables', 'Normal distribution'], { lessons: 22 }),
      C('ch12', 12, 'IAS', 'Chemistry', 'Chemistry Unit 1', 'Chem U1', 'WCH11/01', 'To be announced', 150000, ['Structure, bonding and introduction to organic chemistry'], { soon: true }),
      C('bi12', 12, 'IAS', 'Biology', 'Biology Unit 1', 'Bio U1', 'WBI11/01', 'To be announced', 150000, ['Molecules, diet, transport and health'], { soon: true }),
      C('ph12', 12, 'IAS', 'Physics', 'Physics Unit 1', 'Phys U1', 'WPH11/01', 'To be announced', 150000, ['Mechanics and materials'], { soon: true }),
      C('ec12', 12, 'IAS', 'Economics', 'Economics Unit 1', 'Econ U1', 'WEC11/01', 'To be announced', 150000, ['Markets in action'], { soon: true }),
      C('bs12', 12, 'IAS', 'Business', 'Business Unit 1', 'Bus U1', 'WBS11/01', 'To be announced', 150000, ['Marketing and people'], { soon: true }),
      C('p3', 13, 'IAL', 'Maths', 'Pure Mathematics 3', 'P3', 'WMA13/01', 'Omar Khalil', 150000, ['Algebraic fractions', 'Functions', 'Exponentials and logarithms', 'Trigonometry', 'Differentiation', 'Integration', 'Numerical methods'], { exams: '2 online exams + full unit mock' }),
      C('p4', 13, 'IAL', 'Maths', 'Pure Mathematics 4', 'P4', 'WMA14/01', 'Sara Haddad', 150000, ['Partial fractions', 'Binomial expansion', 'Parametric equations', 'Differentiation', 'Integration', 'Vectors', 'Proof'], { exams: '2 online exams + full unit mock' }),
      C('s2', 13, 'IAL', 'Maths', 'Statistics 2', 'S2', 'WST02/01', 'Lina Farouk', 150000, ['Binomial and Poisson distributions', 'Continuous random variables', 'Continuous distributions', 'Hypothesis testing'], { lessons: 20, exams: '2 online exams + full unit mock' }),
      C('ma11x', 11, 'IGCSE', 'Maths', 'Mathematics A · Exam practice', 'Maths A practice', '4MA1', 'Sara Haddad', 90000, ['Past paper walkthroughs', 'Problem solving', 'Timed mock 1', 'Timed mock 2'], { tier: 'Higher', lessons: 12, has: ['videos', 'digital', 'exams'] }),
      // American curriculum
      C('apcalc', null, 'AP', 'Maths', 'AP Calculus AB', 'AP Calc AB', 'AP Calculus AB', 'Omar Khalil', 160000, ['Limits and continuity', 'Derivatives', 'Applications of derivatives', 'Integrals', 'Differential equations', 'Applications of integrals'], { grade: 12, has: ['videos', 'digital', 'homework', 'exams'] }),
      C('satm', null, 'SAT', 'Maths', 'SAT Math', 'SAT Math', 'Digital SAT', 'Sara Haddad', 140000, ['Algebra', 'Advanced math', 'Problem solving and data', 'Geometry and trigonometry', 'Full practice tests'], { grade: 11, has: ['videos', 'digital', 'exams'] }),
      C('apphys', null, 'AP', 'Physics', 'AP Physics 1', 'AP Phys 1', 'AP Physics 1', 'Yousif Adel', 160000, ['Kinematics', 'Forces', 'Energy', 'Momentum', 'Rotation', 'Oscillations'], { grade: 11, has: ['videos', 'digital', 'homework', 'exams'] }),
      // Iraqi curriculum (ministerial exams)
      C('iqma12', null, 'IQ12', 'Maths', 'Mathematics · 6th preparatory', 'Maths 6th prep', 'Scientific branch', 'Rana Aziz', 100000, ['Complex numbers', 'Conic sections', 'Derivatives', 'Integration', 'Differential equations'], { grade: 12, has: ['videos', 'print', 'exams'] }),
      C('iqph12', null, 'IQ12', 'Physics', 'Physics · 6th preparatory', 'Physics 6th prep', 'Scientific branch', 'Yousif Adel', 100000, ['Capacitors', 'Electromagnetic induction', 'Alternating current', 'Electromagnetic waves', 'Quantum physics'], { grade: 12, has: ['videos', 'print', 'homework'] }),
      C('iqch9', null, 'IQ9', 'Chemistry', 'Chemistry · 3rd intermediate', 'Chem 3rd int.', 'Ministerial exam', 'Ali Kareem', 60000, ['Chemical bonds', 'Acids and bases', 'Salts', 'Carbon chemistry'], { grade: 9, lessons: 0, has: ['print', 'exams'] })
    ];
    const bundles = [
      { id: 'b10', tag: 'Year 10 · IGCSE', title: 'Year 10 Subject Bundle · Mathematics A', units: ['ma10'], price: 110000, extra: 'Includes the Year 10 course with all its worksheets and chapter tests.' },
      { id: 'b11', tag: 'Year 11 · IGCSE', title: 'Year 11 Subject Bundle · Mathematics A', units: ['ma11'], price: 130000, extra: 'Includes the Year 11 course, the revision Study Guide and timed mocks.' },
      { id: 'bfi', tag: 'Years 10–11 · IGCSE', title: 'Full International GCSE Subject Bundle · Mathematics A', units: ['ma10', 'ma11'], price: 230000, extra: 'Year 10 and Year 11 materials for the same subject and specification (4MA1 Higher).' },
      { id: 'b12', tag: 'Year 12 · IAS', title: 'Year 12 IAS Maths with Statistics', units: ['p1', 'p2', 's1'], price: 390000, extra: 'Every unit keeps its own teacher, videos, Study Guide, homework and exams.' },
      { id: 'b13', tag: 'Year 13 · IAL', title: 'Year 13 Maths with Statistics', units: ['p3', 'p4', 's2'], price: 390000, extra: 'Harder mixed-topic practice and full unit mocks for each unit.' },
      { id: 'bfull', tag: 'Years 12–13 · IAL', title: 'Full IAL Maths with Statistics', units: ['p1', 'p2', 'p3', 'p4', 's1', 's2'], price: 740000, extra: 'The complete route, from P1 to S2.' }
    ];
    return { courses, bundles };
  }

  renderVals() {
    const s = this.state;
    const accent = this.props.accent ?? '#23508A';
    const tint = accent + '14';
    const { courses, bundles: B0 } = this.data();
    const byId = {}; courses.forEach((c) => { byId[c.id] = c; });
    const fmt = (n) => this.fmt(n);
    const go = (view, extra) => () => this.setState(Object.assign({ view }, extra || {}));
    const qualName = { IGCSE: 'International GCSE', IAS: 'International AS', IAL: 'International A Level' };

    const course = (c) => {
      const owned = !!s.owned[c.id];
      return Object.assign({}, c, {
        qualLabel: EXAM_LONG[c.qual], yearLabel: gradeLabel(c), tierLabel: c.tier ? ' · ' + c.tier + ' tier' : '',
        access: owned && s.until[c.id] ? 'Until ' + fmtDay(s.until[c.id]) : '1 year from purchase',
        priceLabel: c.soon ? 'Coming soon' : owned ? 'Owned' : fmt(c.price),
        badge: c.soon ? 'Coming soon' : owned ? 'Owned' : c.qual, badgeCls: c.soon ? 'chip o' : owned ? 'chip d' : 'chip a',
        open: go('course', { cid: c.id, ctab: 'lessons', q: s.q })
      });
    };
    const bundle = (b) => {
      const price = Number(s.bp[b.id] ?? b.price);
      const ownedU = b.units.filter((u) => s.owned[u]);
      const credit = ownedU.reduce((a, u) => a + byId[u].price, 0);
      const remain = Math.max(0, price - credit);
      const complete = ownedU.length === b.units.length;
      return Object.assign({}, b, {
        price, credit, remain, complete, sepLabel: fmt(b.units.reduce((a, u) => a + byId[u].price, 0)), cheaper: b.units.reduce((a, u) => a + byId[u].price, 0) > price,
        unitsLabel: b.units.map((u) => byId[u].short).join(' + '),
        priceLabel: fmt(price),
        stateLabel: complete ? 'Complete' : ownedU.length ? ownedU.length + ' of ' + b.units.length + ' owned' : b.units.reduce((a, u) => a + byId[u].price, 0) > price ? 'Save ' + fmt(b.units.reduce((a, u) => a + byId[u].price, 0) - price) : 'Bundle',
        stateCls: complete ? 'chip d' : ownedU.length ? 'chip a' : 'chip',
        ownedLabel: ownedU.length + ' of ' + b.units.length + ' units owned',
        open: go('bundle', { bid: b.id })
      });
    };
    const bundles = B0.map(bundle);
    const bById = {}; bundles.forEach((b) => { bById[b.id] = b; });

    const years = [
      { n: 10, tag: 'International GCSE', qual: 'International GCSE', title: 'Year 10', short: 'Start your topics with lessons, worked examples, worksheets and chapter tests.', blurb: 'International GCSE courses for the topics you are starting. Topic lessons, worked examples in the Study Guide, worksheets and chapter tests.', mats: ['Topic lessons', 'Worked examples in the Study Guide', 'Worksheets', 'Chapter tests'] },
      { n: 11, tag: 'International GCSE', qual: 'International GCSE', title: 'Year 11', short: 'The remaining topics, then full exam revision with timed mocks.', blurb: 'International GCSE courses for the remaining topics and full exam revision. A revision Study Guide, mixed-topic practice, timed mock exams and teacher feedback.', mats: ['Revision Study Guide', 'Mixed-topic practice', 'Timed mock exams', 'Teacher feedback'] },
      { n: 12, tag: 'International AS', qual: 'International AS', title: 'Year 12', short: 'P1, P2 and S1 for Maths with Statistics. One teacher per unit.', blurb: 'IAS courses, starting with P1, P2 and S1 for the Maths with Statistics route. Each unit has its own teacher, videos, Study Guide, homework and exams.', mats: ['Unit videos', 'Unit Study Guide', 'Homework', 'Online exams'] },
      { n: 13, tag: 'International A Level', qual: 'International A Level', title: 'Year 13', short: 'P3, P4 and S2, with harder mixed practice and full unit mocks.', blurb: 'IAL courses, starting with P3, P4 and S2 for students continuing Maths with Statistics. Harder mixed-topic practice and full unit mocks.', mats: ['Harder mixed-topic practice', 'Full unit mocks', 'Homework', 'Online exams'] }
    ].map((y) => Object.assign(y, {
      count: courses.filter((c) => c.year === y.n && !c.soon).length + ' courses' + (courses.some((c) => c.year === y.n && c.soon) ? ' · ' + courses.filter((c) => c.year === y.n && c.soon).length + ' coming soon' : ''),
      go: go('year', { year: y.n }), cls: s.year === y.n ? 'on' : ''
    }));
    const cy = years.find((y) => y.n === s.year);

    const qm = (c) => { const q = s.q.trim().toLowerCase().replace(/\s+/g, ''); if (!q) return true; return (c.title + c.short + c.code + c.subject + c.teacher).toLowerCase().replace(/\s+/g, '').includes(q); };
    const yearCourses = courses.filter((c) => c.year === s.year && qm(c)).map(course);
    const allShown = courses.filter((c) => (s.fy === 'All' || 'Year ' + c.year === s.fy) && qm(c)).map(course);

    // Navigation
    const isStudent = s.role === 'student';
    const enrolled = Object.keys(s.owned).length > 0;
    const navDefs = isStudent
      ? [['Home', 'home'], ['Courses', 'courses'], ['Bundles', 'bundles'], ['My courses', 'mycourses']].concat(enrolled ? [['Class', 'class']] : [])
      : s.role === 'teacher' ? [['Teacher dashboard', 'teacher'], ['Class', 'class']] : s.role === 'follow' ? [['Follow-up queue', 'follow']] : [['Admin', 'admin']];
    const viewGroup = { course: 'courses', tutor: 'courses', bundle: 'bundles', checkout: 'courses', paid: 'mycourses', lesson: 'mycourses', tools: 'mycourses', my: 'mycourses' };
    const curNav = viewGroup[s.view] || s.view;
    const navs = navDefs.map(([label, v]) => ({ label, cls: curNav === v ? 'on' : '', go: go(v) }));
    const icons = { home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', year: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z', sections: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M15.5 8.5l-2 5-5 2 2-5z', courses: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M4 21V5', class: 'M4 5h16v11H9l-5 4z M8 9h8 M8 12h5', teacher: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z', my: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 3.6-7 8-7s8 3 8 7', bundles: 'M12 3l9 4.5-9 4.5-9-4.5z M3 12l9 4.5 9-4.5 M3 16.5l9 4.5 9-4.5' };
    icons.mycourses = icons.my || icons.courses; icons.bundles = icons.bundles || icons.courses;
    const mtabs = (isStudent ? [['Home', 'home'], ['Courses', 'courses'], ['My courses', 'mycourses']].concat(Object.keys(s.owned).length ? [['Class', 'class']] : [], [['Bundles', 'bundles']]) : s.role === 'teacher' ? [['Dashboard', 'teacher'], ['Class', 'class']] : []).map(([label, v]) => ({ label, icon: icons[v], cls: curNav === v ? 'on' : '', go: go(v) }));
    const roles = [['Student', 'student', 'home'], ['Teacher', 'teacher', 'teacher'], ['Follow-up', 'follow', 'follow'], ['Admin', 'admin', 'admin']].map(([label, r, v]) => ({ label, cls: s.role === r ? 'on' : '', go: () => this.state.account && this.state.account.role === 'admin' && this.setState({ role: r, view: v }) }));

    // Course page
    const cc = course(byId[s.cid]);
    const owned = !!s.owned[cc.id];
    const hasIP = !!s.ip[cc.id];
    const lessonNames = cc.id === 'p1'
      ? ['Algebraic expressions', 'Quadratics', 'Equations and inequalities', 'Sketching curves', 'Differentiating xⁿ', 'Integration']
      : cc.topics.slice(0, 6);
    const lessonList = lessonNames.map((t, i) => {
      const p1 = cc.id === 'p1';
      const n = i + 1;
      const playable = p1 && n === 5;
      const done = p1 && n < 5;
      return { n, title: t, meta: p1 ? (n === 5 ? '09:30 · Study Guide pp.22–26' : (done ? 'Watched' : 'Study Guide pp.' + (n * 5 + 1) + '–' + (n * 5 + 5))) : 'Study Guide chapter ' + n, playable, static: !playable, cta: s.t > 226 ? 'Continue ' + this.mmss(s.t) : 'Play', status: done ? 'Watched' : 'Not started', stCls: done ? 'chip d' : 'chip' };
    });
    const c0 = Object.assign({}, cc, {
      isOwned: owned, notOwned: !owned, canBuy: !owned && !s.expired[cc.id] && !cc.soon, isExpired: !owned && !!s.expired[cc.id],
      untilText: owned ? 'Access until ' + fmtDay(s.until[cc.id]) : '', endedText: s.expired[cc.id] ? 'Your access ended on ' + fmtDay(s.expired[cc.id]) + '.' : '',
      extendLabel: (owned ? 'Extend 1 more year · ' : 'Renew for 1 year · ') + fmt(extendPrice(cc)), extend: () => this.setState({ cart: [{ kind: 'extend', id: cc.id, ip: {} }], view: 'checkout' }), isSoon: cc.soon, hasFree: cc.id === 'p1',
      priceText: fmt(cc.price), lessonList,
      ipLabel: owned ? (hasIP ? 'Added' : 'Not added · IQD 50,000') : 'Optional · IQD 50,000',
      noIP: !hasIP, hasIP,
      includes: includesText(cc),
      inBundles: bundles.filter((b) => b.units.includes(cc.id)),
      buy: () => this.setState({ cart: [{ kind: 'course', id: cc.id, ip: {} }], view: 'checkout' }),
      addIP: () => this.setState({ cart: [{ kind: 'ip', id: cc.id, ip: { [cc.id]: true } }], view: 'checkout' }),
      backYear: go('courses')
    });
    const ctabs = courseTabs(cc).map(([label, v]) => ({ label, cls: s.ctab === v ? 'on' : '', go: this.set({ ctab: v }) }));

    // Homework
    const stMap = { due: ['Due', 'chip a'], submitted: ['Submitted', 'chip'], returned: ['Returned · try again', 'chip o'], marked: ['Marked', 'chip d'] };
    const isP1 = cc.id === 'p1';
    const hwAll = s.hw.filter((h) => (h.course || 'p1') === cc.id);
    const upd = (id, o) => this.setState({ hw: this.state.hw.map((h) => h.id === id ? Object.assign({}, h, o) : h) });
    const hwDecor = (h) => Object.assign({}, h, {
      stLabel: h.status === 'marked' ? 'Marked ' + h.mark + '/10' : stMap[h.status][0], stCls: stMap[h.status][1],
      open: this.set({ hwOpen: h.id }), hasFb: !!h.fb && h.status !== 'due',
      canSubmit: h.status === 'due' || h.status === 'returned', isSubmitted: h.status === 'submitted',
      filesLabel: h.files.length ? 'Attached: ' + h.files.join(', ') : 'No files attached',
      onAns: (e) => upd(h.id, { answer: e.target.value }),
      onFiles: (e) => upd(h.id, { files: Array.from(e.target.files || []).map((f) => f.name) }),
      submit: () => upd(h.id, { status: 'submitted' })
    });
    const hwF = { All: null, Due: 'due', Submitted: 'submitted', Returned: 'returned', Marked: 'marked' };
    const hwShown = hwAll.filter((h) => !hwF[s.hwFilter] || h.status === hwF[s.hwFilter]).map(hwDecor);
    const hSel = hwAll.find((h) => h.id === s.hwOpen);
    const h0 = hSel ? hwDecor(hSel) : {};
    const helpOpts = ['Lesson 5 at ' + this.mmss(s.t), 'Study Guide p.24 · Q6'];

    // Exam
    const q1 = [['A', '15x² − 4', true], ['B', '15x² − 4x', false], ['C', '5x² − 4', false], ['D', '15x³ − 4', false]];
    const q2 = [['A', '2x³ + c', true], ['B', '12x + c', false], ['C', '3x³ + c', false], ['D', '2x³', false]];
    const mkOpts = (arr, key) => arr.map(([k, t]) => ({ k, t, cls: s[key] === k ? 'opt sel' : 'opt', pick: () => this.setState({ [key]: k, exSaved: 'Saved just now' }) }));
    const m1 = s.a1 === 'A' ? 2 : 0, m2 = s.a2 === 'A' ? 2 : 0;
    const m3 = Number(s.mk.q3) || 0, m4 = Number(s.mk.q4) || 0;
    const diff = m1 + m3, integ = m2 + m4, total = diff + integ;
    const res = {
      total, pct: Math.round(total / 14 * 100) + '%',
      rows: [['Q1', 'Differentiation', m1, 2], ['Q2', 'Integration', m2, 2], ['Q3', 'Differentiation', m3, 6], ['Q4', 'Integration', m4, 4]].map(([q, topic, m, mx]) => ({ q, topic, score: m + '/' + mx })),
      topics: [['Differentiation', diff, 8], ['Integration', integ, 6]].map(([name, a, b]) => ({ name, score: a + '/' + b, w: Math.round(a / b * 100) + '%' })),
      fix: 'You got ' + diff + '/8 in Differentiation and ' + integ + '/6 in Integration. Watch the explanation at 06:40, do questions 4–6 on Study Guide page 31 and take the 5-minute recheck.'
    };
    const examMeta = { ready: 'Ready · 20 minutes', running: 'In progress · ' + this.mmss(s.exLeft) + ' left', submitted: 'Submitted · awaiting marking', marked: 'Marked · ' + total + '/14' }[s.exStatus];

    // In-person sessions
    const dates = [['19dec', 'Sat 19 Dec 2026'], ['2jan', 'Sat 2 Jan 2027'], ['16jan', 'Sat 16 Jan 2027'], ['30jan', 'Sat 30 Jan 2027']];
    const sessions = dates.map(([id, date]) => {
      const key = cc.id + '-' + id; const booked = !!s.book[key]; const full = id === '2jan';
      const rec = s.staff[key];
      return { date, time: '10:00–12:00', place: '[Academy address], Hall A', status: booked ? 'Booked' : full ? 'Full' : 'Available', stCls: booked ? 'chip d' : full ? 'chip o' : 'chip', canBook: !booked && !full, book: () => this.setState({ book: Object.assign({}, this.state.book, { [key]: true }) }), hasRec: !!rec, rec: rec ? 'Attended · ' + rec + '/40' : '' };
    });

    // Progress
    const marked = hwAll.filter((h) => h.status === 'marked');
    const ipRec = Object.keys(s.staff).filter((k) => k.startsWith(cc.id + '-'));
    const prog = {
      hw: marked.length ? marked.map((h) => h.mark + '/10').join(' · ') : '—',
      ex: isP1 && s.exStatus === 'marked' ? total + '/14' : '—',
      ip: ipRec.length ? s.staff[ipRec[0]] + '/40' : '—',
      topics: (isP1 && s.exStatus === 'marked' ? [['Differentiation', diff, 8], ['Integration', integ, 6]] : [['Quadratics', 9, 10], ['Differentiation', 0, 8]]).map(([name, a, b]) => ({ name, score: a + '/' + b, w: Math.round(a / b * 100) + '%' }))
    };

    // Bundle page
    const bb = bById[s.bid];
    const b0 = Object.assign({}, bb, {
      priceText: fmt(bb.price), creditText: bb.credit ? '− ' + fmt(bb.credit) : 'IQD 0', remainText: fmt(bb.remain),
      sepText: fmt(bb.units.reduce((a, u) => a + byId[u].price, 0)), canBuy: !bb.complete,
      buyLabel: bb.credit ? 'Upgrade for ' + fmt(bb.remain) : 'Buy bundle',
      buy: () => this.setState({ cart: [{ kind: 'bundle', id: bb.id, ip: {} }], view: 'checkout' }),
      units: bb.units.map((u) => course(byId[u]))
    });

    // Checkout
    const cart = s.cart;
    const cartRows = cart.map((it, i) => {
      const ext = it.kind === 'extend';
      const ids = ext ? [] : it.kind === 'bundle' ? bById[it.id].units : [it.id];
      const base = it.kind === 'bundle' ? bById[it.id].remain : it.kind === 'ip' ? 0 : ext ? extendPrice(byId[it.id]) : byId[it.id].price;
      if (ext) {
        const from = Math.max(Date.now(), s.until[it.id] || s.expired[it.id] || 0);
        return { title: (s.owned[it.id] ? 'Extend access · ' : 'Renew access · ') + byId[it.id].title, sub: 'One more year, until ' + fmtDay(from + YEAR_MS), priceText: fmt(base), remove: () => this.setState({ cart: this.state.cart.filter((_, j) => j !== i) }), ipRows: [], base, ipCount: 0 };
      }
      return {
        title: it.kind === 'bundle' ? bById[it.id].title : it.kind === 'ip' ? 'In-person exams · ' + byId[it.id].short : byId[it.id].title + ' (' + byId[it.id].code + ')',
        sub: it.kind === 'bundle' ? (bById[it.id].credit ? 'Credit applied for units you own' : bById[it.id].unitsLabel) : it.kind === 'ip' ? 'Add-on for a course you own' : 'One-time payment · 1 year of access',
        priceText: it.kind === 'ip' ? '' : fmt(base),
        remove: () => this.setState({ cart: this.state.cart.filter((_, j) => j !== i) }),
        ipRows: ids.filter((u) => !s.ip[u]).map((u) => {
          const on = !!it.ip[u];
          return { short: byId[u].short, note: 'Academy practice assessments every two weeks', on: on ? 'true' : 'false', swCls: on ? 'sw on' : 'sw', toggle: () => this.setState({ cart: this.state.cart.map((c2, j) => j === i ? Object.assign({}, c2, { ip: Object.assign({}, c2.ip, { [u]: !c2.ip[u] }) }) : c2) }) };
        }),
        base, ipCount: Object.values(it.ip).filter(Boolean).length
      };
    });
    const sub = cartRows.reduce((a, r) => a + r.base, 0);
    const ipN = cartRows.reduce((a, r) => a + r.ipCount, 0);
    const cartTotal = sub + ipN * 50000;
    const onlyExtend = cart.length > 0 && cart.every((it) => it.kind === 'extend');
    const pay = () => {
      const st = this.state; const now = Date.now(); const own = Object.assign({}, st.owned); const until = Object.assign({}, st.until); const expired = Object.assign({}, st.expired); const ip = Object.assign({}, st.ip); const names = []; const purch = st.purchases.slice();
      st.cart.forEach((it) => {
        const ids = it.kind === 'bundle' ? bById[it.id].units : [it.id];
        if (it.kind === 'extend') { until[it.id] = Math.max(now, until[it.id] || 0) + YEAR_MS; own[it.id] = true; delete expired[it.id]; }
        else if (it.kind !== 'ip') ids.forEach((u) => { if (!own[u]) until[u] = now + YEAR_MS; own[u] = true; delete expired[u]; });
        Object.keys(it.ip).forEach((u) => { if (it.ip[u]) ip[u] = true; });
        const label = it.kind === 'extend' ? 'One more year · ' + byId[it.id].short : it.kind === 'bundle' ? bById[it.id].title : it.kind === 'ip' ? 'In-person add-on · ' + byId[it.id].short : byId[it.id].short;
        names.push(label);
        purch.push({ who: 'Demo Student', item: label, ip: Object.keys(it.ip).filter((u) => it.ip[u]).map((u) => byId[u].short).join(', ') || '—', paid: 'Demo' });
      });
      this.setState({ owned: own, until, expired, ip, cart: [], view: 'paid', purchases: purch, lastPaid: names.join(', '), cid: st.cart[0] && st.cart[0].kind !== 'bundle' ? st.cart[0].id : st.cid, lessonFree: false });
    };

    // Lesson
    const t = s.t;
    const caption = t < 240 ? '“So the rule is: multiply by the power, then reduce the power by one.”' : t <= 252 && !s.qDone ? '“Now go to page 24 in the Study Guide and solve Question 6.”' : t < 400 ? '“Let’s go through it: 3 × 4 gives 12x³, −2 × 2 gives −4x, and the 5 disappears.”' : '“Next, we’ll use this to find the gradient at a point.”';
    const board = t < 252 ? 'd/dx (axⁿ) = anxⁿ⁻¹' : s.qDone ? 'dy/dx = 12x³ − 4x' : 'Study Guide p.24 · Q6';
    const lqOpts = [['A', '12x³ − 4x'], ['B', '12x³ − 4x + 5'], ['C', '3x³ − 2x'], ['D', '12x⁴ − 4x²']].map(([k, tt]) => {
      let cls = 'opt';
      if (s.qChecked) cls = k === 'A' ? 'opt right' : (s.qPick === k ? 'opt wrong' : 'opt');
      else if (s.qPick === k) cls = 'opt sel';
      return { k, t: tt, cls, pick: () => { if (!this.state.qChecked) this.setState({ qPick: k }); } };
    });
    const openLessonFn = (free) => () => this.setState(free ? { view: 'lesson', lessonFree: true, cid: 'p1' } : { view: 'course', cid: 'p1', ctab: 'lessons', lessonSel: Object.assign({}, this.state.lessonSel, { p1: 4 }) });

    // Student dashboard
    const ownedIds = Object.keys(s.owned);
    const nh = s.hw.find((h) => h.status === 'due' || h.status === 'returned');
    const myCourses = ownedIds.map((id) => {
      const c = course(byId[id]);
      const pr = id === 'p1' ? 62 : 8;
      return Object.assign(c, { prog: pr + '%', progLabel: id === 'p1' ? '4 of 6 lessons · Lesson 5 at ' + this.mmss(s.t) : 'Just started', ipLabel: s.ip[id] ? 'In-person added' : 'Online', ipCls: s.ip[id] ? 'chip d' : 'chip' });
    });
    const myBundles = bundles.filter((b) => b.units.some((u) => s.owned[u]));
    const myBookings = Object.keys(s.book).map((k) => { const [cid, d] = k.split('-'); return { label: byId[cid].short + ' · ' + dates.find((x) => x[0] === d)[1] }; });
    const fixText = s.exStatus === 'marked' ? res.fix : s.exStatus === 'submitted' ? 'Your P1 chapter test is with your teacher. Meanwhile, finish Lesson 5 and Study Guide p.24.' : 'Finish Lesson 5 (Differentiating xⁿ) and solve Study Guide p.24 Q6 before the chapter test.';

    // Teacher
    const subs = [];
    if (s.exStatus === 'submitted') subs.push({ title: 'Online exam · Chapter test', who: 'Demo Student · P1', st: 'To mark', cls: 'chip a', open: this.set({ rev: 'exam' }) });
    s.hw.filter((h) => h.status === 'submitted').forEach((h) => subs.push({ title: 'Homework · ' + h.title, who: 'Demo Student · P1', st: 'To mark', cls: 'chip a', open: this.set({ rev: h.id }) }));
    subs.push({ title: 'Homework · Quadratics', who: 'Sample student · P1', st: 'Marked', cls: 'chip d', open: this.set({ rev: null }) });
    const revRows = [
      { q: 'Q1', topic: 'Differentiation', max: 2, val: m1, ans: 'MCQ: ' + (s.a1 || 'no answer') + (s.a1 === 'A' ? ' · correct (auto-marked)' : ' · incorrect (auto-marked)'), set: () => {} },
      { q: 'Q2', topic: 'Integration', max: 2, val: m2, ans: 'MCQ: ' + (s.a2 || 'no answer') + (s.a2 === 'A' ? ' · correct (auto-marked)' : ' · incorrect (auto-marked)'), set: () => {} },
      { q: 'Q3', topic: 'Differentiation', max: 6, val: s.mk.q3, ans: s.a3 || 'No written answer.', set: (e) => this.setState({ mk: Object.assign({}, this.state.mk, { q3: e.target.value }) }) },
      { q: 'Q4', topic: 'Integration', max: 4, val: s.mk.q4, ans: s.a4.length ? 'Attachment: ' + s.a4.join(', ') : 'No upload.', set: (e) => this.setState({ mk: Object.assign({}, this.state.mk, { q4: e.target.value }) }) }
    ];
    const rhSrc = s.hw.find((h) => h.id === s.rev);
    const rh = rhSrc ? {
      title: rhSrc.title, answer: rhSrc.answer || 'No typed answer.', filesLabel: rhSrc.files.length ? 'Attachments: ' + rhSrc.files.join(', ') : 'No attachments',
      mark: rhSrc.mark, fb: rhSrc.fb,
      setMark: (e) => upd(rhSrc.id, { mark: e.target.value }), setFb: (e) => upd(rhSrc.id, { fb: e.target.value }),
      publish: () => { upd(rhSrc.id, { status: 'marked', mark: rhSrc.mark || '8', fb: rhSrc.fb || 'Well done.' }); this.setState({ rev: null }); },
      redo: () => { upd(rhSrc.id, { status: 'returned', fb: rhSrc.fb || 'Please redo Q3 and show each step.' }); this.setState({ rev: null }); }
    } : {};
    const nhState = s.nh;
    const nhObj = {
      title: nhState.title, due: nhState.due, page: nhState.page, lesson: nhState.lesson,
      onTitle: (e) => this.setState({ nh: Object.assign({}, this.state.nh, { title: e.target.value }) }),
      onDue: (e) => this.setState({ nh: Object.assign({}, this.state.nh, { due: e.target.value }) }),
      onPage: (e) => this.setState({ nh: Object.assign({}, this.state.nh, { page: e.target.value }) }),
      onLesson: (e) => this.setState({ nh: Object.assign({}, this.state.nh, { lesson: e.target.value }) }),
      post: () => { const n = this.state.nh; this.setState({ hw: [{ id: 'hw' + Date.now(), title: n.title, due: n.due, lesson: n.lesson, page: 'Study Guide ' + n.page, status: 'due', answer: '', files: [], mark: '', fb: '' }].concat(this.state.hw), nhPosted: true }); },
      status: s.nhPosted ? 'Posted · students see it on the P1 Homework page' : ''
    };

    // Follow-up
    const fuItems = [{ id: 'f1', type: 'Missed exam', cls: 'chip o', who: 'Sample student · S1', detail: 'Missed the S1 chapter test on Tue 8 Dec' }];
    if (s.exStatus === 'marked' && integ < 4) fuItems.unshift({ id: 'f2', type: 'Repeated mistakes', cls: 'chip a', who: 'Demo Student · P1', detail: 'Integration ' + integ + '/6 in the chapter test — same error as Quadratics HW', demo: true });
    if (s.helpSent) fuItems.unshift({ id: 'f3', type: 'Unanswered question', cls: 'chip a', who: 'Demo Student · P1', detail: 'From ' + helpOpts[s.helpSrc] + ': “' + (s.helpText || 'I don’t understand this step') + '”', demo: true });
    fuItems.push({ id: 'f4', type: 'Homework issue', cls: 'chip', who: 'Sample student · P2', detail: 'Two homeworks overdue' });
    const fuQueue = fuItems.map((f) => {
      const done = s.fu[f.id];
      const act = (label, task) => ({ label, go: () => this.setState({ fu: Object.assign({}, this.state.fu, { [f.id]: label }), tasks: f.demo && task ? this.state.tasks.concat([task]) : this.state.tasks }) });
      return Object.assign({}, f, { open: !done, closed: !!done, done: done || '', actions: [act('Assign video', 'Watch P1 Lesson 6 at 06:40'), act('Assign Study Guide', 'Study Guide p.31 · Q4–6'), act('Assign recheck', '5-minute recheck · Integration'), act('Send to teacher', null)] });
    });

    // Admin
    const adminBookings = Object.keys(s.book).map((k) => { const [cid, d] = k.split('-'); const saved = s.staff[k]; return { course: byId[cid].short, date: dates.find((x) => x[0] === d)[1], mark: s.staffDraft[k] ?? (saved || ''), setMark: (e) => this.setState({ staffDraft: Object.assign({}, this.state.staffDraft, { [k]: e.target.value }) }), save: () => this.setState({ staff: Object.assign({}, this.state.staff, { [k]: this.state.staffDraft[k] || saved || '0' }) }), saveLabel: saved ? 'Saved' : 'Mark attended' }; });

    // Tools
    const toolTabs = [['My Mistakes', 'mistakes'], ['Exam Planner', 'planner'], ['Resit Mode', 'resit'], ['Where did I lose the mark?', 'where'], ['Arabic support', 'arabic'], ['Parent updates', 'parent']].map(([label, v]) => ({ label, cls: s.tool === v ? 'on' : '', go: this.set({ tool: v }) }));
    const mistakes = [];
    if (s.exStatus === 'marked' && m2 < 2) mistakes.push({ q: 'Q2 · Find ∫ 6x² dx', src: 'P1 chapter test', topic: 'Integration' });
    if (s.exStatus === 'marked' && m4 < 4) mistakes.push({ q: 'Q4 · Find ∫ (4x³ − 2/x²) dx', src: 'P1 chapter test', topic: 'Integration' });
    mistakes.push({ q: 'Q4 · Solve −2x < 6', src: 'Homework · Equations and inequalities', topic: 'Inequalities' });
    const freshOpts = [['A', 'x³ + 4x + c'], ['B', '6x + c'], ['C', 'x³ + 4 + c']].map(([k, tt]) => ({ k, t: tt, cls: s.fresh ? (k === 'A' ? 'opt right' : s.fresh === k ? 'opt wrong' : 'opt') : 'opt', pick: () => this.setState({ fresh: k }) }));
    const sittings = ['January 2027', 'May/June 2027', 'October 2027'].map((x) => ({ label: x, cls: s.sitting === x ? 'on' : '', go: this.set({ sitting: x }) }));
    const weeksN = { 'January 2027': 5, 'May/June 2027': 8, 'October 2027': 8 }[s.sitting];
    const planTasks = ['Lessons 5–6 · Differentiation and Integration · Homework 4', 'Study Guide ch.7 mixed practice · online chapter test', 'Trigonometry lessons · worksheet 5', 'Straight-line graphs · homework 5', 'Mixed-topic practice · My Mistakes review', 'Timed paper 1 · teacher feedback', 'Timed paper 2 · fix weakest topic', 'Final revision · in-person mock'];
    const plan = planTasks.slice(planTasks.length - weeksN).map((task, i) => ({ wk: 'Week ' + (i + 1), task }));
    const diagRows = [['Integration', 'Revise first', 'chip a'], ['Equations and inequalities', 'Revise', 'chip'], ['Trigonometry', 'Revise', 'chip'], ['Quadratics', 'Secure', 'chip d']].map(([ch, lvl, cls], i) => ({ n: i + 1, ch, lvl, cls }));
    const wlL = [['1', '= ∫ (4x³ − 2x⁻²) dx'], ['2', '= 4x⁴/4 − 2x⁻³/(−3) + c'], ['3', '= x⁴ + (2/3)x⁻³ + c'], ['4', '= x⁴ + 2/(3x³) + c']];
    const wlLines = wlL.map(([k, tt]) => ({ k, t: tt, cls: s.wl ? (k === '2' ? 'opt right' : s.wl === k ? 'opt wrong' : 'opt') : 'opt', pick: () => this.setState({ wl: k }) }));
    const glossary = [['Differentiate', 'اشتقاق'], ['Integrate', 'تكامل'], ['Gradient', 'الميل'], ['Stationary point', 'نقطة ثابتة'], ['Probability', 'احتمال'], ['Mean', 'الوسط الحسابي']].map(([en, ar]) => ({ en, ar }));

    const sm = (arr, key) => arr.map(([label, v]) => ({ label, cls: s[key] === v ? 'on' : '', go: this.set({ [key]: v }) }));
    const tracks = {
      Medical: { name: 'Medical', blurb: 'Chemistry, Biology and Maths with Statistics.', subjects: [['Chemistry', 'Core'], ['Biology', 'Core'], ['Maths', 'Core']] },
      Engineering: { name: 'Engineering', blurb: 'Physics and Maths with Statistics, with Chemistry or Business as options to explore.', subjects: [['Physics', 'Core'], ['Maths', 'Core'], ['Chemistry', 'Option'], ['Business', 'Option']] },
      Business: { name: 'Business', blurb: 'Economics, Business and Maths with Statistics.', subjects: [['Economics', 'Core'], ['Business', 'Core'], ['Maths', 'Core']] }
    };
    const tr = tracks[s.track];
    const trackRows = tr.subjects.map(([sub, kind]) => {
      const items = courses.filter((c) => c.subject === sub && c.year === s.secYear).map(course);
      return { subject: sub === 'Maths' ? (s.secYear >= 12 ? 'Maths with Statistics' : 'Mathematics A') : sub, tag: kind === 'Core' ? 'Core subject' : 'Option to explore', tagCls: kind === 'Core' ? 'chip a' : 'chip o', items, has: items.length > 0, none: items.length === 0 };
    });
    const quals = [['International GCSE', 'Years 10–11', 'IGCSE'], ['International AS', 'Year 12', 'IAS'], ['International A Level', 'Year 13', 'IAL']].map(([name, yrs, k]) => ({ name, years: yrs, items: courses.filter((c) => c.qual === k).map((c) => Object.assign(course(c), { badgeCls: c.soon ? 'chip o' : 'chip' })) }));

    const teachers = TEACHERS;
    const achievements = [['A*', 'IAL Mathematics', 'Year 13 student · June'], ['A', 'IAS Statistics 1', 'Resit student · January'], ['9', 'IGCSE Mathematics A', 'Year 11 student · June'], ['8', 'IGCSE Biology', 'Year 11 student · June']].map(([grade, subject, who]) => ({ grade, subject, who }));

    return {
      courses_live: courses.filter((c) => !c.soon).length, accent, tint, navs, mtabs, roles, years, cy, yearTabs: years, featured: ['p1', 's1', 'ma10', 'bi11'].map((id) => course(byId[id])),
      homeBundles: ['b12', 'b13', 'bfull'].map((id) => bById[id]), bundles, teachers, achievements,
      isBundles: s.view === 'bundles',
      isHome: s.view === 'home', isYear: s.view === 'year', isSections: s.view === 'sections', isCourses: s.view === 'courses', isCourse: s.view === 'course', isBundle: s.view === 'bundle', isLesson: s.view === 'lesson', isCheckout: s.view === 'checkout', isPaid: s.view === 'paid', isMy: s.view === 'my', isTools: s.view === 'tools', isTeacher: s.view === 'teacher', isFollow: s.view === 'follow', isAdmin: s.view === 'admin',
      goHome: go('home'), goCourses: go('courses'), goMy: go('my'), goTools: go('tools'),
      openFree: openLessonFn(!s.owned.p1), openLesson: openLessonFn(false),
      openHw: go('course', { cid: 'p1', ctab: 'homework', hwOpen: nh ? nh.id : s.hwOpen }), openExam: go('course', { cid: 'p1', ctab: 'exams' }),
      buyP1: () => this.setState({ cart: [{ kind: 'course', id: 'p1', ip: {} }], view: 'checkout' }),
      q: s.q, onQ: (e) => this.setState({ q: e.target.value }),
      yearCourses, noYearCourses: yearCourses.length === 0, allShown, noneShown: allShown.length === 0,
      filterTabs: ['All', 'Year 10', 'Year 11', 'Year 12', 'Year 13'].map((f) => ({ label: f, cls: s.fy === f ? 'on' : '', go: this.set({ fy: f }) })),
      secModes: sm([['By year', 'year'], ['By qualification', 'qual'], ['University track', 'track']], 'secMode'),
      secIsYear: s.secMode === 'year', secIsQual: s.secMode === 'qual', secIsTrack: s.secMode === 'track',
      trackTabs: sm([['Medical', 'Medical'], ['Engineering', 'Engineering'], ['Business', 'Business']], 'track'),
      secYearTabs: sm([['Year 10', 10], ['Year 11', 11], ['Year 12', 12], ['Year 13', 13]], 'secYear'),
      track: tr, trackRows, quals,
      c0, ctabs, tabLessons: s.ctab === 'lessons' && courseTabs(cc).some(([, v]) => v === 'lessons'), tabMalzama: s.ctab === 'malzama' || (s.ctab === 'lessons' && !courseTabs(cc).some(([, v]) => v === 'lessons')), tabHomework: s.ctab === 'homework', tabExams: s.ctab === 'exams', tabInperson: s.ctab === 'inperson', tabProgress: s.ctab === 'progress',
      hwEmpty: hwAll.length === 0, hwHas: hwAll.length > 0, hwShown, hwSel: !!hSel, hwNoSel: !hSel, h0,
      hwFilters: Object.keys(hwF).map((f) => ({ label: f, cls: s.hwFilter === f ? 'on' : '', go: this.set({ hwFilter: f }) })),
      helpSrcs: helpOpts.map((label, i) => ({ label, cls: s.helpSrc === i ? 'on' : '', go: this.set({ helpSrc: i }) })),
      helpText: s.helpText, onHelp: (e) => this.setState({ helpText: e.target.value }),
      sendHelp: this.set({ helpSent: true }), helpStatus: s.helpSent ? 'Sent to the follow-up team' : '',
      examNA: !isP1, examReady: isP1 && s.exStatus === 'ready', examRunning: isP1 && s.exStatus === 'running', examSubmitted: isP1 && s.exStatus === 'submitted', examMarked: isP1 && s.exStatus === 'marked',
      startExam: this.set({ exStatus: 'running', exLeft: 1200 }), exClock: this.mmss(s.exLeft), exSaved: s.exSaved,
      q1opts: mkOpts(q1, 'a1'), q2opts: mkOpts(q2, 'a2'), a3: s.a3, onA3: (e) => this.setState({ a3: e.target.value, exSaved: 'Saved just now' }),
      onA4: (e) => this.setState({ a4: Array.from(e.target.files || []).map((f) => f.name), exSaved: 'Saved just now' }), a4Label: s.a4.length ? 'Attached: ' + s.a4.join(', ') : 'No file attached',
      askSubmit: this.set({ exConfirm: true }), cancelSubmit: this.set({ exConfirm: false }), exConfirm: s.exConfirm,
      confirmText: 'You answered ' + [s.a1, s.a2, s.a3, s.a4.length ? 1 : ''].filter(Boolean).length + ' of 4 questions. Once submitted, your attempt goes to Omar Khalil for marking.',
      submitExam: this.set({ exStatus: 'submitted', exConfirm: false, rev: 'exam' }),
      res, exFb: s.exFb, onExFb: (e) => this.setState({ exFb: e.target.value }), startRecheck: this.set({ view: 'tools', tool: 'mistakes' }),
      sessions, prog, b0,
      cartRows, cartEmpty: cart.length === 0, cartTotalText: fmt(cartTotal),
      onlyExtend, sumRows: onlyExtend ? [{ l: 'Extra year of access', v: fmt(sub) }] : [{ l: 'Courses and bundles', v: fmt(sub) }, { l: 'In-person add-ons × ' + ipN, v: fmt(ipN * 50000) }, { l: 'Study Guide', v: s.delivery === 'pickup' ? 'Pick up · free' : 'Delivery · fee on arrival' }],
      deliveryTabs: sm([['Pick up at the academy', 'pickup'], ['Home delivery', 'delivery']], 'delivery'),
      deliveryNote: s.delivery === 'pickup' ? 'Collect your printed Study Guide from [Academy address] — bring your order number.' : 'Delivered to your address within [delivery time]. The delivery fee is paid on arrival.',
      pay, paidText: 'You now own: ' + s.lastPaid + '. You can find it in My learning.',
      lessonEyebrow: s.lessonFree ? 'Free lesson · P1 · Pure Mathematics 1' : 'P1 · Pure Mathematics 1', lessonIsFree: s.lessonFree && !s.owned.p1, c0teacher: 'Omar Khalil',
      vidState: s.playing ? 'Playing' : s.qShown && !s.qDone ? 'Paused · question' : 'Paused', caption, board,
      playing: s.playing, notPlaying: !s.playing, playLabel: s.playing ? 'Pause' : 'Play',
      togglePlay: () => { const st = this.state; if (st.qShown && !st.qDone) return; this.setState({ playing: !st.playing, t: st.t >= 570 ? 226 : st.t }); },
      vidPct: Math.round(t / 570 * 100) + '%', tLabel: this.mmss(t), 
      qShown: s.qShown, lq: lqOpts, lqFeedback: s.qChecked, lqNoPick: !s.qPick || s.qChecked, lqVerdict: s.qPick === 'A' ? 'Correct.' : 'Not quite — the answer is A.',
      checkLq: this.set({ qChecked: true }), resume: this.set({ qDone: true, qShown: false, playing: true }),
      myEmpty: ownedIds.length === 0, myHas: ownedIds.length > 0, live: s.live,
      nextHw: nh ? { title: nh.title, meta: 'Due ' + nh.due + ' · P1' } : { title: 'All caught up', meta: 'No homework due' },
      examMeta, fixText, tasks: s.tasks, hasTasks: s.tasks.length > 0, myCourses, myBundles, myBookings, hasBookings: myBookings.length > 0,
      toolTabs, tMistakes: s.tool === 'mistakes', tPlanner: s.tool === 'planner', tResit: s.tool === 'resit', tWhere: s.tool === 'where', tArabic: s.tool === 'arabic', tParent: s.tool === 'parent',
      mistakes, freshOpts, freshFb: s.fresh ? (s.fresh === 'A' ? 'Correct — raise each power by one and divide: x³ + 4x + c.' : 'Not quite. ∫3x² dx = x³ and ∫4 dx = 4x, so the answer is x³ + 4x + c.') : 'Answer to see feedback.',
      sittings, plan, diag: s.diag, diagLabel: s.diag ? 'Run again' : 'Start diagnostic (demo)', runDiag: this.set({ diag: true }), diagRows,
      wlLines, wlDone: !!s.wl, wlFb: s.wl === '2' ? 'Right. Integrating x⁻² raises the power to x⁻¹, not x⁻³. Correct: x⁴ + 2x⁻¹ + c = x⁴ + 2/x + c.' : 'Not this line. Look at what happens to the power of x⁻² when you integrate.',
      glossary, arabic: s.arabic, arabicStr: s.arabic ? 'true' : 'false', arabicSw: s.arabic ? 'sw on' : 'sw', toggleArabic: this.set({ arabic: !s.arabic }),
      parent: s.parent, parentStr: s.parent ? 'true' : 'false', parentSw: s.parent ? 'sw on' : 'sw', toggleParent: this.set({ parent: !s.parent }),
      parentHw: s.hw.filter((h) => h.status === 'marked').length + ' marked, ' + s.hw.filter((h) => h.status === 'due').length + ' due.', parentFocus: s.exStatus === 'marked' ? 'Integration (' + integ + '/6 in the latest exam).' : 'Differentiation, Lesson 5.',
      tTabs: sm([['Submissions', 'subs'], ['In-video questions', 'cues'], ['Homework & exams', 'create'], ['My courses', 'courses']], 'tTab'), ttCues: s.tTab === 'cues', ttSubs: s.tTab === 'subs', ttCreate: s.tTab === 'create', ttCourses: s.tTab === 'courses',
      subs, revExam: s.rev === 'exam' && s.exStatus === 'submitted', revHw: !!rhSrc && rhSrc.status === 'submitted', revRows, rh,
      revNone: !((s.rev === 'exam' && s.exStatus === 'submitted') || (rhSrc && rhSrc.status === 'submitted')),
      revHint: subs.length > 1 ? 'Select a submission to review.' : 'Nothing to mark yet. As the student, submit P1 homework or the chapter test.',
      publishExam: this.set({ exStatus: 'marked', rev: null }), nh: nhObj,
      tCourses: [['P1', 'Pure Mathematics 1', '32 lessons · 3 homeworks · 1 exam'], ['P3', 'Pure Mathematics 3', '28 lessons · 2 homeworks']].map(([code, title, meta]) => ({ code, title, meta })),
      liveReq: s.liveReq, liveBtn: s.live ? 'Live session scheduled' : 'Schedule live revision', scheduleLive: this.set({ live: true }),
      fuQueue, weak: [['Integration · P1', 12, 60], ['Normal distribution · S1', 7, 35], ['Inequalities · P1', 5, 25]].map(([name, n, w]) => ({ name, n: n + ' students', w: w + '%' })),
      requestLive: this.set({ liveReq: true }), liveReqLabel: s.liveReq ? 'Sent to the teacher' : 'Ask teacher for live revision',
      aTabs: sm([['Accounts', 'accounts'], ['Catalogue', 'cat'], ['Bundle prices', 'prices'], ['Purchases', 'purch'], ['In-person bookings', 'book']], 'aTab'),
      atCat: s.aTab === 'cat', atPrices: s.aTab === 'prices', atPurch: s.aTab === 'purch', atBook: s.aTab === 'book',
      adminYears: years.map((y) => ({ title: y.title, qual: y.qual, live: courses.filter((c) => c.year === y.n && !c.soon).length, soon: courses.filter((c) => c.year === y.n && c.soon).length })),
      adminBundles: bundles.map((b) => ({ title: b.title, price: b.price, set: (e) => this.setState({ bp: Object.assign({}, this.state.bp, { [b.id]: e.target.value }) }) })),
      purchases: s.purchases.concat([{ who: 'Sample student', item: 'Year 12 IAS Maths with Statistics', ip: 'P1', paid: 'Sample' }, { who: 'Sample student', item: 'P2', ip: '—', paid: 'Sample' }]),
      adminBookings, noAdminBookings: adminBookings.length === 0
    };
  }
}


export default class App extends Core {
  render() {
    const { onlyExtend, isBundles, courses_live, accent, tint, navs, mtabs, roles, years, cy, yearTabs, featured, homeBundles, bundles, teachers, achievements, isHome, isYear, isSections, isCourses, isCourse, isBundle, isLesson, isCheckout, isPaid, isMy, isTools, isTeacher, isFollow, isAdmin, goHome, goCourses, goMy, goTools, openFree, openLesson, openHw, openExam, buyP1, q, onQ, yearCourses, noYearCourses, allShown, noneShown, filterTabs, secModes, secIsYear, secIsQual, secIsTrack, trackTabs, secYearTabs, track, trackRows, quals, c0, ctabs, tabLessons, tabMalzama, tabHomework, tabExams, tabInperson, tabProgress, hwEmpty, hwHas, hwShown, hwSel, hwNoSel, h0, hwFilters, helpSrcs, helpText, onHelp, sendHelp, helpStatus, examNA, examReady, examRunning, examSubmitted, examMarked, startExam, exClock, exSaved, q1opts, q2opts, a3, onA3, onA4, a4Label, askSubmit, cancelSubmit, exConfirm, confirmText, submitExam, res, exFb, onExFb, startRecheck, sessions, prog, b0, cartRows, cartEmpty, cartTotalText, sumRows, deliveryTabs, deliveryNote, pay, paidText, lessonEyebrow, lessonIsFree, ttCues, c0teacher, vidState, caption, board, playing, notPlaying, playLabel, togglePlay, vidPct, tLabel,  qShown, lq, lqFeedback, lqNoPick, lqVerdict, checkLq, resume, myEmpty, myHas, live, nextHw, examMeta, fixText, tasks, hasTasks, myCourses, myBundles, myBookings, hasBookings, toolTabs, tMistakes, tPlanner, tResit, tWhere, tArabic, tParent, mistakes, freshOpts, freshFb, sittings, plan, diag, diagLabel, runDiag, diagRows, wlLines, wlDone, wlFb, glossary, arabic, arabicStr, arabicSw, toggleArabic, parent, parentStr, parentSw, toggleParent, parentHw, parentFocus, tTabs, ttSubs, ttCreate, ttCourses, subs, revExam, revHw, revRows, rh, revNone, revHint, publishExam, nh, tCourses, liveReq, liveBtn, scheduleLive, fuQueue, weak, requestLive, liveReqLabel, aTabs, atCat, atPrices, atPurch, atBook, adminYears, adminBundles, purchases, adminBookings, noAdminBookings } = this.renderVals();
    return (
<div className="main" style={S(`--accent: ${accent}; --tint: ${tint}; width: 100%; min-height: 100vh; background: #ffffff; color: #16223A; font-family: 'Hanken Grotesk', Arial, sans-serif; font-size: 17px; line-height: 1.6; overflow-x: clip; -webkit-font-smoothing: antialiased`)}>

  {/* HEADER */}
  <header className="hdr">
    <div className="wrap" style={S(`height: 56px; display: flex; align-items: center; justify-content: space-between; gap: 12px`)}>
      <button type="button" onClick={goHome} style={S(`display: flex; align-items: center; gap: 9px; flex-shrink: 0; height: 40px`)}>
        <BrandMark />
        <span style={S(`font-family: Archivo, Arial, sans-serif; font-weight: 800; font-size: 18px; letter-spacing: -0.03em`)}>Malazim</span>
      </button>
      <nav className="dnav" style={S(`display: flex; gap: 2px; min-width: 0`)}>
        {(navs || []).map((n, _i) => <React.Fragment key={_i}>
          <button type="button" className={n.cls} onClick={n.go}>{n.label}</button>
        </React.Fragment>)}
      </nav>
      <div style={S(`display: flex; align-items: center; gap: 8px; flex-shrink: 0`)}>
        <button type="button" className="btn btn-sm btn-g" data-noi18n onClick={() => { setLang(getLang() === 'ar' ? 'en' : 'ar'); this.forceUpdate(); }} aria-label={getLang() === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'} style={S(`font-family: 'Readex Pro', sans-serif; font-weight: 600`)}>{getLang() === 'ar' ? 'English' : 'عربي'}</button>
        <button type="button" className="btn btn-sm btn-w" onClick={() => this.setState({ modal: 'code', codeMsg: '', codeOk: false })}>Activate code</button>
        <button type="button" className="btn btn-sm btn-g hide-s" aria-label="Search courses" onClick={goCourses} style={S(`color: #5B6478`)}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg><span className="dsearch">Search</span></button>
        <AuthButton />
        {Object.keys(this.state.owned).length ? <button type="button" className="hide-s" aria-label="My account" onClick={goMy} style={S(`width: 34px; height: 34px; border-radius: 50%; background: #16223A; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 500`)}>DS</button> : null}
      </div>
    </div>
  </header>

  <main className="wrap">

  {/* ============ HOME ============ */}
  {(isHome) ? <>
    <section className="hero">
      <div className="hero-grid">
        <div className="stack" style={S(`gap: 22px`)}>
          <h1 className="h1">Every Study Guide page,<br /><span className="hl">taught by your own teacher.</span></h1>
          <form className="hsearch" role="search" onSubmit={(e) => { e.preventDefault(); goCourses(); }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.7)" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={S(`margin-inline-start: 8px; flex-shrink: 0`)}><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>
            <input type="search" aria-label="Search courses" placeholder="Subject or unit, e.g. P1" value={q} onChange={onQ} />
            <button type="submit" className="btn btn-p" style={S(`height: 44px`)}>Find your course</button>
          </form>
        </div>
        <div className="hero-art" aria-label="A teacher at a whiteboard, the lesson paused at Question 6" role="img">
          <div className="hv">
            <div className="hv-photo" data-noi18n dir="ltr"><svg className="stick" viewBox="0 0 320 200" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <g fill="none" stroke="#E9EFF7" strokeLinecap="round" strokeLinejoin="round">
                <rect x="30" y="34" width="156" height="96" rx="10" strokeWidth="2.5" fill="rgba(233,239,247,.06)" />
                <path d="M50 66h70M50 90h96M50 112h52" strokeWidth="5" opacity=".35" />
                <path className="stick-check" d="M132 58l10 10 20-22" strokeWidth="4" />
              </g>
              <g transform="translate(50 10) scale(.8)">
              {/* far arm, hanging behind the body */}
              <path d="M276 76l3 20-1 17" fill="none" stroke="#9DB1CB" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="278" cy="116" r="3.4" fill="#9DB1CB" />
              {/* trousers: one shape with an inner seam, far leg shaded */}
              <path d="M247 115h30l-1 68h-9l-4.5-52-4.5 52h-9z" fill="#C5D3E4" />
              <path d="M262.5 115h14.5l-1 68h-9l-4.5-52z" fill="#9DB1CB" />
              {/* shoes, both pointing toward the board */}
              <path d="M257 183v5h-15c0-3 2.5-5 5.5-5z" fill="#C5D3E4" />
              <path d="M276 183v5h-14c0-3 2.5-5 5.5-5z" fill="#9DB1CB" />
              {/* jacket */}
              <path d="M249 70c6-4 20-4 26 0 4 2 6 6 6 12l-2 18-2 17h-30l-2-17-2-18c0-6 2-10 6-12z" fill="#E9EFF7" />
              <path d="M257 68.5l5 13 5-13z" fill="#9DB1CB" />
              <path d="M262 82v34" stroke="#C5D3E4" strokeWidth="1.2" />
              <path d="M247 116h30" stroke="#9DB1CB" strokeWidth="2.5" />
              {/* neck, head, hair, ear, nose */}
              <path d="M258 58h8v12h-8z" fill="#C5D3E4" />
              <ellipse cx="261" cy="50" rx="9.5" ry="11" fill="#E9EFF7" />
              <path d="M252 47c0-8 6-9 10-9 6 0 9.5 4.5 9 11.5-.4 4-1.6 6.5-2.6 7.8 0-6-2.4-11-7.4-11.3-4-.3-7 .6-9 1z" fill="#9DB1CB" />
              <ellipse cx="265.5" cy="51.5" rx="1.8" ry="2.6" fill="#C5D3E4" />
              <path d="M251.8 50.5l-2.6 3.4 2.8.6z" fill="#E9EFF7" />
              {/* near arm, raised from the shoulder toward the board */}
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d="M250 75l-15 8" stroke="#E9EFF7" strokeWidth="8" />
                <path d="M235 83l-17-10" stroke="#E9EFF7" strokeWidth="6.5" />
                <path d="M214 70l-34-19" stroke="#E9EFF7" strokeWidth="3" />
              </g>
              <circle cx="216" cy="71.5" r="3.6" fill="#C5D3E4" />
              </g>
            </svg></div>
            <div className="hv-top"><span className="hv-chip">P1 · Lesson 5</span><span className="hv-chip hv-paused"><Icon name="play" size={11} fill="currentColor" />Paused at 04:12</span></div>
            <div className="hv-cap">“Go to page 24 in your Study Guide and solve Question 6.”</div>
            <div className="hv-bar"><i style={S(`width: 44%`)}></i><b style={S(`left: 44%`)}></b></div>
          </div>
        </div>
      </div>
    </section>

    <section className="sec intro offer">
      <h2 className="h2">What you get.</h2>
      <ul className="offer-grid">
        <li><span className="offer-i" aria-hidden="true"><svg viewBox="0 0 48 48"><rect x="6" y="10" width="36" height="24" rx="4" /><path d="M21 17l8 5-8 5z" className="o-acc" /><path d="M16 40h16" /></svg></span><h3 className="h3">Video lessons</h3><p className="muted">They pause so you solve in your book.</p></li>
        <li><span className="offer-i" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M24 12c-4-3-10-4-16-3v27c6-1 12 0 16 3 4-3 10-4 16-3V9c-6-1-12 0-16 3z" /><path d="M24 12v27" /><path d="M30 9v12l3-2 3 2V9" className="o-acc" /></svg></span><h3 className="h3">Printed Study Guide</h3><p className="muted">Pick it up or get it delivered.</p></li>
        <li><span className="offer-i" aria-hidden="true"><svg viewBox="0 0 48 48"><rect x="10" y="6" width="28" height="36" rx="4" /><path d="M16 16h16M16 23h10" /><path d="M17 32l4 4 9-9" className="o-acc" /></svg></span><h3 className="h3">Marked by your teacher</h3><p className="muted">Homework and exams, with feedback.</p></li>
        <li><span className="offer-i" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="15" /><path d="M24 26v-8" className="o-acc" /><path d="M24 26l6 4M20 6h8M24 6v5" /></svg></span><h3 className="h3">Timed exams</h3><p className="muted">Online, and in person if you like.</p></li>
      </ul>
    </section>

    <section className="sec band intro">
      <h2 className="h2">Find your courses.</h2>
      <div className="g3 yrs">
        {CURRICULA.map((cu) => (
          <button key={cu.id} type="button" className="card ccard" onClick={() => this.setState({ view: 'courses', cf: { exams: cu.exams, grade: 'all', subject: null } })}>
            <span className="eyebrow">{cu.note}</span>
            <h3 style={S(`font-size: 24px; letter-spacing: -0.03em`)}>{cu.label}</h3>
            <span className="row between" style={S(`font-size: 13px; color: #5B6478`)}><span>{cu.exams.map((e) => EXAMS[e]).join(' · ')}</span><span style={S(`color: ${accent}; font-weight: 500`)}>Open <Icon name="next" size={14} className="flip" /></span></span>
          </button>
        ))}
      </div>
    </section>

    <section className="sec intro intro-cta">
      <h2 className="h1">Try a free lesson.</h2>
      <p className="lead muted">No account needed.</p>
      <div className="row" style={S(`justify-content: center; gap: 12px`)}>
        <button type="button" className="btn btn-p" onClick={openFree}><Icon name="play" size={14} fill="currentColor" />Start the free lesson</button>
        <button type="button" className="btn btn-w" onClick={() => this.setState({ view: 'courses' })}>Meet the teachers</button>
      </div>
    </section>
  </> : null}

  {/* ============ TEACHERS / QUESTIONS (moved off the home page) ============ */}
  {this.state.view === 'faq' ? <FeaturesFaq app={this} page /> : null}

  {/* ============ YEAR ============ */}
  {(isYear) ? <>
    <section className="sec" style={S(`padding-top: 40px`)}>
      <div className="seg" role="tablist" aria-label="Year">
        {(yearTabs || []).map((y, _i) => <React.Fragment key={_i}>
          <button type="button" role="tab" className={y.cls} onClick={y.go}>{y.title}</button>
        </React.Fragment>)}
      </div>
      <div className="card" style={S(`padding: 32px; display: flex; flex-direction: column; gap: 14px`)}>
        <span className="eyebrow">{cy.qual}</span>
        <h1 className="h1">{cy.title}</h1>
        <p className="lead" style={S(`max-width: 680px`)}>{cy.blurb}</p>
        <div className="row">{(cy.mats || []).map((m, _i) => <React.Fragment key={_i}><span className="chip">{m}</span></React.Fragment>)}</div>
      </div>
      <div className="row between">
        <h2 className="h2">Courses</h2>
        <label className="field" style={S(`flex: 0 1 340px`)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg><input type="search" aria-label="Search this year" placeholder="Search name or code" value={q} onChange={onQ} /></label>
      </div>
      <div className="g3">
        {(yearCourses || []).map((c, _i) => <React.Fragment key={_i}>
          <button type="button" className="card ccard" onClick={c.open}><CourseThumb c={c} />
            {c.badge !== c.qual ? <span className={c.badgeCls} style={S(`align-self: flex-start`)}>{c.badge}</span> : null}
            <h3 className="h3">{c.title}</h3>
            <p className="muted" style={S(`font-size: 14px`)}>{c.qual}{c.tierLabel} · {c.code} · {c.teacher}</p>
            <div className="row between" style={S(`padding-top: 12px; border-top: 1px solid #E3EAF3; font-size: 14px`)}><span className="muted">{c.access}</span><span style={S(`font-weight: 500`)}>{c.priceLabel}</span></div>
          </button>
        </React.Fragment>)}
      </div>
      {(noYearCourses) ? <><div className="card pad muted" style={S(`text-align: center`)}>No courses match your search.</div></> : null}
      <p className="muted" style={S(`font-size: 14px`)}>Need a unit from another year — for example resitting P2 in Year 13? Switch year above and buy it on its own.</p>
    </section>
  </> : null}

  {/* ============ SECTIONS ============ */}
  {(isSections) ? <>
    <section className="sec" style={S(`padding-top: 40px`)}>
      <div className="stack" style={S(`gap: 8px`)}><h1 className="h1">Sections</h1><p className="lead">Browse by year, by Pearson Edexcel qualification, or by what you want to study at university.</p></div>
      <div className="seg" role="tablist" aria-label="Browse by">
        {(secModes || []).map((m, _i) => <React.Fragment key={_i}>
          <button type="button" role="tab" className={m.cls} onClick={m.go}>{m.label}</button>
        </React.Fragment>)}
      </div>

      {(secIsYear) ? <>
        <div className="g4">
          {(years || []).map((y, _i) => <React.Fragment key={_i}>
            <button type="button" className="card ccard" onClick={y.go}>
              <span className="eyebrow">{y.tag}</span>
              <h3 style={S(`font-size: 24px`)}>{y.title}</h3>
              <p className="muted" style={S(`font-size: 14px; line-height: 1.5; flex: 1`)}>{y.short}</p>
              <span style={S(`font-size: 13px; color: #5B6478`)}>{y.count}</span>
            </button>
          </React.Fragment>)}
        </div>
      </> : null}

      {(secIsQual) ? <>
        <div className="g3">
          {(quals || []).map((g, _i) => <React.Fragment key={_i}>
            <div className="card" style={S(`overflow: hidden`)}>
              <div className="pad stack" style={S(`gap: 4px`)}><span className="eyebrow">{g.years}</span><h3 className="h3">{g.name}</h3></div>
              <div className="list" style={S(`border-top: 1px solid #E3EAF3`)}>
                {(g.items || []).map((c, _i) => <React.Fragment key={_i}>
                  <button type="button" className="li" onClick={c.open} style={S(`width: 100%; padding: 12px 20px`)}><span style={S(`font-size: 14px`)}>{c.title}</span><span className={c.badgeCls}>{c.code}</span></button>
                </React.Fragment>)}
              </div>
            </div>
          </React.Fragment>)}
        </div>
      </> : null}

      {(secIsTrack) ? <>
        <div className="row">
          <div className="seg" role="tablist" aria-label="University track">
            {(trackTabs || []).map((t, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={t.cls} onClick={t.go}>{t.label}</button></React.Fragment>)}
          </div>
          <div className="seg" role="tablist" aria-label="Your year">
            {(secYearTabs || []).map((t, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={t.cls} onClick={t.go}>{t.label}</button></React.Fragment>)}
          </div>
        </div>
        <div className="card pad stack" style={S(`gap: 6px`)}><h2 className="h2">{track.name}</h2><p className="muted">{track.blurb} This is a guide to explore subjects, not an admissions requirement.</p></div>
        <div className="g3">
          {(trackRows || []).map((s, _i) => <React.Fragment key={_i}>
            <div className="card pad stack" style={S(`gap: 10px`)}>
              <div className="row between"><h3 className="h3">{s.subject}</h3><span className={s.tagCls}>{s.tag}</span></div>
              {(s.has) ? <>
                {(s.items || []).map((c, _i) => <React.Fragment key={_i}>
                  <button type="button" className="li card" onClick={c.open} style={S(`padding: 12px 14px; border-radius: 12px; width: 100%`)}><span style={S(`font-size: 14px`)}>{c.title}</span><span className={c.badgeCls}>{c.badge}</span></button>
                </React.Fragment>)}
              </> : null}
              {(s.none) ? <><p className="muted" style={S(`font-size: 14px`)}>Not offered for this year yet.</p></> : null}
            </div>
          </React.Fragment>)}
        </div>
      </> : null}
    </section>
  </> : null}

  {/* ============ COURSES & BUNDLES ============ */}
  {(isCourses) ? <CoursesPage app={this} /> : null}
  {this.state.view === 'tutor' ? <TeacherPage app={this} /> : null}
  {this.state.view === 'mycourses' ? <MyCourses app={this} /> : null}
  {this.state.askProfile ? <ProfileModal first={!this.state.profile} value={this.state.profile} onClose={() => this.setState({ askProfile: false })} onSave={(p) => this.saveProfile(p)} /> : null}

  {/* ============ COURSE PAGE ============ */}
  {(isCourse) ? <>
    <section className="sec" style={S(`padding-top: 32px`)}>
      <button type="button" className="btn btn-sm btn-g" onClick={c0.backYear} style={S(`align-self: flex-start`)}><Icon name="back" size={16} className="flip" />Courses</button>
      <div className="split">
        <div className="card" style={S(`padding: 32px; display: flex; flex-direction: column; gap: 14px`)}>
          <div className="row"><span className="chip">{c0.code}</span><span className="chip">{c0.qualLabel}</span><span className="chip">{c0.yearLabel}</span><span className={c0.badgeCls}>{c0.badge}</span></div>
          <h1 className="h1" style={S(`font-size: 42px`)}>{c0.title}</h1>
          <div className="row" style={S(`gap: 12px`)}><TeacherPhoto name={c0.teacher} size="48px" /><span className="stack" style={S(`gap: 0`)}><span className="muted" style={S(`font-size: 13px`)}>Your teacher</span><b style={S(`font-weight: 600`)}>{c0.teacher}</b></span></div>
          <IncludesRow c={c0} />
          <div className="row" style={S(`gap: 6px`)}>{(c0.topics || []).map((tp, _i) => <React.Fragment key={_i}><span className="chip">{tp}</span></React.Fragment>)}</div>
        </div>
        <div className="card" style={S(`padding: 24px; display: flex; flex-direction: column; gap: 14px`)}>
          {(c0.isSoon) ? <>
            <span className="chip o" style={S(`align-self: flex-start`)}>Coming soon</span>
            <p className="muted">This course is being prepared. It will appear here when enrolment opens.</p>
          </> : null}
          {(c0.canBuy) ? <>
            <div className="stack" style={S(`gap: 2px`)}><span className="muted" style={S(`font-size: 13px`)}>One-time price</span><span style={S(`font-family: Archivo, Arial, sans-serif; font-weight: 700; font-size: 32px; letter-spacing: -0.03em`)}>{c0.priceText}</span></div>
            <button type="button" className="btn btn-p" onClick={c0.buy}>Buy course</button>
            {(c0.hasFree) ? <><button type="button" className="btn btn-g" onClick={openFree}>Try the free lesson</button></> : null}
          </> : null}
          {(c0.isOwned) ? <>
            <span className="chip d" style={S(`align-self: flex-start`)}>Owned</span>
            <p className="muted" style={S(`font-size: 14px`)}>Your lessons, homework and exams are below.</p>
            <p style={S(`font-size: 14px; font-weight: 500`)}>{c0.untilText}</p>
            <button type="button" className="btn btn-w" onClick={c0.extend}>{c0.extendLabel}</button>
            <p className="muted" style={S(`font-size: 12.5px`)}>Extending adds a year to your current end date, so you don't lose any days.</p>
          </> : null}
          {(c0.isExpired) ? <>
            <span className="chip o" style={S(`align-self: flex-start`)}>Expired</span>
            <p className="muted" style={S(`font-size: 14px`)}>{c0.endedText}</p>
            <button type="button" className="btn btn-p" onClick={c0.extend}>{c0.extendLabel}</button>
            <p className="muted" style={S(`font-size: 12.5px`)}>Your progress is kept and comes back when you renew.</p>
          </> : null}
          <div className="list" style={S(`font-size: 14px; border-top: 1px solid #E3EAF3`)}>
            <div className="row between" style={S(`padding: 10px 0`)}><span className="muted">Qualification</span><span>{c0.qualLabel}{c0.tierLabel}</span></div>
            <div className="row between" style={S(`padding: 10px 0`)}><span className="muted">Paper / spec code</span><span>{c0.code}</span></div>
            <div className="row between" style={S(`padding: 10px 0`)}><span className="muted">Access</span><span>{c0.access}</span></div>
            <div className="row between" style={S(`padding: 10px 0`)}><span className="muted">Study Guide</span><span>Printed · pick up or delivery</span></div>
            <div className="row between" style={S(`padding: 10px 0`)}><span className="muted">In-person exams</span><span>{c0.ipLabel}</span></div>
          </div>
        </div>
      </div>

      {(c0.notOwned) ? <>
        <div className="g2">
          <div className="card pad stack" style={S(`gap: 12px`)}>
            <h3 className="h3">What comes with the course</h3>
            <div className="list" style={S(`font-size: 14px`)}>
              {(c0.includes || []).map((inc, _i) => <React.Fragment key={_i}><div style={S(`padding: 10px 0; display: flex; gap: 10px`)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16223A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={S(`flex-shrink: 0; margin-top: 2px`)}><path d="M5 12l5 5 9-10"></path></svg><span>{inc}</span></div></React.Fragment>)}
            </div>
          </div>
          <div className="card pad stack" style={S(`gap: 12px`)}>
            <h3 className="h3">How you get the printed Study Guide</h3>
            <p className="muted" style={S(`font-size: 14px; line-height: 1.55`)}>Choose at checkout: collect it from the academy, or have it delivered. Every page is printed with QR codes next to selected questions — scan one to open the exact video explanation.</p>
            <h3 className="h3" style={S(`margin-top: 8px`)}>Included in bundles</h3>
            <div className="stack" style={S(`gap: 8px`)}>{(c0.inBundles || []).map((b, _i) => <React.Fragment key={_i}><button type="button" className="li card" onClick={b.open} style={S(`padding: 12px 14px; border-radius: 12px; width: 100%`)}><span style={S(`font-size: 14px`)}>{b.title}</span><span style={S(`font-size: 14px; font-weight: 500`)}>{b.priceLabel}</span></button></React.Fragment>)}</div>
          </div>
        </div>
      </> : null}

      {(c0.isOwned) ? <>
        <div className="seg" role="tablist" aria-label="Course sections">
          {(ctabs || []).map((t, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={t.cls} onClick={t.go}>{t.label}</button></React.Fragment>)}
        </div>

        {/* Lessons */}
        {tabLessons ? <CoursePlayer app={this} cid={c0.id} free={false} /> : null}
        {tabMalzama ? <MalzamaTab app={this} c={c0} /> : null}

        {/* Homework */}
        {(tabHomework) ? <>
          {(hwEmpty) ? <><div className="card pad muted" style={S(`text-align: center`)}>No homework yet. When {c0.teacher} posts an assignment it will appear here.</div></> : null}
          {(hwHas) ? <>
            <div className="split">
              <div className="stack" style={S(`gap: 12px`)}>
                <div className="seg" role="tablist" aria-label="Homework status">{(hwFilters || []).map((f, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={f.cls} onClick={f.go}>{f.label}</button></React.Fragment>)}</div>
                <div className="card list">
                  {(hwShown || []).map((h, _i) => <React.Fragment key={_i}>
                    <button type="button" className="li" onClick={h.open} style={S(`width: 100%`)}>
                      <div className="stack" style={S(`gap: 3px; min-width: 0`)}><span style={S(`font-weight: 500`)}>{h.title}</span><span className="muted" style={S(`font-size: 13px`)}>Due {h.due} · {h.page}</span></div>
                      <span className={h.stCls}>{h.stLabel}</span>
                    </button>
                  </React.Fragment>)}
                </div>
              </div>
              <div className="card pad stack" style={S(`gap: 14px`)}>
                {(hwSel) ? <>
                  <div className="row between"><h3 className="h3">{h0.title}</h3><span className={h0.stCls}>{h0.stLabel}</span></div>
                  <div className="stack muted" style={S(`gap: 4px; font-size: 14px`)}><span>Due {h0.due}</span><span>{h0.lesson}</span><span>{h0.page}</span></div>
                  {(h0.hasFb) ? <><div style={S(`background: #F1F6FC; border-radius: 12px; padding: 14px; font-size: 14px; line-height: 1.5`)}><b style={S(`font-weight: 500`)}>Teacher feedback</b><br />{h0.fb}</div></> : null}
                  {(h0.canSubmit) ? <>
                    <label className="lbl">Your answer<textarea className="inp" placeholder="Type your working or final answers" value={h0.answer} onChange={h0.onAns}></textarea></label>
                    <label className="lbl">Upload photos or a PDF of your working<input className="inp" type="file" multiple="" accept="image/*,application/pdf" onChange={h0.onFiles} style={S(`padding: 9px 12px`)} /></label>
                    <span className="muted" style={S(`font-size: 13px`)}>{h0.filesLabel}</span>
                    <button type="button" className="btn btn-p" onClick={h0.submit} style={S(`align-self: flex-start`)}>Submit homework</button>
                  </> : null}
                  {(h0.isSubmitted) ? <><p className="muted" style={S(`font-size: 14px`)}>Submitted. {c0.teacher} will mark it — switch the demo to Teacher to mark it now.</p></> : null}
                </> : null}
                {(hwNoSel) ? <><p className="muted">Select an assignment.</p></> : null}
              </div>
            </div>
          </> : null}
          <div className="card pad stack" style={S(`gap: 12px`)}>
            <h3 className="h3">Ask for help</h3>
            <p className="muted" style={S(`font-size: 14px`)}>The follow-up team answers routine questions and sends harder ones to your teacher.</p>
            <div className="seg" role="tablist" aria-label="Question about">{(helpSrcs || []).map((s, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={s.cls} onClick={s.go}>{s.label}</button></React.Fragment>)}</div>
            <textarea className="inp" aria-label="Your question" placeholder="What are you stuck on?" value={helpText} onChange={onHelp} style={S(`min-height: 80px`)}></textarea>
            <div className="row"><button type="button" className="btn btn-d" onClick={sendHelp}>Send question</button><span className="muted" style={S(`font-size: 13px`)}>{helpStatus}</span></div>
          </div>
        </> : null}

        {/* Exams */}
        {(tabExams) ? <>
          {(examNA) ? <><div className="card pad muted" style={S(`text-align: center`)}>The first online exam for this course opens after Chapter 2. The full demo exam is in P1.</div></> : null}
          {(examReady) ? <>
            <div className="card pad stack" style={S(`gap: 12px`)}>
              <span className="eyebrow">Online exam · included</span>
              <h3 className="h2">Chapter test · Differentiation &amp; Integration</h3>
              <p className="muted">4 questions · 14 marks · 20 minutes. Answers save automatically. You can upload handwritten working.</p>
              <button type="button" className="btn btn-p" onClick={startExam} style={S(`align-self: flex-start`)}>Start exam</button>
            </div>
          </> : null}
          {(examRunning) ? <>
            <div className="card row between" style={S(`padding: 14px 20px; position: sticky; top: 112px; z-index: 5`)}><span style={S(`font-weight: 500`)}>Chapter test</span><span className="muted" style={S(`font-size: 13px`)}>{exSaved}</span><span className="chip d mono">{exClock}</span></div>
            <div className="card pad stack" style={S(`gap: 12px`)}>
              <div className="row between"><span className="eyebrow">Q1 · Differentiation · 2 marks</span></div>
              <p>Given y = 5x³ − 4x, find dy/dx.</p>
              <div className="stack" style={S(`gap: 8px`)}>{(q1opts || []).map((o, _i) => <React.Fragment key={_i}><button type="button" className={o.cls} onClick={o.pick}><span className="letter">{o.k}</span>{o.t}</button></React.Fragment>)}</div>
            </div>
            <div className="card pad stack" style={S(`gap: 12px`)}>
              <span className="eyebrow">Q2 · Integration · 2 marks</span>
              <p>Find ∫ 6x² dx.</p>
              <div className="stack" style={S(`gap: 8px`)}>{(q2opts || []).map((o, _i) => <React.Fragment key={_i}><button type="button" className={o.cls} onClick={o.pick}><span className="letter">{o.k}</span>{o.t}</button></React.Fragment>)}</div>
            </div>
            <div className="card pad stack" style={S(`gap: 12px`)}>
              <span className="eyebrow">Q3 · Differentiation · 6 marks</span>
              <p>The curve C has equation y = x³ − 6x² + 9x + 2. Find the coordinates of the stationary points of C.</p>
              <textarea className="inp" aria-label="Answer to question 3" placeholder="Show your working" value={a3} onChange={onA3}></textarea>
            </div>
            <div className="card pad stack" style={S(`gap: 12px`)}>
              <span className="eyebrow">Q4 · Integration · 4 marks</span>
              <p>Find ∫ (4x³ − 2/x²) dx. Upload a photo of your handwritten working.</p>
              <input className="inp" type="file" multiple="" accept="image/*,application/pdf" aria-label="Upload working for question 4" onChange={onA4} style={S(`padding: 9px 12px`)} />
              <span className="muted" style={S(`font-size: 13px`)}>{a4Label}</span>
            </div>
            <button type="button" className="btn btn-p" onClick={askSubmit} style={S(`align-self: flex-start`)}>Submit exam</button>
          </> : null}
          {(examSubmitted) ? <>
            <div className="card pad stack" style={S(`gap: 10px; text-align: center; align-items: center; padding: 40px 24px`)}>
              <span style={S(`width: 52px; height: 52px; border-radius: 50%; background: #16223A; display: flex; align-items: center; justify-content: center`)}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg></span>
              <h3 className="h2">Exam submitted</h3>
              <p className="muted">Your answers and attachments were sent to {c0.teacher} for marking. Switch the demo to Teacher to mark it.</p>
            </div>
          </> : null}
          {(examMarked) ? <>
            <div className="split">
              <div className="card pad stack" style={S(`gap: 16px`)}>
                <div className="row between"><span className="eyebrow">Online exam · result</span><span className="chip d">Marked</span></div>
                <div className="row" style={S(`align-items: baseline; gap: 8px`)}><span style={S(`font-family: Archivo, Arial, sans-serif; font-weight: 700; font-size: 48px; letter-spacing: -0.04em`)}>{res.total}</span><span className="muted">/ 14 · {res.pct}</span></div>
                <div className="card list" style={S(`box-shadow: none`)}>
                  {(res.rows || []).map((r, _i) => <React.Fragment key={_i}><div className="li" style={S(`padding: 12px 16px`)}><span>{r.q} · <span className="muted">{r.topic}</span></span><span style={S(`font-weight: 500`)}>{r.score}</span></div></React.Fragment>)}
                </div>
                <div style={S(`background: #F1F6FC; border-radius: 12px; padding: 14px; font-size: 14px; line-height: 1.5`)}><b style={S(`font-weight: 500`)}>Teacher feedback</b><br />{exFb}</div>
              </div>
              <div className="stack" style={S(`gap: 14px`)}>
                <div className="card pad stack" style={S(`gap: 12px`)}>
                  <h3 className="h3">By topic</h3>
                  {(res.topics || []).map((tp, _i) => <React.Fragment key={_i}><div className="stack" style={S(`gap: 6px`)}><div className="row between" style={S(`font-size: 14px`)}><span>{tp.name}</span><span className="muted">{tp.score}</span></div><div className="bar"><div style={S(`width: ${tp.w}`)}></div></div></div></React.Fragment>)}
                </div>
                <div className="card pad stack" style={S(`gap: 10px; background: #F1F6FC; border-color: #F1F6FC`)}>
                  <span className="eyebrow" style={S(`color: ${accent}`)}>Fix this first</span>
                  <p style={S(`line-height: 1.5`)}>{res.fix}</p>
                  <div className="row"><button type="button" className="btn btn-sm btn-p" onClick={openLesson}>Watch at 06:40</button><button type="button" className="btn btn-sm btn-w" onClick={startRecheck}>5-minute recheck</button></div>
                </div>
              </div>
            </div>
          </> : null}
        </> : null}

        {/* In-person */}
        {(tabInperson) ? <>
          {(c0.noIP) ? <>
            <div className="card pad stack" style={S(`gap: 12px`)}>
              <span className="chip d" style={S(`align-self: flex-start`)}>Optional add-on</span>
              <h3 className="h2">Add in-person exams for {c0.short}</h3>
              <p className="muted">IQD 50,000 for this course. Academy practice assessments every two weeks at our centre. Your online exams stay included either way.</p>
              <button type="button" className="btn btn-p" onClick={c0.addIP} style={S(`align-self: flex-start`)}>Add for IQD 50,000</button>
            </div>
          </> : null}
          {(c0.hasIP) ? <>
            <div className="card pad stack" style={S(`gap: 6px`)}><span className="eyebrow">Academy practice assessments</span><h3 className="h3">Book a session for {c0.short}</h3><p className="muted" style={S(`font-size: 14px`)}>Held every two weeks · [Academy address], Hall A</p></div>
            <div className="card list">
              {(sessions || []).map((s, _i) => <React.Fragment key={_i}>
                <div className="li">
                  <div className="stack" style={S(`gap: 3px`)}><span style={S(`font-weight: 500`)}>{s.date}</span><span className="muted" style={S(`font-size: 13px`)}>{s.time} · {s.place}</span>{(s.hasRec) ? <><span style={S(`font-size: 13px`)}>Recorded by staff: {s.rec}</span></> : null}</div>
                  <div className="row"><span className={s.stCls}>{s.status}</span>{(s.canBook) ? <><button type="button" className="btn btn-sm btn-p" onClick={s.book}>Book</button></> : null}</div>
                </div>
              </React.Fragment>)}
            </div>
          </> : null}
        </> : null}

        {/* Progress */}
        {(tabProgress) ? <>
          <div className="g3">
            <div className="card pad stack" style={S(`gap: 6px`)}><span className="chip" style={S(`align-self: flex-start`)}>Homework</span><span style={S(`font-family: Archivo, Arial, sans-serif; font-weight: 700; font-size: 30px`)}>{prog.hw}</span><span className="muted" style={S(`font-size: 13px`)}>Marked assignments</span></div>
            <div className="card pad stack" style={S(`gap: 6px`)}><span className="chip a" style={S(`align-self: flex-start`)}>Online exam</span><span style={S(`font-family: Archivo, Arial, sans-serif; font-weight: 700; font-size: 30px`)}>{prog.ex}</span><span className="muted" style={S(`font-size: 13px`)}>Chapter test</span></div>
            <div className="card pad stack" style={S(`gap: 6px`)}><span className="chip d" style={S(`align-self: flex-start`)}>In-person</span><span style={S(`font-family: Archivo, Arial, sans-serif; font-weight: 700; font-size: 30px`)}>{prog.ip}</span><span className="muted" style={S(`font-size: 13px`)}>Academy practice assessment</span></div>
          </div>
          <div className="card pad stack" style={S(`gap: 12px`)}>
            <h3 className="h3">Topics</h3>
            {(prog.topics || []).map((tp, _i) => <React.Fragment key={_i}><div className="stack" style={S(`gap: 6px`)}><div className="row between" style={S(`font-size: 14px`)}><span>{tp.name}</span><span className="muted">{tp.score}</span></div><div className="bar"><div style={S(`width: ${tp.w}`)}></div></div></div></React.Fragment>)}
          </div>
        </> : null}
      </> : null}
    </section>
  </> : null}

  {/* ============ BUNDLES ============ */}
  {isBundles ? <section className="sec" style={S(`padding-top: 40px`)}>
    <div className="stack" style={S(`gap: 8px`)}><h1 className="h1" style={S(`font-size: 44px`)}>Bundles</h1><p className="lead">Buy courses together and pay less. Courses you already own are taken off the price.</p></div>
    <p className="muted">Every course includes its videos, printed Study Guide, homework and exams.</p>
    <div className="g3">
      {(bundles || []).map((b) => <button key={b.id} type="button" className="card ccard" onClick={b.open}>
        <span className="eyebrow">{b.tag}</span>
        <h2 className="h3">{b.title}</h2>
        <p className="muted" style={S(`font-size: 14px; flex: 1`)}>{b.unitsLabel}</p>
        <div className="stack" style={S(`gap: 4px; padding-top: 12px; border-top: 1px solid #E3EAF3`)}>
          <div className="row between"><span style={S(`font-size: 20px; font-weight: 700`)} className="num">{b.priceLabel}</span><span className={b.stateCls}>{b.stateLabel}</span></div>
          {b.cheaper ? <span className="muted num" style={S(`font-size: 13px`)}>Separately <s>{b.sepLabel}</s></span> : null}
        </div>
      </button>)}
    </div>
  </section> : null}

  {/* ============ BUNDLE PAGE ============ */}
  {(isBundle) ? <>
    <section className="sec" style={S(`padding-top: 32px`)}>
      <button type="button" className="btn btn-sm btn-g" onClick={() => this.setState({ view: 'bundles' })} style={S(`align-self: flex-start`)}><Icon name="back" size={16} className="flip" />Bundles</button>
      <div className="split">
        <div className="card" style={S(`padding: 32px; display: flex; flex-direction: column; gap: 12px`)}>
          <span className="eyebrow">{b0.tag}</span>
          <h1 className="h1" style={S(`font-size: 40px`)}>{b0.title}</h1>
          <p className="lead">{b0.unitsLabel}. {b0.extra}</p>
        </div>
        <div className="card" style={S(`padding: 24px; display: flex; flex-direction: column; gap: 10px; font-size: 14px`)}>
          <div className="row between"><span className="muted">Bundle price</span><span>{b0.priceText}</span></div>
          <div className="row between"><span className="muted">Credit for units you own</span><span>{b0.creditText}</span></div>
          <div className="row between" style={S(`padding-top: 10px; border-top: 1px solid #E3EAF3`)}><span style={S(`font-weight: 500`)}>You pay</span><span style={S(`font-family: Archivo, Arial, sans-serif; font-weight: 700; font-size: 26px`)}>{b0.remainText}</span></div>
          {(b0.complete) ? <><span className="chip d" style={S(`align-self: flex-start`)}>Complete — you own every unit</span></> : null}
          {(b0.canBuy) ? <><button type="button" className="btn btn-p" onClick={b0.buy}>{b0.buyLabel}</button></> : null}
          <span className="muted" style={S(`font-size: 12px`)}>Separately: {b0.sepText}</span>
        </div>
      </div>
      <h2 className="h2">What's inside</h2>
      <div className="g2">
        {(b0.units || []).map((u, _i) => <React.Fragment key={_i}>
          <div className="card pad stack" style={S(`gap: 12px`)}>
            <div className="row between"><div className="stack" style={S(`gap: 3px`)}><h3 className="h3">{u.title}</h3><span className="muted" style={S(`font-size: 13px`)}>{u.code} · {u.teacher}</span></div><span className={u.badgeCls}>{u.badge}</span></div>
            <div className="list" style={S(`font-size: 14px`)}>
              <div className="row between" style={S(`padding: 9px 0`)}><span>Videos</span><span className="muted">{u.lessons} lessons · {u.hours}</span></div>
              <div className="row between" style={S(`padding: 9px 0`)}><span>Study Guide</span><span className="muted">Printed, {u.pages} pages</span></div>
              <div className="row between" style={S(`padding: 9px 0`)}><span>Worksheets</span><span className="muted">{u.sheets}</span></div>
              <div className="row between" style={S(`padding: 9px 0`)}><span>Homework</span><span className="muted">Marked by teacher</span></div>
              <div className="row between" style={S(`padding: 9px 0`)}><span>Online exams</span><span className="muted">{u.exams}</span></div>
            </div>
          </div>
        </React.Fragment>)}
      </div>
    </section>
  </> : null}

  {/* ============ LESSON PLAYER ============ */}
  {isLesson ? <section className="sec" style={S(`padding-top: 28px`)}>
    <div className="row between">
      <div className="stack" style={S(`gap: 4px`)}><h1 className="h2">P1 · Pure Mathematics 1</h1><span className="muted" style={S(`font-size: 14px`)}>{lessonEyebrow}</span></div>
      {lessonIsFree ? <button type="button" className="btn btn-p" onClick={buyP1}>Buy P1 · IQD 150,000</button> : null}
    </div>
    <CoursePlayer app={this} cid="p1" free={lessonIsFree} />
  </section> : null}

  {/* ============ CHECKOUT ============ */}
  {(isCheckout) ? <>
    <section className="sec" style={S(`padding-top: 32px`)}>
      <div className="card row" style={S(`padding: 12px 16px; gap: 10px; background: #16223A; color: #ffffff; border: 0`)}><span className="chip" style={S(`background: rgba(255,255,255,0.16); color: #ffffff`)}>Demo checkout</span><span style={S(`font-size: 14px`)}>No real payment is taken. Prices are sample prices.</span></div>
      <h1 className="h1" style={S(`font-size: 40px`)}>Checkout</h1>
      <div className="split">
        <div className="stack" style={S(`gap: 14px`)}>
          {(cartEmpty) ? <><div className="card pad muted">Your basket is empty.</div></> : null}
          {(cartRows || []).map((it, _i) => <React.Fragment key={_i}>
            <div className="card pad stack" style={S(`gap: 12px`)}>
              <div className="row between"><div className="stack" style={S(`gap: 3px`)}><h3 className="h3">{it.title}</h3><span className="muted" style={S(`font-size: 13px`)}>{it.sub}</span></div><div className="row"><span style={S(`font-weight: 500`)}>{it.priceText}</span><button type="button" className="btn btn-sm btn-g" onClick={it.remove}>Remove</button></div></div>
              <div className="list" style={S(`border-top: 1px solid #E3EAF3`)}>
                {(it.ipRows || []).map((ip, _i) => <React.Fragment key={_i}>
                  <button type="button" role="switch" aria-checked={ip.on} onClick={ip.toggle} style={S(`width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 0`)}>
                    <span className="stack" style={S(`gap: 2px; text-align: left`)}><span style={S(`font-size: 14px; font-weight: 500`)}>In-person exams · {ip.short}</span><span className="muted" style={S(`font-size: 13px`)}>{ip.note}</span></span>
                    <span className="row" style={S(`gap: 10px; flex-wrap: nowrap`)}><span style={S(`font-size: 14px; white-space: nowrap`)}>+ IQD 50,000</span><span className={ip.swCls}><span></span></span></span>
                  </button>
                </React.Fragment>)}
              </div>
            </div>
          </React.Fragment>)}
          {(!onlyExtend) ? <div className="card pad stack" style={S(`gap: 12px`)}>
            <h3 className="h3">Printed Study Guide</h3>
            <div className="seg" role="tablist" aria-label="Study Guide delivery">{(deliveryTabs || []).map((d, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={d.cls} onClick={d.go}>{d.label}</button></React.Fragment>)}</div>
            <p className="muted" style={S(`font-size: 14px`)}>{deliveryNote}</p>
          </div> : null}
        </div>
        <div className="card" style={S(`padding: 24px; display: flex; flex-direction: column; gap: 10px; font-size: 14px`)}>
          <h3 className="h3">Summary</h3>
          {(sumRows || []).map((s, _i) => <React.Fragment key={_i}><div className="row between"><span className="muted">{s.l}</span><span>{s.v}</span></div></React.Fragment>)}
          <div className="row between" style={S(`padding-top: 10px; border-top: 1px solid #E3EAF3`)}><span style={S(`font-weight: 500`)}>Total</span><span style={S(`font-family: Archivo, Arial, sans-serif; font-weight: 700; font-size: 26px`)}>{cartTotalText}</span></div>
          <button type="button" className="btn btn-p" onClick={pay} disabled={cartEmpty}>Pay {cartTotalText} · demo</button>
          <button type="button" className="btn btn-g" onClick={goCourses}>Keep browsing</button>
        </div>
      </div>
    </section>
  </> : null}

  {/* ============ PAID ============ */}
  {(isPaid) ? <>
    <section className="sec" style={S(`padding-top: 48px; align-items: center; text-align: center`)}>
      <span style={S(`width: 60px; height: 60px; border-radius: 50%; background: #16223A; display: flex; align-items: center; justify-content: center`)}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg></span>
      <h1 className="h1" style={S(`font-size: 40px`)}>You're enrolled.</h1>
      <p className="lead" style={S(`max-width: 560px`)}>{paidText}</p>
      <div className="row" style={S(`justify-content: center`)}><button type="button" className="btn btn-p" onClick={goMy}>Go to My learning</button><button type="button" className="btn btn-g" onClick={goCourses}>Add another unit</button></div>
      <p className="muted" style={S(`font-size: 13px`)}>Demo checkout · no payment taken</p>
    </section>
  </> : null}

  {/* ============ STUDENT DASHBOARD ============ */}
  {(isMy) ? <>
    <section className="sec" style={S(`padding-top: 36px`)}>
      <div className="row between"><div className="stack" style={S(`gap: 6px`)}><h1 className="h1" style={S(`font-size: 40px`)}>Hi, Demo Student.</h1></div><div className="row"><button type="button" className="btn btn-g" onClick={() => this.setState({ modal: 'tutor', tutorMsg: '' })}>Book private session</button><button type="button" className="btn btn-w" onClick={goTools}>Study tools</button></div></div>
      {(myEmpty) ? <>
        <div className="card pad stack" style={S(`gap: 12px; align-items: flex-start`)}><h3 className="h3">You don't own any courses yet.</h3><p className="muted">Start with the free P1 lesson, or find the course you need.</p><div className="row"><button type="button" className="btn btn-p" onClick={goCourses}>Find your course</button><button type="button" className="btn btn-g" onClick={openFree}>Try a free lesson</button></div></div>
      </> : null}
      {(myHas) ? <>
        {(live) ? <><div className="card row between" style={S(`padding: 14px 18px; background: #16223A; color: #ffffff; border: 0`)}><span style={S(`font-size: 14px`)}><b style={S(`font-weight: 500`)}>Live revision · Integration</b> · Thursday 19:00 with Omar Khalil</span><span className="chip" style={S(`background: rgba(255,255,255,0.16); color: #ffffff`)}>Scheduled</span></div></> : null}
        <div className="g4">
          <button type="button" className="card ccard" onClick={openLesson}><span className="eyebrow">Continue watching</span><h3 style={S(`font-size: 17px`)}>P1 · Lesson 5</h3><div className="bar"><div style={S(`width: ${vidPct}`)}></div></div><span className="muted" style={S(`font-size: 13px`)}>At {tLabel}</span></button>
          <button type="button" className="card ccard" onClick={openLesson}><span className="eyebrow">Study Guide</span><h3 style={S(`font-size: 17px`)}>P1 · page 24</h3><span className="muted" style={S(`font-size: 13px`)}>Exercise 5B · Q6</span></button>
          <button type="button" className="card ccard" onClick={openHw}><span className="eyebrow">Next homework</span><h3 style={S(`font-size: 17px`)}>{nextHw.title}</h3><span className="muted" style={S(`font-size: 13px`)}>{nextHw.meta}</span></button>
          <button type="button" className="card ccard" onClick={openExam}><span className="eyebrow">Next exam</span><h3 style={S(`font-size: 17px`)}>P1 chapter test</h3><span className="muted" style={S(`font-size: 13px`)}>{examMeta}</span></button>
        </div>
        <div className="card pad stack" style={S(`gap: 10px; background: #F1F6FC; border-color: #F1F6FC`)}>
          <span className="eyebrow" style={S(`color: ${accent}`)}>Most important thing to fix</span>
          <p style={S(`font-size: 17px; line-height: 1.5`)}>{fixText}</p>
          {(hasTasks) ? <><div className="row">{(tasks || []).map((tk, _i) => <React.Fragment key={_i}><span className="chip d">{tk}</span></React.Fragment>)}</div></> : null}
        </div>
        <h2 className="h2" style={S(`margin-top: 8px`)}>My courses</h2>
        <div className="g2">
          {(myCourses || []).map((c, _i) => <React.Fragment key={_i}>
            <button type="button" className="card ccard" onClick={c.open}><CourseThumb c={c} />
              <div className="row between"><span className="chip">{c.code}</span><span className={c.ipCls}>{c.ipLabel}</span></div>
              <h3 className="h3">{c.title}</h3>
              <div className="bar"><div style={S(`width: ${c.prog}`)}></div></div>
              <span className="muted" style={S(`font-size: 13px`)}>{c.progLabel}</span>
            </button>
          </React.Fragment>)}
        </div>
        <h2 className="h2" style={S(`margin-top: 8px`)}>Bundles</h2>
        <div className="card list">
          {(myBundles || []).map((b, _i) => <React.Fragment key={_i}>
            <button type="button" className="li" onClick={b.open} style={S(`width: 100%`)}><div className="stack" style={S(`gap: 3px`)}><span style={S(`font-weight: 500`)}>{b.title}</span><span className="muted" style={S(`font-size: 13px`)}>{b.ownedLabel}</span></div><span className={b.stateCls}>{b.stateLabel}</span></button>
          </React.Fragment>)}
        </div>
        {(this.state.tutor || []).length ? <>
          <h2 className="h2" style={S(`margin-top: 8px`)}>Private sessions</h2>
          <div className="card list">{this.state.tutor.map((tk) => <div key={tk.id} className="li"><div className="row" style={S(`gap: 12px`)}><TeacherPhoto name={tk.teacher} size="40px" /><span className="stack" style={S(`gap: 2px`)}><span style={S(`font-weight: 600`)}>{tk.teacher} · {tk.mode}</span><span className="muted" style={S(`font-size: 13px`)}>{tk.date} at {tk.time}{tk.note ? ' · ' + tk.note : ''}</span></span></div><span className="chip a">{tk.status}</span></div>)}</div>
        </> : null}
        {(hasBookings) ? <>
          <h2 className="h2" style={S(`margin-top: 8px`)}>In-person bookings</h2>
          <div className="card list">{(myBookings || []).map((bk, _i) => <React.Fragment key={_i}><div className="li"><span>{bk.label}</span><span className="chip d">Booked</span></div></React.Fragment>)}</div>
        </> : null}
      </> : null}
    </section>
  </> : null}

  {/* ============ STUDY TOOLS ============ */}
  {(isTools) ? <>
    <section className="sec" style={S(`padding-top: 36px`)}>
      <div className="stack" style={S(`gap: 6px`)}><h1 className="h1" style={S(`font-size: 40px`)}>Learn from every mark.</h1></div>
      <div className="seg" role="tablist" aria-label="Tool">{(toolTabs || []).map((t, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={t.cls} onClick={t.go}>{t.label}</button></React.Fragment>)}</div>

      {(tMistakes) ? <>
        <div className="split">
          <div className="card list">
            {(mistakes || []).map((m, _i) => <React.Fragment key={_i}><div className="li"><div className="stack" style={S(`gap: 3px`)}><span style={S(`font-weight: 500`)}>{m.q}</span><span className="muted" style={S(`font-size: 13px`)}>{m.src}</span></div><span className="chip">{m.topic}</span></div></React.Fragment>)}
          </div>
          <div className="card pad stack" style={S(`gap: 12px`)}>
            <span className="eyebrow">Fresh question · Integration</span>
            <p>Find ∫ (3x² + 4) dx.</p>
            <div className="stack" style={S(`gap: 8px`)}>{(freshOpts || []).map((o, _i) => <React.Fragment key={_i}><button type="button" className={o.cls} onClick={o.pick}><span className="letter">{o.k}</span>{o.t}</button></React.Fragment>)}</div>
            <p className="muted" style={S(`font-size: 14px`)}>{freshFb}</p>
          </div>
        </div>
      </> : null}

      {(tPlanner) ? <>
        <div className="card pad stack" style={S(`gap: 12px`)}>
          <h3 className="h3">Your Pearson exam sitting</h3>
          <div className="seg" role="tablist" aria-label="Exam sitting">{(sittings || []).map((s, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={s.cls} onClick={s.go}>{s.label}</button></React.Fragment>)}</div>
          <p className="muted" style={S(`font-size: 13px`)}>Check exact dates on Pearson's published timetable.</p>
        </div>
        <div className="card list">{(plan || []).map((w, _i) => <React.Fragment key={_i}><div className="li"><span className="chip" style={S(`min-width: 70px; justify-content: center`)}>{w.wk}</span><span style={S(`flex: 1; min-width: 200px`)}>{w.task}</span></div></React.Fragment>)}</div>
      </> : null}

      {(tResit) ? <>
        <div className="card pad stack" style={S(`gap: 12px; align-items: flex-start`)}>
          <h3 className="h3">Resit Mode · P1</h3>
          <p className="muted">A 10-minute diagnostic shows which chapters to revise first.</p>
          <button type="button" className="btn btn-p" onClick={runDiag}>{diagLabel}</button>
        </div>
        {(diag) ? <><div className="card list">{(diagRows || []).map((d, _i) => <React.Fragment key={_i}><div className="li"><span><b style={S(`font-weight: 500`)}>{d.n}.</b> {d.ch}</span><span className={d.cls}>{d.lvl}</span></div></React.Fragment>)}</div></> : null}
      </> : null}

      {(tWhere) ? <>
        <div className="card pad stack" style={S(`gap: 12px`)}>
          <h3 className="h3">Where did I lose the mark?</h3>
          <p className="muted">Pick the first line where the method goes wrong.</p>
          <p className="mono" style={S(`font-size: 14px`)}>Find ∫ (4x³ − 2/x²) dx</p>
          <div className="stack" style={S(`gap: 8px`)}>{(wlLines || []).map((o, _i) => <React.Fragment key={_i}><button type="button" className={o.cls} onClick={o.pick}><span className="mono" style={S(`color: #5B6478`)}>{o.k}</span><span className="mono">{o.t}</span></button></React.Fragment>)}</div>
          {(wlDone) ? <><div style={S(`background: #F1F6FC; border-radius: 12px; padding: 14px; font-size: 14px; line-height: 1.5`)}>{wlFb}</div></> : null}
        </div>
      </> : null}

      {(tArabic) ? <>
        <div className="card pad stack" style={S(`gap: 12px`)}>
          <button type="button" role="switch" aria-checked={arabicStr} onClick={toggleArabic} className="row between" style={S(`width: 100%`)}><span className="stack" style={S(`gap: 2px; text-align: left`)}><span style={S(`font-weight: 500`)}>Optional Arabic explanations</span><span className="muted" style={S(`font-size: 13px`)}>Exam questions and model answers always stay in English.</span></span><span className={arabicSw}><span></span></span></button>
        </div>
        <div className="card scroll"><table className="tbl"><thead><tr><th>English</th><th>العربية</th></tr></thead><tbody>{(glossary || []).map((g, _i) => <React.Fragment key={_i}><tr><td>{g.en}</td><td dir="rtl" lang="ar">{g.ar}</td></tr></React.Fragment>)}</tbody></table></div>
        {(arabic) ? <><div className="card pad" dir="rtl" lang="ar" style={S(`line-height: 1.8`)}>لاشتقاق ‎axⁿ‎ نضرب في الأس ثم نطرح واحدًا من الأس. مثال: مشتقة ‎3x⁴‎ هي ‎12x³‎.</div></> : null}
      </> : null}

      {(tParent) ? <>
        <div className="card pad stack" style={S(`gap: 12px`)}>
          <button type="button" role="switch" aria-checked={parentStr} onClick={toggleParent} className="row between" style={S(`width: 100%`)}><span className="stack" style={S(`gap: 2px; text-align: left`)}><span style={S(`font-weight: 500`)}>Send weekly updates to my parent</span><span className="muted" style={S(`font-size: 13px`)}>Only with your permission. You can turn this off any time.</span></span><span className={parentSw}><span></span></span></button>
        </div>
        {(parent) ? <><div className="card pad stack" style={S(`gap: 8px; font-size: 14px; line-height: 1.6`)}><span className="eyebrow">Preview · this week</span><span>Attendance: in-person session booked for Sat 19 Dec.</span><span>Homework: {parentHw}</span><span>Next focus: {parentFocus}</span></div></> : null}
      </> : null}
    </section>
  </> : null}

  {/* ============ TEACHER ============ */}
  {(isTeacher) ? <>
    <section className="sec" style={S(`padding-top: 36px`)}>
      <div className="row between"><div className="stack" style={S(`gap: 6px`)}><h1 className="h1" style={S(`font-size: 40px`)}>P1 · Pure Mathematics 1</h1><span className="muted" style={S(`font-size: 14px`)}>Teacher dashboard · Omar Khalil</span></div></div>
      {(liveReq) ? <><div className="card row between" style={S(`padding: 14px 18px`)}><span style={S(`font-size: 14px`)}><b style={S(`font-weight: 500`)}>Follow-up team:</b> many students are stuck on Integration.</span><button type="button" className="btn btn-sm btn-p" onClick={scheduleLive}>{liveBtn}</button></div></> : null}
      <div className="seg" role="tablist" aria-label="Teacher sections">{(tTabs || []).map((t, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={t.cls} onClick={t.go}>{t.label}</button></React.Fragment>)}</div>

      {(ttSubs) ? <>
        <div className="split">
          <div className="card list">
            {(subs || []).map((s, _i) => <React.Fragment key={_i}>
              <button type="button" className="li" onClick={s.open} style={S(`width: 100%`)}><div className="stack" style={S(`gap: 3px`)}><span style={S(`font-weight: 500`)}>{s.title}</span><span className="muted" style={S(`font-size: 13px`)}>{s.who}</span></div><span className={s.cls}>{s.st}</span></button>
            </React.Fragment>)}
          </div>
          <div className="card pad stack" style={S(`gap: 14px`)}>
            {(revExam) ? <>
              <h3 className="h3">Chapter test · Demo Student</h3>
              {(revRows || []).map((r, _i) => <React.Fragment key={_i}>
                <div className="stack" style={S(`gap: 8px; padding-bottom: 12px; border-bottom: 1px solid #E3EAF3`)}>
                  <div className="row between"><span style={S(`font-weight: 500`)}>{r.q} · <span className="muted">{r.topic}</span></span><span className="row" style={S(`gap: 6px; flex-wrap: nowrap`)}><input className="inp" type="number" min="0" max={r.max} aria-label={`Marks for ${r.q}`} value={r.val} onChange={r.set} style={S(`width: 72px; min-height: 36px; padding: 6px 10px`)} /><span className="muted" style={S(`white-space: nowrap`)}>/ {r.max}</span></span></div>
                  <span className="muted" style={S(`font-size: 14px; line-height: 1.5`)}>{r.ans}</span>
                </div>
              </React.Fragment>)}
              <label className="lbl">Feedback<textarea className="inp" value={exFb} onChange={onExFb}></textarea></label>
              <button type="button" className="btn btn-p" onClick={publishExam} style={S(`align-self: flex-start`)}>Publish result</button>
            </> : null}
            {(revHw) ? <>
              <h3 className="h3">{rh.title} · Demo Student</h3>
              <div style={S(`background: #F1F6FC; border-radius: 12px; padding: 14px; font-size: 14px; line-height: 1.5`)}>{rh.answer}</div>
              <span className="muted" style={S(`font-size: 13px`)}>{rh.filesLabel}</span>
              <label className="lbl">Mark out of 10<input className="inp" type="number" min="0" max="10" value={rh.mark} onChange={rh.setMark} style={S(`max-width: 120px`)} /></label>
              <label className="lbl">Feedback<textarea className="inp" value={rh.fb} onChange={rh.setFb}></textarea></label>
              <div className="row"><button type="button" className="btn btn-p" onClick={rh.publish}>Publish mark</button><button type="button" className="btn btn-g" onClick={rh.redo}>Ask to redo</button></div>
            </> : null}
            {(revNone) ? <><p className="muted">{revHint}</p></> : null}
          </div>
        </div>
      </> : null}

      {(ttCreate) ? <>
        <div className="card pad stack" style={S(`gap: 12px; max-width: 640px; align-items: flex-start`)}>
          <h3 className="h3">Homework and exams are made in your class</h3>
          <p className="muted">Use the maker to build digital homework or a timed exam with multiple choice, connect, fill the blanks and written questions. It is announced on the class board when you publish.</p>
          <div className="row"><button type="button" className="btn btn-p" onClick={() => this.setState({ view: 'class', classCid: 'p1', classTab: 'homework', workOpen: 'new-homework' })}>New homework</button><button type="button" className="btn btn-w" onClick={() => this.setState({ view: 'class', classCid: 'p1', classTab: 'exams', workOpen: 'new-exam' })}>New exam</button></div>
        </div>
      </> : null}

      {(ttCourses) ? <>
        <div className="g3">
          {(tCourses || []).map((c, _i) => <React.Fragment key={_i}><div className="card pad stack" style={S(`gap: 8px`)}><span className="chip" style={S(`align-self: flex-start`)}>{c.code}</span><h3 className="h3">{c.title}</h3><span className="muted" style={S(`font-size: 14px`)}>{c.meta}</span></div></React.Fragment>)}
        </div>
      </> : null}
      {ttCues ? <LessonEditor app={this} /> : null}
    </section>
  </> : null}

  {/* ============ FOLLOW-UP ============ */}
  {(isFollow) ? <>
    <section className="sec" style={S(`padding-top: 36px`)}>
      <div className="stack" style={S(`gap: 6px`)}><h1 className="h1" style={S(`font-size: 40px`)}>Queue</h1></div>
      <div className="split">
        <div className="card list">
          {(fuQueue || []).map((f, _i) => <React.Fragment key={_i}>
            <div className="li" style={S(`align-items: flex-start`)}>
              <div className="stack" style={S(`gap: 4px; min-width: 0; flex: 1 1 240px`)}><span className={f.cls} style={S(`align-self: flex-start`)}>{f.type}</span><span style={S(`font-weight: 500`)}>{f.who}</span><span className="muted" style={S(`font-size: 13px`)}>{f.detail}</span></div>
              {(f.open) ? <><div className="row" style={S(`gap: 6px`)}>{(f.actions || []).map((a, _i) => <React.Fragment key={_i}><button type="button" className="btn btn-sm btn-g" onClick={a.go}>{a.label}</button></React.Fragment>)}</div></> : null}
              {(f.closed) ? <><span className="chip d">{f.done}</span></> : null}
            </div>
          </React.Fragment>)}
        </div>
        <div className="card pad stack" style={S(`gap: 14px`)}>
          <h3 className="h3">Weak topics this week</h3>
          {(weak || []).map((w, _i) => <React.Fragment key={_i}><div className="stack" style={S(`gap: 6px`)}><div className="row between" style={S(`font-size: 14px`)}><span>{w.name}</span><span className="muted">{w.n}</span></div><div className="bar"><div style={S(`width: ${w.w}`)}></div></div></div></React.Fragment>)}
          <span className="muted" style={S(`font-size: 12px`)}>Sample counts for the demo.</span>
          <button type="button" className="btn btn-d" onClick={requestLive} disabled={liveReq}>{liveReqLabel}</button>
        </div>
      </div>
    </section>
  </> : null}

  {/* ============ ADMIN ============ */}
  {(isAdmin) ? <>
    <section className="sec" style={S(`padding-top: 36px`)}>
      <div className="stack" style={S(`gap: 6px`)}><h1 className="h1" style={S(`font-size: 40px`)}>Academy settings</h1></div>
      <div className="seg" role="tablist" aria-label="Admin sections">{(aTabs || []).map((t, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={t.cls} onClick={t.go}>{t.label}</button></React.Fragment>)}</div>
      {this.state.aTab === 'accounts' ? <AccountsAdmin /> : null}
      {(atCat) ? <>
        <div className="card scroll"><table className="tbl"><thead><tr><th>Year</th><th>Qualification</th><th>Live courses</th><th>Coming soon</th></tr></thead><tbody>{(adminYears || []).map((y, _i) => <React.Fragment key={_i}><tr><td>{y.title}</td><td>{y.qual}</td><td>{y.live}</td><td>{y.soon}</td></tr></React.Fragment>)}</tbody></table></div>
        <div className="card scroll"><table className="tbl"><thead><tr><th>Teacher</th><th>Courses</th><th>Materials</th></tr></thead><tbody>{(teachers || []).map((t, _i) => <React.Fragment key={_i}><tr><td>{t.name}</td><td>{t.units}</td><td>Videos · Study Guide · worksheets</td></tr></React.Fragment>)}</tbody></table></div>
      </> : null}
      {(atPrices) ? <>
        <div className="card list">{(adminBundles || []).map((b, _i) => <React.Fragment key={_i}><div className="li"><span style={S(`flex: 1 1 220px`)}>{b.title}</span><label className="field" style={S(`width: 200px`)}><span style={S(`font-size: 13px`)}>IQD</span><input type="number" aria-label={`Price for ${b.title}`} value={b.price} onChange={b.set} /></label></div></React.Fragment>)}</div>
        <p className="muted" style={S(`font-size: 13px`)}>Changes apply across the demo straight away.</p>
      </> : null}
      {(atPurch) ? <>
        <div className="card scroll"><table className="tbl"><thead><tr><th>Student</th><th>Item</th><th>In-person</th><th>Paid</th></tr></thead><tbody>{(purchases || []).map((p, _i) => <React.Fragment key={_i}><tr><td>{p.who}</td><td>{p.item}</td><td>{p.ip}</td><td>{p.paid}</td></tr></React.Fragment>)}</tbody></table></div>
      </> : null}
      {(atBook) ? <>
        {(noAdminBookings) ? <><div className="card pad muted">No bookings yet. Buy a course with the in-person add-on as the student, then book a session.</div></> : null}
        <div className="card list">{(adminBookings || []).map((b, _i) => <React.Fragment key={_i}><div className="li"><div className="stack" style={S(`gap: 3px; flex: 1 1 200px`)}><span style={S(`font-weight: 500`)}>Demo Student · {b.course}</span><span className="muted" style={S(`font-size: 13px`)}>{b.date} · Academy practice assessment</span></div><div className="row" style={S(`gap: 8px`)}><label className="field" style={S(`width: 130px`)}><input type="number" aria-label="Mark out of 40" value={b.mark} onChange={b.setMark} /><span style={S(`font-size: 13px`)}>/40</span></label><button type="button" className="btn btn-sm btn-p" onClick={b.save}>{b.saveLabel}</button></div></div></React.Fragment>)}</div>
      </> : null}
    </section>
  </> : null}

  {this.state.view === 'class' ? <ClassSpace app={this} /> : null}

  <footer className="ftr">
    <div className="row between" style={S(`gap: 16px`)}>
      <div className="stack" style={S(`gap: 6px`)}>
        <span style={S(`color: #fff; font-weight: 600`)}>Questions? WhatsApp: {WHATSAPP ? <a href={'https://wa.me/' + WHATSAPP} target="_blank" rel="noopener noreferrer" style={S(`text-decoration: underline`)}>+{WHATSAPP}</a> : '[WhatsApp number]'} · [Academy address]</span>
        <nav className="flinks" aria-label="More">
          <button type="button" onClick={() => this.setState({ view: 'courses' })}>Courses</button>
          <button type="button" onClick={() => this.setState({ view: 'faq' })}>Questions</button>
        </nav>
        <span>© 2026 Malazim. Not affiliated with Pearson. Pearson Edexcel names describe the qualifications taught.</span>
      </div>
      {/* role switch: admin accounts can view the site as any role */}
      {this.state.account && this.state.account.role === 'admin' ? <div className="row" style={S(`gap: 10px`)}>
        <span>View as</span>
        <div className="seg" role="tablist" aria-label="Role">
          {(roles || []).map((r, _i) => <React.Fragment key={_i}><button type="button" role="tab" className={r.cls} onClick={r.go} style={S(`height: 30px; font-size: 13px`)}>{r.label}</button></React.Fragment>)}
        </div>
        <button type="button" onClick={() => window.resetDemo()} style={S(`text-decoration: underline`)}>Reset</button>
      </div> : null}
    </div>
  </footer>
  </main>

  {/* MOBILE TAB BAR */}
  <nav className="mtab" aria-label="Main">
    {(mtabs || []).map((m, _i) => <React.Fragment key={_i}>
      <button type="button" className={m.cls} onClick={m.go}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={m.icon}></path></svg><span>{m.label}</span></button>
    </React.Fragment>)}
  </nav>

  <Modals app={this} />

  {/* SUBMIT CONFIRM */}
  {(exConfirm) ? <>
    <div className="modal" role="dialog" aria-modal="true" aria-label="Submit exam">
      <div className="card" style={S(`max-width: 420px; width: 100%; padding: 24px; display: flex; flex-direction: column; gap: 14px`)}>
        <h3 className="h2">Submit your exam?</h3>
        <p className="muted">{confirmText}</p>
        <div className="row" style={S(`justify-content: flex-end`)}><button type="button" className="btn btn-g" onClick={cancelSubmit}>Keep working</button><button type="button" className="btn btn-p" onClick={submitExam}>Submit</button></div>
      </div>
    </div>
  </> : null}
</div>
    );
  }
}
