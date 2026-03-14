const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  executionId: { type: String, required: true },
  agentName: { type: String, required: true },
  stepOrder: { type: Number },
  action: { type: String, required: true },
  decision: { type: String, enum: ['approved', 'rejected', 'flagged', 'info'], default: 'info' },
  reasoning: { type: String, default: '' },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

module.exports = mongoose.model('AuditLog', auditLogSchema);
