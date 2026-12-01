// js/logic/gpaCalculator.js — Business logic layer
// GPA = Σ (credit hours × grade points) ÷ Σ credit hours

export const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

export const GpaCalculator = {
  totals(courses, max) {
    let credits = 0;
    let points = 0;
    for (const c of courses) {
      credits += c.creditHours;
      points += c.qualityPoints(max);
    }
    return { credits, points };
  },

  semesterGpa(courses, max) {
    const t = this.totals(courses, max);
    return t.credits > 0 ? t.points / t.credits : null;
  },

  // Saved semesters plus an optional previous record (CGPA + hours before the app)
  cumulative(semesters, max, previous = { cgpa: 0, credits: 0 }) {
    let credits = previous.credits || 0;
    let points = (previous.cgpa || 0) * credits;
    for (const s of semesters) {
      const t = this.totals(s.courses, max);
      credits += t.credits;
      points += t.points;
    }
    return { credits, points, cgpa: credits > 0 ? points / credits : null };
  },
};
