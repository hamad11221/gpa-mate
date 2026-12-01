// tests/logic.test.js — unit tests for the business logic layer (run: npm test)
import assert from 'node:assert/strict';
import { GradeScale } from '../js/logic/gradeScale.js';
import { Course } from '../js/logic/models.js';
import { InputValidator } from '../js/logic/validator.js';
import { GpaCalculator, round2 } from '../js/logic/gpaCalculator.js';
import { TargetPlanner } from '../js/logic/targetPlanner.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ✓', name); };
const C = (h, g) => new Course('X', h, g);

test('UT-01 A+ = 5.00 and F = 1.00 on the UBT scale', () => {
  assert.equal(GradeScale.points('A+', 5), 5);
  assert.equal(GradeScale.points('F', 5), 1);
});
test('UT-02 4.00 scale: B+ = 3.50', () => assert.equal(GradeScale.points('B+', 4), 3.5));
test('UT-03 unknown grade throws', () => assert.throws(() => GradeScale.points('Z', 5)));
test('UT-04 rank boundaries 4.50 / 3.75 / 2.75 / 2.00', () => {
  assert.equal(GradeScale.rank(4.5, 5).name, 'Excellent');
  assert.equal(GradeScale.rank(4.49, 5).name, 'Very Good');
  assert.equal(GradeScale.rank(2.75, 5).name, 'Good');
  assert.equal(GradeScale.rank(1.99, 5).name, 'Below 2.00');
});
test('UT-05 semester GPA of 5 courses = 4.55', () => {
  const list = [C(3, 'A+'), C(3, 'B+'), C(3, 'A'), C(3, 'B'), C(3, 'B+')];
  assert.equal(round2(GpaCalculator.semesterGpa(list, 5)), 4.55);
});
test('UT-06 no courses → GPA is null (no division by zero)', () => assert.equal(GpaCalculator.semesterGpa([], 5), null));
test('UT-07 credit hours given as text are converted to numbers', () => {
  const t = GpaCalculator.totals([new Course('A', '3', 'A+'), new Course('B', '3', 'A+')], 5);
  assert.equal(t.credits, 6);
});
test('UT-08 cumulative GPA includes the previous record', () => {
  const sem = { courses: [C(15, 'A+')] };
  const r = GpaCalculator.cumulative([sem], 5, { cgpa: 4, credits: 15 });
  assert.equal(r.cgpa, 4.5);
  assert.equal(r.credits, 30);
});
test('UT-09 rounding 1.005 shows 1.01 (Number.EPSILON fix)', () => assert.equal(round2(1.005), 1.01));
test('UT-10 credit hours boundaries: 0 ✗, 1 ✓, 6 ✓, 7 ✗', () => {
  assert.ok(InputValidator.creditHours('0'));
  assert.equal(InputValidator.creditHours('1'), null);
  assert.equal(InputValidator.creditHours('6'), null);
  assert.equal(InputValidator.creditHours('7'), 'Credit hours must be 1–6');
});
test('UT-11 credit hours must be a whole number', () => assert.ok(InputValidator.creditHours('2.5')));
test('UT-12 empty course name is rejected', () => assert.equal(InputValidator.courseName('  '), 'Enter a course name'));
test('UT-13 GPA above the scale is rejected', () => assert.ok(InputValidator.gpa('5.1', 5)));
test('UT-14 empty course list is rejected', () => assert.equal(InputValidator.courses([]).ok, false));
test('UT-15 required GPA: 4.45 over 29 h → 4.50 with 15 h needs 4.60', () => {
  const r = TargetPlanner.plan({ currentGpa: 4.45, completedCredits: 29, targetGpa: 4.5, plannedCredits: 15 }, 5);
  assert.equal(round2(r.required), 4.6);
  assert.equal(r.aim.letter, 'A');
  assert.equal(r.status, 'ok');
});
test('UT-16 exact A+ target is reachable (floating-point tolerance)', () => {
  const r = TargetPlanner.plan({ currentGpa: 4.7, completedCredits: 30, targetGpa: 4.8, plannedCredits: 15 }, 5);
  assert.equal(r.status, 'ok');
  assert.equal(r.aim.letter, 'A+');
});
test('UT-17 target above reach → unreachable', () => {
  const r = TargetPlanner.plan({ currentGpa: 3, completedCredits: 90, targetGpa: 4.5, plannedCredits: 15 }, 5);
  assert.equal(r.status, 'unreachable');
});
test('UT-18 target already reached', () => {
  const r = TargetPlanner.plan({ currentGpa: 4.8, completedCredits: 90, targetGpa: 4, plannedCredits: 15 }, 5);
  assert.equal(r.status, 'reached');
});

console.log(`\n${passed}/${passed} logic tests passed`);
