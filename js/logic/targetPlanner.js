// js/logic/targetPlanner.js — Business logic layer
// Required GPA = (target × (completed + planned) − current × completed) ÷ planned

import { GradeScale } from './gradeScale.js';

const EPS = 1e-9;

export const TargetPlanner = {
  requiredGpa({ currentGpa, completedCredits, targetGpa, plannedCredits }) {
    const total = completedCredits + plannedCredits;
    return (targetGpa * total - currentGpa * completedCredits) / plannedCredits;
  },

  // status: 'reached' (needs ≤ lowest grade), 'ok', 'unreachable' (needs > max)
  plan(input, max) {
    const required = this.requiredGpa(input);
    const lowest = GradeScale.grades(max).at(-1).points;
    let status = 'ok';
    if (required > max + EPS) status = 'unreachable';
    else if (required <= lowest + EPS) status = 'reached';
    const aim = status === 'ok' ? GradeScale.letterFor(required, max) : null;
    return { required, status, aim };
  },

  // What-if: new CGPA for each average letter over the planned hours
  whatIf({ currentGpa, completedCredits, plannedCredits }, max) {
    return GradeScale.grades(max).slice(0, 6).map((g) => ({
      letter: g.letter,
      points: g.points,
      newCgpa: (currentGpa * completedCredits + g.points * plannedCredits) / (completedCredits + plannedCredits),
    }));
  },
};
