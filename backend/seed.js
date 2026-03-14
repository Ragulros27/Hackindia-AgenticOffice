const mongoose = require('mongoose');
const Agent = require('./models/Agent');
const Workflow = require('./models/Workflow');

const DEFAULT_AGENTS = [
  {
    name: 'Invoice Extractor',
    description: 'Reads PDF invoices and extracts structured data including vendor details, line items, totals, and dates using intelligent document parsing.',
    category: 'extraction',
    icon: '📄',
    color: '#06b6d4',
    status: 'active',
    capabilities: ['PDF parsing', 'OCR', 'Data extraction', 'Multi-format support'],
    apiEndpoint: '/orchestrator/agents/extractorAgent',
    executionCount: 247,
    successRate: 98.4,
    avgExecutionTime: 1200,
  },
  {
    name: 'Compliance Auditor',
    description: 'Verifies extracted invoice data against company budgets, contracts, and approved vendor lists. Flags discrepancies and provides detailed reasoning.',
    category: 'verification',
    icon: '🔍',
    color: '#8b5cf6',
    status: 'active',
    capabilities: ['Budget verification', 'Vendor validation', 'Price checking', 'Contract compliance'],
    apiEndpoint: '/orchestrator/agents/auditorAgent',
    executionCount: 189,
    successRate: 99.1,
    avgExecutionTime: 800,
  },
  {
    name: 'Payment Executor',
    description: 'Processes approved invoices by drafting payment confirmations, updating accounting records, and notifying relevant parties. Requires human authorization for payments.',
    category: 'execution',
    icon: '💳',
    color: '#10b981',
    status: 'active',
    capabilities: ['Payment processing', 'Email drafting', 'Accounting updates', 'Slack notifications'],
    apiEndpoint: '/orchestrator/agents/executorAgent',
    executionCount: 156,
    successRate: 100,
    avgExecutionTime: 600,
  },
  {
    name: 'Email Monitor',
    description: 'Watches designated inboxes for incoming invoices and purchase orders. Automatically triggers the extraction pipeline when new documents arrive.',
    category: 'extraction',
    icon: '📬',
    color: '#f59e0b',
    status: 'active',
    capabilities: ['IMAP monitoring', 'Attachment extraction', 'Auto-trigger', 'Filtering rules'],
    apiEndpoint: '',
    executionCount: 412,
    successRate: 99.7,
    avgExecutionTime: 300,
  },
  {
    name: 'Slack Notifier',
    description: 'Sends formatted notifications to Slack channels for escalations, approvals, and status updates. Supports interactive message buttons for quick actions.',
    category: 'notification',
    icon: '💬',
    color: '#ec4899',
    status: 'active',
    capabilities: ['Slack integration', 'Rich formatting', 'Interactive buttons', 'Channel routing'],
    apiEndpoint: '',
    executionCount: 523,
    successRate: 99.9,
    avgExecutionTime: 200,
  },
  {
    name: 'Report Generator',
    description: 'Compiles execution data into comprehensive reports with charts, summaries, and trend analysis. Exports to PDF or spreadsheet formats.',
    category: 'custom',
    icon: '📊',
    color: '#ef4444',
    status: 'active',
    capabilities: ['Data aggregation', 'Chart generation', 'PDF export', 'Trend analysis'],
    apiEndpoint: '',
    executionCount: 89,
    successRate: 97.8,
    avgExecutionTime: 3500,
  },
];

async function seed() {
  try {
    // Clear existing data
    await Agent.deleteMany({});
    await Workflow.deleteMany({});

    // Insert agents
    const agents = await Agent.insertMany(DEFAULT_AGENTS);
    console.log(`✅ Seeded ${agents.length} agents`);

    // Create a default workflow
    const extractor = agents.find(a => a.name === 'Invoice Extractor');
    const auditor = agents.find(a => a.name === 'Compliance Auditor');
    const executor = agents.find(a => a.name === 'Payment Executor');

    const defaultWorkflow = new Workflow({
      name: 'Invoice Processing Pipeline',
      description: 'End-to-end invoice processing: extract data from PDF → verify against budget → process payment or escalate.',
      steps: [
        { agentId: extractor._id, agentName: 'Invoice Extractor', order: 0, requiresHitl: false },
        { agentId: auditor._id, agentName: 'Compliance Auditor', order: 1, requiresHitl: false },
        { agentId: executor._id, agentName: 'Payment Executor', order: 2, requiresHitl: true },
      ],
      status: 'active',
      executionCount: 42,
    });

    await defaultWorkflow.save();
    console.log(`✅ Seeded default workflow: "${defaultWorkflow.name}"`);

    return { agents, workflow: defaultWorkflow };
  } catch (err) {
    console.error('❌ Seed error:', err.message);
    throw err;
  }
}

// Run directly
if (require.main === module) {
  require('dotenv').config();
  const connectDB = require('./config/db');
  connectDB().then(() => seed()).then(() => {
    console.log('✅ Seeding complete');
    process.exit(0);
  }).catch(() => process.exit(1));
}

module.exports = seed;
