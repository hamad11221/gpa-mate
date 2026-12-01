// tests/advisor.test.mjs — unit tests for GpaAdvisor (run: node tests/advisor.test.mjs)
import assert from 'node:assert/strict';
import { GpaAdvisor } from '../js/logic/gpaAdvisor.js';

const SCALE = [
  { letter: 'A+', points: 5 }, { letter: 'A', points: 4.75 }, { letter: 'B+', points: 4.5 },
  { letter: 'B', points: 4 }, { letter: 'C+', points: 3.5 }, { letter: 'C', points: 3 },
  { letter: 'D+', points: 2.5 }, { letter: 'D', points: 2 }, { letter: 'F', points: 1 },
];
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ✓', name); };

const sem = (name, gpa, courses = []) => ({ name, gpa, credits: 15, courses });

test('AD-01 no semesters → asks to save one', () => {
  const r = GpaAdvisor.analyze({ semesters: [], cgpa: null });
  assert.equal(r.status, 'none');
  assert.equal(r.tips[0].title, 'Save your first semester');
});

test('AD-02 falling GPA is detected', () => {
  const r = GpaAdvisor.analyze({
    semesters: [sem('Fall 2025', 4.55), sem('Spring 2026', 4.2)], cgpa: 4.38, completedCredits: 30,
  });
  assert.equal(r.trend.direction, 'down');
  assert.equal(r.trend.change, -0.35);
  assert.equal(r.status, 'warning');
  assert.ok(r.tips.some((t) => t.title === 'Your GPA dropped by 0.35'));
});

test('AD-03 change of exactly −0.10 counts as falling (boundary)', () => {
  const r = GpaAdvisor.analyze({ semesters: [sem('A', 4.0), sem('B', 3.9)], cgpa: 3.95, completedCredits: 30 });
  assert.equal(r.trend.direction, 'down');
});

test('AD-04 change of −0.09 is stable (boundary)', () => {
  const r = GpaAdvisor.analyze({ semesters: [sem('A', 4.0), sem('B', 3.91)], cgpa: 3.95, completedCredits: 30 });
  assert.equal(r.trend.direction, 'stable');
});

test('AD-05 CGPA below 2.00 → danger', () => {
  const r = GpaAdvisor.analyze({ semesters: [sem('A', 1.8)], cgpa: 1.8, completedCredits: 15 });
  assert.equal(r.status, 'danger');
  assert.equal(r.rank, 'Below 2.00');
});

test('AD-06 weakest course = most quality points lost', () => {
  const r = GpaAdvisor.analyze({
    semesters: [sem('A', 3.9, [
      { name: 'Calculus III', creditHours: 3, points: 3 },   // loses 6
      { name: 'Physics', creditHours: 4, points: 3.5 },      // loses 6, more hours
      { name: 'English', creditHours: 2, points: 2 },        // loses 6
      { name: 'Programming', creditHours: 3, points: 5 },    // no loss
    ])], cgpa: 3.9, completedCredits: 15,
  });
  assert.equal(r.weakCourses[0].name, 'Physics');
  assert.equal(r.weakCourses.length, 3);
});

test('AD-07 next rank tip uses the target-planner formula', () => {
  const r = GpaAdvisor.analyze({ semesters: [sem('A', 4.45)], cgpa: 4.45, completedCredits: 30, plannedCredits: 15 });
  const tip = r.tips.find((t) => t.title === 'Excellent is within reach');
  assert.ok(tip.text.includes('4.60'));
});

test('BL-01 empty course list', () => {
  const r = GpaAdvisor.balance({ courses: [], requiredGpa: 4, scale: SCALE });
  assert.equal(r.totalCredits, 0);
  assert.deepEqual(r.plan, []);
});

test('BL-02 plan reaches the required GPA and hard courses get lower targets', () => {
  const courses = [
    { name: 'Data Structures', creditHours: 3, difficulty: 'hard' },
    { name: 'Calculus III', creditHours: 3, difficulty: 'hard' },
    { name: 'Software Eng.', creditHours: 3, difficulty: 'medium' },
    { name: 'English II', creditHours: 3, difficulty: 'easy' },
    { name: 'Islamic Culture', creditHours: 2, difficulty: 'easy' },
  ];
  const r = GpaAdvisor.balance({ courses, requiredGpa: 4.6, cgpa: 4.45, scale: SCALE });
  assert.ok(r.planGpa >= 4.6);
  const ds = r.plan.find((p) => p.name === 'Data Structures');
  const en = r.plan.find((p) => p.name === 'English II');
  assert.ok(ds.targetPoints < en.targetPoints);
  assert.equal(r.reachable, true);
});

test('BL-03 required GPA above 5.00 → not reachable', () => {
  const r = GpaAdvisor.balance({
    courses: [{ name: 'X', creditHours: 3, difficulty: 'medium' }], requiredGpa: 5.3, scale: SCALE,
  });
  assert.equal(r.reachable, false);
  assert.equal(r.plan[0].targetLetter, 'A+');
});

test('BL-04 three hard courses and too many hours give warnings', () => {
  const courses = ['A', 'B', 'C'].map((n) => ({ name: n, creditHours: 4, difficulty: 'hard' }))
    .concat([{ name: 'D', creditHours: 4, difficulty: 'medium' }]);
  const r = GpaAdvisor.balance({ courses, requiredGpa: 2, cgpa: 1.8, scale: SCALE });
  assert.equal(r.suggestedMaxCredits, 12);
  assert.equal(r.warnings.length, 3);
  assert.equal(r.loadLevel, 'heavy');
});

test('BL-05 weekly study hours = credits × 2 × difficulty', () => {
  const r = GpaAdvisor.balance({
    courses: [
      { name: 'H', creditHours: 3, difficulty: 'hard' },
      { name: 'E', creditHours: 2, difficulty: 'easy' },
    ], requiredGpa: 4, cgpa: 4, scale: SCALE,
  });
  assert.equal(r.plan[0].weeklyStudyHours, 9);
  assert.equal(r.plan[1].weeklyStudyHours, 3);
  assert.equal(r.weeklyStudyHours, 12);
});

console.log(`\n${passed}/${passed} advisor tests passed`);
