const mongoose = require('mongoose');

const stepSchema = new mongoose.Schema({
  agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Agent' },
  agentName: { type: String },
  order: { type: Number, required: true },
  config: { type: mongoose.Schema.Types.Mixed, default: {} },
  requiresHitl: { type: Boolean, default: false },
});

const workflowSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  steps: [stepSchema],
  status: { type: String, enum: ['draft', 'active', 'archived'], default: 'active' },
  executionCount: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Workflow', workflowSchema);
