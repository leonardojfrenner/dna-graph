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
  const res = await api.get('/databases');
  return res.data;
};

export const fetchDatabaseGraph = async (databaseId) => {
  const res = await api.get(`/databases/${databaseId}/graph`);
  return res.data;
};

export const processDatabase = async (databaseId, reprocess = true) => {
  const res = await api.post(`/databases/${databaseId}/process?reprocess=${reprocess}`);
  return res.data;
};

export const fetchNodeDetails = async (databaseId, nodeId) => {
  const res = await api.get(`/databases/${databaseId}/nodes/${nodeId}`);
  return res.data;
};

export const updateNodeStatus = async (databaseId, nodeId, status) => {
  const res = await api.put(`/databases/${databaseId}/nodes/${nodeId}/status`, { status });
  return res.data;
};
