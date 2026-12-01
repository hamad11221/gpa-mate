// js/ui/app.js — User interface layer
// Screens and navigation only. Every calculation is done by the logic layer,
// and every read/write goes through the data layer.

import { GradeScale } from '../logic/gradeScale.js';
import { Course, Semester } from '../logic/models.js';
import { InputValidator } from '../logic/validator.js';
import { GpaCalculator, round2 } from '../logic/gpaCalculator.js';
import { TargetPlanner } from '../logic/targetPlanner.js';
import { GpaAdvisor } from '../logic/gpaAdvisor.js';
import { SemesterRepository, SettingsRepository, DraftRepository, resetAll } from '../data/storage.js';

// ------------------------------------------------------------------ helpers
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f2 = (x) => (x === null || x === undefined || Number.isNaN(x) ? '—' : round2(x).toFixed(2));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>'),
  calc: svg('<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 6.5h7"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01"/>'),
  target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'),
  advisor: svg('<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2V17h5v-1.2c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3Z"/>'),
  history: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  down: svg('<path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/>'),
  up: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M21 13V7h-6"/>'),
  alert: svg('<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>'),
  check: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  book: svg('<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5v-17Z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>'),
  scale: svg('<path d="M12 3v18M7 21h10"/><path d="M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0L5 7ZM19 7l-3 7a3 3 0 0 0 6 0l-3-7Z"/>'),
};
const TIP_ICON = { warning: ICON.alert, danger: ICON.alert, success: ICON.check, info: ICON.info };

// ------------------------------------------------------------------ state
const state = {
  tab: 'home',
  prevTab: 'home',
  calc: null,
  planner: null,
  plannerResult: null,
  balance: null,
  balanceResult: null,
  settingsDraft: null,
  resetArmed: false,
  showErrors: false,
};

const settings = () => SettingsRepository.get();
const scaleMax = () => settings().scale;

function emptyCourse() {
  return { name: '', creditHours: '', grade: '' };
}

function loadCalcDraft() {
  state.calc = DraftRepository.get('calc') || { id: null, name: '', courses: [emptyCourse(), emptyCourse()] };
}
function saveCalcDraft() {
  DraftRepository.save('calc', state.calc);
}

function summary() {
  const s = settings();
  const semesters = SemesterRepository.all();
  const cum = GpaCalculator.cumulative(semesters, s.scale, { cgpa: s.prevCgpa, credits: s.prevCredits });
  return { s, semesters, cum };
}

// Courses that are fully valid → Course objects (used for the live GPA)
function validCourses(list) {
  return list
    .filter((c) => !InputValidator.courseName(c.name) && !InputValidator.creditHours(c.creditHours) && !InputValidator.grade(c.grade))
    .map((c) => new Course(c.name.trim(), Number(c.creditHours), c.grade));
}

// ------------------------------------------------------------------ chrome
function topbar(title, subtitle, { logo = false, back = false } = {}) {
  return `<header class="topbar">
    ${back ? `<button class="icon-btn" data-action="back" aria-label="Back">${ICON.back}</button>` : ''}
    ${logo ? `<img class="logo" src="icons/icon-192.png" alt="">` : ''}
    <div class="titles"><h1>${title}</h1><p>${subtitle}</p></div>
    ${back ? '' : `<button class="icon-btn" data-action="go" data-tab="settings" aria-label="Settings">${ICON.gear}</button>`}
  </header>`;
}

function tabbar() {
  const tabs = [
    ['home', 'Home', ICON.home], ['calc', 'Calculate', ICON.calc], ['planner', 'Planner', ICON.target],
    ['advisor', 'Advisor', ICON.advisor], ['history', 'History', ICON.history],
  ];
  return `<nav class="tabbar"><div class="inner">${tabs
    .map(([id, label, icon]) => `<button class="${state.tab === id ? 'on' : ''}" data-action="go" data-tab="${id}">${icon}<span>${label}</span></button>`)
    .join('')}</div></nav>`;
}

function rankPill(gpa, max) {
  const r = GradeScale.rank(gpa, max);
  return `<span class="pill ${r.tone}">${r.name}</span>`;
}

// ------------------------------------------------------------------ Home
function homeScreen() {
  const { s, semesters, cum } = summary();
  const pct = cum.cgpa === null ? 0 : (cum.cgpa / s.scale) * 100;
  const rank = GradeScale.rank(cum.cgpa, s.scale);
  const last = semesters.at(-1);
  const lastGpa = last ? GpaCalculator.semesterGpa(last.courses, s.scale) : null;
  return `${topbar('GPA Mate', 'Your GPA, always up to date', { logo: true })}
  <main>
    <section class="hero">
      <div class="ring" style="--p:${pct.toFixed(1)}"><div><b>${f2(cum.cgpa)}</b><span>of ${s.scale.toFixed(2)}</span></div></div>
      <div><div class="label">Cumulative GPA</div><h2>${cum.cgpa === null ? 'No semesters yet' : `${rank.name} standing`}</h2>
      <span class="pill glass">${cum.credits} credit hours</span></div>
    </section>
    <div class="stats">
      <div class="stat"><b>${cum.credits}</b><span>Credit hours</span></div>
      <div class="stat"><b>${semesters.length}</b><span>Semesters</span></div>
      <div class="stat"><b>${s.scale.toFixed(2)}</b><span>Scale</span></div>
    </div>
    <div class="tiles">
      <button class="tile" data-action="go" data-tab="calc"><div class="ico">${ICON.calc}</div><b>Semester GPA</b><span>Enter courses &amp; grades</span></button>
      <button class="tile" data-action="go" data-tab="planner"><div class="ico">${ICON.target}</div><b>Target planner</b><span>Grades you need</span></button>
      <button class="tile" data-action="go" data-tab="advisor"><div class="ico">${ICON.advisor}</div><b>GPA Advisor</b><span>Tips &amp; course balance</span></button>
      <button class="tile" data-action="go" data-tab="history"><div class="ico">${ICON.history}</div><b>History</b><span>Edit saved semesters</span></button>
    </div>
    <div class="section-label">Latest semester</div>
    ${last ? `<div class="card row"><div><h3 style="margin:0">${esc(last.name)}</h3><span class="muted small">${last.creditHours} credit hours · ${last.courses.length} courses</span></div>
      <div style="text-align:right"><div class="big">${f2(lastGpa)}</div>${rankPill(lastGpa, s.scale)}</div></div>`
      : `<div class="card empty">${ICON.book}<p>No saved semesters yet.<br>Start in the Calculator, or load the sample data.</p>
      <button class="btn light" data-action="sample">Load sample data</button></div>`}
    <div class="section-label">How it works</div>
    <div class="card muted small" style="line-height:1.55">GPA = Σ (credit hours × grade points) ÷ Σ credit hours. Grades use the <b>${s.scale.toFixed(2)} scale</b> (A+ = ${f2(GradeScale.points('A+', s.scale))}, F = ${f2(GradeScale.points('F', s.scale))}). Change the scale in Settings.</div>
  </main>`;
}

// ------------------------------------------------------------------ Calculator
function calcScreen() {
  const max = scaleMax();
  const c = state.calc;
  const grades = GradeScale.grades(max);
  const rows = c.courses.map((course, i) => `
    <div class="card course" data-index="${i}">
      <div class="head"><div class="num">${i + 1}</div>
        <label class="field"><input data-calc="name" data-i="${i}" id="c-name-${i}" placeholder="Course name, e.g. SE 206" value="${esc(course.name)}" maxlength="30"><div class="err" id="e-name-${i}"></div></label>
        <button class="x" data-action="remove-course" data-i="${i}" aria-label="Remove course">✕</button></div>
      <div class="grid2">
        <label class="field"><span>Credit hours</span><input data-calc="creditHours" data-i="${i}" id="c-creditHours-${i}" inputmode="numeric" placeholder="1–6" value="${esc(course.creditHours)}"><div class="err" id="e-creditHours-${i}"></div></label>
        <label class="field"><span>Grade</span><select data-calc="grade" data-i="${i}" id="c-grade-${i}"><option value="">Select</option>${grades
          .map((g) => `<option value="${g.letter}" ${course.grade === g.letter ? 'selected' : ''}>${g.letter} · ${g.points.toFixed(2)}</option>`)
          .join('')}</select><div class="err" id="e-grade-${i}"></div></label>
      </div>
      <div class="calc-line" id="line-${i}"></div>
    </div>`).join('');
  return `${topbar(c.id ? 'Edit semester' : 'Semester GPA', 'Add your courses for this semester')}
  <main>
    <div class="result-dark" id="calc-result"></div>
    <label class="field"><span>Semester name</span><input data-calc="semName" id="c-semName" placeholder="e.g. Fall 2026" value="${esc(c.name)}" maxlength="30"><div class="err" id="e-semName"></div></label>
    <div class="section-label">Courses (${c.courses.length})</div>
    ${rows}
    <div class="err" id="e-list" style="margin:0 4px 10px"></div>
    <button class="btn ghost" data-action="add-course">${ICON.plus} Add course</button>
    <div style="height:12px"></div>
    <div class="btn-row"><button class="btn light" data-action="clear-calc">Clear</button><button class="btn primary" data-action="save-semester">Save semester</button></div>
  </main>`;
}

function updateCalcLive() {
  const max = scaleMax();
  const valid = validCourses(state.calc.courses);
  const t = GpaCalculator.totals(valid, max);
  const gpa = GpaCalculator.semesterGpa(valid, max);
  const box = $('#calc-result');
  if (box) {
    box.innerHTML = `<div class="row"><div><div class="label">Semester GPA</div>
      <div><span class="big">${f2(gpa)}</span> <small>/ ${max.toFixed(2)}</small></div>
      ${gpa === null ? '<span class="pill muted">Waiting for courses</span>' : rankPill(gpa, max)}</div>
      <div style="text-align:right;opacity:.85;font-size:15px;line-height:1.6">${t.credits} credit hours<br>${t.points.toFixed(2)} points</div></div>`;
  }
  state.calc.courses.forEach((c, i) => {
    const line = $('#line-' + i);
    if (!line) return;
    const ok = !InputValidator.creditHours(c.creditHours) && !InputValidator.grade(c.grade);
    line.innerHTML = ok
      ? `${Number(c.creditHours)} h × ${f2(GradeScale.points(c.grade, max))} = <b>${f2(Number(c.creditHours) * GradeScale.points(c.grade, max))}</b> points`
      : '';
  });
}

function setErr(id, msg, inputId) {
  const e = $('#' + id);
  if (e) e.textContent = msg || '';
  const input = inputId && $('#' + inputId);
  if (input) input.classList.toggle('invalid', !!msg);
}

function checkCalcField(field, i) {
  const c = state.calc.courses[i];
  const fn = { name: 'courseName', creditHours: 'creditHours', grade: 'grade' }[field];
  setErr(`e-${field}-${i}`, InputValidator[fn](c[field]), `c-${field}-${i}`);
}

function saveSemester() {
  const c = state.calc;
  const nameErr = InputValidator.semesterName(c.name);
  const check = InputValidator.courses(c.courses);
  setErr('e-semName', nameErr, 'c-semName');
  c.courses.forEach((_, i) => ['name', 'creditHours', 'grade'].forEach((f) => checkCalcField(f, i)));
  setErr('e-list', check.errors.find((e) => e.index === -1)?.message);
  if (nameErr || !check.ok) {
    toast('Fix the fields in red, then save again');
    return;
  }
  const semester = new Semester(c.id || uid(), c.name.trim(), c.courses.map((x) => new Course(x.name.trim(), Number(x.creditHours), x.grade)));
  SemesterRepository.upsert(semester);
  DraftRepository.clear('calc');
  loadCalcDraft();
  state.plannerResult = null;
  toast(`${semester.name} saved`);
  go('history');
}

// ------------------------------------------------------------------ Planner
function plannerDefaults() {
  const { s, cum } = summary();
  return {
    cgpa: cum.cgpa === null ? '' : f2(cum.cgpa),
    completed: String(cum.credits || ''),
    target: s.scale === 5 ? '4.50' : '3.50',
    planned: '15',
    prefilled: cum.cgpa !== null,
  };
}

function plannerScreen() {
  const max = scaleMax();
  if (!state.planner) state.planner = plannerDefaults();
  const p = state.planner;
  const r = state.plannerResult;
  let result = '';
  if (r) {
    const msg = r.status === 'unreachable'
      ? `<div class="note bad">Not reachable this semester – even straight A+ gives a CGPA of ${f2(r.best)}. Try a lower target or more credit hours.</div>`
      : r.status === 'reached'
        ? `<div class="note good">You already reach this target – just pass every course.</div>`
        : `<div class="note">Aim for an average of <b>${r.aim.letter} (${r.aim.points.toFixed(2)})</b> or better across your ${r.input.plannedCredits} credit hours.</div>`;
    result = `<div class="card center"><div class="required">${f2(Math.max(r.required, 0))}</div>
      <div class="muted" style="margin-bottom:12px">Required semester GPA (max ${max.toFixed(2)})</div>${msg}
      <div style="margin-top:10px"><button class="btn light" data-action="to-balancer">${ICON.scale} Balance my courses for this goal</button></div></div>
      <div class="card"><h3>What if I average…</h3><table><tr><th>Grade</th><th>Points</th><th class="r">New CGPA</th></tr>
      ${r.whatIf.map((w) => `<tr><td><b>${w.letter}</b></td><td>${w.points.toFixed(2)}</td><td class="r">${f2(w.newCgpa)} ${w.newCgpa + 1e-9 >= r.input.targetGpa ? '✓' : ''}</td></tr>`).join('')}</table></div>`;
  }
  return `${topbar('Target Planner', 'Find the GPA you need this semester')}
  <main>
    ${p.prefilled ? `<div class="note small" style="margin-bottom:12px">${ICON.info.replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')} Filled in from your saved semesters. You can change any value.</div>` : ''}
    <div class="card"><h3>Where you are now</h3><div class="grid2">
      <label class="field"><span>Current CGPA</span><input id="p-cgpa" data-plan="cgpa" inputmode="decimal" placeholder="e.g. 4.20" value="${esc(p.cgpa)}"><div class="err" id="e-p-cgpa"></div></label>
      <label class="field"><span>Hours completed</span><input id="p-completed" data-plan="completed" inputmode="numeric" placeholder="e.g. 60" value="${esc(p.completed)}"><div class="err" id="e-p-completed"></div></label></div></div>
    <div class="card"><h3>Where you want to be</h3><div class="grid2">
      <label class="field"><span>Target CGPA</span><input id="p-target" data-plan="target" inputmode="decimal" value="${esc(p.target)}"><div class="err" id="e-p-target"></div></label>
      <label class="field"><span>Hours this semester</span><input id="p-planned" data-plan="planned" inputmode="numeric" value="${esc(p.planned)}"><div class="err" id="e-p-planned"></div></label></div></div>
    <button class="btn primary" data-action="plan">${ICON.target} Calculate required GPA</button>
    <div style="height:12px"></div>
    ${result}
  </main>`;
}

function runPlanner() {
  const max = scaleMax();
  const p = state.planner;
  const errs = {
    cgpa: InputValidator.gpa(p.cgpa, max),
    completed: InputValidator.completedHours(p.completed),
    target: InputValidator.gpa(p.target, max),
    planned: InputValidator.plannedHours(p.planned),
  };
  for (const k of Object.keys(errs)) setErr('e-p-' + k, errs[k], 'p-' + k);
  if (Object.values(errs).some(Boolean)) return;
  const input = { currentGpa: Number(p.cgpa), completedCredits: Number(p.completed), targetGpa: Number(p.target), plannedCredits: Number(p.planned) };
  const plan = TargetPlanner.plan(input, max);
  const best = (input.currentGpa * input.completedCredits + max * input.plannedCredits) / (input.completedCredits + input.plannedCredits);
  state.plannerResult = { ...plan, input, best, whatIf: TargetPlanner.whatIf(input, max) };
  render();
}

// ------------------------------------------------------------------ Advisor
const STATUS_TEXT = {
  good: ['You are on track', 'Strong record – keep the same routine.', ICON.check],
  ok: ['Steady – room to grow', 'A few changes can lift you to the next rank.', ICON.up],
  warning: ['Your GPA needs attention', 'It is going down. Follow the tips below.', ICON.down],
  danger: ['Action needed now', 'Your CGPA is below the passing line.', ICON.alert],
  none: ['No data yet', 'Save a semester to get personal advice.', ICON.info],
};

function loadBalance() {
  state.balance = DraftRepository.get('balance') || {
    target: '',
    courses: [
      { name: '', creditHours: '3', difficulty: 'medium' },
      { name: '', creditHours: '3', difficulty: 'medium' },
      { name: '', creditHours: '3', difficulty: 'medium' },
    ],
  };
}

function advisorScreen() {
  const { s, semesters, cum } = summary();
  const max = s.scale;
  const analysis = GpaAdvisor.analyze({
    semesters: semesters.map((x) => ({
      name: x.name,
      gpa: GpaCalculator.semesterGpa(x.courses, max),
      credits: x.creditHours,
      courses: x.courses.map((c) => ({ name: c.name, creditHours: c.creditHours, points: GradeScale.points(c.grade, max) })),
    })),
    cgpa: cum.cgpa,
    completedCredits: cum.credits,
    maxPoints: max,
  });
  const [title, sub, icon] = STATUS_TEXT[analysis.status];
  const trend = analysis.trend
    ? `<span class="pill glass">${analysis.trend.direction === 'down' ? '▼' : analysis.trend.direction === 'up' ? '▲' : '■'} ${analysis.trend.change > 0 ? '+' : ''}${analysis.trend.change.toFixed(2)} since ${esc(analysis.trend.from)}</span>`
    : '';
  if (!state.balance) loadBalance();
  const b = state.balance;
  if (!b.target) b.target = cum.cgpa === null ? (max === 5 ? '4.00' : '3.00') : f2(Math.min(max, cum.cgpa >= GradeScale.passMin(max) ? cum.cgpa + 0.1 : GradeScale.passMin(max)));
  const tips = analysis.tips.map((t) => `<div class="card tip ${t.level}"><div class="dot">${TIP_ICON[t.level]}</div><div><b>${esc(t.title)}</b><p>${esc(t.text)}</p></div></div>`).join('');
  const weak = analysis.weakCourses.length
    ? `<div class="section-label">Courses that pulled you down</div><div class="card"><table><tr><th>Course</th><th>Grade</th><th class="r">Points lost</th></tr>
      ${analysis.weakCourses.map((w) => `<tr><td><b>${esc(w.name)}</b><br><span class="muted small">${esc(w.semester)} · ${w.creditHours} h</span></td><td>${w.points.toFixed(2)}</td><td class="r" style="color:var(--bad);font-weight:700">−${w.lostPoints.toFixed(2)}</td></tr>`).join('')}</table></div>`
    : '';
  const rows = b.courses.map((c, i) => `<div class="card course">
      <div class="head"><div class="num">${i + 1}</div>
        <label class="field"><input data-bal="name" data-i="${i}" id="b-name-${i}" placeholder="Course name" value="${esc(c.name)}" maxlength="30"><div class="err" id="e-b-name-${i}"></div></label>
        <button class="x" data-action="remove-bal" data-i="${i}" aria-label="Remove">✕</button></div>
      <div class="grid2" style="align-items:start">
        <label class="field"><span>Credit hours</span><input data-bal="creditHours" data-i="${i}" id="b-creditHours-${i}" inputmode="numeric" value="${esc(c.creditHours)}"><div class="err" id="e-b-creditHours-${i}"></div></label>
        <div class="field"><span style="display:block;margin-bottom:6px;font-size:14px;font-weight:600;color:#3a3d55">Difficulty</span>
          <div class="seg">${['easy', 'medium', 'hard'].map((d) => `<button class="${c.difficulty === d ? 'on ' + d : ''}" data-action="diff" data-i="${i}" data-d="${d}">${d[0].toUpperCase() + d.slice(1)}</button>`).join('')}</div></div>
      </div></div>`).join('');
  return `${topbar('GPA Advisor', 'Personal tips and a balanced semester')}
  <main>
    <section class="status-card ${analysis.status}"><div class="emoji">${icon}</div>
      <div><h2>${title}</h2><p>${sub}</p><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><span class="pill glass">CGPA ${f2(cum.cgpa)} · ${analysis.rank || '—'}</span>${trend}</div></div></section>
    <div class="section-label">Advice for you</div>
    ${tips}
    ${weak}
    <div class="section-label">Balance next semester</div>
    <div class="card small muted" style="line-height:1.5">Add next semester's courses and mark how hard each one is for you. The advisor gives each course a target grade – lower for hard courses, higher for easy ones – that still reaches your goal, and splits your weekly study time.</div>
    ${rows}
    <div class="err" id="e-b-list" style="margin:0 4px 10px"></div>
    <button class="btn ghost" data-action="add-bal">${ICON.plus} Add course</button>
    <div class="card" style="margin-top:12px"><label class="field" style="margin:0"><span>Target CGPA after this semester</span><input id="b-target" data-baltarget="1" inputmode="decimal" value="${esc(b.target)}"><div class="err" id="e-b-target"></div></label></div>
    <button class="btn primary" data-action="balance">${ICON.scale} Build my balanced plan</button>
    <div style="height:12px"></div>
    <div id="balance-result">${balanceResultHtml()}</div>
    <div class="section-label">Habits that raise your GPA</div>
    ${GpaAdvisor.studyTips(analysis.status).map((t, i) => `<div class="card tip info"><div class="dot" style="font-weight:800">${i + 1}</div><div><b>${esc(t.title)}</b><p>${esc(t.text)}</p></div></div>`).join('')}
  </main>`;
}

function balanceResultHtml() {
  const r = state.balanceResult;
  if (!r) return '';
  const max = scaleMax();
  const pct = Math.min(100, (r.loadScore / 24) * 100);
  const color = r.loadLevel === 'heavy' ? 'var(--bad)' : r.loadLevel === 'balanced' ? 'var(--brand)' : 'var(--good)';
  const label = { heavy: 'Heavy', balanced: 'Balanced', light: 'Light' }[r.loadLevel];
  return `<div class="card">
      <div class="row"><h3 style="margin:0">Semester load</h3><span class="pill ${r.loadLevel === 'heavy' ? 'bad' : r.loadLevel === 'balanced' ? 'ok' : 'good'}">${label}</span></div>
      <div class="meter"><i style="width:${pct}%;background:${color}"></i></div>
      <div class="muted small">${r.totalCredits} credit hours · load score ${r.loadScore.toFixed(1)} · about <b>${r.weeklyStudyHours}</b> study hours a week</div>
    </div>
    ${r.warnings.map((w) => `<div class="note warn" style="margin-bottom:10px">${esc(w)}</div>`).join('')}
    <div class="card"><h3>Your balanced plan</h3>
      <table><tr><th>Course</th><th>Target</th><th class="r">Study / week</th></tr>
      ${r.plan.map((p) => `<tr><td><b>${esc(p.name)}</b><br><span class="tag ${p.difficulty}">${p.difficulty[0].toUpperCase() + p.difficulty.slice(1)}</span> <span class="muted small">${p.creditHours} h</span></td>
        <td><span class="grade-chip">${p.targetLetter}</span></td><td class="r"><b>${p.weeklyStudyHours} h</b></td></tr>`).join('')}</table>
      <div class="note ${r.reachable ? 'good' : 'bad'}" style="margin-top:12px">${r.reachable
        ? `This plan gives a semester GPA of <b>${f2(r.planGpa)}</b> (needed ${f2(Math.max(r.required, 0))}) and a CGPA of <b>${f2(r.newCgpa)}</b>.`
        : `The target needs ${f2(r.required)} – more than ${max.toFixed(2)}. Even all A+ gives a CGPA of ${f2(r.newCgpa)}.`}</div>
    </div>`;
}

function runBalance() {
  const max = scaleMax();
  const b = state.balance;
  let bad = false;
  b.courses.forEach((c, i) => {
    const e1 = InputValidator.courseName(c.name);
    const e2 = InputValidator.creditHours(c.creditHours);
    setErr(`e-b-name-${i}`, e1, `b-name-${i}`);
    setErr(`e-b-creditHours-${i}`, e2, `b-creditHours-${i}`);
    if (e1 || e2) bad = true;
  });
  setErr('e-b-list', b.courses.length ? '' : 'Add at least one course');
  const tErr = InputValidator.gpa(b.target, max);
  setErr('e-b-target', tErr, 'b-target');
  if (bad || tErr || !b.courses.length) return;
  const { cum } = summary();
  const courses = b.courses.map((c) => ({ name: c.name.trim(), creditHours: Number(c.creditHours), difficulty: c.difficulty }));
  const planned = courses.reduce((s, c) => s + c.creditHours, 0);
  const target = Number(b.target);
  const required = cum.cgpa === null ? target
    : TargetPlanner.requiredGpa({ currentGpa: cum.cgpa, completedCredits: cum.credits, targetGpa: target, plannedCredits: planned });
  const r = GpaAdvisor.balance({ courses, requiredGpa: Math.max(required, GradeScale.passMin(max)), cgpa: cum.cgpa, maxPoints: max, scale: GradeScale.grades(max) });
  const newCgpa = cum.cgpa === null ? r.planGpa : (cum.points + r.planGpa * planned) / (cum.credits + planned);
  state.balanceResult = { ...r, required, newCgpa };
  $('#balance-result').innerHTML = balanceResultHtml();
  $('#balance-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ------------------------------------------------------------------ History
function historyScreen() {
  const { s, semesters, cum } = summary();
  const list = [...semesters].reverse();
  return `${topbar('History', 'Your saved semesters')}
  <main>
    <div class="card row"><div><div class="muted small">Cumulative GPA</div><div><span class="big" style="font-size:34px">${f2(cum.cgpa)}</span> <span class="muted">/ ${s.scale.toFixed(2)}</span></div></div>
      <div style="text-align:right">${rankPill(cum.cgpa, s.scale)}<div class="muted small" style="margin-top:6px">${cum.credits} credit hours</div></div></div>
    ${s.prevCredits ? `<div class="note small">Includes your previous record: ${f2(s.prevCgpa)} over ${s.prevCredits} hours (Settings).</div>` : ''}
    <div class="section-label">Semesters (${semesters.length})</div>
    ${list.length ? list.map((x, i) => {
      const gpa = GpaCalculator.semesterGpa(x.courses, s.scale);
      return `<details class="card sem" ${i === 0 ? 'open' : ''}><summary class="row"><div><h3 style="margin:0">${esc(x.name)}</h3><span class="muted small">${x.creditHours} credit hours · saved ${new Date(x.savedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
        <div style="text-align:right"><div class="big">${f2(gpa)}</div>${rankPill(gpa, s.scale)}</div></summary>
        <table style="margin-top:10px"><tr><th>Course</th><th class="r">Hours</th><th class="r">Grade</th><th class="r">Points</th></tr>
        ${x.courses.map((c) => `<tr><td>${esc(c.name)}</td><td class="r">${c.creditHours}</td><td class="r">${c.grade}</td><td class="r">${f2(c.qualityPoints(s.scale))}</td></tr>`).join('')}</table>
        <div class="btn-row" style="margin-top:12px"><button class="btn light" data-action="edit-sem" data-id="${x.id}">Edit</button><button class="btn danger" data-action="del-sem" data-id="${x.id}">Delete</button></div></details>`;
    }).join('') : `<div class="card empty">${ICON.history}<p>Nothing saved yet.</p><button class="btn light" data-action="go" data-tab="calc">Open the calculator</button></div>`}
  </main>`;
}

// ------------------------------------------------------------------ Settings
function settingsScreen() {
  if (!state.settingsDraft) {
    const s = settings();
    state.settingsDraft = { scale: s.scale, prevCgpa: s.prevCredits ? f2(s.prevCgpa) : '', prevCredits: s.prevCredits ? String(s.prevCredits) : '' };
  }
  const d = state.settingsDraft;
  return `${topbar('Settings', 'Grading scale and your previous record', { back: true })}
  <main>
    <div class="card"><h3>Grading scale</h3>
      <div class="seg" style="grid-template-columns:1fr 1fr">${[5, 4].map((m) => `<button class="${d.scale === m ? 'on medium' : ''}" data-action="set-scale" data-m="${m}">${m.toFixed(2)} scale${m === 5 ? ' (UBT)' : ''}</button>`).join('')}</div>
      <p class="muted small" style="margin:10px 0 0">${GradeScale.grades(d.scale).map((g) => `${g.letter} ${g.points.toFixed(2)}`).join(' · ')}</p></div>
    <div class="card"><h3>Previous record <span class="muted small">(optional)</span></h3>
      <p class="muted small" style="margin-top:0">Hours you finished before using GPA Mate. They are added to your CGPA.</p>
      <div class="grid2">
        <label class="field"><span>Previous CGPA</span><input id="s-prevCgpa" data-set="prevCgpa" inputmode="decimal" value="${esc(d.prevCgpa)}" placeholder="—"><div class="err" id="e-s-prevCgpa"></div></label>
        <label class="field"><span>Previous hours</span><input id="s-prevCredits" data-set="prevCredits" inputmode="numeric" value="${esc(d.prevCredits)}" placeholder="0"><div class="err" id="e-s-prevCredits"></div></label></div></div>
    <div class="btn-row"><button class="btn light" data-action="cancel-settings">Cancel</button><button class="btn primary" data-action="save-settings">Save</button></div>
    <div class="section-label">Data</div>
    <div class="card"><button class="btn light" data-action="sample">Load sample data (2 semesters)</button><div style="height:10px"></div>
      <button class="btn danger" data-action="reset">${state.resetArmed ? 'Tap again to erase everything' : 'Reset all data'}</button>
      <p class="muted small" style="margin:10px 0 0">All data is kept only on this phone. No account, no server.</p></div>
  </main>`;
}

function saveSettings() {
  const d = state.settingsDraft;
  const hasPrev = String(d.prevCgpa).trim() !== '' || String(d.prevCredits).trim() !== '';
  let e1 = null;
  let e2 = null;
  if (hasPrev) {
    e1 = InputValidator.gpa(d.prevCgpa, d.scale);
    e2 = InputValidator.completedHours(d.prevCredits);
  }
  setErr('e-s-prevCgpa', e1, 's-prevCgpa');
  setErr('e-s-prevCredits', e2, 's-prevCredits');
  if (e1 || e2) return;
  SettingsRepository.save({ scale: d.scale, prevCgpa: hasPrev ? Number(d.prevCgpa) : 0, prevCredits: hasPrev ? Number(d.prevCredits) : 0 });
  state.settingsDraft = null;
  state.planner = null;
  state.plannerResult = null;
  state.balanceResult = null;
  toast('Settings saved');
  go(state.prevTab);
}

// ------------------------------------------------------------------ sample data
function loadSample() {
  const mk = (name, rows, daysAgo) => new Semester(uid(), name, rows.map(([n, h, g]) => new Course(n, h, g)), Date.now() - daysAgo * 864e5);
  const fall = mk('Fall 2025', [['SE 101', 3, 'A+'], ['MATH 101', 3, 'B+'], ['ENGL 101', 3, 'A'], ['PHYS 101', 3, 'B'], ['CS 110', 3, 'B+']], 200);
  const spring = mk('Spring 2026', [['SE 201', 3, 'A'], ['MATH 102', 3, 'B'], ['ENGL 102', 3, 'A+'], ['STAT 201', 3, 'C+'], ['ARAB 101', 2, 'B+']], 60);
  SemesterRepository.saveAll([fall, spring]);
  SettingsRepository.save({ scale: 5, prevCgpa: 0, prevCredits: 0 });
  DraftRepository.save('balance', {
    target: '4.50',
    courses: [
      { name: 'SE 206', creditHours: '3', difficulty: 'medium' },
      { name: 'Data Structures', creditHours: '3', difficulty: 'hard' },
      { name: 'Calculus III', creditHours: '3', difficulty: 'hard' },
      { name: 'Technical English', creditHours: '3', difficulty: 'easy' },
      { name: 'Islamic Culture', creditHours: '2', difficulty: 'easy' },
    ],
  });
  state.balance = null;
  state.balanceResult = null;
  state.planner = null;
  state.plannerResult = null;
  state.settingsDraft = null;
  toast('Sample data loaded');
  go('home');
}

// ------------------------------------------------------------------ toast + undo
let toastTimer = null;
function toast(text, undo) {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Undo</button>' : ''}`;
  if (undo) el.querySelector('button').onclick = () => { undo(); el.remove(); };
  document.body.appendChild(el);
  toastTimer = setTimeout(() => el.remove(), undo ? 6000 : 2500);
}

// ------------------------------------------------------------------ navigation
function go(tab) {
  if (tab !== 'settings') state.settingsDraft = null;
  if (tab === 'settings' && state.tab !== 'settings') state.prevTab = state.tab;
  if (tab === 'planner' && state.tab !== 'planner') { state.planner = null; state.plannerResult = null; }
  state.resetArmed = false;
  state.tab = tab;
  render();
  window.scrollTo(0, 0);
}

function render() {
  const screens = { home: homeScreen, calc: calcScreen, planner: plannerScreen, advisor: advisorScreen, history: historyScreen, settings: settingsScreen };
  $('#app').innerHTML = `<div class="app">${screens[state.tab]()}</div>${state.tab === 'settings' ? '' : tabbar()}`;
  if (state.tab === 'calc') updateCalcLive();
}

// ------------------------------------------------------------------ events
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  const i = Number(el.dataset.i);
  switch (a) {
    case 'go': go(el.dataset.tab); break;
    case 'back': go(state.prevTab); break;
    case 'add-course': state.calc.courses.push(emptyCourse()); saveCalcDraft(); render(); break;
    case 'remove-course': {
      const [removed] = state.calc.courses.splice(i, 1);
      saveCalcDraft(); render();
      toast(`Removed ${removed.name || 'course ' + (i + 1)}`, () => { state.calc.courses.splice(i, 0, removed); saveCalcDraft(); if (state.tab === 'calc') render(); });
      break;
    }
    case 'clear-calc': {
      const old = state.calc;
      DraftRepository.clear('calc'); loadCalcDraft(); render();
      toast('Calculator cleared', () => { state.calc = old; saveCalcDraft(); if (state.tab === 'calc') render(); });
      break;
    }
    case 'save-semester': saveSemester(); break;
    case 'edit-sem': {
      const s = SemesterRepository.all().find((x) => x.id === el.dataset.id);
      state.calc = { id: s.id, name: s.name, courses: s.courses.map((c) => ({ name: c.name, creditHours: String(c.creditHours), grade: c.grade })) };
      saveCalcDraft(); go('calc');
      break;
    }
    case 'del-sem': {
      const res = SemesterRepository.remove(el.dataset.id);
      render();
      if (res) toast(`${res.removed.name} deleted`, () => { SemesterRepository.restore(res.removed, res.index); render(); });
      break;
    }
    case 'plan': runPlanner(); break;
    case 'to-balancer': {
      if (!state.balance) loadBalance();
      state.balance.target = state.planner.target;
      DraftRepository.save('balance', state.balance);
      go('advisor');
      setTimeout(() => $('#b-target')?.scrollIntoView({ block: 'center' }), 50);
      break;
    }
    case 'add-bal': state.balance.courses.push({ name: '', creditHours: '3', difficulty: 'medium' }); DraftRepository.save('balance', state.balance); render(); break;
    case 'remove-bal': {
      const [removed] = state.balance.courses.splice(i, 1);
      DraftRepository.save('balance', state.balance); render();
      toast(`Removed ${removed.name || 'course'}`, () => { state.balance.courses.splice(i, 0, removed); DraftRepository.save('balance', state.balance); if (state.tab === 'advisor') render(); });
      break;
    }
    case 'diff': {
      state.balance.courses[i].difficulty = el.dataset.d;
      DraftRepository.save('balance', state.balance);
      el.parentElement.querySelectorAll('button').forEach((btn) => { btn.className = btn === el ? 'on ' + el.dataset.d : ''; });
      break;
    }
    case 'balance': runBalance(); break;
    case 'set-scale': state.settingsDraft.scale = Number(el.dataset.m); render(); break;
    case 'cancel-settings': state.settingsDraft = null; go(state.prevTab); break;
    case 'save-settings': saveSettings(); break;
    case 'sample': loadSample(); break;
    case 'reset': {
      if (!state.resetArmed) {
        state.resetArmed = true; el.textContent = 'Tap again to erase everything';
        setTimeout(() => { if (state.resetArmed) { state.resetArmed = false; if (state.tab === 'settings') el.textContent = 'Reset all data'; } }, 4000);
      } else {
        resetAll(); state.resetArmed = false; state.settingsDraft = null; loadCalcDraft(); state.balance = null; state.balanceResult = null;
        toast('All data erased'); go('home');
      }
      break;
    }
    default: break;
  }
});

document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset.calc) {
    if (t.dataset.calc === 'semName') state.calc.name = t.value;
    else state.calc.courses[Number(t.dataset.i)][t.dataset.calc] = t.value;
    saveCalcDraft();
    updateCalcLive();
    if (t.dataset.calc === 'creditHours' || t.dataset.calc === 'grade') checkCalcField(t.dataset.calc, Number(t.dataset.i));
  } else if (t.dataset.plan) {
    state.planner[t.dataset.plan] = t.value;
  } else if (t.dataset.bal) {
    state.balance.courses[Number(t.dataset.i)][t.dataset.bal] = t.value;
    DraftRepository.save('balance', state.balance);
  } else if (t.dataset.baltarget) {
    state.balance.target = t.value;
    DraftRepository.save('balance', state.balance);
  } else if (t.dataset.set) {
    state.settingsDraft[t.dataset.set] = t.value;
  }
});

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset.calc === 'grade') { state.calc.courses[Number(t.dataset.i)].grade = t.value; saveCalcDraft(); updateCalcLive(); }
  if (t.dataset.calc === 'name') checkCalcField('name', Number(t.dataset.i));
});

// ------------------------------------------------------------------ start
loadCalcDraft();
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.GpaMate = { state, go };
