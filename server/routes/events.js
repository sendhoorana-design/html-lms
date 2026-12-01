// Events (Bug Hunt): student play/submit endpoints under /api/events/student/*, admin management
// and PDF reports under /api/events/admin/*. Grading is static (utils/eventGrader.js) and runs
// the moment a student submits; solutions and grading rules never leave the server.
const express = require('express');
const { mongoose } = require('../db');
const User = require('../models/User');
const Event = require('../models/Event');
const EventAttempt = require('../models/EventAttempt');
const { authRequired, requireRole } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { evaluateAttempt } = require('../utils/eventGrader');
const { newDoc } = require('../utils/reportPdf');
const { addEventReport, addEventScoreList } = require('../utils/eventReport');
const bugHunt = require('../data/bugHuntEvent');

const router = express.Router();
router.use(authRequired);

const MAX_CODE = 20000;
const safeName = (s) => String(s || 'report').replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 80);
const validId = (id) => mongoose.Types.ObjectId.isValid(id);

function cleanAnswers(arr, nQuestions) {
  if (!Array.isArray(arr)) return [];
  const seen = new Map();
  arr.forEach((a) => {
    const i = Number(a && a.q_index);
    if (Number.isInteger(i) && i >= 0 && i < nQuestions) seen.set(i, String(a.code || '').slice(0, MAX_CODE));
  });
  return [...seen.entries()].map(([q_index, code]) => ({ q_index, code }));
}

// Result payload for a student: pass/fail per bug, never the rules or solutions.
function resultView(ev, attempt) {
  return {
    score: attempt.score, max_score: attempt.max_score, submitted_at: attempt.submitted_at,
    questions: ev.questions.map((q, i) => {
      const r = (attempt.results || [])[i] || { bugs: [], marks: 0, max: (q.bugs || []).length };
      return { title: q.title, marks: r.marks, max: r.max, bugs: (r.bugs || []).map((x) => ({ label: x.label, passed: x.passed })) };
    })
  };
}

// ================= STUDENT =================
const student = express.Router();
student.use(requireRole('student'));

student.get('/', asyncHandler(async (req, res) => {
  const events = await Event.find({ active: true }).select('title type description time_limit_minutes questions.title').sort({ created_at: -1 }).lean();
  const attempts = await EventAttempt.find({ student: req.user.id, event: { $in: events.map((e) => e._id) } }).lean();
  const map = new Map(attempts.map((a) => [a.event.toString(), a]));
  res.json({
    events: events.map((e) => {
      const a = map.get(e._id.toString());
      return {
        id: e._id, title: e.title, type: e.type, description: e.description, time_limit_minutes: e.time_limit_minutes,
        question_count: (e.questions || []).length,
        status: a ? a.status : 'not_started',
        score: a && a.status === 'submitted' ? a.score : null,
        max_score: a && a.status === 'submitted' ? a.max_score : null
      };
    })
  });
}));

// Opens (or resumes) the attempt. Returns the questions with the buggy starter code.
student.get('/:id', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const ev = await Event.findById(req.params.id).lean();
  if (!ev || !ev.active) return res.status(404).json({ error: 'This event is not available' });
  let attempt = await EventAttempt.findOne({ event: ev._id, student: req.user.id }).lean();
  if (!attempt) {
    try { attempt = (await EventAttempt.create({ event: ev._id, student: req.user.id })).toObject(); }
    catch (e) { attempt = await EventAttempt.findOne({ event: ev._id, student: req.user.id }).lean(); }
  }
  const base = { id: ev._id, title: ev.title, description: ev.description, time_limit_minutes: ev.time_limit_minutes, status: attempt.status };
  if (attempt.status === 'submitted') return res.json({ ...base, result: resultView(ev, attempt) });
  const ends = new Date(attempt.started_at).getTime() + (ev.time_limit_minutes || 60) * 60000;
  res.json({
    ...base, started_at: attempt.started_at, ends_at: new Date(ends).toISOString(), server_now: new Date().toISOString(),
    questions: ev.questions.map((q, i) => ({ index: i, title: q.title, concept: q.concept, task: q.task, code: q.code })),
    answers: attempt.answers || []
  });
}));

student.put('/:id/draft', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const ev = await Event.findById(req.params.id).select('questions.title active').lean();
  if (!ev || !ev.active) return res.status(404).json({ error: 'This event is not available' });
  const answers = cleanAnswers(req.body && req.body.answers, ev.questions.length);
  const r = await EventAttempt.updateOne({ event: ev._id, student: req.user.id, status: 'in_progress' }, { $set: { answers } });
  res.json({ ok: true, saved: r.matchedCount || r.n || 0 });
}));

// Final submission: evaluate immediately and return the result.
student.post('/:id/submit', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const ev = await Event.findById(req.params.id).lean();
  if (!ev || !ev.active) return res.status(404).json({ error: 'This event is not available' });
  const attempt = await EventAttempt.findOne({ event: ev._id, student: req.user.id });
  if (!attempt) return res.status(404).json({ error: 'Open the event first' });
  if (attempt.status === 'submitted') return res.json({ result: resultView(ev, attempt) });
  const answers = req.body && Array.isArray(req.body.answers) ? cleanAnswers(req.body.answers, ev.questions.length) : (attempt.answers || []);
  const ev2 = evaluateAttempt(ev.questions, answers);
  attempt.answers = answers;
  attempt.results = ev2.results;
  attempt.score = ev2.score;
  attempt.max_score = ev2.max_score;
  attempt.status = 'submitted';
  attempt.submitted_at = new Date();
  await attempt.save();
  const io = req.app.get('io');
  if (io) io.to('admins').emit('event:submitted', { event: ev._id.toString(), student: req.user.id });
  res.json({ result: resultView(ev, attempt) });
}));

router.use('/student', student);

// ================= ADMIN =================
const admin = express.Router();
admin.use(requireRole('admin'));
admin.use(asyncHandler(async (req, res, next) => {
  const me = await User.findById(req.user.id).select('is_super_admin').lean();
  req.isSuperAdmin = !!(me && me.is_super_admin);
  next();
}));
const superOnly = (req, res, next) => (req.isSuperAdmin ? next() : res.status(403).json({ error: 'Only the main admin can do this' }));

// Students visible to this admin (all for the main admin, own students for a sub-admin).
const mayView = (req, s) => req.isSuperAdmin || (s && s.managing_admin && s.managing_admin.toString() === req.user.id);

async function facultyNames(students) {
  const ids = [...new Set(students.map((s) => s && s.managing_admin).filter(Boolean).map((x) => x.toString()))];
  if (!ids.length) return new Map();
  const admins = await User.find({ _id: { $in: ids } }).select('full_name report_name').lean();
  return new Map(admins.map((a) => [a._id.toString(), a.report_name || a.full_name || '']));
}
const facultyFor = (map, s) => (s && s.managing_admin && map.get(s.managing_admin.toString())) || null;

async function visibleAttempts(req, eventId, onlySubmitted) {
  const filter = { event: eventId };
  if (onlySubmitted) filter.status = 'submitted';
  const attempts = await EventAttempt.find(filter).populate('student', 'username full_name section register_no managing_admin').lean();
  return attempts.filter((a) => a.student && mayView(req, a.student))
    .sort((x, y) => ((x.student.register_no || x.student.username) || '').localeCompare((y.student.register_no || y.student.username) || ''));
}

admin.get('/', asyncHandler(async (req, res) => {
  const events = await Event.find({}).select('title type description time_limit_minutes active created_at questions.title').sort({ created_at: -1 }).lean();
  const out = [];
  for (const e of events) {
    const atts = await visibleAttempts(req, e._id, false);
    out.push({
      id: e._id, title: e.title, type: e.type, description: e.description, time_limit_minutes: e.time_limit_minutes, active: e.active,
      question_count: (e.questions || []).length,
      submitted: atts.filter((a) => a.status === 'submitted').length,
      in_progress: atts.filter((a) => a.status === 'in_progress').length
    });
  }
  res.json({ events: out, is_super: req.isSuperAdmin });
}));

// Loads the ready-made 15-question Bug Hunt (once; a second call returns the existing one).
admin.post('/seed-bughunt', superOnly, asyncHandler(async (req, res) => {
  let ev = await Event.findOne({ title: bugHunt.title });
  if (ev) return res.json({ id: ev._id, existed: true });
  ev = await Event.create({
    title: bugHunt.title, type: bugHunt.type, description: bugHunt.description, time_limit_minutes: bugHunt.time_limit_minutes,
    active: false, created_by: req.user.id,
    questions: bugHunt.questions.map((q) => ({
      title: q.title, concept: q.concept, task: q.task, code: q.code, solution: q.solution,
      bugs: q.bugs.map((b) => ({ label: b.label, alts: b.alts }))
    }))
  });
  res.json({ id: ev._id, existed: false });
}));

admin.put('/:id', superOnly, asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const set = {};
  if (typeof req.body.active === 'boolean') set.active = req.body.active;
  const t = parseInt(req.body.time_limit_minutes, 10);
  if (t > 0 && t <= 600) set.time_limit_minutes = t;
  const ev = await Event.findByIdAndUpdate(req.params.id, { $set: set }, { new: true }).select('title active time_limit_minutes').lean();
  if (!ev) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true, active: ev.active, time_limit_minutes: ev.time_limit_minutes });
}));

admin.delete('/:id', superOnly, asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  await EventAttempt.deleteMany({ event: req.params.id });
  await Event.deleteOne({ _id: req.params.id });
  res.json({ ok: true });
}));

admin.get('/:id/results', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const ev = await Event.findById(req.params.id).select('title questions.title').lean();
  if (!ev) return res.status(404).json({ error: 'Not found' });
  const atts = await visibleAttempts(req, ev._id, false);
  res.json({
    title: ev.title,
    rows: atts.map((a) => ({
      attempt_id: a._id, student_id: a.student._id, reg_no: a.student.register_no || a.student.username, username: a.student.username,
      full_name: a.student.full_name, section: a.student.section || '', status: a.status,
      score: a.status === 'submitted' ? a.score : null, max_score: a.status === 'submitted' ? a.max_score : (ev.questions || []).length * 2,
      submitted_at: a.submitted_at
    }))
  });
}));

// Reset = delete the attempt so the student can retake (e.g. after a technical problem).
admin.delete('/attempts/:attemptId', asyncHandler(async (req, res) => {
  if (!validId(req.params.attemptId)) return res.status(404).json({ error: 'Not found' });
  const a = await EventAttempt.findById(req.params.attemptId).populate('student', 'managing_admin').lean();
  if (!a) return res.status(404).json({ error: 'Not found' });
  if (!mayView(req, a.student)) return res.status(403).json({ error: 'This student is not assigned to you' });
  await EventAttempt.deleteOne({ _id: a._id });
  res.json({ ok: true });
}));

admin.get('/attempts/:attemptId/report.pdf', asyncHandler(async (req, res) => {
  if (!validId(req.params.attemptId)) return res.status(404).json({ error: 'Not found' });
  const a = await EventAttempt.findById(req.params.attemptId).populate('student', 'username full_name section register_no managing_admin').lean();
  if (!a || !a.student) return res.status(404).json({ error: 'Not found' });
  if (!mayView(req, a.student)) return res.status(403).json({ error: 'This student is not assigned to you' });
  if (a.status !== 'submitted') return res.status(400).json({ error: 'This student has not submitted yet' });
  const ev = await Event.findById(a.event).select('title time_limit_minutes questions.title questions.concept').lean();
  if (!ev) return res.status(404).json({ error: 'Event not found' });
  const fmap = await facultyNames([a.student]);
  const doc = newDoc();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName(a.student.full_name)}_${safeName(ev.title)}.pdf"`);
  doc.pipe(res);
  addEventReport(doc, { student: a.student, faculty: facultyFor(fmap, a.student), event: ev, attempt: a });
  doc.end();
}));

// All submitted students in one PDF: score list first, then each student's report.
admin.get('/:id/report.pdf', asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const ev = await Event.findById(req.params.id).select('title time_limit_minutes questions.title questions.concept').lean();
  if (!ev) return res.status(404).json({ error: 'Not found' });
  const atts = await visibleAttempts(req, ev._id, true);
  if (!atts.length) return res.status(404).json({ error: 'No submissions yet' });
  const fmap = await facultyNames(atts.map((a) => a.student));
  const doc = newDoc();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName(ev.title)}_all_reports.pdf"`);
  doc.pipe(res);
  addEventScoreList(doc, atts.map((a) => ({
    reg_no: a.student.register_no || a.student.username, full_name: a.student.full_name, section: a.student.section,
    status: a.status, score: a.score, max: a.max_score
  })), ev.title);
  atts.forEach((a) => addEventReport(doc, { student: a.student, faculty: facultyFor(fmap, a.student), event: ev, attempt: a }));
  doc.end();
}));

router.use('/admin', admin);

module.exports = router;
