import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, CheckCircle, AlertTriangle, XCircle, Pause, Clock, RefreshCw } from 'lucide-react';
import { runExecution, getExecution, getExecutions, approveExecution } from '../utils/api';
import { useLocation } from 'react-router-dom';
import socket from '../utils/socket';

const AGENT_META = {
  'Invoice Extractor': { icon: '📄', color: '#06b6d4' },
  'Compliance Auditor': { icon: '🔍', color: '#8b5cf6' },
  'Payment Executor': { icon: '💳', color: '#10b981' },
  'Email Monitor': { icon: '📬', color: '#f59e0b' },
  'Slack Notifier': { icon: '💬', color: '#ec4899' },
  'Report Generator': { icon: '📊', color: '#ef4444' },
};

function ExecutionNode({ data }) {
  const statusIcons = {
    pending: <Clock size={14} style={{ color: 'var(--text-muted)' }} />,
    running: <div className="node-spinner" />,
    completed: <CheckCircle size={14} style={{ color: 'var(--accent-green)' }} />,
    paused: <Pause size={14} style={{ color: 'var(--accent-amber)' }} />,
    failed: <XCircle size={14} style={{ color: 'var(--accent-red)' }} />,
  };

  return (
    <div className={`execution-node ${data.status}`}>
      <div className="execution-node-header">
        <span className="execution-node-icon">{data.icon}</span>
        <span className="execution-node-name">{data.label}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {statusIcons[data.status]}
        <span className="execution-node-status">{data.status}</span>
      </div>
      {data.reasoning && data.status === 'completed' && (
        <div style={{
          marginTop: 8, padding: 8, fontSize: 11, color: 'var(--text-secondary)',
          background: 'rgba(255,255,255,0.03)', borderRadius: 6, lineHeight: 1.5,
          maxWidth: 220, whiteSpace: 'pre-wrap'
        }}>
          {data.reasoning.substring(0, 120)}{data.reasoning.length > 120 ? '...' : ''}
        </div>
      )}
    </div>
  );
}

const nodeTypes = { executionNode: ExecutionNode };

function buildNodesAndEdges(execution) {
  if (!execution?.steps) return { nodes: [], edges: [] };

  const nodes = execution.steps.map((step, i) => {
    const meta = AGENT_META[step.agentName] || { icon: '🤖', color: '#6366f1' };
    return {
      id: `step-${i}`,
      type: 'executionNode',
      position: { x: 80 + i * 300, y: 180 },
      data: {
        label: step.agentName,
        icon: meta.icon,
        color: meta.color,
        status: step.status || 'pending',
        reasoning: step.reasoning || '',
      },
    };
  });

  const edges = execution.steps.slice(0, -1).map((_, i) => ({
    id: `edge-${i}`,
    source: `step-${i}`,
    target: `step-${i + 1}`,
    animated: execution.steps[i].status === 'completed',
    style: {
      stroke: execution.steps[i].status === 'completed' ? '#10b981' : '#334155',
      strokeWidth: 2,
    },
    markerEnd: { type: MarkerType.ArrowClosed, color: execution.steps[i].status === 'completed' ? '#10b981' : '#334155' },
  }));

  return { nodes, edges };
}

export default function LiveExecution() {
  const location = useLocation();
  const [execution, setExecution] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [showHitl, setShowHitl] = useState(false);
  const [hitlMessage, setHitlMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const executionRef = useRef(null);

  // Fetch existing executions on load
  useEffect(() => {
    getExecutions().catch(() => []).then(execs => setExecutions(execs || []));
  }, []);

  // Load execution from navigation state
  useEffect(() => {
    if (location.state?.executionId) {
      loadExecution(location.state.executionId);
    }
  }, [location.state]);

  // Socket.IO real-time updates
  useEffect(() => {
    const handleStepUpdate = (data) => {
      if (!executionRef.current || data.executionId !== executionRef.current._id) return;

      setExecution(prev => {
        if (!prev) return prev;
        const updated = { ...prev, steps: [...prev.steps] };
        if (updated.steps[data.stepIndex]) {
          updated.steps[data.stepIndex] = {
            ...updated.steps[data.stepIndex],
            status: data.status,
            output: data.output || updated.steps[data.stepIndex].output,
            reasoning: data.reasoning || updated.steps[data.stepIndex].reasoning,
          };
        }
        const { nodes: n, edges: e } = buildNodesAndEdges(updated);
        setNodes(n);
        setEdges(e);
        return updated;
      });

      if (data.status === 'paused') {
        setHitlMessage(data.hitlMessage || 'Human approval required to continue.');
        setShowHitl(true);
      }
    };

    const handleExecutionUpdate = (data) => {
      if (!executionRef.current || data.executionId !== executionRef.current._id) return;
      setExecution(prev => prev ? { ...prev, status: data.status } : prev);
      if (data.status === 'completed' || data.status === 'failed') {
        setShowHitl(false);
        // Refresh execution details
        loadExecution(data.executionId);
      }
    };

    const handleHitl = (data) => {
      if (!executionRef.current || data.executionId !== executionRef.current._id) return;
      setHitlMessage(data.message);
      setShowHitl(true);
    };

    socket.on('execution:step', handleStepUpdate);
    socket.on('execution:update', handleExecutionUpdate);
    socket.on('execution:hitl', handleHitl);

    return () => {
      socket.off('execution:step', handleStepUpdate);
      socket.off('execution:update', handleExecutionUpdate);
      socket.off('execution:hitl', handleHitl);
    };
  }, []);

  const loadExecution = async (id) => {
    try {
      const exec = await getExecution(id);
      setExecution(exec);
      executionRef.current = exec;
      const { nodes: n, edges: e } = buildNodesAndEdges(exec);
      setNodes(n);
      setEdges(e);
      if (exec.hitlRequired) {
        setHitlMessage(exec.hitlMessage || 'Human approval required.');
        setShowHitl(true);
      }
    } catch (err) {
      console.error('Failed to load execution:', err);
    }
  };

  const startNewExecution = async () => {
    try {
      setLoading(true);
      setShowHitl(false);
      const exec = await runExecution({
        workflowName: 'Invoice Processing Pipeline',
        triggerData: { vendor: 'Acme Corp' },
      });
      setExecution(exec);
      executionRef.current = exec;
      const { nodes: n, edges: e } = buildNodesAndEdges(exec);
      setNodes(n);
      setEdges(e);
      setLoading(false);
      // Refresh list
      getExecutions().catch(() => []).then(execs => setExecutions(execs || []));
    } catch (err) {
      console.error('Failed to start execution:', err);
      setLoading(false);
    }
  };

  const handleHitlDecision = async (approved) => {
    if (!execution) return;
    try {
      await approveExecution(execution._id, approved);
      setShowHitl(false);
    } catch (err) {
      console.error('HITL decision failed:', err);
    }
  };

  const statusColor = {
    pending: 'var(--text-muted)',
    running: 'var(--accent-blue)',
    paused: 'var(--accent-amber)',
    completed: 'var(--accent-green)',
    failed: 'var(--accent-red)',
  };

  return (
    <>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">Live Execution</h1>
          <p className="page-subtitle">Monitor agent pipeline in real-time</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          {execution && (
            <span className={`status-badge ${execution.status}`}>{execution.status}</span>
          )}
          <button className="btn btn-primary" onClick={startNewExecution} disabled={loading}>
            {loading ? <RefreshCw size={16} className="node-spinner" /> : <Play size={16} />}
            {loading ? 'Starting...' : 'Run Invoice Pipeline'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', height: 'calc(100vh - 140px)' }}>
        {/* Sidebar — Past Executions */}
        <div style={{
          width: 260, borderRight: '1px solid var(--border-color)', padding: 16,
          overflowY: 'auto', background: 'var(--bg-secondary)', flexShrink: 0
        }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Past Executions</div>
          {executions.length === 0 && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>No executions yet. Click "Run" to start.</p>
          )}
          {executions.map(exec => (
            <div
              key={exec._id}
              onClick={() => loadExecution(exec._id)}
              style={{
                padding: '10px 12px', marginBottom: 6, borderRadius: 8, cursor: 'pointer',
                background: execution?._id === exec._id ? 'rgba(99, 102, 241, 0.1)' : 'var(--bg-glass)',
                border: `1px solid ${execution?._id === exec._id ? 'rgba(99, 102, 241, 0.3)' : 'var(--border-color)'}`,
                transition: 'var(--transition)',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 4 }}>{exec.workflowName}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className={`status-badge ${exec.status}`} style={{ padding: '2px 8px', fontSize: 11 }}>
                  {exec.status}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {new Date(exec.createdAt).toLocaleTimeString()}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Main Canvas */}
        <div style={{ flex: 1, position: 'relative' }}>
          {execution ? (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              fitView
              proOptions={{ hideAttribution: true }}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
            >
              <Background color="rgba(255,255,255,0.03)" gap={24} size={1} />
              <Controls />
            </ReactFlow>
          ) : (
            <div className="empty-state" style={{ height: '100%' }}>
              <div className="empty-state-icon">⚡</div>
              <div className="empty-state-title">No Active Execution</div>
              <div className="empty-state-text">
                Click "Run Invoice Pipeline" to start a demo execution, or select a past execution from the sidebar.
              </div>
            </div>
          )}

          {/* HITL Modal */}
          <AnimatePresence>
            {showHitl && (
              <motion.div
                className="modal-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <motion.div
                  className="modal"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                >
                  <div className="modal-header">
                    <div className="modal-icon">
                      <AlertTriangle size={24} style={{ color: 'var(--accent-amber)' }} />
                    </div>
                    <div>
                      <div className="modal-title">Human Approval Required</div>
                      <div className="modal-subtitle">An agent needs your authorization to proceed</div>
                    </div>
                  </div>
                  <div className="modal-body">
                    {hitlMessage}
                  </div>
                  <div className="modal-actions">
                    <button className="btn btn-danger" onClick={() => handleHitlDecision(false)}>
                      <XCircle size={16} /> Reject
                    </button>
                    <button className="btn btn-success" onClick={() => handleHitlDecision(true)}>
                      <CheckCircle size={16} /> Approve
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}
