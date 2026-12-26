import axios from 'axios';

const resolveApiBaseUrl = () => {
  if (typeof window !== 'undefined' && window.__DNA_GRAPH_CONFIG__?.apiBaseUrl) {
    return window.__DNA_GRAPH_CONFIG__.apiBaseUrl;
  }
  return 'http://localhost:8000';
};

export const getApiBaseUrl = () => resolveApiBaseUrl();

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 180000
});

api.interceptors.request.use((config) => {
  config.baseURL = resolveApiBaseUrl();
  const token = typeof window !== 'undefined' ? window.__DNA_GRAPH_CONFIG__?.sessionToken : null;
  if (token) {
    config.headers['X-DNA-Graph-Token'] = token;
  }
  return config;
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
  const encNodeId = encodeURIComponent(nodeId);
  const res = await api.get(`/databases/${databaseId}/nodes/${encNodeId}`);
  return res.data;
};

export const updateNodeStatus = async (databaseId, nodeId, status) => {
  const encNodeId = encodeURIComponent(nodeId);
  const res = await api.put(`/databases/${databaseId}/nodes/${encNodeId}/status`, { status });
  return res.data;
};

export const fetchCurrentProject = async () => {
  const res = await api.get('/databases/project');
  return res.data;
};

export const linkProject = async (projectPath) => {
  const res = await api.post('/databases/link', { project_path: projectPath });
  return res.data;
};

export const deleteDatabase = async (databaseId) => {
  const res = await api.delete(`/databases/${databaseId}`);
  return res.data;
};

export const scanAndIndexProject = async () => {
  const res = await api.post('/databases/scan-index');
  return res.data;
};

export const fetchOverview = async () => {
  const res = await api.get('/databases/overview');
  return res.data;
};

export const fetchNodeEvidence = async (nodeId, databaseId) => {
  const encNodeId = encodeURIComponent(nodeId);
  const url = databaseId
    ? `/databases/node-evidence/${encNodeId}?database_id=${encodeURIComponent(databaseId)}`
    : `/databases/node-evidence/${encNodeId}`;
  const res = await api.get(url);
  return res.data;
};

export const fetchFileContent = async (relativePath) => {
  const res = await api.get(`/databases/file-content?path=${encodeURIComponent(relativePath)}`);
  return res.data;
};

export const fetchGitSummary = async () => {
  const res = await api.get('/databases/git-summary');
  return res.data;
};

export const fetchHotspots = async (limit = 20) => {
  const res = await api.get(`/databases/hotspots?limit=${limit}`);
  return res.data;
};

export const fetchTemporalCoupling = async (filePath = null, limit = 20) => {
  const url = filePath
    ? `/databases/temporal-coupling?file_path=${encodeURIComponent(filePath)}&limit=${limit}`
    : `/databases/temporal-coupling?limit=${limit}`;
  const res = await api.get(url);
  return res.data;
};

export const fetchCommits = async (path = null, limit = 30) => {
  const url = path
    ? `/databases/commits?path=${encodeURIComponent(path)}&limit=${limit}`
    : `/databases/commits?limit=${limit}`;
  const res = await api.get(url);
  return res.data;
};

export const expandTopologyNode = async (databaseId, nodeId, visibleNodeIds = []) => {
  const res = await api.post(`/databases/${databaseId}/topology/expand`, {
    node_id: nodeId,
    visible_node_ids: visibleNodeIds
  });
  return res.data;
};

export const collapseTopologyNode = async (databaseId, nodeId, visibleNodeIds = []) => {
  const res = await api.post(`/databases/${databaseId}/topology/collapse`, {
    node_id: nodeId,
    visible_node_ids: visibleNodeIds
  });
  return res.data;
};

export const fetchTopologyImpact = async (databaseId, rootId, direction = 'both', depth = 1) => {
  const res = await api.get(`/databases/${databaseId}/topology/impact?root_id=${encodeURIComponent(rootId)}&direction=${direction}&depth=${depth}`);
  return res.data;
};

export const fetchComponentScope = async (databaseId, componentId, parentScope = null) => {
  const dbId = databaseId || 'current';
  let url = `/databases/${dbId}/topology/scope?component_id=${encodeURIComponent(componentId)}`;
  if (parentScope) {
    url += `&parent_scope=${encodeURIComponent(parentScope)}`;
  }
  const res = await api.get(url);
  return res.data;
};

export const fetchGitBranches = async (databaseId = 'current') => {
  const dbId = databaseId || 'current';
  const res = await api.get(`/databases/${dbId}/git/branches`);
  return res.data;
};

export const fetchGitSubgraph = async (databaseId, visibleFilePaths = [], limitPerFile = 3, maxTotalCommits = 15, branch = null) => {
  const dbId = databaseId || 'current';
  const res = await api.post(`/databases/${dbId}/git/subgraph`, {
    visible_file_paths: visibleFilePaths,
    limit_per_file: limitPerFile,
    max_total_commits: maxTotalCommits,
    branch: branch || null
  });
  return res.data;
};

export const fetchCommitDiff = async (databaseId, commitHash, relativePath = null) => {
  const dbId = databaseId || 'current';
  const url = relativePath
    ? `/databases/${dbId}/git/commit-diff?commit_hash=${encodeURIComponent(commitHash)}&relative_path=${encodeURIComponent(relativePath)}`
    : `/databases/${dbId}/git/commit-diff?commit_hash=${encodeURIComponent(commitHash)}`;
  const res = await api.get(url);
  return res.data;
};

// =============================================================================
// Motor Tensorial de Busca & Fluxo de Dados (Fase 4)
// =============================================================================

export const fetchTensorEntities = async (databaseId = null, kind = null, q = null) => {
  let url = '/databases/tensor/entities';
  const params = [];
  if (databaseId) params.push(`database_id=${encodeURIComponent(databaseId)}`);
  if (kind) params.push(`kind=${encodeURIComponent(kind)}`);
  if (q) params.push(`q=${encodeURIComponent(q)}`);
  if (params.length > 0) url += `?${params.join('&')}`;
  const res = await api.get(url);
  return res.data;
};

export const fetchTensorFlow = async (databaseId = null, variable = null, entityId = null) => {
  let url = '/databases/tensor/flow';
  const params = [];
  if (databaseId) params.push(`database_id=${encodeURIComponent(databaseId)}`);
  if (variable) params.push(`variable=${encodeURIComponent(variable)}`);
  if (entityId) params.push(`entity_id=${encodeURIComponent(entityId)}`);
  if (params.length > 0) url += `?${params.join('&')}`;
  const res = await api.get(url);
  return res.data;
};

export const fetchTensorProvenance = async (targetSymbolId, databaseId = null, paramName = null) => {
  let url = `/databases/tensor/provenance?target_symbol_id=${encodeURIComponent(targetSymbolId)}`;
  if (databaseId) url += `&database_id=${encodeURIComponent(databaseId)}`;
  if (paramName) url += `&param_name=${encodeURIComponent(paramName)}`;
  const res = await api.get(url);
  return res.data;
};

export const fetchTensorSlice = async (databaseId = null, { action = null, depth = null, entity = null, fileId = null } = {}) => {
  let url = '/databases/tensor/slice';
  const params = [];
  if (databaseId) params.push(`database_id=${encodeURIComponent(databaseId)}`);
  if (action) params.push(`action=${encodeURIComponent(action)}`);
  if (depth !== null && depth !== undefined) params.push(`depth=${encodeURIComponent(depth)}`);
  if (entity) params.push(`entity=${encodeURIComponent(entity)}`);
  if (fileId) params.push(`file_id=${encodeURIComponent(fileId)}`);
  if (params.length > 0) url += `?${params.join('&')}`;
  const res = await api.get(url);
  return res.data;
};

// ============================================================================
// SERVIÇOS DA MENTE COGNITIVA & MEMÓRIA DECLARATIVA .dna-graph/ (FASE 5)
// ============================================================================

export const synthesizeCognitiveMemory = async (databaseId = null, layer = null) => {
  const url = databaseId ? `/databases/${encodeURIComponent(databaseId)}/cognitive/synthesize` : '/databases/cognitive/synthesize';
  const payload = layer ? { layer } : {};
  const res = await api.post(url, payload);
  return res.data;
};

export const fetchCognitiveMemoryStatus = async (databaseId = null) => {
  const url = databaseId ? `/databases/${encodeURIComponent(databaseId)}/cognitive/memory` : '/databases/cognitive/memory';
  const res = await api.get(url);
  return res.data;
};

export const fetchCognitiveLayerContent = async (layer, databaseId = null) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/memory/${encodeURIComponent(layer)}`
    : `/databases/cognitive/memory/${encodeURIComponent(layer)}`;
  const res = await api.get(url);
  return res.data;
};

// ============================================================================
// CICLO COGNITIVO ITERATIVO (APRENDIZADO PROGRESSIVO POR REGIÕES)
// ============================================================================

export const startCognitiveCycle = async (databaseId = null, { region_id, region_name, objective, max_rounds = 3 }) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/cycle/start`
    : '/databases/cognitive/cycle/start';
  const res = await api.post(url, { region_id, region_name, objective, max_rounds });
  return res.data;
};

export const executeCognitiveCycleStep = async (databaseId = null, cycleId) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/cycle/${encodeURIComponent(cycleId)}/step`
    : `/databases/cognitive/cycle/${encodeURIComponent(cycleId)}/step`;
  const res = await api.post(url);
  return res.data;
};

export const runCognitiveCycleToCompletion = async (databaseId = null, cycleId) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/cycle/${encodeURIComponent(cycleId)}/run-to-completion`
    : `/databases/cognitive/cycle/${encodeURIComponent(cycleId)}/run-to-completion`;
  const res = await api.post(url);
  return res.data;
};

export const fetchCognitiveCycleDetail = async (databaseId = null, cycleId) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/cycle/${encodeURIComponent(cycleId)}`
    : `/databases/cognitive/cycle/${encodeURIComponent(cycleId)}`;
  const res = await api.get(url);
  return res.data;
};

export const fetchCognitiveRegionKnowledge = async (databaseId = null, regionId) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/regions/${encodeURIComponent(regionId)}/knowledge`
    : `/databases/cognitive/regions/${encodeURIComponent(regionId)}/knowledge`;
  const res = await api.get(url);
  return res.data;
};

export const fetchAllCognitiveRegions = async (databaseId = null) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/regions`
    : '/databases/cognitive/regions';
  const res = await api.get(url);
  return res.data;
};

export const learnAllCognitiveRegions = async (databaseId = null, maxRegions = 5, roundsPerRegion = 2) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/learn-all`
    : '/databases/cognitive/learn-all';
  const res = await api.post(url, { max_regions: maxRegions, rounds_per_region: roundsPerRegion });
  return res.data;
};

export const fetchCognitiveRiskField = async (databaseId = null, lens = 'all') => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/risk-field?lens=${encodeURIComponent(lens)}`
    : `/databases/cognitive/risk-field?lens=${encodeURIComponent(lens)}`;
  const res = await api.get(url);
  return res.data;
};

export const fetchCognitiveEnrichment = async (databaseId = null) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/enrichment`
    : '/databases/cognitive/enrichment';
  const res = await api.get(url);
  return res.data;
};

export const triggerRegionEnrichment = async (databaseId = null, regionId) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/regions/${encodeURIComponent(regionId)}/enrich`
    : `/databases/cognitive/regions/${encodeURIComponent(regionId)}/enrich`;
  const res = await api.post(url);
  return res.data;
};

export const updateCognitiveRelationStatus = async (databaseId = null, relationId, payload) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/relations/${relationId}/status`
    : `/databases/cognitive/relations/${relationId}/status`;
  const res = await api.put(url, payload);
  return res.data;
};

// =========================================================================
// Diálogo Cognitivo & Resolução de Lacunas (Foco 100% 3D)
// =========================================================================

export const resolveCognitiveGap = async (databaseId = null, regionId, payload) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/regions/${encodeURIComponent(regionId)}/resolve-gap`
    : `/databases/cognitive/regions/${encodeURIComponent(regionId)}/resolve-gap`;
  const res = await api.post(url, payload);
  return res.data;
};

export const chatWithCognitiveNode = async (databaseId = null, nodeId, payload) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/nodes/${encodeURIComponent(nodeId)}/chat`
    : `/databases/cognitive/nodes/${encodeURIComponent(nodeId)}/chat`;
  const res = await api.post(url, payload);
  return res.data;
};

export const surgicalInvestigateNode = async (databaseId = null, nodeId, payload) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/cognitive/nodes/${encodeURIComponent(nodeId)}/surgical-investigate`
    : `/databases/cognitive/nodes/${encodeURIComponent(nodeId)}/surgical-investigate`;
  const res = await api.post(url, payload);
  return res.data;
};







// =========================================================================
// ELYS — Inteligência Contextual (Ctrl+K) & Prisma de Investigação Efêmero
// =========================================================================

export const fetchElysContext = async (databaseId = null, nodeId = null, question = null, history = []) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/elys/context`
    : '/databases/elys/context';
  const res = await api.post(url, { node_id: nodeId, question, history });
  return res.data;
};

export const investigateElysPrism = async (databaseId = null, nodeIds = [], question = null) => {
  const url = databaseId
    ? `/databases/${encodeURIComponent(databaseId)}/elys/investigate-prism`
    : '/databases/elys/investigate-prism';
  const res = await api.post(url, { node_ids: nodeIds, question });
  return res.data;
};

export const fetchContextIntelligence = async (databaseId = null, nodeId = null) => {
  const effectiveDbId = databaseId || 'inspecflow_ai';
  const url = nodeId
    ? `/databases/${encodeURIComponent(effectiveDbId)}/context-intelligence?node_id=${encodeURIComponent(nodeId)}`
    : `/databases/${encodeURIComponent(effectiveDbId)}/context-intelligence`;
  const res = await api.get(url);
  return res.data;
};
