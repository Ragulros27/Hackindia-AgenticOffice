import { BrowserRouter as Router, Routes, Route, NavLink, Link } from 'react-router-dom';
import { LayoutDashboard, Store, GitBranch, Play, FileText, Zap } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Marketplace from './pages/Marketplace';
import WorkflowBuilder from './pages/WorkflowBuilder';
import LiveExecution from './pages/LiveExecution';
import AuditLog from './pages/AuditLog';

function App() {
  return (
    <Router>
      <div className="app-layout">
        <aside className="sidebar">
          <div className="sidebar-header">
            <Link to="/" className="sidebar-logo">
              <div className="sidebar-logo-icon">
                <Zap size={20} />
              </div>
              <div className="sidebar-logo-text">
                <span>Agentic</span>Office
              </div>
            </Link>
          </div>

          <nav className="sidebar-nav">
            <div className="sidebar-section-label">Overview</div>
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <LayoutDashboard className="nav-link-icon" size={20} />
              <span>Dashboard</span>
            </NavLink>

            <div className="sidebar-section-label">Workspace</div>
            <NavLink to="/marketplace" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Store className="nav-link-icon" size={20} />
              <span>Marketplace</span>
            </NavLink>
            <NavLink to="/workflows" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <GitBranch className="nav-link-icon" size={20} />
              <span>Workflow Builder</span>
            </NavLink>
            <NavLink to="/execution" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Play className="nav-link-icon" size={20} />
              <span>Live Execution</span>
            </NavLink>

            <div className="sidebar-section-label">Monitoring</div>
            <NavLink to="/audit-log" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <FileText className="nav-link-icon" size={20} />
              <span>Audit Log</span>
            </NavLink>
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-version">AgenticOffice v1.0</div>
          </div>
        </aside>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/workflows" element={<WorkflowBuilder />} />
            <Route path="/execution" element={<LiveExecution />} />
            <Route path="/audit-log" element={<AuditLog />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
