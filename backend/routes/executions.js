const express = require('express');
const router = express.Router();
const Execution = require('../models/Execution');
const AuditLog = require('../models/AuditLog');
const Agent = require('../models/Agent');
const { runExecution, resumeExecution } = require('../orchestrator/engine');

module.exports = function(io) {
  // GET all executions
  router.get('/', async (req, res) => {
    try {
      const executions = await Execution.find().sort({ createdAt: -1 }).limit(50);
      res.json(executions);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET single execution
  router.get('/:id', async (req, res) => {
    try {
      const execution = await Execution.findById(req.params.id);
      if (!execution) return res.status(404).json({ error: 'Execution not found' });
      res.json(execution);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST — Run the default Invoice Processing workflow
  router.post('/run', async (req, res) => {
    try {
      const agents = await Agent.find().sort({ createdAt: 1 });
      const extractorAgent = agents.find(a => a.name === 'Invoice Extractor');
      const auditorAgent = agents.find(a => a.name === 'Compliance Auditor');
      const executorAgent = agents.find(a => a.name === 'Payment Executor');

      const execution = new Execution({
        workflowName: req.body.workflowName || 'Invoice Processing Pipeline',
        status: 'pending',
        triggerData: req.body.triggerData || {},
        steps: [
          {
            agentId: extractorAgent?._id?.toString() || 'extractor',
            agentName: 'Invoice Extractor',
            order: 0,
            requiresHitl: false,
          },
          {
            agentId: auditorAgent?._id?.toString() || 'auditor',
            agentName: 'Compliance Auditor',
            order: 1,
            requiresHitl: false,
          },
          {
            agentId: executorAgent?._id?.toString() || 'executor',
            agentName: 'Payment Executor',
            order: 2,
            requiresHitl: true,
          },
        ],
      });

      await execution.save();
      res.status(201).json(execution);

      // Start execution asynchronously
      runExecution(execution._id.toString(), io).catch(err => {
        console.error('Execution error:', err);
      });

    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST — Run with a custom workflow from the builder
  router.post('/run-custom', async (req, res) => {
    try {
      const { steps, workflowName, triggerData } = req.body;

      const executionSteps = (steps || []).map((step, index) => ({
        agentId: step.agentId || '',
        agentName: step.agentName,
        order: index,
        requiresHitl: step.requiresHitl || step.agentName === 'Payment Executor',
      }));

      const execution = new Execution({
        workflowName: workflowName || 'Custom Workflow',
        status: 'pending',
        triggerData: triggerData || {},
        steps: executionSteps,
      });

      await execution.save();
      res.status(201).json(execution);

      runExecution(execution._id.toString(), io).catch(err => {
        console.error('Execution error:', err);
      });

    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST — HITL Approve/Reject
  router.post('/:id/approve', async (req, res) => {
    try {
      const { approved } = req.body;
      const execution = await Execution.findById(req.params.id);
      if (!execution) return res.status(404).json({ error: 'Execution not found' });
      if (!execution.hitlRequired) return res.status(400).json({ error: 'No HITL pending' });

      res.json({ message: approved ? 'Approved' : 'Rejected', executionId: req.params.id });

      // Resume asynchronously
      resumeExecution(req.params.id, approved, io).catch(err => {
        console.error('Resume error:', err);
      });

    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET audit logs for an execution
  router.get('/:id/audit', async (req, res) => {
    try {
      const logs = await AuditLog.find({ executionId: req.params.id }).sort({ createdAt: 1 });
      res.json(logs);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET all audit logs
  router.get('/audit/all', async (req, res) => {
    try {
      const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
      res.json(logs);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
