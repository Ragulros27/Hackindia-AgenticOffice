const mongoose = require('mongoose');

const executionStepSchema = new mongoose.Schema({
  agentId: { type: String },
  agentName: { type: String },
  order: { type: Number },
  status: { type: String, enum: ['pending', 'running', 'completed', 'failed', 'paused'], default: 'pending' },
  input: { type: mongoose.Schema.Types.Mixed, default: {} },
  output: { type: mongoose.Schema.Types.Mixed, default: {} },
  reasoning: { type: String, default: '' },
  startedAt: Date,
  completedAt: Date,
  requiresHitl: { type: Boolean, default: false },
});

const executionSchema = new mongoose.Schema({
  workflowId: { type: String },
  workflowName: { type: String, default: 'Ad-hoc Execution' },
  status: { type: String, enum: ['pending', 'running', 'paused', 'completed', 'failed'], default: 'pending' },
  steps: [executionStepSchema],
  currentStepIndex: { type: Number, default: 0 },
  hitlRequired: { type: Boolean, default: false },
  hitlMessage: { type: String, default: '' },
  hitlResponse: { type: String, default: '' },
  triggerData: { type: mongoose.Schema.Types.Mixed, default: {} },
  result: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

module.exports = mongoose.model('Execution', executionSchema);
