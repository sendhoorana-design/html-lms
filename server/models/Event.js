const { mongoose } = require('../db');

// An Event (currently type "bughunt"): a set of buggy-code questions students fix in the
// browser. Each bug has `alts` (grading rules, see utils/eventGrader.js). `solution` is kept for
// admins/tests only and is never sent to students.
const bugSchema = new mongoose.Schema({
  label: { type: String, default: '' },
  alts: { type: mongoose.Schema.Types.Mixed, default: [] }
}, { _id: false });

const questionSchema = new mongoose.Schema({
  title: { type: String, default: '' },
  concept: { type: String, default: '' },
  task: { type: String, default: '' },
  code: { type: String, default: '' },
  solution: { type: String, default: '' },
  bugs: { type: [bugSchema], default: [] }
}, { _id: false });

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  type: { type: String, default: 'bughunt' },
  description: { type: String, default: '' },
  time_limit_minutes: { type: Number, default: 60 },
  active: { type: Boolean, default: false },
  questions: { type: [questionSchema], default: [] },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Event || mongoose.model('Event', eventSchema);
