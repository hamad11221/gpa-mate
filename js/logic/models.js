// js/logic/models.js — Business logic layer: domain classes

import { GradeScale } from './gradeScale.js';

export class Course {
  constructor(name, creditHours, grade) {
    this.name = name;
    this.creditHours = Number(creditHours);
    this.grade = grade;
  }

  qualityPoints(max) {
    return this.creditHours * GradeScale.points(this.grade, max);
  }

  static from(obj) {
    return new Course(obj.name, obj.creditHours, obj.grade);
  }
}

export class Semester {
  constructor(id, name, courses = [], savedAt = Date.now()) {
    this.id = id;
    this.name = name;
    this.courses = courses.map((c) => (c instanceof Course ? c : Course.from(c)));
    this.savedAt = savedAt;
  }

  get creditHours() {
    return this.courses.reduce((s, c) => s + c.creditHours, 0);
  }

  static from(obj) {
    return new Semester(obj.id, obj.name, obj.courses, obj.savedAt);
  }
}
