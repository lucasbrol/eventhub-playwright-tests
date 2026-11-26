// "Who tests the tests?"
//
// Reads the JSON report of a run made in bug mode (EVENTHUB_BUGS=BUG-001,BUG-002) and checks that:
//   1. every test tagged @BUG-001 / @BUG-002 FAILED  -> the suite really detects the known bugs
//   2. no other test failed                         -> the bugs do not break unrelated tests
//
// Usage: node scripts/verify-bug-detection.js bug-mode-results.json

const fs = require('node:fs');

const reportPath = process.argv[2] || 'bug-mode-results.json';
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));

// Collect every test from the nested suites of the JSON report.
function collectTests(suite, found = []) {
  for (const spec of suite.specs || []) {
    for (const test of spec.tests) {
      found.push({ title: `[${test.projectName}] ${spec.file} > ${spec.title}`, tags: spec.tags, status: test.status });
    }
  }
  for (const child of suite.suites || []) collectTests(child, found);
  return found;
}

const tests = report.suites.flatMap((suite) => collectTests(suite));
const isBugTest = (test) => test.tags.some((tag) => /^@?BUG-\d+$/.test(tag));
const failed = (test) => test.status === 'unexpected';

const bugTestsThatPassed = tests.filter((test) => isBugTest(test) && !failed(test));
const otherTestsThatFailed = tests.filter((test) => !isBugTest(test) && failed(test));
const detected = tests.filter((test) => isBugTest(test) && failed(test));

console.log(`Bug-tagged tests that failed (expected): ${detected.length}`);

if (bugTestsThatPassed.length > 0) {
  console.error('\nThese tests should have FAILED in bug mode, but passed (the bug was not detected):');
  bugTestsThatPassed.forEach((test) => console.error(`  - ${test.title}`));
}
if (otherTestsThatFailed.length > 0) {
  console.error('\nThese tests are not tagged with a bug, but failed in bug mode:');
  otherTestsThatFailed.forEach((test) => console.error(`  - ${test.title}`));
}

if (detected.length === 0 || bugTestsThatPassed.length > 0 || otherTestsThatFailed.length > 0) {
  process.exit(1);
}
console.log('OK: the suite detects BUG-001 and BUG-002 and nothing else fails.');
