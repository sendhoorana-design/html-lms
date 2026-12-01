const { mongoose } = require('../db');

// One attempt per student per event. Drafts autosave into `answers`; submitting evaluates once.
const attemptSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['in_progress', 'submitted'], default: 'in_progress' },
  answers: { type: [{ _id: false, q_index: Number, code: { type: String, default: '' } }], default: [] },
  results: { type: mongoose.Schema.Types.Mixed, default: [] },
  score: { type: Number, default: 0 },
  max_score: { type: Number, default: 0 },
  started_at: { type: Date, default: Date.now },
  submitted_at: { type: Date, default: null }
});
attemptSchema.index({ event: 1, student: 1 }, { unique: true });

module.exports = mongoose.models.EventAttempt || mongoose.model('EventAttempt', attemptSchema);
