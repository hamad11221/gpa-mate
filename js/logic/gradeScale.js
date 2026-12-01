// js/logic/gradeScale.js — Business logic layer
// UBT grading scales. 5.00 is the default; 4.00 is offered in Settings.

const LETTERS = ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'F'];
const POINTS = {
  5: [5.0, 4.75, 4.5, 4.0, 3.5, 3.0, 2.5, 2.0, 1.0],
  4: [4.0, 3.75, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0, 0.0],
};
const RANK_MIN = {
  5: [4.5, 3.75, 2.75, 2.0],
  4: [3.5, 2.75, 1.75, 1.0],
};
const RANK_NAMES = ['Excellent', 'Very Good', 'Good', 'Pass'];

export const GradeScale = {
  LETTERS,

  isValidMax(max) {
    return max === 5 || max === 4;
  },

  grades(max) {
    return LETTERS.map((letter, i) => ({ letter, points: POINTS[max][i] }));
  },

  points(letter, max) {
    const i = LETTERS.indexOf(letter);
    if (i < 0) throw new Error(`Unknown grade ${letter}`);
    return POINTS[max][i];
  },

  // Lowest letter whose points are at least the given value (null if above max).
  letterFor(value, max) {
    let found = null;
    for (const g of this.grades(max)) if (g.points + 1e-9 >= value) found = g;
    return found;
  },

  rank(gpa, max) {
    if (gpa === null || gpa === undefined) return { name: '—', tone: 'muted' };
    const mins = RANK_MIN[max];
    for (let i = 0; i < mins.length; i++) {
      if (gpa + 1e-9 >= mins[i]) return { name: RANK_NAMES[i], tone: i <= 1 ? 'good' : i === 2 ? 'ok' : 'pass' };
    }
    return { name: `Below ${mins[3].toFixed(2)}`, tone: 'bad' };
  },

  passMin(max) {
    return RANK_MIN[max][3];
  },
};
