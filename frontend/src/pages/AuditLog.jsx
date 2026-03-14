import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, Search, Filter, CheckCircle, XCircle, AlertTriangle, Info } from 'lucide-react';
import { getAllAuditLogs } from '../utils/api';

const DECISION_CONFIG = {
  approved: { icon: <CheckCircle size={14} />, color: 'var(--accent-green)', bg: 'rgba(16, 185, 129, 0.1)', label: 'Approved' },
  rejected: { icon: <XCircle size={14} />, color: 'var(--accent-red)', bg: 'rgba(239, 68, 68, 0.1)', label: 'Rejected' },
  flagged: { icon: <AlertTriangle size={14} />, color: 'var(--accent-amber)', bg: 'rgba(245, 158, 11, 0.1)', label: 'Flagged' },
  info: { icon: <Info size={14} />, color: 'var(--accent-blue)', bg: 'rgba(59, 130, 246, 0.1)', label: 'Info' },
};

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllAuditLogs()
      .then(data => { setLogs(data); setLoading(false); })
      .catch(() => {
        // Use mock data for demo
        setLogs(getMockLogs());
        setLoading(false);
      });
  }, []);

  const filtered = logs.filter(log => {
    const matchesSearch = log.agentName?.toLowerCase().includes(search.toLowerCase()) ||
      log.reasoning?.toLowerCase().includes(search.toLowerCase()) ||
      log.action?.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || log.decision === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Audit Log</h1>
        <p className="page-subtitle">Complete decision trail — understand why every agent action was taken</p>
      </div>
      <div className="page-body">
        <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
          <div className="search-wrapper" style={{ flex: 1, minWidth: 280, marginBottom: 0 }}>
            <Search className="search-icon" size={18} />
            <input
              type="text"
              className="search-input"
              placeholder="Search by agent, action, or reasoning..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="filter-chips" style={{ marginBottom: 0 }}>
            {['all', 'approved', 'rejected', 'flagged', 'info'].map(f => (
              <button
                key={f}
                className={`filter-chip ${filter === f ? 'active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? 'All' : DECISION_CONFIG[f]?.label || f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="empty-state">
            <div className="node-spinner" style={{ width: 32, height: 32, borderWidth: 3 }}></div>
            <p style={{ marginTop: 16, color: 'var(--text-secondary)' }}>Loading audit logs...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📋</div>
            <div className="empty-state-title">No audit entries found</div>
            <div className="empty-state-text">
              Run an execution to generate audit trail entries, or adjust your filters.
            </div>
          </div>
        ) : (
          <motion.div
            className="detail-panel"
            style={{ padding: 0, overflow: 'hidden' }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Agent</th>
                  <th>Action</th>
                  <th>Decision</th>
                  <th>Reasoning</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log, i) => {
                  const config = DECISION_CONFIG[log.decision] || DECISION_CONFIG.info;
                  return (
                    <motion.tr
                      key={log._id || i}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                    >
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                        {new Date(log.createdAt || log.timestamp).toLocaleString()}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 16 }}>
                            {log.agentName?.includes('Extractor') ? '📄' :
                             log.agentName?.includes('Auditor') ? '🔍' :
                             log.agentName?.includes('Executor') ? '💳' : '🤖'}
                          </span>
                          <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                            {log.agentName}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span style={{
                          padding: '3px 10px', borderRadius: 6, fontSize: 12, fontWeight: 500,
                          background: 'rgba(255,255,255,0.05)', color: 'var(--text-primary)'
                        }}>
                          {log.action}
                        </span>
                      </td>
                      <td>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 500,
                          background: config.bg, color: config.color,
                        }}>
                          {config.icon} {config.label}
                        </span>
                      </td>
                      <td style={{ maxWidth: 350, lineHeight: 1.5 }}>
                        {log.reasoning || '—'}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </motion.div>
        )}
      </div>
    </>
  );
}

function getMockLogs() {
  return [
    { _id: '1', createdAt: new Date(Date.now() - 120000).toISOString(), agentName: 'Invoice Extractor', action: 'DATA_EXTRACTION', decision: 'info', reasoning: 'Successfully extracted invoice from Acme Corp. Found 3 line items totaling $596.23 (including $49.23 tax). Invoice #INV-2026-0042, due 2026-04-10.' },
    { _id: '2', createdAt: new Date(Date.now() - 110000).toISOString(), agentName: 'Compliance Auditor', action: 'COMPLIANCE_CHECK', decision: 'approved', reasoning: 'APPROVED: All 3 items from Acme Corp are within contract terms. Total $596.23 is within the remaining budget of $1,150.00.' },
    { _id: '3', createdAt: new Date(Date.now() - 100000).toISOString(), agentName: 'Payment Executor', action: 'HITL_PAUSE', decision: 'flagged', reasoning: 'Ready to process payment of $596.23 to Acme Corp. Approve to send payment confirmation email and update accounting records.' },
    { _id: '4', createdAt: new Date(Date.now() - 95000).toISOString(), agentName: 'Payment Executor', action: 'HITL_APPROVED', decision: 'approved', reasoning: 'Human operator approved the action.' },
    { _id: '5', createdAt: new Date(Date.now() - 3600000).toISOString(), agentName: 'Invoice Extractor', action: 'DATA_EXTRACTION', decision: 'info', reasoning: 'Extracted invoice from TechVendor Inc. Found 2 line items totaling $650.00.' },
    { _id: '6', createdAt: new Date(Date.now() - 3500000).toISOString(), agentName: 'Compliance Auditor', action: 'COMPLIANCE_CHECK', decision: 'rejected', reasoning: 'FLAGGED: Invoice total $650.00 exceeds remaining monthly budget of $300.00. Item "Consulting Hours" is priced 15% above contracted max.' },
    { _id: '7', createdAt: new Date(Date.now() - 3400000).toISOString(), agentName: 'Payment Executor', action: 'PAYMENT_PROCESSING', decision: 'rejected', reasoning: 'Invoice flagged by Auditor with 2 issues. Escalated to #finance-review Slack channel and finance team email for human review.' },
  ];
}
