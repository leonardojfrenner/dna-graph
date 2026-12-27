import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { GraphCanvas } from './components/GraphCanvas';
import { Tensor3DCanvas } from './components/Tensor3DCanvas';
import { DetailsPanel } from './components/DetailsPanel';
import { ProcessingModal } from './components/ProcessingModal';
import { NodeInspectionModal } from './components/NodeInspectionModal';
import { CognitiveDialogueDrawer } from './components/CognitiveDialogueDrawer';
import { ElysFloatingCard } from './components/ElysFloatingCard';
import {
  checkHealth,
  fetchDatabases,
  fetchDatabaseGraph,
  processDatabase,
  fetchNodeDetails,
  updateNodeStatus,
  fetchCurrentProject,
  linkProject,
  deleteDatabase,
  scanAndIndexProject,
  fetchGitSummary,
  expandTopologyNode,
  collapseTopologyNode,
  fetchTopologyImpact,
  fetchComponentScope,
  fetchTensorEntities,
  fetchTensorFlow,
  fetchCognitiveRiskField
} from './services/api';
import {
  isVsCodeWebview,
  getRuntimeConfig,
  notifyWebviewReady,
  openFileInVsCode,
  updateFollowPreferenceInVsCode,
  extractNodeFileLocation
} from './services/vscodeBridge';
import { AlertCircle, PanelRightOpen } from 'lucide-react';

export default function App() {
  const [databases, setDatabases] = useState([]);
  const [selectedDbId, setSelectedDbId] = useState(null);
  const [graphData, setGraphData] = useState(null);
  const [gitSummary, setGitSummary] = useState(null);
  const [currentProjectPath, setCurrentProjectPath] = useState('');
  const [viewMode, setViewMode] = useState('3d'); // '3d' by default | '2d'

  // Question-Driven Investigation Mode ('structure' | 'mind' | 'git' | 'data_flow')
  const [activeLens, setActiveLens] = useState('structure');
  const [availableEntities, setAvailableEntities] = useState([]);
  const [activeEntity, setActiveEntity] = useState(null);
  const [tensorFlowEvents, setTensorFlowEvents] = useState([]);
  const [isLoadingTensorFlow, setIsLoadingTensorFlow] = useState(false);

  // Cognitive Risk Field & Gravitational Radiative Stains State
  const [riskFieldData, setRiskFieldData] = useState(null);
  const [showCognitiveRisk, setShowCognitiveRisk] = useState(false);
  const [cognitiveLens, setCognitiveLens] = useState('all'); // 'all' | 'governance' | 'resilience' | 'opacity' | 'git'

  // Cognitive Dialogue & 1st-Person Live Conversation State (3D Focus)
  const [isDialogueOpen, setIsDialogueOpen] = useState(false);
  const [dialogueNode, setDialogueNode] = useState(null);
  const [highlightedNodesFromDialogue, setHighlightedNodesFromDialogue] = useState([]);
  const [highlightedEdgesFromDialogue, setHighlightedEdgesFromDialogue] = useState([]);

  // ELYS Floating Intelligence Cards State (Multi-card simultaneous support)
  const [elysCards, setElysCards] = useState([]);
  const topZIndexRef = useRef(100);

  // VS Code Webview Integration State (Follow Mode & Teleport)
  const isVsCodeMode = useMemo(() => isVsCodeWebview(), []);
  const [followModeEnabled, setFollowModeEnabled] = useState(() => {
    const cfg = getRuntimeConfig();
    return cfg.syncActiveEditor !== undefined ? Boolean(cfg.syncActiveEditor) : true;
  });
  const [followBehavior, setFollowBehavior] = useState(() => {
    const cfg = getRuntimeConfig();
    return cfg.followBehavior === 'micro' ? 'micro' : 'focus';
  });
  const [hasApiKey, setHasApiKey] = useState(() => Boolean(getRuntimeConfig().hasApiKey));
  const [teleportRequest, setTeleportRequest] = useState(null);
  const graphDataRef = useRef(null);
  useEffect(() => {
    graphDataRef.current = graphData;
  }, [graphData]);
  
  // Topological Continuity State (Expanded Nodes & Impact View)
  const [expandedNodeIds, setExpandedNodeIds] = useState(new Set());
  const [isImpactView, setIsImpactView] = useState(false);
  const [backupGraphData, setBackupGraphData] = useState(null);
  const [currentScope, setCurrentScope] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  
  // Single Source of Truth for Navigation State (Immutable String ID + Overlay Node Fallback)
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedOverlayNode, setSelectedOverlayNode] = useState(null);
  const [nodeDetails, setNodeDetails] = useState(null);
  const [inspectingNode, setInspectingNode] = useState(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [isDetailsPanelCollapsed, setIsDetailsPanelCollapsed] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [apiConnected, setApiConnected] = useState(false);
  const [llmModel, setLlmModel] = useState('');
  const [zoomResetTrigger, setZoomResetTrigger] = useState(0);
  const [errorMessage, setErrorMessage] = useState(null);
  const [selectedGitBranch, setSelectedGitBranch] = useState(null);
  const [gitSubgraphInfo, setGitSubgraphInfo] = useState({
    branch: null,
    current_branch: null,
    branches: [],
    commits: []
  });

  // Derive active selected node directly from graphData and selectedNodeId (with fallback to 3D Constellation/Subgraph overlay node)
  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return null;
    const found = graphData?.nodes?.find((n) => n.id === selectedNodeId);
    if (found) return found;
    if (selectedOverlayNode && selectedOverlayNode.id === selectedNodeId) return selectedOverlayNode;
    return null;
  }, [graphData, selectedNodeId, selectedOverlayNode]);

  // Health check & Initial Project / DB list
  const loadInitialData = useCallback(async () => {
    try {
      const health = await checkHealth();
      setApiConnected(health.status === 'ok');
      setLlmModel(health.model || '');

      const proj = await fetchCurrentProject();
      setCurrentProjectPath(proj.project_path || '');
      setDatabases(proj.databases || []);

      if (proj.databases && proj.databases.length > 0 && !selectedDbId) {
        setSelectedDbId(proj.databases[0].id);
      }
    } catch (err) {
      setApiConnected(false);
      setErrorMessage('Não foi possível conectar à API FastAPI. Verifique se o servidor backend está em execução.');
    }
  }, [selectedDbId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Handle Project Link
  const handleLinkProject = async (newPath) => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const res = await linkProject(newPath);
      setCurrentProjectPath(res.project_path);
      setDatabases(res.databases);
      if (res.databases && res.databases.length > 0) {
        setSelectedDbId(res.databases[0].id);
      } else {
        setSelectedDbId(null);
        setGraphData(null);
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.detail || `Erro ao vincular caminho '${newPath}'.`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Delete / Clear DB Cache from DNA Graph
  const handleDeleteDb = async (dbId) => {
    setErrorMessage(null);
    try {
      const updatedDbs = await deleteDatabase(dbId);
      setDatabases(updatedDbs);
      if (selectedDbId === dbId) {
        if (updatedDbs.length > 0) {
          setSelectedDbId(updatedDbs[0].id);
        } else {
          setSelectedDbId(null);
          setGraphData(null);
        }
      }
    } catch (err) {
      setErrorMessage(`Erro ao excluir '${dbId}' do DNA Graph.`);
    }
  };

  // Load active database graph
  const loadGraph = useCallback(async (dbId) => {
    if (!dbId) return;
    setErrorMessage(null);
    try {
      const graph = await fetchDatabaseGraph(dbId);
      setGraphData(graph);
      setSelectedNodeId(null);
      setNodeDetails(null);
      fetchGitSummary().then(setGitSummary).catch(() => {});
    } catch (err) {
      setErrorMessage(`Erro ao carregar o grafo da base ${dbId}.`);
    }
  }, []);

  useEffect(() => {
    if (selectedDbId) {
      loadGraph(selectedDbId);
      fetchTensorEntities(selectedDbId)
        .then((res) => setAvailableEntities(res.entities || []))
        .catch(() => setAvailableEntities([]));
    }
  }, [selectedDbId, loadGraph]);

  // Load Cognitive Risk Field & Radiative Stains
  const loadRiskField = useCallback(async (dbId, lens) => {
    try {
      const data = await fetchCognitiveRiskField(dbId, lens);
      setRiskFieldData(data);
    } catch (err) {
      console.warn('Erro ao carregar campo de risco cognitivo:', err);
    }
  }, []);

  useEffect(() => {
    if (selectedDbId) {
      loadRiskField(selectedDbId, cognitiveLens);
    }
  }, [selectedDbId, cognitiveLens, loadRiskField]);

  // Open / Focus ELYS Floating Card (Supports multiple simultaneous cards)
  const handleOpenElysCard = useCallback((targetNode = null, question = null) => {
    const nodeObj = targetNode || selectedNode || null;
    const targetKey = nodeObj ? (typeof nodeObj === 'string' ? nodeObj : nodeObj.id) : '__global__';

    setElysCards((prevCards) => {
      const existingIdx = prevCards.findIndex((c) => c.key === targetKey);
      topZIndexRef.current += 1;
      if (existingIdx >= 0) {
        // Bring to front, unminimize, and update initial question if provided
        const updated = [...prevCards];
        const existing = updated[existingIdx];
        updated[existingIdx] = {
          ...existing,
          isMinimized: false,
          zIndex: topZIndexRef.current,
          initialQuestion: question || existing.initialQuestion,
          node: nodeObj || existing.node
        };
        return updated;
      }

      // New card instance with cascaded position
      const count = prevCards.length;
      const posX = typeof window !== 'undefined' ? Math.min(24 + (count % 6) * 36, window.innerWidth - 480) : 24;
      const posY = typeof window !== 'undefined' ? Math.min(64 + (count % 6) * 32, window.innerHeight - 350) : 64;

      const newCard = {
        id: `elys_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        key: targetKey,
        node: nodeObj,
        nodeId: nodeObj ? (typeof nodeObj === 'string' ? nodeObj : nodeObj.id) : null,
        isMinimized: false,
        position: { x: Math.max(16, posX), y: Math.max(50, posY) },
        zIndex: topZIndexRef.current,
        initialQuestion: question || null
      };

      return [...prevCards, newCard];
    });
  }, [selectedNode]);

  const handleCloseElysCard = useCallback((cardId) => {
    setElysCards((prev) => prev.filter((c) => c.id !== cardId));
  }, []);

  const handleToggleMinimizeCard = useCallback((cardId) => {
    setElysCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, isMinimized: !c.isMinimized } : c))
    );
  }, []);

  const handleBringCardToFront = useCallback((cardId) => {
    topZIndexRef.current += 1;
    setElysCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, zIndex: topZIndexRef.current } : c))
    );
  }, []);

  const handleUpdateCardPosition = useCallback((cardId, newPos) => {
    setElysCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, position: newPos } : c))
    );
  }, []);

  const handleSpawnNewCard = useCallback(() => {
    topZIndexRef.current += 1;
    setElysCards((prevCards) => {
      const count = prevCards.length;
      const posX = typeof window !== 'undefined' ? Math.min(60 + (count % 6) * 40, window.innerWidth - 540) : 60;
      const posY = typeof window !== 'undefined' ? Math.min(90 + (count % 6) * 35, window.innerHeight - 380) : 90;

      const newCard = {
        id: `elys_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        key: `card_${Date.now()}`,
        node: selectedNode || null,
        nodeId: selectedNode ? (typeof selectedNode === 'string' ? selectedNode : selectedNode.id) : null,
        isMinimized: false,
        position: { x: Math.max(16, posX), y: Math.max(50, posY) },
        zIndex: topZIndexRef.current,
        initialQuestion: null
      };
      return [...prevCards, newCard];
    });
  }, [selectedNode]);

  // Handle Cognitive Dialogue with Node (3D Focus) -> Opens ELYS Floating Card
  const handleOpenDialogue = useCallback((node = null, question = null) => {
    const target = node || selectedNode;
    if (target) {
      setSelectedNodeId(target.id);
      setSelectedOverlayNode(typeof target === 'object' ? target : null);
    }
    handleOpenElysCard(target, question);
  }, [selectedNode, handleOpenElysCard]);

  // Global Keyboard Shortcut: Shift + K toggles ELYS Floating Card for current node, Escape closes topmost card
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;

      if (!isTyping && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'K' || e.key === 'k')) {
        e.preventDefault();
        handleOpenElysCard(selectedNode);
      } else if (e.key === 'Escape') {
        setElysCards((prev) => {
          if (prev.length === 0) return prev;
          const maxZ = Math.max(...prev.map((c) => c.zIndex || 0));
          return prev.filter((c) => c.zIndex !== maxZ);
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleOpenElysCard, selectedNode]);

  const handleCloseDialogue = useCallback(() => {
    setIsDialogueOpen(false);
    setHighlightedNodesFromDialogue([]);
    setHighlightedEdgesFromDialogue([]);
  }, []);

  const handleDialogueHighlights = useCallback(({ node_ids = [], edge_ids = [] }) => {
    setHighlightedNodesFromDialogue(node_ids);
    setHighlightedEdgesFromDialogue(edge_ids);
  }, []);

  const handleRiskFieldUpdated = useCallback((newField) => {
    if (newField && typeof newField === 'object' && newField.nodes) {
      setRiskFieldData(newField);
    } else if (selectedDbId) {
      loadRiskField(selectedDbId, cognitiveLens);
    }
  }, [selectedDbId, cognitiveLens, loadRiskField]);

  // Handle Data Flow Entity Selection (Activates Spotlight Mode)
  const handleSelectEntity = async (entityName) => {
    if (!entityName) return;
    setActiveLens('data_flow');
    setActiveEntity(entityName);
    setIsLoadingTensorFlow(true);

    try {
      const flow = await fetchTensorFlow(selectedDbId, entityName);
      setTensorFlowEvents(flow.events || []);
    } catch (err) {
      setErrorMessage(`Erro ao fatiar fluxo do tensor para '${entityName}'.`);
      setTensorFlowEvents([]);
    } finally {
      setIsLoadingTensorFlow(false);
    }
  };

  // Clear Tensor Spotlight
  const handleClearActiveEntity = () => {
    setActiveEntity(null);
    setTensorFlowEvents([]);
  };

  // Omnibox Smart Search Handler
  const handleSearchChange = (query) => {
    setSearchQuery(query);
    if (!query) return;

    if (query.toLowerCase().startsWith('fluxo:')) {
      const entity = query.slice(6).trim();
      if (entity && entity !== activeEntity) {
        handleSelectEntity(entity);
      }
    } else if (query.toLowerCase().startsWith('impacto:')) {
      const symb = query.slice(8).trim();
      if (symb) {
        const found = graphData?.nodes?.find(n => n.name.toLowerCase() === symb.toLowerCase() || n.id.toLowerCase() === symb.toLowerCase());
        if (found) {
          handleInvestigateImpact(found.id);
        }
      }
    }
  };

  // Derive Tensor Spotlight Highlight Set
  const tensorHighlight = useMemo(() => {
    if (activeLens !== 'data_flow' || !activeEntity) return null;

    const participatingNodeIds = new Set();
    const highlightedEdgeIds = new Set();

    (tensorFlowEvents || []).forEach((evt) => {
      if (evt.source_file) {
        participatingNodeIds.add(`file:${evt.source_file}`);
        participatingNodeIds.add(evt.source_file);
      }
      if (evt.target_file) {
        participatingNodeIds.add(`file:${evt.target_file}`);
        participatingNodeIds.add(evt.target_file);
      }
      if (evt.source_symbol) {
        participatingNodeIds.add(evt.source_symbol);
      }
      if (evt.target_symbol) {
        participatingNodeIds.add(evt.target_symbol);
      }

      if (evt.source_file && evt.target_file) {
        highlightedEdgeIds.add(`file:${evt.source_file}->file:${evt.target_file}`);
        highlightedEdgeIds.add(`${evt.source_file}->${evt.target_file}`);
      }
    });

    return {
      activeEntity,
      participatingNodeIds,
      highlightedEdgeIds,
      flowEvents: tensorFlowEvents
    };
  }, [activeLens, activeEntity, tensorFlowEvents]);

  // Reset all filters to default overview
  const handleResetAllFilters = useCallback(() => {
    setSearchQuery('');
    setFilterStatus('all');
    setFilterLevel('all');
    setSelectedNodeId(null);
    setNodeDetails(null);
    setActiveEntity(null);
    setTensorFlowEvents([]);
  }, []);

  // Handle Reprocess
  const handleReprocess = async (dbId = selectedDbId) => {
    if (!dbId) return;
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const updatedGraph = await processDatabase(dbId, true);
      setGraphData(updatedGraph);
      setSelectedNodeId(null);
      setNodeDetails(null);

      // Refresh DB list
      const proj = await fetchCurrentProject();
      setDatabases(proj.databases || []);
      fetchGitSummary().then(setGitSummary).catch(() => {});
    } catch (err) {
      setErrorMessage(`Erro ao processar a base com GraphRAG: ${err.message || 'Verifique as configurações'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Unified Mode Switch Handler ('structure' | 'git')
  const handleActiveLensChange = useCallback((newLens) => {
    setActiveLens(newLens);
    if (newLens === 'structure') {
      setShowCognitiveRisk(false);
      setIsDetailsPanelCollapsed(true);
    } else if (newLens === 'git') {
      setShowCognitiveRisk(false);
      setCognitiveLens('git');
      setIsDetailsPanelCollapsed(false);
    }
  }, []);

  // Handle Node selection by string ID (Deterministic)
  const handleSelectNode = async (node) => {
    const targetId = typeof node === 'string' ? node : node?.id || null;
    setSelectedNodeId(targetId);
    setSelectedOverlayNode(typeof node === 'object' && node ? node : null);
    setHighlightedNodesFromDialogue([]);

    if (targetId && activeLens === 'git') {
      setIsDetailsPanelCollapsed(false);
    } else {
      setIsDetailsPanelCollapsed(true);
    }

    if (!targetId || !selectedDbId) {
      setNodeDetails(null);
      return;
    }

    try {
      const details = await fetchNodeDetails(selectedDbId, targetId);
      setNodeDetails(details);
    } catch (err) {
      setNodeDetails(null);
    }
  };

  // Handle Status Update via immutable Node ID
  const handleStatusChange = async (nodeId, newStatus) => {
    if (!selectedDbId || !nodeId) return;
    try {
      const updatedGraph = await updateNodeStatus(selectedDbId, nodeId, newStatus);
      setGraphData(updatedGraph);

      // Refresh DB list metrics
      const proj = await fetchCurrentProject();
      setDatabases(proj.databases || []);
    } catch (err) {
      setErrorMessage(`Erro ao atualizar o status do elemento.`);
    }
  };

  // Handle AST Scan & Overview Agent
  const handleScanAndIndex = async () => {
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const res = await scanAndIndexProject();
      if (res.graph) {
        setGraphData(res.graph);
      }
      const proj = await fetchCurrentProject();
      setDatabases(proj.databases || []);
      if (proj.databases && proj.databases.length > 0) {
        setSelectedDbId(proj.databases[0].id);
      }
    } catch (err) {
      setErrorMessage(`Erro ao escanear AST e gerar Cérebro: ${err.message || 'Verifique o backend'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle Topological Continuous Expansion / Collapse
  const handleToggleExpandNode = async (node) => {
    if (!node || !node.id) return;
    if (expandedNodeIds.has(node.id)) {
      await handleCollapseNode(node.id);
    } else {
      await handleExpandNode(node.id);
    }
  };

  const handleExpandNode = async (nodeId) => {
    if (!selectedDbId || !graphData) return;
    try {
      const visibleNodeIds = graphData.nodes.map(n => n.id);
      const res = await expandTopologyNode(selectedDbId, nodeId, visibleNodeIds);

      if (res.new_nodes && res.new_nodes.length > 0) {
        setGraphData(prev => {
          if (!prev) return prev;
          const existingNodeIds = new Set(prev.nodes.map(n => n.id));
          const addedNodes = res.new_nodes.filter(n => !existingNodeIds.has(n.id));

          const removeEdgeIds = new Set(res.edges_to_remove || []);
          const remainingEdges = prev.edges.filter(e => {
            const eid = e.id || `macro:${e.source}->${e.target}`;
            return !removeEdgeIds.has(eid) && !removeEdgeIds.has(`macro:${e.source}->${e.target}`);
          });

          const existingEdgeIds = new Set(remainingEdges.map(e => e.id || `${e.source}->${e.target}`));
          const addedEdges = (res.new_edges || []).filter(e => !existingEdgeIds.has(e.id || `${e.source}->${e.target}`));

          return {
            ...prev,
            nodes: [...prev.nodes, ...addedNodes],
            edges: [...remainingEdges, ...addedEdges]
          };
        });

        setExpandedNodeIds(prev => new Set([...prev, nodeId]));
      }
    } catch (err) {
      setErrorMessage(`Erro ao expandir elemento topológico: ${err.message || 'Verifique o backend'}`);
    }
  };

  const handleCollapseNode = async (nodeId) => {
    if (!selectedDbId || !graphData) return;
    try {
      const visibleNodeIds = graphData.nodes.map(n => n.id);
      const res = await collapseTopologyNode(selectedDbId, nodeId, visibleNodeIds);

      let nodesToRemove = new Set();
      setGraphData(prev => {
        if (!prev) return prev;

        const getDescendantIds = (parentId, nodes) => {
          const direct = nodes.filter(n => n.parent === parentId).map(n => n.id);
          let all = [...direct];
          for (const cid of direct) {
            all = [...all, ...getDescendantIds(cid, nodes)];
          }
          return all;
        };

        nodesToRemove = new Set(getDescendantIds(nodeId, prev.nodes));
        const remainingNodes = prev.nodes.filter(n => !nodesToRemove.has(n.id));

        const remainingEdges = prev.edges.filter(e => !nodesToRemove.has(e.source) && !nodesToRemove.has(e.target));

        const restoredEdges = res.edges_to_restore || [];
        const edgeMap = new Map();
        remainingEdges.forEach(e => edgeMap.set(e.id || `${e.source}->${e.target}`, e));
        restoredEdges.forEach(e => edgeMap.set(e.id || `${e.source}->${e.target}`, e));

        return {
          ...prev,
          nodes: remainingNodes,
          edges: Array.from(edgeMap.values())
        };
      });

      setExpandedNodeIds(prev => {
        const next = new Set(prev);
        next.delete(nodeId);
        nodesToRemove.forEach(id => next.delete(id));
        return next;
      });
    } catch (err) {
      setErrorMessage(`Erro ao recolher elemento topológico: ${err.message || 'Verifique o backend'}`);
    }
  };

  const handleInvestigateImpact = async (nodeId) => {
    if (!selectedDbId) return;
    try {
      if (!isImpactView) {
        setBackupGraphData(graphData);
      }
      const impactData = await fetchTopologyImpact(selectedDbId, nodeId, 'both', 1);
      if (impactData && impactData.nodes) {
        setGraphData({
          database_id: selectedDbId,
          nodes: impactData.nodes,
          edges: impactData.edges,
          bounding_boxes: impactData.bounding_boxes || [],
          stats: {
            nodes_count: impactData.nodes.length,
            relationships_count: impactData.edges.length,
            completed: impactData.nodes.length,
            in_progress: 0,
            pending: 0,
            blocked: 0,
            completion_percentage: 100,
            regions: impactData.stats?.regions || {},
            regions_list: impactData.stats?.regions_list || []
          }
        });
        setIsImpactView(true);
      }
    } catch (err) {
      setErrorMessage(`Erro ao calcular impacto (Blast Radius): ${err.message || 'Verifique o backend'}`);
    }
  };

  const handleEnterScope = async (componentId, parentScope = currentScope) => {
    if (!selectedDbId || !componentId) return;
    setIsDetailsPanelCollapsed(true);
    setErrorMessage(null);
    try {
      const scopeData = await fetchComponentScope(selectedDbId, componentId, parentScope);
      setGraphData({
        database_id: selectedDbId,
        nodes: scopeData.nodes,
        edges: scopeData.edges,
        bounding_boxes: scopeData.bounding_boxes || [],
        stats: {
          nodes_count: scopeData.nodes.length,
          relationships_count: scopeData.edges.length,
          completed: scopeData.nodes.length,
          in_progress: 0,
          pending: 0,
          blocked: 0,
          completion_percentage: 100,
          regions: scopeData.stats?.regions || {},
          regions_list: scopeData.stats?.regions_list || []
        }
      });
      setCurrentScope(componentId);
      setBreadcrumbs(scopeData.breadcrumbs || []);

      // Clear previous layer's selection when drilling down so no ghost selection marker remains on screen
      const existsInNewScope = Array.isArray(scopeData.nodes) && scopeData.nodes.some((n) => n.id === componentId);
      setSelectedNodeId(existsInNewScope ? componentId : null);
      setSelectedOverlayNode(null);

      if (existsInNewScope) {
        try {
          const details = await fetchNodeDetails(selectedDbId, componentId);
          setNodeDetails(details);
        } catch (err) {
          const found = scopeData.nodes.find(n => n.id === componentId);
          setNodeDetails(found ? { node: found } : null);
        }
      } else {
        setNodeDetails(null);
      }
    } catch (err) {
      setErrorMessage(`Erro ao entrar no escopo: ${err.message || 'Verifique o backend'}`);
    }
  };

  const handleNavigateBreadcrumb = async (item) => {
    if (!selectedDbId) return;
    setIsDetailsPanelCollapsed(true);
    if (item.id === 'macro') {
      handleRestoreMacroView();
    } else {
      await handleEnterScope(item.id, null);
    }
  };

  const handleGoBackScope = async () => {
    setIsDetailsPanelCollapsed(true);
    if (!breadcrumbs || breadcrumbs.length <= 1) {
      handleRestoreMacroView();
      return;
    }
    const parentItem = breadcrumbs[breadcrumbs.length - 2];
    await handleNavigateBreadcrumb(parentItem);
  };

  const handleRestoreMacroView = () => {
    setIsDetailsPanelCollapsed(true);
    if (backupGraphData) {
      setGraphData(backupGraphData);
      setBackupGraphData(null);
    } else if (selectedDbId) {
      loadGraph(selectedDbId);
    }
    setIsImpactView(false);
    setExpandedNodeIds(new Set());
    setCurrentScope(null);
    setBreadcrumbs([]);
    setSelectedNodeId(null);
    setNodeDetails(null);
  };

  // Jump to Code: opens file at exact line inside VS Code when running in Webview, or falls back to modal in web mode
  const handleInspectNode = useCallback((node) => {
    if (isVsCodeMode) {
      const loc = extractNodeFileLocation(node);
      if (loc && loc.filePath) {
        openFileInVsCode(loc.filePath, loc.lineStart, loc.lineEnd);
        return;
      }
    }
    setInspectingNode(node);
  }, [isVsCodeMode]);

  const handleToggleFollowMode = useCallback(() => {
    setFollowModeEnabled((prev) => {
      const next = !prev;
      updateFollowPreferenceInVsCode(next, followBehavior);
      return next;
    });
  }, [followBehavior]);

  const handleToggleFollowBehavior = useCallback(() => {
    setFollowBehavior((prev) => {
      const next = prev === 'micro' ? 'focus' : 'micro';
      updateFollowPreferenceInVsCode(followModeEnabled, next);
      return next;
    });
  }, [followModeEnabled]);

  // Bidirectional Message Listener (VS Code Extension Host -> Webview 3D)
  useEffect(() => {
    if (!isVsCodeMode) return;
    notifyWebviewReady();

    const handleVsCodeMessage = async (event) => {
      const msg = event?.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'followModeChanged') {
        if (typeof msg.enabled === 'boolean') setFollowModeEnabled(msg.enabled);
        if (msg.behavior === 'micro' || msg.behavior === 'focus') setFollowBehavior(msg.behavior);
        return;
      }

      if (msg.type === 'apiKeyStatusChanged') {
        setHasApiKey(Boolean(msg.hasApiKey));
        return;
      }

      if (msg.type === 'backendConfigChanged' && msg.apiBaseUrl) {
        if (typeof window !== 'undefined') {
          window.__DNA_GRAPH_CONFIG__ = {
            ...(window.__DNA_GRAPH_CONFIG__ || {}),
            apiBaseUrl: msg.apiBaseUrl,
            sessionToken: msg.sessionToken || null,
          };
        }
        return;
      }

      if (msg.type === 'workspaceUpdated') {
        if (selectedDbId) {
          loadGraph(selectedDbId);
          fetchGitSummary().then(setGitSummary).catch(() => {});
        }
        return;
      }

      if (msg.type === 'askElysAboutFile' && msg.relativePath) {
        const cleanPath = String(msg.relativePath).replace(/\\/g, '/');
        const fileNodeId = `file:${cleanPath}`;
        const nodes = graphDataRef.current?.nodes || [];
        const match = nodes.find(
          (n) =>
            n.id === fileNodeId ||
            String(n.file_path || '').replace(/\\/g, '/') === cleanPath
        ) || { id: fileNodeId, name: cleanPath.split('/').pop(), file_path: cleanPath, type: 'file' };

        setSelectedNodeId(match.id);
        handleOpenElysCard(match, msg.question || null);
        return;
      }

      if (msg.type === 'teleportToFile' && msg.relativePath) {
        const cleanPath = String(msg.relativePath).replace(/\\/g, '/');
        const targetFileId = `file:${cleanPath}`;
        const mode = msg.mode === 'micro' ? 'micro' : 'focus';

        setActiveLens('structure');

        if (mode === 'micro') {
          await handleEnterScope(targetFileId);
          setTeleportRequest({ nodeId: targetFileId, mode: 'micro', scopeChanged: true, ts: Date.now() });
          return;
        }

        const currentNodes = graphDataRef.current?.nodes || [];
        const directMatch = currentNodes.find((n) => {
          if (!n) return false;
          if (n.id === targetFileId) return true;
          const fp = String(n.file_path || n.metadata?.file_path || '').replace(/\\/g, '/');
          return fp === cleanPath;
        });

        if (directMatch) {
          await handleSelectNode(directMatch);
          setTeleportRequest({ nodeId: directMatch.id, mode: 'focus', scopeChanged: false, ts: Date.now() });
          return;
        }

        // If we are in Macro view and the file lives inside a structural_component, enter that component first
        const parentComponent = currentNodes.find((n) => {
          if (n.type !== 'structural_component') return false;
          const compPath = String(n.id || '')
            .replace(/^comp:/, '')
            .replace(/^component:/, '')
            .replace(/\\/g, '/')
            .replace(/\/+$/, '');
          return compPath && cleanPath.startsWith(`${compPath}/`);
        });

        if (parentComponent) {
          await handleEnterScope(parentComponent.id);
          await handleSelectNode({ id: targetFileId, name: cleanPath.split('/').pop(), file_path: cleanPath, type: 'file' });
          setTeleportRequest({ nodeId: targetFileId, mode: 'focus', scopeChanged: true, ts: Date.now() });
          return;
        }

        // Fallback: open the file's own Micro scope directly
        await handleEnterScope(targetFileId);
        setTeleportRequest({ nodeId: targetFileId, mode: 'micro', scopeChanged: true, ts: Date.now() });
      }
    };

    window.addEventListener('message', handleVsCodeMessage);
    return () => window.removeEventListener('message', handleVsCodeMessage);
  }, [isVsCodeMode, selectedDbId, handleOpenElysCard]);

  const currentDb = databases.find((d) => d.id === selectedDbId);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-dark-950 text-slate-100 font-sans">
      {/* Full-Screen Workspace (Graph is the absolute protagonist) */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden min-w-0">
        {/* Unified Single Header */}
        <Header
          currentDb={currentDb}
          databases={databases}
          onSelectDb={(id) => setSelectedDbId(id)}
          onDeleteDb={handleDeleteDb}
          currentProjectPath={currentProjectPath}
          onLinkProject={handleLinkProject}
          onScanAndIndex={handleScanAndIndex}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          onReprocess={() => handleReprocess()}
          isProcessing={isProcessing}
          isDetailsPanelCollapsed={isDetailsPanelCollapsed}
          onToggleDetailsPanel={() => setIsDetailsPanelCollapsed((prev) => !prev)}
          activeLens={activeLens}
          onActiveLensChange={handleActiveLensChange}
          availableEntities={availableEntities}
          onSelectEntity={handleSelectEntity}
          activeEntity={activeEntity}
          onClearActiveEntity={handleClearActiveEntity}
          graphNodes={graphData?.nodes || []}
          onSelectNode={handleSelectNode}
          selectedNode={selectedNode}
          isElysCardOpen={elysCards.length > 0}
          onToggleElysCard={() => handleOpenElysCard(selectedNode)}
          isVsCodeMode={isVsCodeMode}
          followModeEnabled={followModeEnabled}
          followBehavior={followBehavior}
          onToggleFollowMode={handleToggleFollowMode}
          onToggleFollowBehavior={handleToggleFollowBehavior}
          hasApiKey={hasApiKey}
        />

        {/* Error Toast */}
        {errorMessage && (
          <div className="absolute top-16 left-6 right-6 z-40 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 font-mono text-xs flex items-center justify-between shadow-2xl backdrop-blur-xl">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-300 hover:text-white underline ml-4 font-bold cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Full-Screen 3D Canvas + Contextual Floating Inspector Drawer */}
        <div className="flex-1 flex h-full relative overflow-hidden min-w-0">
          <main className="w-full h-full relative min-w-0">
            <Tensor3DCanvas
              graphData={graphData}
              selectedNode={selectedNode}
              onSelectNode={handleSelectNode}
              onToggleExpandNode={handleToggleExpandNode}
              onEnterScope={handleEnterScope}
              onInvestigateImpact={handleInvestigateImpact}
              currentScope={currentScope}
              breadcrumbs={breadcrumbs}
              onNavigateBreadcrumb={handleNavigateBreadcrumb}
              onGoBackScope={handleGoBackScope}
              onResetAllFilters={handleResetAllFilters}
              searchQuery={searchQuery}
              filterStatus={filterStatus}
              filterLevel={filterLevel}
              zoomResetTrigger={zoomResetTrigger}
              databaseId={selectedDbId}
              activeLens={activeLens}
              tensorHighlight={tensorHighlight}
              onClearActiveEntity={handleClearActiveEntity}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              riskFieldData={riskFieldData}
              showCognitiveRisk={showCognitiveRisk}
              onToggleCognitiveRisk={() => setShowCognitiveRisk((prev) => !prev)}
              cognitiveLens={cognitiveLens}
              onChangeCognitiveLens={setCognitiveLens}
              onOpenDialogue={handleOpenDialogue}
              highlightedDialogueNodes={highlightedNodesFromDialogue}
              selectedGitBranch={selectedGitBranch}
              onChangeGitBranch={setSelectedGitBranch}
              onGitSubgraphLoaded={setGitSubgraphInfo}
              isDetailsPanelOpen={!isDetailsPanelCollapsed && activeLens === 'git'}
              onOpenElysCard={(node) => handleOpenElysCard(node || selectedNode)}
              teleportRequest={teleportRequest}
            />
          </main>

          {/* ELYS Floating Intelligence Cards (Multiple Simultaneous Draggable Cards) */}
          {elysCards.map((card) => (
            <ElysFloatingCard
              key={card.id}
              cardId={card.id}
              isOpen={true}
              isMinimized={card.isMinimized}
              position={card.position}
              zIndex={card.zIndex}
              onClose={() => handleCloseElysCard(card.id)}
              onToggleMinimize={() => handleToggleMinimizeCard(card.id)}
              onBringToFront={() => handleBringCardToFront(card.id)}
              onUpdatePosition={(newPos) => handleUpdateCardPosition(card.id, newPos)}
              onOpenNewCard={handleSpawnNewCard}
              databaseId={selectedDbId}
              activeDatabaseId={selectedDbId}
              projectName={currentDb?.title || selectedDbId}
              selectedNode={card.node}
              onSelectNode={handleSelectNode}
              onInspectNode={handleInspectNode}
              initialQuestion={card.initialQuestion}
            />
          ))}

          {/* Painel Lateral Dedicado de Evolução Git (Aberto exclusivamente no modo Git) */}
          {!isDetailsPanelCollapsed && activeLens === 'git' && (
            <div className="absolute top-0 right-0 bottom-0 z-30 flex">
              <DetailsPanel
                selectedNode={selectedNode}
                nodeDetails={nodeDetails}
                graphStats={graphData?.stats}
                gitSummary={gitSummary}
                isExpanded={selectedNode ? expandedNodeIds.has(selectedNode.id) : false}
                isImpactView={isImpactView}
                currentScope={currentScope}
                onEnterScope={(id) => handleEnterScope(id)}
                onGoBackScope={handleGoBackScope}
                onExpandNode={(node) => handleExpandNode(node.id)}
                onCollapseNode={(node) => handleCollapseNode(node.id)}
                onInvestigateImpact={(node) => handleInvestigateImpact(node.id)}
                onRestoreMacroView={handleRestoreMacroView}
                onClose={() => handleSelectNode(null)}
                onStatusChange={handleStatusChange}
                onSelectNode={handleSelectNode}
                onInspectNode={handleInspectNode}
                onToggleCollapse={() => setIsDetailsPanelCollapsed(true)}
                activeLens={activeLens}
                availableEntities={availableEntities}
                activeEntity={activeEntity}
                flowEvents={tensorFlowEvents}
                isLoadingFlow={isLoadingTensorFlow}
                onSelectEntity={handleSelectEntity}
                onClearActiveEntity={handleClearActiveEntity}
                activeDatabaseId={selectedDbId}
                riskFieldData={riskFieldData}
                cognitiveLens={cognitiveLens}
                onOpenDialogue={handleOpenDialogue}
                onRiskFieldUpdated={handleRiskFieldUpdated}
                onHighlightCommitFiles={setHighlightedNodesFromDialogue}
                selectedGitBranch={selectedGitBranch}
                onChangeGitBranch={setSelectedGitBranch}
                gitSubgraphInfo={gitSubgraphInfo}
              />
            </div>
          )}
        </div>
      </div>

      {/* Processing Modal */}
      <ProcessingModal isOpen={isProcessing} baseName={currentDb?.title} />

      {/* Node Evidence Inspection Modal */}
      <NodeInspectionModal
        isOpen={!!inspectingNode}
        onClose={() => setInspectingNode(null)}
        node={inspectingNode}
        databaseId={selectedDbId}
      />

      {/* Cognitive 1st-Person Dialogue Drawer (3D Focus) */}
      <CognitiveDialogueDrawer
        isOpen={isDialogueOpen}
        onClose={handleCloseDialogue}
        node={dialogueNode || selectedNode}
        activeDatabaseId={selectedDbId}
        cognitiveLens={cognitiveLens}
        onRiskFieldUpdated={handleRiskFieldUpdated}
        onHighlightIn3D={handleDialogueHighlights}
      />
    </div>
  );
}
