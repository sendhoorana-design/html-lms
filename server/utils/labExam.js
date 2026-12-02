// Builds one Lab Exam per student from the question bank (data/labQuestions.js).
const { questions } = require('../data/labQuestions');

const TITLE_PREFIX = 'Practical Exam';
const COMPONENTS = [
  { name: 'Aim & Procedure', max: 20, manual: true },
  { name: 'Program (source-code test cases)', max: 30, key: 'program' },
  { name: 'Output & Results (output test cases)', max: 30, key: 'output' },
  { name: 'Viva-Voce', max: 10, manual: true },
  { name: 'Record', max: 10, manual: true }
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic shuffle of question numbers 1..97, so every student gets a distinct question
// (until there are more students than questions, then it wraps around).
function questionOrder(seed = 2611) {
  const rnd = mulberry32(seed);
  const a = questions.map((q) => q.n);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const rubricFor = (q) => {
  const p = q.program.length;
  const o = q.output.length;
  return {
    kind: 'lab',
    total_marks: 100,
    task: 'Practical End Semester Lab Exam (individual question)',
    components: COMPONENTS.map((c) => ({
      name: c.name, max: c.max, manual: !!c.manual,
      checks: c.key === 'program' ? Array.from({ length: p }, (_, i) => i)
        : c.key === 'output' ? Array.from({ length: o }, (_, i) => p + i) : []
    }))
  };
};

function schemaText() {
  return COMPONENTS.map((c) => `  • ${c.name}: ${c.max} marks${c.manual ? ' (awarded by your faculty)' : ' (auto-evaluated from the test cases)'}`).join('\n') + '\n  Total: 100 marks';
}

function testCaseText(q) {
  const list = (arr) => arr.map((c, i) => `    ${i + 1}. ${c.label}`).join('\n');
  return `  Program test cases (source code):\n${list(q.program)}\n  Output test cases (rendered page):\n${list(q.output)}`;
}

function starterFor(q) {
  return `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Question ${q.n}</title>\n</head>\n<body>\n  <!-- Question ${q.n}: write your program here -->\n</body>\n</html>`;
}

function examDoc(q, { time_limit_minutes = 180, proctoring_enabled = true, created_by } = {}) {
  return {
    title: `${TITLE_PREFIX} – Q${q.n}`,
    instructions:
      `YOUR ALLOTTED QUESTION: "Q${q.n}"\n\n${q.text}\n\n` +
      `MARKING SCHEMA (100 marks)\n${schemaText()}\n\n` +
      `TEST CASES (evaluated on submit)\n${testCaseText(q)}\n\n` +
      `Use the "Self-evaluate" button any time to see which program and output test cases your current code passes. ` +
      `Your final result is evaluated automatically when you submit. Write HTML, CSS and JavaScript in the editor tabs; use Run to see the output.`,
    starter_code: starterFor(q),
    time_limit_minutes,
    violation_limit: 5,
    proctoring_enabled,
    multi_file_enabled: true,
    self_evaluate: true,
    checks: [...q.program, ...q.output],
    rubric: rubricFor(q),
    created_by
  };
}

module.exports = { TITLE_PREFIX, COMPONENTS, questions, questionOrder, examDoc, rubricFor };
