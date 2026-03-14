import axios from 'axios';

const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

// Agents
export const getAgents = () => api.get('/agents').then(r => r.data);
export const getAgent = (id) => api.get(`/agents/${id}`).then(r => r.data);

// Workflows
export const getWorkflows = () => api.get('/workflows').then(r => r.data);
export const getWorkflow = (id) => api.get(`/workflows/${id}`).then(r => r.data);
export const createWorkflow = (data) => api.post('/workflows', data).then(r => r.data);

// Executions
export const runExecution = (data) => api.post('/executions/run', data).then(r => r.data);
export const runCustomExecution = (data) => api.post('/executions/run-custom', data).then(r => r.data);
export const getExecutions = () => api.get('/executions').then(r => r.data);
export const getExecution = (id) => api.get(`/executions/${id}`).then(r => r.data);
export const approveExecution = (id, approved) => api.post(`/executions/${id}/approve`, { approved }).then(r => r.data);
export const getExecutionAudit = (id) => api.get(`/executions/${id}/audit`).then(r => r.data);

// Audit
export const getAllAuditLogs = () => api.get('/executions/audit/all').then(r => r.data);

export default api;
