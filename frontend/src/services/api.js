import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000
});

export const checkHealth = async () => {
  try {
    const res = await api.get('/health');
    return res.data;
  } catch (error) {
    return { status: 'offline', api: 'disconnected', llm_configured: false, model: 'unknown' };
  }
};

export const fetchDatabases = async () => {
  const res = await api.get('/projects');
  return res.data;
};

export const scanProjectDirectory = async (projectPath, projectId = null, forceReindex = true) => {
  const res = await api.post('/projects/scan', {
    project_path: projectPath,
    project_id: projectId,
    force_reindex: forceReindex
  }, { timeout: 180000 });
  return res.data;
};

export const fetchDatabaseGraph = async (databaseId) => {
  const res = await api.get(`/projects/${databaseId}/graph`, { timeout: 180000 });
  return res.data;
};

export const processDatabase = async (databaseId, reprocess = true) => {
  const res = await api.post(`/projects/${databaseId}/process?reprocess=${reprocess}`, {}, { timeout: 180000 });
  return res.data;
};

export const fetchNodeDetails = async (databaseId, nodeId) => {
  const res = await api.get(`/projects/${databaseId}/nodes/${nodeId}`);
  return res.data;
};

export const fetchNodeSubgraph = async (databaseId, nodeId) => {
  const res = await api.get(`/projects/${databaseId}/nodes/${nodeId}/subgraph`);
  return res.data;
};

export const updateNodeStatus = async (databaseId, nodeId, status) => {
  const res = await api.put(`/projects/${databaseId}/nodes/${nodeId}/status`, { status });
  return res.data;
};

export const fetchCognitiveContext = async (databaseId) => {
  const res = await api.get(`/projects/${databaseId}/cognitive-context`);
  return res.data;
};

export const investigateNodeWithAgent = async (databaseId, nodeId, question = null) => {
  const res = await api.post(`/projects/${databaseId}/nodes/${nodeId}/investigate`, { question });
  return res.data;
};

export const clearProjectData = async (databaseId) => {
  const res = await api.post(`/projects/${databaseId}/clear`);
  return res.data;
};

export const deleteProject = async (databaseId) => {
  const res = await api.delete(`/projects/${databaseId}`);
  return res.data;
};



