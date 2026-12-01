// Static grader for Events (bug hunt). Student code is NEVER executed: it is checked with regex
// rules on the comment-stripped source, plus an optional compile-only syntax check (vm.Script
// parses but does not run). A bug counts as fixed when ANY one of its `alts` (a list of rules that
// must all hold) passes. Rule shapes: { has: 'regex' } | { not: 'regex' } | { syntax: true },
// each optionally with { flags: 'i' }.
const vm = require('vm');

function stripComments(code) {
  return String(code || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1');
}

function scriptsOf(code) {
  const out = [];
  const re = /<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi;
  let m;
  while ((m = re.exec(code))) out.push(m[1]);
  return out;
}

function syntaxOk(code) {
  try {
    scriptsOf(code).forEach((s) => { new vm.Script(s); });
    return true;
  } catch (e) { return false; }
}

function ruleOk(rule, code) {
  if (rule.syntax) return syntaxOk(code);
  try {
    if (rule.has != null) return new RegExp(rule.has, rule.flags || '').test(code);
    if (rule.not != null) return !new RegExp(rule.not, rule.flags || '').test(code);
  } catch (e) { return false; }
  return false;
}

function bugFixed(bug, code) {
  return (bug.alts || []).some((alt) => alt.every((r) => ruleOk(r, code)));
}

// questions: Event.questions; answers: [{q_index, code}] -> per-question results + totals
function evaluateAttempt(questions, answers) {
  const byIdx = new Map((answers || []).map((a) => [a.q_index, a.code]));
  let score = 0; let max = 0;
  const results = questions.map((q, i) => {
    const code = stripComments(byIdx.has(i) ? byIdx.get(i) : '');
    const bugs = (q.bugs || []).map((b) => ({ label: b.label, passed: bugFixed(b, code) }));
    const marks = bugs.filter((b) => b.passed).length;
    score += marks; max += bugs.length;
    return { q_index: i, bugs, marks, max: bugs.length };
  });
  return { results, score, max_score: max };
}

module.exports = { evaluateAttempt, stripComments, syntaxOk, bugFixed };
