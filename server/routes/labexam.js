// Lab Exam admin routes: create one exam per student of a section (one question each), see
// status, download the allotment list, and switch proctoring on/off for ALL lab exams.
const express = require('express');
const User = require('../models/User');
const Exam = require('../models/Exam');
const ExamAssignment = require('../models/ExamAssignment');
const { authRequired, requireRole, requireSuperAdmin } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { TITLE_PREFIX, questions, questionOrder, examDoc } = require('../utils/labExam');

const router = express.Router();
router.use(authRequired, requireRole('admin'));

const titleRe = new RegExp(`^(${TITLE_PREFIX}|Lab Exam)`); // 'Lab Exam' = older name
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const csvCell = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
const qNumber = (title) => { const m = /Q(\d+)/.exec(title || ''); return m ? parseInt(m[1], 10) : null; };

async function allotment() {
  const exams = await Exam.find({ title: titleRe }).select('title proctoring_enabled time_limit_minutes').lean();
  const byId = new Map(exams.map((e) => [e._id.toString(), e]));
  const asg = await ExamAssignment.find({ exam: { $in: exams.map((e) => e._id) } }).populate('student', 'username full_name section register_no').lean();
  const rows = asg.filter((a) => a.student).map((a) => {
    const e = byId.get(a.exam.toString());
    const n = qNumber(e && e.title);
    return {
      reg_no: a.student.register_no || a.student.username, username: a.student.username, full_name: a.student.full_name,
      section: a.student.section || '', q: n, question: n ? questions[n - 1].text : '', status: a.status, score: a.score
    };
  }).sort((x, y) => String(x.reg_no).localeCompare(String(y.reg_no)));
  return { exams, rows };
}

router.get('/status', asyncHandler(async (req, res) => {
  const { exams, rows } = await allotment();
  res.json({
    exam_count: exams.length,
    proctoring_on: exams.filter((e) => e.proctoring_enabled !== false).length,
    proctoring_off: exams.filter((e) => e.proctoring_enabled === false).length,
    submitted: rows.filter((r) => r.status === 'submitted').length,
    in_progress: rows.filter((r) => r.status === 'in_progress').length,
    not_started: rows.filter((r) => r.status === 'not_started').length,
    bank_size: questions.length
  });
}));

// Creates a Lab Exam per student of ?section (default "CSE A"): the i-th student (by register
// number) gets the i-th question of a fixed shuffle, so everyone has a different question.
// Students who already have a Lab Exam are skipped, so running it twice is safe.
router.post('/create', requireSuperAdmin, asyncHandler(async (req, res) => {
  const section = String((req.body && req.body.section) || 'CSE A').trim();
  const minutes = Math.min(600, Math.max(10, parseInt(req.body && req.body.time_limit_minutes, 10) || 180));
  const proctoring = !(req.body && req.body.proctoring_enabled === false);
  const students = await User.find({ role: 'student', section: new RegExp(`^${esc(section)}$`, 'i') }).select('username full_name register_no').lean();
  if (!students.length) return res.status(404).json({ error: `No students found in section "${section}"` });
  students.sort((a, b) => String(a.register_no || a.username).localeCompare(String(b.register_no || b.username)));

  const { rows: existing } = await allotment();
  const have = new Set(existing.map((r) => r.username));
  const order = questionOrder();
  let created = 0; let skipped = 0;
  const used = new Set(existing.map((r) => r.q));
  let cursor = 0;
  for (const s of students) {
    if (have.has(s.username)) { skipped++; continue; }
    // next question not yet allotted (wraps around if there are more students than questions)
    let n;
    for (let tries = 0; tries <= order.length; tries++) {
      const cand = order[cursor % order.length]; cursor++;
      if (!used.has(cand) || tries === order.length) { n = cand; break; }
    }
    used.add(n);
    const exam = await Exam.create(examDoc(questions[n - 1], { time_limit_minutes: minutes, proctoring_enabled: proctoring, created_by: req.user.id }));
    await ExamAssignment.create({ exam: exam._id, student: s._id });
    created++;
  }
  res.json({ created, skipped, students: students.length });
}));

// One switch for every Lab Exam (applies to students the next time they open their exam).
router.put('/proctoring', requireSuperAdmin, asyncHandler(async (req, res) => {
  const enabled = !!(req.body && req.body.enabled);
  const r = await Exam.updateMany({ title: titleRe }, { $set: { proctoring_enabled: enabled } });
  res.json({ ok: true, enabled, updated: r.modifiedCount != null ? r.modifiedCount : r.nModified });
}));

router.get('/allotment.csv', asyncHandler(async (req, res) => {
  const { rows } = await allotment();
  let visible = rows;
  if (!(await User.findById(req.user.id).select('is_super_admin').lean() || {}).is_super_admin) {
    const mine = await User.find({ managing_admin: req.user.id }).select('username').lean();
    const set = new Set(mine.map((m) => m.username));
    visible = rows.filter((r) => set.has(r.username));
  }
  const head = ['S.No', 'Register No', 'Name', 'Class', 'Question No', 'Question'];
  const lines = [head.map(csvCell).join(',')];
  visible.forEach((r, i) => lines.push([i + 1, r.reg_no, r.full_name, r.section, `Q${r.q}`, r.question].map(csvCell).join(',')));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="Practical_Exam_Question_Allotment.csv"');
  res.send('﻿' + lines.join('\r\n'));
}));

module.exports = router;
