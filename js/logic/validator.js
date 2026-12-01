// js/logic/validator.js — Business logic layer: every input is checked here
// Each function returns null when the value is valid, or an error message.

import { GradeScale } from './gradeScale.js';

const isBlank = (v) => v === null || v === undefined || String(v).trim() === '';

export const InputValidator = {
  courseName(v) {
    if (isBlank(v)) return 'Enter a course name';
    if (String(v).trim().length > 30) return 'Use 30 characters or fewer';
    return null;
  },

  creditHours(v) {
    if (isBlank(v)) return 'Enter the credit hours';
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > 6) return 'Credit hours must be 1–6';
    return null;
  },

  grade(v) {
    return GradeScale.LETTERS.includes(v) ? null : 'Choose a grade';
  },

  semesterName(v) {
    if (isBlank(v)) return 'Enter a semester name';
    if (String(v).trim().length > 30) return 'Use 30 characters or fewer';
    return null;
  },

  gpa(v, max) {
    if (isBlank(v)) return 'Enter a GPA';
    const n = Number(v);
    if (Number.isNaN(n) || n < 0 || n > max) return `GPA must be 0.00–${max.toFixed(2)}`;
    return null;
  },

  completedHours(v) {
    if (isBlank(v)) return 'Enter the hours';
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 250) return 'Hours must be 0–250';
    return null;
  },

  plannedHours(v) {
    if (isBlank(v)) return 'Enter the hours';
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > 30) return 'Hours must be 1–30';
    return null;
  },

  // Validates a whole course list; returns { ok, errors: [{index, field, message}] }
  courses(list) {
    const errors = [];
    if (list.length === 0) errors.push({ index: -1, field: 'list', message: 'Add at least one course' });
    list.forEach((c, index) => {
      for (const [field, fn] of [['name', 'courseName'], ['creditHours', 'creditHours'], ['grade', 'grade']]) {
        const message = this[fn](c[field]);
        if (message) errors.push({ index, field, message });
      }
    });
    return { ok: errors.length === 0, errors };
  },
};
