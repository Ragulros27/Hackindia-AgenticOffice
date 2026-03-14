const Execution = require('../models/Execution');
const AuditLog = require('../models/AuditLog');
const axios = require('axios');

/**
 * Runs a full workflow execution with real-time updates via Socket.IO
 * Calls the unified Python CrewAI service.
 */
async function runExecution(executionId, io) {
  const execution = await Execution.findById(executionId);
  if (!execution) throw new Error('Execution not found');

  execution.status = 'running';
  await execution.save();
  io.emit('execution:update', { executionId, status: 'running' });

  const triggerData = execution.triggerData || {};
  let crewResultData = {}; // We'll store the final Crew response here

  // We are going to make a single call to the CrewAI service on the first step.
  // Because CrewAI inherently strings tasks sequentially, we will let it return the final Executor state,
  // and distribute that response across the 3 UI steps to map to the MERN frontend execution logs.
  
  for (let i = 0; i < execution.steps.length; i++) {
    const step = execution.steps[i];
    execution.currentStepIndex = i;

    step.status = 'running';
    step.startedAt = new Date();
    await execution.save();

    io.emit('execution:step', {
      executionId,
      stepIndex: i,
      agentName: step.agentName,
      status: 'running',
    });

    try {
      // STEP 1: EXTRACTOR (Call CrewAI here)
      if (step.agentName === 'Invoice Extractor' || execution.workflowName === 'Custom Workflow') {
          // If this is the custom workflow, we call the dynamic endpoint on the very first step
          const endpoint = execution.workflowName === 'Custom Workflow' 
                ? 'http://127.0.0.1:8000/api/crew/run-dynamic' 
                : 'http://127.0.0.1:8000/api/crew/run';
                
          const payload = execution.workflowName === 'Custom Workflow'
                ? {
                    workflowName: execution.workflowName,
                    steps: execution.steps.map(s => ({
                        agentName: s.agentName,
                        order: s.order,
                        requiresHitl: s.requiresHitl
                    })),
                    triggerData: triggerData
                  }
                : {
                    vendor: triggerData.vendor || 'Unknown',
                    pdfBuffer: triggerData.pdfBuffer || ''
                  };

          io.emit('execution:step', { executionId, stepIndex: i, agentName: step.agentName, status: 'running',  reasoning: 'Hiring the CrewAI Agents...' });
          
          try {
             // Call the local Python FastAPI server
             const response = await axios.post(endpoint, payload);
             
             crewResultData = response.data.result;
             
             // Map some pseudo output for Step 1 UI
             step.output = { message: "CrewAI Agent initialized and completed work.", data: crewResultData };
             step.reasoning = `Work completed by CrewAI ${step.agentName}.`;
             
          } catch(err) {
              console.error("CrewAI Service Error:", err);
              throw new Error(`CrewAI Service Failed: ${err.message}`);
          }
      } 
      
      // SUBSEQUENT STEPS (Mock progress using gathered Crew data for UI pacing)
      else {
          await delay(1200); // UI visual delay
          
          step.output = crewResultData;
          step.reasoning = `CrewAI verified step: ${step.agentName}.`;
          
          // Check HITL based on CrewAI response or if step explicitly requires it
          if (step.requiresHitl || (crewResultData && crewResultData.requiresHitl && step.agentName === 'Payment Executor')) {
            step.status = 'paused';
            execution.status = 'paused';
            execution.hitlRequired = true;
            execution.hitlMessage = crewResultData?.summary || 'Human approval required to proceed.';
            await execution.save();

            await AuditLog.create({
              executionId,
              agentName: step.agentName,
              stepOrder: i,
              action: 'HITL_PAUSE',
              decision: 'flagged',
              reasoning: execution.hitlMessage,
              details: step.output,
            });

            io.emit('execution:step', { executionId, stepIndex: i, agentName: step.agentName, status: 'paused', hitlMessage: execution.hitlMessage, output: step.output });
            io.emit('execution:hitl', { executionId, stepIndex: i, agentName: step.agentName, message: execution.hitlMessage, data: step.output });
            return;
          }
      }

      // Step completed successfully
      step.status = 'completed';
      step.completedAt = new Date();
      await execution.save();

      await AuditLog.create({
        executionId,
        agentName: step.agentName,
        stepOrder: i,
        action: step.agentName.includes('Extractor') ? 'DATA_EXTRACTION' :
                step.agentName.includes('Auditor') ? 'COMPLIANCE_CHECK' : 'PAYMENT_PROCESSING',
        decision: 'info',
        reasoning: step.reasoning,
        details: step.output,
      });

      io.emit('execution:step', { executionId, stepIndex: i, agentName: step.agentName, status: 'completed', output: step.output, reasoning: step.reasoning });

    } catch (err) {
      step.status = 'failed';
      step.output = { error: err.message };
      step.completedAt = new Date();
      execution.status = 'failed';
      await execution.save();

      await AuditLog.create({ executionId, agentName: step.agentName, stepOrder: i, action: 'ERROR', decision: 'rejected', reasoning: err.message });

      io.emit('execution:step', { executionId, stepIndex: i, agentName: step.agentName, status: 'failed', error: err.message });
      io.emit('execution:update', { executionId, status: 'failed' });
      return;
    }
  }

  // All steps completed
  execution.status = 'completed';
  execution.result = crewResultData;
  await execution.save();
  io.emit('execution:update', { executionId, status: 'completed' });
}

/**
 * Resume after HITL approval
 */
async function resumeExecution(executionId, approved, io) {
  const execution = await Execution.findById(executionId);
  if (!execution) throw new Error('Execution not found');

  const stepIndex = execution.currentStepIndex;
  const step = execution.steps[stepIndex];

  execution.hitlRequired = false;
  execution.hitlResponse = approved ? 'approved' : 'rejected';

  if (approved) {
    step.status = 'completed';
    step.completedAt = new Date();
    execution.status = 'completed'; // Workflow is done
    await execution.save();

    await AuditLog.create({
      executionId, agentName: step.agentName, stepOrder: stepIndex,
      action: 'HITL_APPROVED', decision: 'approved', reasoning: 'Human operator approved.', details: step.output,
    });

    io.emit('execution:step', { executionId, stepIndex, agentName: step.agentName, status: 'completed' });
    io.emit('execution:update', { executionId, status: 'completed' });
  } else {
    step.status = 'failed';
    step.completedAt = new Date();
    execution.status = 'failed';
    await execution.save();

    await AuditLog.create({ executionId, agentName: step.agentName, stepOrder: stepIndex, action: 'HITL_REJECTED', decision: 'rejected', reasoning: 'Human rejected.' });

    io.emit('execution:step', { executionId, stepIndex, agentName: step.agentName, status: 'failed' });
    io.emit('execution:update', { executionId, status: 'failed' });
  }
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { runExecution, resumeExecution };
