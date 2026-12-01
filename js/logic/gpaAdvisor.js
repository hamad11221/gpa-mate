// js/logic/gpaAdvisor.js — Business logic layer
// GPA Advisor: turns the student's record into advice.
//  1. analyze()  – standing, trend (is the GPA falling?), weakest courses, tips
//  2. balance()  – balances next semester's courses: study load, weekly study
//                  hours per course and a target grade for each course that
//                  together reach the required GPA.
// No screen or storage code here: the UI layer calls these functions and
// shows the result, exactly like GpaCalculator and TargetPlanner.

const EPS = 1e-9;

// Rank boundaries used by UBT (5.00 scale) and the 4.00 equivalent.
const RANKS = {
  5: [
    { name: 'Excellent', min: 4.5 },
    { name: 'Very Good', min: 3.75 },
    { name: 'Good', min: 2.75 },
    { name: 'Pass', min: 2.0 },
    { name: 'Below 2.00', min: 0 },
  ],
  4: [
    { name: 'Excellent', min: 3.5 },
    { name: 'Very Good', min: 2.75 },
    { name: 'Good', min: 1.75 },
    { name: 'Pass', min: 1.0 },
    { name: 'Below 1.00', min: 0 },
  ],
};

// Study effort per difficulty: weekly hours = credit hours × 2 × factor.
const DIFFICULTY = {
  easy: { factor: 0.75, label: 'Easy' },
  medium: { factor: 1, label: 'Medium' },
  hard: { factor: 1.5, label: 'Hard' },
};

// How many grade steps a course may go below the base target grade.
// Hard courses get room to breathe; easy courses carry the GPA.
const MAX_DROP = { hard: 2, medium: 1, easy: 0 };

const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
const roundHalf = (x) => Math.round(x * 2) / 2;

export const GpaAdvisor = {
  ranks(maxPoints) {
    return RANKS[maxPoints] || RANKS[5];
  },

  rankOf(gpa, maxPoints) {
    return this.ranks(maxPoints).find((r) => gpa + EPS >= r.min);
  },

  // GPA needed over plannedCredits to move the CGPA to target.
  required(cgpa, completedCredits, target, plannedCredits) {
    if (plannedCredits <= 0) return null;
    return (target * (completedCredits + plannedCredits) - cgpa * completedCredits) / plannedCredits;
  },

  // ---------------------------------------------------------------- analyze
  // semesters: [{ name, gpa, credits, courses: [{ name, creditHours, points }] }]
  //            oldest first; points = grade points already read from GradeScale
  analyze({ semesters = [], cgpa = null, completedCredits = 0, maxPoints = 5, plannedCredits = 15 }) {
    const tips = [];
    const result = { rank: null, status: 'none', trend: null, weakCourses: [], tips };
    if (cgpa === null || semesters.length === 0) {
      tips.push({
        level: 'info',
        title: 'Save your first semester',
        text: 'Add and save a semester in the Calculator so the advisor can read your record.',
      });
      return result;
    }

    const ranks = this.ranks(maxPoints);
    const rank = this.rankOf(cgpa, maxPoints);
    const rankIndex = ranks.indexOf(rank);
    const passMin = ranks[ranks.length - 2].min;
    result.rank = rank.name;

    // 1. Standing
    if (cgpa + EPS < passMin) {
      result.status = 'danger';
      tips.push({
        level: 'danger',
        title: `Your CGPA is below ${passMin.toFixed(2)}`,
        text: `Register about 12 credit hours next semester, retake the courses you failed first and meet your academic advisor before registration.`,
      });
    } else if (rankIndex <= 1) {
      result.status = 'good';
    } else {
      result.status = 'ok';
    }

    // 2. Trend: compare the last semester with the one before and with the CGPA
    const last = semesters[semesters.length - 1];
    if (semesters.length >= 2) {
      const prev = semesters[semesters.length - 2];
      const change = round2(last.gpa - prev.gpa);
      const direction = change <= -0.1 ? 'down' : change >= 0.1 ? 'up' : 'stable';
      result.trend = { direction, change, from: prev.name, to: last.name };
      if (direction === 'down') {
        if (result.status !== 'danger') result.status = 'warning';
        tips.push({
          level: 'warning',
          title: `Your GPA dropped by ${Math.abs(change).toFixed(2)}`,
          text: `${last.name} (${last.gpa.toFixed(2)}) was lower than ${prev.name} (${prev.gpa.toFixed(2)}). ` +
            `Do not take more hard courses than last term, and use the course balancer below to plan your study hours.`,
        });
      } else if (direction === 'up') {
        tips.push({
          level: 'success',
          title: `Up ${change.toFixed(2)} since ${prev.name}`,
          text: 'Your last semester was better – keep the same study routine and course load.',
        });
      }
    }
    if (last.gpa + 0.1 <= cgpa && !(result.trend && result.trend.direction === 'down')) {
      tips.push({
        level: 'warning',
        title: 'Your last semester pulled your CGPA down',
        text: `${last.name} (${last.gpa.toFixed(2)}) is below your CGPA (${cgpa.toFixed(2)}).`,
      });
      if (result.status === 'good' || result.status === 'ok') result.status = 'warning';
    }

    // 3. Weakest courses: quality points lost compared with a full mark
    const all = [];
    for (const s of semesters) {
      for (const c of s.courses || []) {
        const lost = c.creditHours * (maxPoints - c.points);
        if (c.points + EPS < maxPoints * 0.8) all.push({ ...c, semester: s.name, lostPoints: round2(lost) });
      }
    }
    all.sort((a, b) => b.lostPoints - a.lostPoints || b.creditHours - a.creditHours);
    result.weakCourses = all.slice(0, 3);
    if (result.weakCourses.length) {
      const w = result.weakCourses[0];
      tips.push({
        level: 'info',
        title: `${w.name} cost you the most`,
        text: `It lost ${w.lostPoints.toFixed(2)} quality points (${w.creditHours} h). Courses with more credit hours move your GPA the most – give them the most study time.`,
      });
    }

    // 4. Close to a boundary: next rank up or risk of dropping a rank
    if (rankIndex > 0) {
      const next = ranks[rankIndex - 1];
      const need = this.required(cgpa, completedCredits, next.min, plannedCredits);
      if (need !== null && need <= maxPoints + EPS) {
        tips.push({
          level: 'success',
          title: `${next.name} is within reach`,
          text: `A semester GPA of ${round2(Math.max(need, 0)).toFixed(2)} over ${plannedCredits} hours lifts your CGPA to ${next.min.toFixed(2)}.`,
        });
      }
    }
    if (rankIndex < ranks.length - 1 && cgpa - rank.min < 0.15) {
      tips.push({
        level: 'warning',
        title: `Only ${round2(cgpa - rank.min).toFixed(2)} above ${rank.min.toFixed(2)}`,
        text: `One weak semester can drop you below ${rank.name}. Keep next semester's GPA at least ${cgpa.toFixed(2)}.`,
      });
    }
    return result;
  },

  // General habits that raise a GPA, ordered by what matters most for the status
  studyTips(status) {
    const base = [
      { title: 'Study 2 hours for every credit hour', text: 'A 3-hour course needs about 6 hours a week outside class. Put them in your calendar.' },
      { title: 'Review every week, not the night before', text: 'Spend 30 minutes after each lecture on the notes. Short reviews beat one long cram.' },
      { title: 'Never lose the easy marks', text: 'Attendance, homework, quizzes and projects are a large part of the grade – submit everything on time.' },
      { title: 'Solve past exams', text: 'Practise with past papers and sample questions under a timer before every midterm and final.' },
      { title: 'Use office hours early', text: 'Ask the instructor as soon as a topic is unclear – not the week of the final.' },
      { title: 'Study with a small group', text: 'Explaining a topic to a classmate shows you what you do not understand yet.' },
    ];
    if (status === 'danger' || status === 'warning') {
      base.unshift({ title: 'Lighten next semester', text: 'Take fewer hard courses together and use the balancer below to spread your study time.' });
    }
    return base;
  },

  // ---------------------------------------------------------------- balance
  // courses: [{ name, creditHours, difficulty: 'easy'|'medium'|'hard' }]
  // scale:   [{ letter, points }] from GradeScale, any order
  balance({ courses = [], requiredGpa, cgpa = null, maxPoints = 5, scale }) {
    const grades = [...scale].sort((a, b) => b.points - a.points);
    const passing = grades.slice(0, -1); // never plan for the lowest grade (F)
    const totalCredits = courses.reduce((s, c) => s + c.creditHours, 0);
    const warnings = [];
    const result = { totalCredits, loadScore: 0, loadLevel: 'none', plan: [], planGpa: null, reachable: true, warnings };
    if (totalCredits === 0) return result;

    // Load: weighted credit hours
    const loadScore = round2(courses.reduce((s, c) => s + c.creditHours * DIFFICULTY[c.difficulty].factor, 0));
    result.loadScore = loadScore;
    result.loadLevel = loadScore > 20 ? 'heavy' : loadScore >= 14 ? 'balanced' : 'light';

    const passMin = this.ranks(maxPoints)[this.ranks(maxPoints).length - 2].min;
    const suggestedMax = cgpa === null ? 18 : cgpa + EPS < passMin ? 12 : cgpa < maxPoints * 0.55 ? 15 : 18;
    result.suggestedMaxCredits = suggestedMax;
    if (totalCredits > suggestedMax) {
      warnings.push(`${totalCredits} hours is a lot for your CGPA – ${suggestedMax} hours or fewer is safer.`);
    }
    const hard = courses.filter((c) => c.difficulty === 'hard');
    const hardCredits = hard.reduce((s, c) => s + c.creditHours, 0);
    if (hard.length >= 3 || hardCredits > totalCredits / 2) {
      warnings.push(`${hard.length} hard courses (${hardCredits} h) in one semester – move one to next term or pair it with easier courses.`);
    }
    if (result.loadLevel === 'heavy') {
      warnings.push('Heavy load: expect more than 40 study hours a week.');
    }

    // Target grade per course
    let target = requiredGpa === null || requiredGpa === undefined ? passing[passing.length - 1].points : requiredGpa;
    if (target > maxPoints + EPS) {
      result.reachable = false;
      warnings.push(`The target needs ${round2(target).toFixed(2)}, above ${maxPoints.toFixed(2)}. Lower the target or add more credit hours.`);
    }
    target = Math.min(Math.max(target, passing[passing.length - 1].points), maxPoints);

    // Base grade: lowest grade whose points ≥ target
    let base = 0;
    for (let i = 0; i < passing.length; i++) if (passing[i].points + EPS >= target) base = i;

    // Start every course at the top grade, then lower grades in rounds –
    // hard courses first – as long as the average stays ≥ target.
    const idx = courses.map(() => 0);
    const avg = () => courses.reduce((s, c, i) => s + c.creditHours * passing[idx[i]].points, 0) / totalCredits;
    const order = courses
      .map((c, i) => i)
      .sort((a, b) => DIFFICULTY[courses[b].difficulty].factor - DIFFICULTY[courses[a].difficulty].factor ||
        courses[a].creditHours - courses[b].creditHours);
    let changed = true;
    while (changed) {
      changed = false;
      for (const i of order) {
        const floor = Math.min(base + MAX_DROP[courses[i].difficulty], passing.length - 1);
        if (idx[i] >= floor) continue;
        idx[i]++;
        if (avg() + EPS >= target) changed = true;
        else idx[i]--;
      }
    }

    const boost = cgpa !== null && cgpa + EPS < passMin ? 1.25 : 1;
    result.plan = courses.map((c, i) => ({
      name: c.name,
      creditHours: c.creditHours,
      difficulty: c.difficulty,
      targetLetter: passing[idx[i]].letter,
      targetPoints: passing[idx[i]].points,
      weeklyStudyHours: roundHalf(c.creditHours * 2 * DIFFICULTY[c.difficulty].factor * boost),
    }));
    result.planGpa = round2(avg());
    result.weeklyStudyHours = result.plan.reduce((s, p) => s + p.weeklyStudyHours, 0);
    return result;
  },
};

if (typeof window !== 'undefined') window.GpaAdvisor = GpaAdvisor;
