const mongoose = require('mongoose');

const agentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  category: { type: String, enum: ['extraction', 'verification', 'execution', 'notification', 'custom'], default: 'custom' },
  icon: { type: String, default: '🤖' },
  color: { type: String, default: '#6366f1' },
  status: { type: String, enum: ['active', 'inactive', 'maintenance'], default: 'active' },
  capabilities: [String],
  apiEndpoint: { type: String, default: '' },
  config: { type: mongoose.Schema.Types.Mixed, default: {} },
  executionCount: { type: Number, default: 0 },
  successRate: { type: Number, default: 100 },
  avgExecutionTime: { type: Number, default: 0 }, // in ms
}, { timestamps: true });

module.exports = mongoose.model('Agent', agentSchema);
