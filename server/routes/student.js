const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ExamAssignment = require('../models/ExamAssignment');
const Violation = require('../models/Violation');
const { authRequired, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { runChecks } = require('../utils/grader');
const Feedback = require('../models/Feedback');
const Challenge = require('../models/Challenge');
const ChallengeProgress = require('../models/ChallengeProgress');
const { studentView, checkAnswer } = require('../utils/challenges');
const { resolveRubric, evaluate } = require('../utils/rubric');
const AssignmentActivity = require('../models/AssignmentActivity');
const { getFeedbackSettings, FEEDBACK_CATEGORIES } = require('../utils/feedbackSettings');
const { sanitizeFiles, combineFiles, filesToArray, filesToObject } = require('../utils/combine');

const router = express.Router();
router.use(authRequired, requireRole('student'));

// Change password — required before doing anything else when must_change_password is set
// (fresh CSV import, or an admin forcing a reset), but callable any time otherwise too.
router.post('/change-password', asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new password are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }

  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Not found' });
  if (!bcrypt.compareSync(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }

  user.password_hash = bcrypt.hashSync(newPassword, 10);
  user.must_change_password = false;
  await user.save();
  res.json({ ok: true });
}));

// Presence ping (every ~30s while the student's page is open). Powers the admin Live Monitor's
// active / idle / offline lists. Allowed even before a forced password change, since it only
// records "this student's browser is open".
//   { active: true }   -> they used the mouse/keyboard/touch recently in a visible tab
//   { offline: true }  -> sent on logout so they show as offline immediately
router.post('/presence', asyncHandler(async (req, res) => {
  const now = new Date();
  const set = req.body && req.body.offline ? { last_seen_at: null } : { last_seen_at: now };
  if (!(req.body && req.body.offline) && req.body && req.body.active) set.last_active_at = now;
  await User.updateOne({ _id: req.user.id }, { $set: set });
  res.json({ ok: true });
}));

// Server-side enforcement, not just a UI gate: block every other student route until a
// forced/temporary password has actually been changed, so it can't be bypassed by calling
// the API directly instead of going through the change-password screen.
router.use(asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id).select('must_change_password').lean();
  if (user && user.must_change_password) {
    return res.status(403).json({ error: 'You must set a new password before continuing', mustChangePassword: true });
  }
  next();
}));

// Marking schema shown at the start of an exam (only exams that define a rubric with a 'lab' kind).
function schemaOf(exam) {
  const r = exam && exam.rubric;
  if (!r || !Array.isArray(r.components) || !r.components.length) return null;
  return { total: r.total_marks, components: r.components.map((c) => ({ name: c.name, max: c.max, manual: !!c.manual })) };
}

// List all exams assigned to the logged-in student
router.get('/assignments', asyncHandler(async (req, res) => {
  const assignments = await ExamAssignment.find({ student: req.user.id })
    .populate('exam', 'title instructions time_limit_minutes proctoring_enabled checks rubric self_evaluate')
    .sort({ _id: -1 })
    .lean();

  res.json(
    assignments
      .filter((a) => a.exam)
      .map((a) => ({
        assignment_id: a._id.toString(),
        status: a.status,
        started_at: a.started_at,
        submitted_at: a.submitted_at,
        exam_id: a.exam._id.toString(),
        title: a.exam.title,
        instructions: a.exam.instructions,
        time_limit_minutes: a.exam.time_limit_minutes,
        proctoring_enabled: a.exam.proctoring_enabled !== false,
        // Check labels only, so a student can preview what's expected before even starting the
        // exam (and the clock/proctoring) — never the underlying selector/text/pattern used to
        // grade, which would hand them the exact expected markup.
        requirements: (a.exam.checks || []).map((c) => c.label),
        schema: schemaOf(a.exam)
      }))
  );
}));

// Get a specific assignment (exam + starter/saved code); marks as started
router.get('/assignments/:id', asyncHandler(async (req, res) => {
  const assignment = await ExamAssignment.findOne({ _id: req.params.id, student: req.user.id }).populate('exam');
  if (!assignment || !assignment.exam) return res.status(404).json({ error: 'Not found' });

  // Locked and submitted exams are viewable read-only anytime (code + output + violation log),
  // just not editable. Only a fresh, in-progress exam is a "live" editable session.
  const readOnly = assignment.status === 'locked' || assignment.status === 'submitted';

  if (assignment.status === 'not_started') {
    assignment.status = 'in_progress';
    assignment.started_at = new Date();
    assignment.last_seen_at = new Date();
    if (!assignment.code) assignment.code = assignment.exam.starter_code || '';
    await assignment.save();
  }

  // Extra time granted by an admin starts now, when the student resumes: make the countdown
  // (started_at + time limit) end exactly `resume_extra_minutes` from this moment.
  if (assignment.status === 'in_progress' && assignment.resume_extra_minutes) {
    const limit = assignment.exam.time_limit_minutes || 0;
    assignment.started_at = new Date(Date.now() + (assignment.resume_extra_minutes - limit) * 60000);
    assignment.resume_extra_minutes = null;
    assignment.last_seen_at = new Date();
    await assignment.save();
  }

  const violations = readOnly
    ? (await Violation.find({ assignment: assignment._id }).sort({ created_at: -1 }).lean()).map((v) => ({
        id: v._id.toString(),
        type: v.type,
        detail: v.detail,
        created_at: v.created_at
      }))
    : [];

  res.json({
    assignment: {
      id: assignment._id.toString(),
      exam_id: assignment.exam._id.toString(),
      student_id: req.user.id,
      status: assignment.status,
      started_at: assignment.started_at,
      submitted_at: assignment.submitted_at,
      title: assignment.exam.title,
      instructions: assignment.exam.instructions,
      starter_code: assignment.exam.starter_code,
      time_limit_minutes: assignment.exam.time_limit_minutes,
      violation_limit: assignment.exam.violation_limit,
      proctoring_enabled: assignment.exam.proctoring_enabled !== false,
      multi_file_enabled: !!assignment.exam.multi_file_enabled,
      self_evaluate: !!assignment.exam.self_evaluate,
      schema: schemaOf(assignment.exam)
    },
    code: assignment.code || '',
    files: filesToObject(assignment.files),
    readOnly,
    violations,
    // Check labels only (never the selector/text/pattern used to grade), so a student can see
    // what's being evaluated without it handing them the exact expected markup.
    requirements: (assignment.exam.checks || []).map((c) => c.label),
    test_results: assignment.test_results || [],
    score: assignment.score
  });
}));

// Self-evaluation: runs the exam's test cases on the student's current code and returns pass/fail
// per test case plus the marks it would earn (labels only - never the expected markup/text).
router.post('/assignments/:id/self-check', asyncHandler(async (req, res) => {
  const assignment = await ExamAssignment.findOne({ _id: req.params.id, student: req.user.id }).populate('exam');
  if (!assignment || !assignment.exam) return res.status(404).json({ error: 'Not found' });
  if (!assignment.exam.self_evaluate) return res.status(403).json({ error: 'Self-evaluation is not enabled for this exam' });
  if (assignment.status === 'locked') return res.status(423).json({ error: 'Exam is locked' });
  const code = typeof (req.body && req.body.code) === 'string' ? req.body.code.slice(0, 300000) : (assignment.code || '');
  const { results, score } = runChecks(code, assignment.exam.checks || []);
  const ev = evaluate(assignment.exam, results);
  res.json({
    results: results.map((r) => ({ label: r.label, passed: r.passed })),
    score,
    components: ev.components.map((c) => ({ name: c.name, max: c.max, awarded: c.awarded, passed: c.passed, total: c.total_checks, manual: c.total_checks === 0 })),
    auto_awarded: ev.awarded,
    auto_max: ev.components.filter((c) => c.total_checks > 0).reduce((t, c) => t + c.max, 0),
    total_marks: ev.max
  });
}));

// Autosave code. For multi-file exams the client sends { files: { name: content } }; the files
// are stored as-is and `code` is kept as the combined single document (what gets graded).
router.put('/assignments/:id/code', asyncHandler(async (req, res) => {
  const { code, files } = req.body;
  const assignment = await ExamAssignment.findOne({ _id: req.params.id, student: req.user.id }).populate('exam', 'multi_file_enabled');
  if (!assignment) return res.status(404).json({ error: 'Not found' });
  if (assignment.status === 'locked' || assignment.status === 'submitted') {
    return res.status(423).json({ error: 'Exam is no longer editable' });
  }

  if (assignment.exam && assignment.exam.multi_file_enabled && files !== undefined) {
    const clean = sanitizeFiles(files);
    if (!clean) return res.status(400).json({ error: 'Invalid files (names must end in .html/.css/.js, max 20 files)' });
    assignment.files = filesToArray(clean);
    assignment.code = combineFiles(clean, true);
  } else if (typeof code === 'string') {
    assignment.code = code;
  } else {
    return res.status(400).json({ error: 'code required' });
  }
  assignment.last_seen_at = new Date();
  await assignment.save();
  res.json({ ok: true });
}));

// Submit
router.post('/assignments/:id/submit', asyncHandler(async (req, res) => {
  const assignment = await ExamAssignment.findOne({ _id: req.params.id, student: req.user.id }).populate('exam', 'checks');
  if (!assignment) return res.status(404).json({ error: 'Not found' });
  if (assignment.status === 'submitted' || assignment.status === 'locked') {
    return res.status(423).json({ error: 'This exam is no longer editable' });
  }
  assignment.status = 'submitted';
  assignment.submitted_at = new Date();

  // Auto-grade against whatever checks the exam defines, if any. Grading only ever reads the
  // student's code — it can't fail the submission itself, so any grading error is swallowed
  // rather than blocking the submit.
  try {
    const { results, score } = runChecks(assignment.code, assignment.exam ? assignment.exam.checks : []);
    assignment.test_results = results;
    assignment.score = score;
  } catch (e) {
    // leave test_results/score as-is (defaults) if grading itself throws
  }

  await assignment.save();
  res.json({ ok: true, test_results: assignment.test_results, score: assignment.score });
}));

// Passive activity log (tab switches, window focus loss, copy/paste, fullscreen exits...). Accepted
// whether or not the exam is proctored; it never counts as a violation.
const ACTIVITY_TYPES = new Set(['away', 'session_start', 'session_end', 'left_tab', 'left_window', 'copy', 'paste', 'cut', 'fullscreen_exit', 'right_click', 'devtools_key', 'offline', 'online', 'resumed']);
router.post('/assignments/:id/activity', asyncHandler(async (req, res) => {
  const a = await ExamAssignment.findOne({ _id: req.params.id, student: req.user.id }).select('_id status').lean();
  if (!a) return res.status(404).json({ error: 'Not found' });
  const list = Array.isArray(req.body && req.body.events) ? req.body.events.slice(0, 100) : [];
  const docs = list.filter((e) => e && ACTIVITY_TYPES.has(e.type)).map((e) => {
    const t = new Date(e.at);
    return {
      assignment: a._id, type: e.type, detail: String(e.detail || '').slice(0, 200),
      duration_s: Math.max(0, Math.min(86400, Math.round(Number(e.duration_s) || 0))),
      at: isNaN(t.getTime()) || Math.abs(t.getTime() - Date.now()) > 86400000 ? new Date() : t
    };
  });
  if (docs.length) {
    const have = await AssignmentActivity.countDocuments({ assignment: a._id });
    if (have < 3000) await AssignmentActivity.insertMany(docs);
  }
  res.json({ ok: true, saved: docs.length });
}));

// Heartbeat (keeps last_seen_at fresh for the live monitor, called periodically)
router.post('/assignments/:id/heartbeat', asyncHandler(async (req, res) => {
  await ExamAssignment.updateOne(
    { _id: req.params.id, student: req.user.id },
    { $set: { last_seen_at: new Date() } }
  );
  res.json({ ok: true });
}));

// Log a proctoring violation
router.post('/assignments/:id/violation', asyncHandler(async (req, res) => {
  const { type, detail } = req.body;
  const assignment = await ExamAssignment.findOne({ _id: req.params.id, student: req.user.id }).populate('exam', 'violation_limit proctoring_enabled');
  if (!assignment || !assignment.exam) return res.status(404).json({ error: 'Not found' });
  if (assignment.status === 'submitted' || assignment.status === 'locked') {
    return res.json({ ok: true, ignored: true });
  }
  // Defense in depth: even if a client somehow still sends a violation event for a
  // proctoring-disabled exam, don't log or count it server-side either.
  if (assignment.exam.proctoring_enabled === false) {
    return res.json({ ok: true, ignored: true });
  }

  await Violation.create({
    assignment: assignment._id,
    student: req.user.id,
    exam: assignment.exam._id,
    type,
    detail: detail || ''
  });

  const count = await Violation.countDocuments({ assignment: assignment._id });

  // A per-student override (set by an admin on the assignment) takes precedence over the exam's
  // own violation_limit — null/undefined means "use the exam's setting", 0 means "no limit for
  // this student specifically".
  const hasOverride = assignment.violation_limit_override !== null && assignment.violation_limit_override !== undefined;
  const effectiveLimit = hasOverride ? assignment.violation_limit_override : assignment.exam.violation_limit;

  let locked = false;
  if (effectiveLimit && count >= effectiveLimit) {
    assignment.status = 'locked';
    await assignment.save();
    locked = true;
  }

  const io = req.app.get('io');
  if (io) {
    io.to('admins').emit('violation', {
      assignment_id: assignment._id.toString(),
      student_id: req.user.id,
      full_name: req.user.full_name,
      exam_id: assignment.exam._id.toString(),
      type,
      detail,
      count,
      locked,
      created_at: new Date().toISOString()
    });
  }

  res.json({ ok: true, count, locked });
}));

// ---------- Feedback ----------

// Which feedback categories the admin currently has open (software / theory / practical).
router.get('/feedback/settings', asyncHandler(async (req, res) => {
  res.json(await getFeedbackSettings());
}));

router.post('/feedback', asyncHandler(async (req, res) => {
  const { category, comments } = req.body;
  const rating = parseInt(req.body.rating, 10);
  if (!FEEDBACK_CATEGORIES.includes(category)) return res.status(400).json({ error: 'Invalid feedback category' });
  if (Number.isNaN(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Please choose a rating from 1 to 5' });
  const text = typeof comments === 'string' ? comments.trim() : '';
  if (text.length > 2000) return res.status(400).json({ error: 'Comments are too long (max 2000 characters)' });

  // Enforced here, not just by hiding the form — a disabled category rejects submissions even if
  // the endpoint is called directly.
  const settings = await getFeedbackSettings();
  if (!settings[category]) return res.status(403).json({ error: 'Feedback for this category is currently closed' });

  // Anonymous: nothing identifying the student is saved. Only their group's managing admin is
  // kept (so that admin can see their own group's feedback), and the time is cut to the day.
  const me = await User.findById(req.user.id).select('managing_admin').lean();
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  await Feedback.create({ category, rating, comments: text, managing_admin: me ? me.managing_admin : null, created_at: day });
  res.status(201).json({ ok: true });
}));


// ---------- Challenges (quizzes, fill-the-blanks, find-the-bug, ordering) ----------

async function pointsSummary(studentId) {
  const mine = await ChallengeProgress.find({ student: studentId, completed: true }).select('points').lean();
  const total_points = mine.reduce((sum, p) => sum + (p.points || 0), 0);
  // Rank among every student who has earned points (ties share a rank).
  const board = await ChallengeProgress.aggregate([
    { $match: { completed: true } },
    { $group: { _id: '$student', pts: { $sum: '$points' } } }
  ]);
  const higher = board.filter((b) => b.pts > total_points).length;
  return { total_points, completed: mine.length, rank: total_points > 0 ? higher + 1 : null, ranked_students: board.length };
}

router.get('/challenges', asyncHandler(async (req, res) => {
  const challenges = await Challenge.find({ active: true }).sort({ order_no: 1, _id: 1 }).lean();
  const progress = await ChallengeProgress.find({ student: req.user.id }).lean();
  const byId = new Map(progress.map((p) => [p.challenge.toString(), p]));
  const items = challenges.map((c) => {
    const p = byId.get(c._id.toString());
    return Object.assign(studentView(c), {
      completed: !!(p && p.completed),
      attempts: p ? p.attempts : 0,
      earned: p && p.completed ? p.points : 0
    });
  });
  res.json({ summary: await pointsSummary(req.user.id), challenges: items });
}));

// One attempt. Retries are unlimited; the points are awarded once, on the first correct answer.
// The answer key never leaves the server — a wrong attempt only says which blanks / how many
// lines were right, a right one returns the explanation.
router.post('/challenges/:id/attempt', asyncHandler(async (req, res) => {
  const ch = await Challenge.findOne({ _id: req.params.id, active: true }).lean();
  if (!ch) return res.status(404).json({ error: 'Challenge not found' });

  const { correct, detail } = checkAnswer(ch, req.body ? req.body.answer : undefined);

  const existing = await ChallengeProgress.findOne({ challenge: ch._id, student: req.user.id });
  const alreadyDone = !!(existing && existing.completed);
  let awarded = 0;

  if (!existing) {
    await ChallengeProgress.create({
      challenge: ch._id, student: req.user.id, attempts: 1,
      completed: correct, points: correct ? ch.points : 0, completed_at: correct ? new Date() : null
    });
    if (correct) awarded = ch.points;
  } else {
    existing.attempts += 1;
    if (correct && !existing.completed) {
      existing.completed = true;
      existing.points = ch.points;
      existing.completed_at = new Date();
      awarded = ch.points;
    }
    await existing.save();
  }

  const summary = await pointsSummary(req.user.id);
  res.json({
    correct,
    detail,
    awarded,
    already_completed: alreadyDone,
    explanation: correct ? (ch.explanation || '') : '',
    summary
  });
}));

module.exports = router;
