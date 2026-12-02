const { mongoose } = require('../db');

// Passive activity log for an exam attempt. Recorded whether or not proctoring is on, never
// locks anything - it only feeds the admin PDF report. (Browsers do not reveal which website
// was opened in another tab, so this records THAT and for HOW LONG the student left the exam.)
const schema = new mongoose.Schema({
  assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamAssignment', required: true, index: true },
  type: { type: String, required: true },
  detail: { type: String, default: '' },
  duration_s: { type: Number, default: 0 },
  at: { type: Date, default: Date.now }
});

module.exports = mongoose.models.AssignmentActivity || mongoose.model('AssignmentActivity', schema);
