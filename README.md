# GPA Mate

**SE 206 – Introduction to Software Engineering · Project · Fall 2026**
University of Business and Technology (UBT) · Team 2 · Section 12 · Instructor: Dr. Haneen Alraddadi

GPA Mate is a mobile app that helps university students calculate their semester and cumulative GPA, plan the grades they need to reach a target, and get personal advice when their GPA is going down.

**Live app:** https://hamad11221.github.io/gpa-mate/

## Features

- **Semester GPA calculator** – updates live as you type, with validation under every field (credit hours 1–6).
- **Cumulative GPA and History** – save semesters, edit or delete them, with Undo.
- **Target planner** – the semester GPA and average grade you need for a target CGPA, plus a what-if table.
- **GPA Advisor** – warns when the GPA drops by 0.10 or more, lists the courses that cost the most points, and **balances next semester**: a target grade and weekly study hours for every course based on how hard it is.
- **UBT 5.00 scale** (A+ = 5.00 … F = 1.00) with a 4.00 option.
- **Offline and private** – no account, no server; data stays on the phone (localStorage).

## Architecture (three layers)

```
index.html                 entry page
manifest.json · sw.js      install + offline
css/styles.css             design
js/ui/app.js               UI layer – screens, navigation, Undo
js/logic/                  business logic layer
  gradeScale.js · models.js · validator.js
  gpaCalculator.js · targetPlanner.js · gpaAdvisor.js
js/data/storage.js         data layer – repositories over localStorage
tests/                     unit tests (18 + 12) and end-to-end checks (25)
```

Each layer only talks to the layer below it. The logic layer has no screen or storage code, so it is tested on its own.

## Run the tests

```bash
npm test                 # 18 logic + 12 GPA Advisor unit tests (Node.js)
npx http-server -p 8765  # serve the app, then:
npm run e2e              # 25 end-to-end checks with Playwright + Chrome
```

## Team

| Member | Student ID |
|---|---|
| Hamad Ali Al Hutailah (team leader) | YA0393 |
| Ali Alharbi | YB0227 |
| Mohammed Abdelmonem | XA0334 |
| Abdulrhman Adnan | ZX0046 |

Built with HTML5, CSS3 and JavaScript (ES6 modules) – no libraries.
