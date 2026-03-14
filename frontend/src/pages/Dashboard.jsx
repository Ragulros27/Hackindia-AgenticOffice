import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, GitBranch, Play, CheckCircle, ArrowUpRight, ArrowDownRight, Clock, TrendingUp } from 'lucide-react';
import { getAgents, getExecutions } from '../utils/api';

const container = { hidden: {}, show: { transition: { staggerChildren: 0.1 } } };
const item = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } };

export default function Dashboard() {
  const [agents, setAgents] = useState([]);
  const [executions, setExecutions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getAgents().catch(() => []),
      getExecutions().catch(() => [])
    ]).then(([a, e]) => {
      setAgents(a);
      setExecutions(e);
      setLoading(false);
    });
  }, []);

  const activeAgents = agents.filter(a => a.status === 'active').length;
  const completedExecs = executions.filter(e => e.status === 'completed').length;
  const runningExecs = executions.filter(e => e.status === 'running' || e.status === 'paused').length;

  const stats = [
    { label: 'Active Agents', value: activeAgents, icon: <Bot size={22} />, color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.1)', change: '+2', positive: true },
    { label: 'Workflows', value: agents.length > 0 ? 3 : 0, icon: <GitBranch size={22} />, color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.1)', change: '+1', positive: true },
    { label: 'Executions Today', value: executions.length, icon: <Play size={22} />, color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)', change: `${completedExecs} completed`, positive: true },
    { label: 'Avg. Processing', value: '2.4s', icon: <Clock size={22} />, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)', change: '-12%', positive: true },
  ];

  const recentActivity = [
    { icon: '📄', iconBg: 'rgba(6, 182, 212, 0.1)', title: 'Invoice Extractor processed INV-2026-0042', description: 'Extracted 3 line items from Acme Corp invoice', time: '2 min ago' },
    { icon: '🔍', iconBg: 'rgba(139, 92, 246, 0.1)', title: 'Compliance Auditor verified vendor authorization', description: 'All items within contract terms — approved', time: '2 min ago' },
    { icon: '💳', iconBg: 'rgba(16, 185, 129, 0.1)', title: 'Payment Executor awaiting approval', description: 'HITL: Payment of $596.23 to Acme Corp needs authorization', time: '1 min ago' },
    { icon: '📬', iconBg: 'rgba(245, 158, 11, 0.1)', title: 'Email Monitor detected new invoice', description: 'New document in finance@company.com inbox', time: '15 min ago' },
    { icon: '📊', iconBg: 'rgba(239, 68, 68, 0.1)', title: 'Weekly report generated', description: '14 invoices processed, 2 flagged for review', time: '1 hour ago' },
  ];

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Overview of your AI agent workforce and recent activity</p>
      </div>
      <div className="page-body">
        <motion.div className="stats-grid" variants={container} initial="hidden" animate="show">
          {stats.map((stat, i) => (
            <motion.div key={i} className="stat-card" variants={item}>
              <div className="stat-card-icon" style={{ background: stat.bg }}>
                <span style={{ color: stat.color }}>{stat.icon}</span>
              </div>
              <div className="stat-card-content">
                <div className="stat-card-label">{stat.label}</div>
                <div className="stat-card-value">{stat.value}</div>
                <div className={`stat-card-change ${stat.positive ? 'positive' : 'negative'}`}>
                  {stat.positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                  {stat.change}
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
          <motion.div
            className="detail-panel"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div className="detail-panel-title">Recent Activity</div>
              <Link to="/audit-log" className="btn btn-ghost btn-sm">
                View All <ArrowUpRight size={14} />
              </Link>
            </div>
            <div className="activity-feed">
              {recentActivity.map((act, i) => (
                <div key={i} className="activity-item">
                  <div className="activity-icon" style={{ background: act.iconBg }}>
                    {act.icon}
                  </div>
                  <div className="activity-content">
                    <div className="activity-title">{act.title}</div>
                    <div className="activity-description">{act.description}</div>
                  </div>
                  <div className="activity-time">{act.time}</div>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div
            className="detail-panel"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <div className="detail-panel-title">Quick Actions</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '16px' }}>
              <Link to="/execution" className="btn btn-primary btn-lg" style={{ justifyContent: 'center' }}>
                <Play size={18} /> Run Invoice Pipeline
              </Link>
              <Link to="/workflows" className="btn btn-secondary btn-lg" style={{ justifyContent: 'center' }}>
                <GitBranch size={18} /> Build a Workflow
              </Link>
              <Link to="/marketplace" className="btn btn-secondary btn-lg" style={{ justifyContent: 'center' }}>
                <Bot size={18} /> Browse Agents
              </Link>
            </div>

            <div style={{ marginTop: '32px', paddingTop: '20px', borderTop: '1px solid var(--border-color)' }}>
              <div className="detail-panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TrendingUp size={16} style={{ color: 'var(--accent-green)' }} />
                Performance
              </div>
              <div style={{ marginTop: '12px' }}>
                <div className="detail-row">
                  <span className="detail-label">Success Rate</span>
                  <span className="detail-value" style={{ color: 'var(--accent-green)' }}>98.4%</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Avg. Processing Time</span>
                  <span className="detail-value">2.4 seconds</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Cost Savings (Monthly)</span>
                  <span className="detail-value" style={{ color: 'var(--accent-green)' }}>$12,450</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Documents Processed</span>
                  <span className="detail-value">1,247</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </>
  );
}
