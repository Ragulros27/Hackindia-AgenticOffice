import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ReactFlow,
  addEdge,
  applyNodeChanges,
  applyEdgeChanges,
  Background,
  Controls,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { motion } from 'framer-motion';
import { Play, Save, Trash2, GripVertical } from 'lucide-react';
import { getAgents, runCustomExecution } from '../utils/api';
import { useNavigate } from 'react-router-dom';

const NODE_AGENTS = [
  { name: 'Invoice Extractor', icon: '📄', color: '#06b6d4', category: 'extraction' },
  { name: 'Compliance Auditor', icon: '🔍', color: '#8b5cf6', category: 'verification' },
  { name: 'Payment Executor', icon: '💳', color: '#10b981', category: 'execution' },
  { name: 'Email Monitor', icon: '📬', color: '#f59e0b', category: 'extraction' },
  { name: 'Slack Notifier', icon: '💬', color: '#ec4899', category: 'notification' },
  { name: 'Report Generator', icon: '📊', color: '#ef4444', category: 'custom' },
];

function AgentNode({ data }) {
  return (
    <div className="execution-node" style={{ borderColor: `${data.color}55` }}>
      <div className="execution-node-header">
        <span className="execution-node-icon">{data.icon}</span>
        <span className="execution-node-name">{data.label}</span>
      </div>
      <div className="execution-node-status" style={{ color: data.color }}>
        {data.category}
      </div>
    </div>
  );
}

const nodeTypes = { agentNode: AgentNode };

export default function WorkflowBuilder() {
  const navigate = useNavigate();
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const idCounter = useRef(0);

  const onNodesChange = useCallback((changes) => setNodes((nds) => applyNodeChanges(changes, nds)), []);
  const onEdgesChange = useCallback((changes) => setEdges((eds) => applyEdgeChanges(changes, eds)), []);
  const onConnect = useCallback((connection) => {
    setEdges((eds) => addEdge({
      ...connection,
      animated: true,
      style: { stroke: '#6366f1', strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
    }, eds));
  }, []);

  const addAgentNode = (agent) => {
    const id = `node-${idCounter.current++}`;
    const newNode = {
      id,
      type: 'agentNode',
      position: { x: 100 + nodes.length * 280, y: 200 },
      data: { label: agent.name, icon: agent.icon, color: agent.color, category: agent.category },
    };

    setNodes((nds) => {
      const updated = [...nds, newNode];
      // Auto-connect to previous node
      if (updated.length > 1) {
        const prevNode = updated[updated.length - 2];
        setEdges((eds) => addEdge({
          id: `edge-${prevNode.id}-${id}`,
          source: prevNode.id,
          target: id,
          animated: true,
          style: { stroke: '#6366f1', strokeWidth: 2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
        }, eds));
      }
      return updated;
    });
  };

  const clearCanvas = () => {
    setNodes([]);
    setEdges([]);
    idCounter.current = 0;
  };

  const runWorkflow = async () => {
    if (nodes.length === 0) return;
    try {
      // Find the first node (a node with no incoming edges)
      let headNode = nodes.find(n => !edges.some(e => e.target === n.id));
      if (!headNode) headNode = nodes[0]; // fallback
      
      const orderedNodes = [];
      let currentNode = headNode;
      
      // Traverse the edges to build the ordered sequence
      while (currentNode) {
         orderedNodes.push(currentNode);
         const outgoingEdge = edges.find(e => e.source === currentNode.id);
         currentNode = outgoingEdge ? nodes.find(n => n.id === outgoingEdge.target) : null;
      }

      const steps = orderedNodes.map((node, index) => ({
        agentName: node.data.label,
        order: index,
        requiresHitl: node.data.label === 'Payment Executor',
      }));

      const execution = await runCustomExecution({
        workflowName: 'Custom Workflow',
        steps,
        triggerData: {},
      });

      navigate('/execution', { state: { executionId: execution._id } });
    } catch (err) {
      console.error('Failed to run workflow:', err);
    }
  };

  return (
    <>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">Workflow Builder</h1>
          <p className="page-subtitle">Drag agents to the canvas to build your automation pipeline</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn btn-secondary btn-sm" onClick={clearCanvas}>
            <Trash2 size={14} /> Clear
          </button>
          <button className="btn btn-primary" onClick={runWorkflow} disabled={nodes.length === 0}>
            <Play size={16} /> Run Workflow
          </button>
        </div>
      </div>

      <div className="workflow-builder">
        <div className="workflow-sidebar">
          <div className="workflow-sidebar-title">Available Agents</div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
            Click an agent to add it to the canvas
          </p>
          {NODE_AGENTS.map((agent, i) => (
            <motion.div
              key={i}
              className="workflow-agent-item"
              onClick={() => addAgentNode(agent)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <GripVertical size={14} style={{ color: 'var(--text-muted)' }} />
              <span style={{ fontSize: 20 }}>{agent.icon}</span>
              <div>
                <div style={{ fontWeight: 500, fontSize: 13 }}>{agent.name}</div>
                <div style={{ fontSize: 11, color: agent.color }}>{agent.category}</div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="workflow-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            proOptions={{ hideAttribution: true }}
          >
            <Background color="rgba(255,255,255,0.03)" gap={24} size={1} />
            <Controls />
          </ReactFlow>

          {nodes.length === 0 && (
            <div style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}>
              <div className="empty-state">
                <div className="empty-state-icon">🔧</div>
                <div className="empty-state-title">Start Building</div>
                <div className="empty-state-text">
                  Click agents from the sidebar to add them to your workflow canvas.
                  Connect nodes to define the execution order.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
