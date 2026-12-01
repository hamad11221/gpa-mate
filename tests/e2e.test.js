// tests/e2e.test.js — end-to-end checks: Playwright drives Chrome at phone size
// Run with the app served on http://localhost:8765 (any static server).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const URL = process.env.APP_URL || 'http://localhost:8765/index.html';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let passed = 0;
const check = async (name, fn) => { await fn(); passed++; console.log('  ✓', name); };
const text = (sel) => page.locator(sel).first().innerText();

await page.goto(URL);
await page.evaluate(() => localStorage.clear());
await page.reload();

await check('E2E-01 home opens with an empty record', async () => assert.match(await text('.hero'), /No semesters yet/));
await check('E2E-02 tab bar has 5 tabs', async () => assert.equal(await page.locator('.tabbar button').count(), 5));
await page.click('[data-tab="calc"]');
await check('E2E-03 calculator shows 2 empty courses', async () => assert.equal(await page.locator('.course').count(), 2));
await page.fill('#c-semName', 'Fall 2025');
const rows = [['SE 101', '3', 'A+'], ['MATH 101', '3', 'B+'], ['ENGL 101', '3', 'A'], ['PHYS 101', '3', 'B'], ['CS 110', '3', 'B+']];
for (let i = 0; i < rows.length; i++) {
  if (i >= 2) await page.click('[data-action="add-course"]');
  await page.fill(`#c-name-${i}`, rows[i][0]);
  await page.fill(`#c-creditHours-${i}`, rows[i][1]);
  await page.selectOption(`#c-grade-${i}`, rows[i][2]);
}
await check('E2E-04 GPA updates live to 4.55', async () => assert.match(await text('#calc-result'), /4\.55/));
await check('E2E-05 15 credit hours (not "33333")', async () => assert.match(await text('#calc-result'), /15 credit hours/));
await page.fill('#c-creditHours-4', '7');
await check('E2E-06 7 credit hours shows the error under the field', async () => assert.equal(await text('#e-creditHours-4'), 'Credit hours must be 1–6'));
await page.fill('#c-creditHours-4', '3');
await check('E2E-07 error clears when fixed', async () => assert.equal(await text('#e-creditHours-4'), ''));
await page.click('[data-action="save-semester"]');
await check('E2E-08 save opens History with Fall 2025', async () => assert.match(await text('main'), /Fall 2025/));
await page.click('[data-tab="calc"]');
await page.click('[data-action="save-semester"]');
await check('E2E-09 saving an empty semester is blocked', async () => assert.equal(await text('#e-semName'), 'Enter a semester name'));
await page.click('[data-tab="settings"]');
await page.click('[data-action="sample"]');
await check('E2E-10 sample data: CGPA 4.45 Very Good', async () => { assert.match(await text('.hero'), /4\.45/); assert.match(await text('.hero'), /Very Good/); });
await page.click('[data-tab="planner"]');
await check('E2E-11 planner pre-filled from history', async () => assert.equal(await page.inputValue('#p-cgpa'), '4.45'));
await page.click('[data-action="plan"]');
await check('E2E-12 target 4.50 with 15 h → 4.60, aim for A', async () => { assert.match(await text('.required'), /4\.60/); assert.match(await text('main'), /A \(4\.75\)/); });
await page.fill('#p-target', '5.5');
await page.click('[data-action="plan"]');
await check('E2E-13 target above 5.00 is rejected', async () => assert.equal(await text('#e-p-target'), 'GPA must be 0.00–5.00'));
await page.click('[data-tab="advisor"]');
await check('E2E-14 advisor detects the falling GPA (−0.21)', async () => { assert.match(await text('.status-card'), /needs attention/); assert.match(await text('main'), /dropped by 0\.21/); });
await check('E2E-15 advisor names the weakest course (STAT 201)', async () => assert.match(await text('main'), /STAT 201 cost you the most/));
await page.click('[data-action="balance"]');
await check('E2E-16 balanced plan: hard courses B+, easy A', async () => {
  const t = await text('#balance-result');
  assert.match(t, /Data Structures[\s\S]*B\+/);
  assert.match(t, /Technical English[\s\S]*\bA\b/);
});
await check('E2E-17 plan reaches the goal (CGPA ≥ 4.50)', async () => assert.match(await text('#balance-result'), /CGPA of 4\.5\d/));
await page.click('[data-action="diff"][data-i="0"][data-d="hard"]');
await page.click('[data-action="balance"]');
await check('E2E-18 three hard courses → warning', async () => assert.match(await text('#balance-result'), /3 hard courses/));
await page.click('[data-tab="history"]');
await page.locator('[data-action="del-sem"]').first().click();
await check('E2E-19 delete removes the semester', async () => assert.match(await text('main'), /Semesters \(1\)/i));
await page.click('.toast button');
await check('E2E-20 Undo brings it back', async () => assert.match(await text('main'), /Semesters \(2\)/i));
await page.click('[data-tab="settings"]');
await page.click('[data-action="set-scale"][data-m="4"]');
await page.click('[data-action="save-settings"]');
await page.click('[data-tab="home"]');
await check('E2E-21 4.00 scale: CGPA 3.45', async () => assert.match(await text('.hero'), /3\.45/));
await page.reload();
await check('E2E-22 data is still there after closing the app', async () => assert.match(await text('.hero'), /3\.45/));
await page.click('[data-tab="settings"]');
await page.click('[data-action="reset"]');
await check('E2E-23 reset needs a second tap', async () => assert.match(await text('[data-action="reset"]'), /Tap again/));
await page.click('[data-action="reset"]');
await check('E2E-24 reset erases everything', async () => assert.match(await text('.hero'), /No semesters yet/));
await check('E2E-25 no JavaScript errors', async () => assert.deepEqual(errors, []));

await browser.close();
console.log(`\n${passed}/${passed} end-to-end checks passed`);
