import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Search, Filter, ExternalLink } from 'lucide-react';
import { getAgents } from '../utils/api';

const container = { hidden: {}, show: { transition: { staggerChildren: 0.08 } } };
const item = { hidden: { opacity: 0, y: 30 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } };

const CATEGORIES = ['all', 'extraction', 'verification', 'execution', 'notification', 'custom'];

export default function Marketplace() {
  const [agents, setAgents] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAgents()
      .then(data => { setAgents(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const filtered = agents.filter(agent => {
    const matchesSearch = agent.name.toLowerCase().includes(search.toLowerCase()) ||
      agent.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === 'all' || agent.category === category;
    return matchesSearch && matchesCategory;
  });

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Agent Marketplace</h1>
        <p className="page-subtitle">Discover and deploy AI agents for your automation workflows</p>
      </div>
      <div className="page-body">
        <div className="search-wrapper">
          <Search className="search-icon" size={18} />
          <input
            type="text"
            className="search-input"
            placeholder="Search agents by name or capability..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-chips">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              className={`filter-chip ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat === 'all' ? '✨ All Agents' : `${getCategoryIcon(cat)} ${cat.charAt(0).toUpperCase() + cat.slice(1)}`}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="empty-state">
            <div className="node-spinner" style={{ width: 32, height: 32, borderWidth: 3 }}></div>
            <p style={{ marginTop: 16, color: 'var(--text-secondary)' }}>Loading agents...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🔍</div>
            <div className="empty-state-title">No agents found</div>
            <div className="empty-state-text">Try adjusting your search or filter criteria</div>
          </div>
        ) : (
          <motion.div className="agents-grid" variants={container} initial="hidden" animate="show">
            {filtered.map((agent) => (
              <motion.div key={agent._id} className="agent-card card-glow" variants={item}>
                <div style={{
                  position: 'absolute', top: 0, left: 0, right: 0, height: 3,
                  background: `linear-gradient(90deg, ${agent.color}, ${agent.color}88)`,
                  borderRadius: '16px 16px 0 0'
                }} />

                <div className="agent-card-header">
                  <div className="agent-card-icon" style={{ background: `${agent.color}18` }}>
                    {agent.icon}
                  </div>
                  <div>
                    <div className="agent-card-name">{agent.name}</div>
                    <div className="agent-card-category" style={{ color: agent.color }}>
                      {agent.category}
                    </div>
                  </div>
                  <div style={{ marginLeft: 'auto' }}>
                    <span className={`status-badge ${agent.status}`}>{agent.status}</span>
                  </div>
                </div>

                <div className="agent-card-description">{agent.description}</div>

                <div className="agent-card-capabilities">
                  {(agent.capabilities || []).slice(0, 4).map((cap, i) => (
                    <span key={i} className="capability-tag">{cap}</span>
                  ))}
                </div>

                <div className="agent-card-stats">
                  <div className="agent-stat">
                    <span className="agent-stat-value">{agent.executionCount?.toLocaleString()}</span>
                    <span className="agent-stat-label">Executions</span>
                  </div>
                  <div className="agent-stat">
                    <span className="agent-stat-value" style={{ color: 'var(--accent-green)' }}>
                      {agent.successRate}%
                    </span>
                    <span className="agent-stat-label">Success Rate</span>
                  </div>
                  <div className="agent-stat">
                    <span className="agent-stat-value">{agent.avgExecutionTime}ms</span>
                    <span className="agent-stat-label">Avg. Time</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </>
  );
}

function getCategoryIcon(cat) {
  const icons = { extraction: '📄', verification: '🔍', execution: '⚡', notification: '📣', custom: '🛠️' };
  return icons[cat] || '🤖';
}
